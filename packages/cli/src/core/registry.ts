import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { execa } from "execa";
import { glob } from "tinyglobby";

import type { InstallationSelection, PackageJson } from "./types.ts";

export const registryUrl = "https://github.com/nawet-co/ds.git";
export const sourceDirectory = "src/nawet";
const configName = "registry.json";
const coreImport =
  /(?<quote>["'])@nawet\/ds-core(?<subpath>\/[\w./-]+)?\k<quote>/gu;

type RegistryManifest = InstallationSelection & {
  commit: string;
  files: Record<string, string>;
  repository: string;
};

export const skillFile = ".agents/skills/nawet-design/SKILL.md";

const destinationFor = (target: string, file: string): string =>
  file === skillFile
    ? path.join(target, file)
    : path.join(target, sourceDirectory, file);

const fileHash = (content: string): string =>
  createHash("sha256").update(content).digest("hex");

const readIfPresent = async (file: string): Promise<string | undefined> => {
  try {
    return await readFile(file, "utf-8");
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return undefined;
    }
    throw error;
  }
};

export const readRegistryManifestAt = async (
  directory: string
): Promise<RegistryManifest | undefined> => {
  const content = await readIfPresent(path.join(directory, configName));
  return content === undefined
    ? undefined
    : (JSON.parse(content) as RegistryManifest);
};

export const readRegistryManifest = (
  target: string
): Promise<RegistryManifest | undefined> =>
  readRegistryManifestAt(path.join(target, sourceDirectory));

export const relativeImport = (from: string, to: string): string => {
  const relative = path.relative(from, to).split(path.sep).join("/");
  return relative.startsWith(".") ? relative : `./${relative}`;
};

const importsFor = (file: string, text: string, effect: boolean): string =>
  text.replaceAll(coreImport, (_match, quote: string, subpath?: string) => {
    if (file.endsWith(".css")) {
      return `${quote}${relativeImport(path.dirname(file), "core/styles/globals.css")}${quote}`;
    }

    const extension = effect ? ".ts" : "";
    const target = `core${subpath ?? "/index"}${extension}`;
    return `${quote}${relativeImport(path.dirname(file), target)}${quote}`;
  });

const readSource = async (
  root: string,
  folder: string,
  destination: string,
  effect: boolean
): Promise<[string, string][]> => {
  const cwd = path.join(root, "packages", folder, "src");
  const files = await glob("**/*.{ts,tsx,css,md}", {
    cwd,
    followSymbolicLinks: false,
    ignore: ["**/*.test.*", "**/*.spec.*"],
  });

  if (!files.includes(destination ? "styles.css" : "styles/globals.css")) {
    throw new Error(
      `GitHub main does not provide Nawet DS source for ${folder}.`
    );
  }

  return await Promise.all(
    files.toSorted().map(async (file): Promise<[string, string]> => {
      const target = path.posix.join(destination || "core", file);
      const content = await readFile(path.join(cwd, file), "utf-8");
      return [target, importsFor(target, content, effect)];
    })
  );
};

const readPackage = async (
  checkout: string,
  folder: string
): Promise<PackageJson> =>
  JSON.parse(
    await readFile(
      path.join(checkout, "packages", folder, "package.json"),
      "utf-8"
    )
  ) as PackageJson;

export const collectRegistry = async (
  checkout: string,
  packageName: string,
  selection: InstallationSelection,
  commit: string
) => {
  const folder = packageName.slice("@nawet/ds-".length);
  const effect = selection.framework === "effect-ui";
  const emptyPackage: PackageJson = {};
  const [coreFiles, adapterFiles, core, adapter, license, skill] =
    await Promise.all([
      readSource(checkout, "core", "", effect),
      selection.mode === "styles"
        ? []
        : readSource(checkout, folder, ".", effect),
      readPackage(checkout, "core"),
      selection.mode === "styles"
        ? emptyPackage
        : readPackage(checkout, folder),
      readFile(path.join(checkout, "LICENSE"), "utf-8"),
      readFile(
        path.join(checkout, "packages/core/skills/nawet-design/SKILL.md"),
        "utf-8"
      ),
    ]);
  const dependencies: Record<string, string | undefined> = {
    tailwindcss: "^4.0.0",
    ...core.peerDependencies,
    ...adapter.peerDependencies,
    ...core.dependencies,
    ...adapter.dependencies,
    ...(effect
      ? { "@effect/ui": adapter.devDependencies?.["@effect/ui"] }
      : {}),
  };
  const files = new Map<string, string>([
    ...coreFiles,
    ...adapterFiles,
    ["LICENSE", license],
    [skillFile, skill],
  ]);
  if (selection.mode === "styles") {
    files.set("styles.css", '@import "./core/styles/globals.css";\n');
  }
  const manifest: RegistryManifest = {
    ...selection,
    commit,
    files: Object.fromEntries(
      [...files].map(([file, content]) => [file, fileHash(content)])
    ),
    repository: registryUrl,
  };
  return { dependencies, files, manifest };
};

export const loadRegistry = async (
  packageName: string,
  selection: InstallationSelection
) => {
  const checkout = await mkdtemp(path.join(tmpdir(), "nawet-registry-"));

  try {
    await execa("git", ["init", "--quiet"], { cwd: checkout });
    await execa(
      "git",
      [
        "fetch",
        "--quiet",
        "--depth=1",
        "--no-tags",
        registryUrl,
        "refs/heads/main",
      ],
      { cwd: checkout }
    );
    await execa("git", ["checkout", "--quiet", "--detach", "FETCH_HEAD"], {
      cwd: checkout,
    });

    const { stdout: commit } = await execa("git", ["rev-parse", "HEAD"], {
      cwd: checkout,
    });
    return await collectRegistry(checkout, packageName, selection, commit);
  } finally {
    await rm(checkout, { force: true, recursive: true });
  }
};

export const validateRegistryFiles = async (
  target: string,
  files: Map<string, string>,
  previous?: RegistryManifest
): Promise<void> => {
  const conflicts = await Promise.all(
    [...files].map(async ([file, content]) => {
      const existing = await readIfPresent(destinationFor(target, file));
      return existing !== undefined &&
        existing !== content &&
        fileHash(existing) !== previous?.files[file]
        ? file
        : undefined;
    })
  );
  const modified = conflicts.filter(Boolean);
  if (modified.length > 0) {
    throw new Error(
      `Local Nawet files have changes. Merge these files before refreshing: ${modified.join(", ")}.`
    );
  }
};

export const writeRegistry = async (
  target: string,
  files: Map<string, string>,
  manifest: RegistryManifest
): Promise<void> => {
  const root = path.join(target, sourceDirectory);
  await Promise.all(
    [...files].map(async ([file, content]) => {
      const destination = destinationFor(target, file);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, content);
    })
  );
  await writeFile(
    path.join(root, configName),
    `${JSON.stringify(manifest, null, 2)}\n`
  );
};
