import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { execa } from "execa";
import { glob } from "tinyglobby";

import type { FrameworkSelection, PackageJson } from "./types.ts";

export const registryUrl = "https://github.com/nawet-co/ds.git";
export const sourceDirectory = "src/nawet";
const configName = "registry.json";
const coreImport =
  /(?<quote>["'])@nawet\/ds-core(?<subpath>\/[\w./-]+)?\k<quote>/gu;

interface RegistryManifest extends FrameworkSelection {
  commit: string;
  files: Record<string, string>;
  repository: string;
}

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
  const files = await glob("**/*.{ts,tsx,css}", {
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

export const loadRegistry = async (
  packageName: string,
  selection: FrameworkSelection
) => {
  const checkout = await mkdtemp(path.join(tmpdir(), "nawet-registry-"));
  const folder = packageName.slice("@nawet/ds-".length);
  const effect = selection.framework === "effect-ui";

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

    const [coreFiles, adapterFiles] = await Promise.all([
      readSource(checkout, "core", "", effect),
      readSource(checkout, folder, ".", effect),
    ]);
    const [{ stdout: commit }, core, adapter, license] = await Promise.all([
      execa("git", ["rev-parse", "HEAD"], { cwd: checkout }),
      readPackage(checkout, "core"),
      readPackage(checkout, folder),
      readFile(path.join(checkout, "LICENSE"), "utf-8"),
    ]);
    const dependencies = {
      tailwindcss: "^4.0.0",
      ...core.peerDependencies,
      ...adapter.peerDependencies,
      ...core.dependencies,
      ...adapter.dependencies,
      ...(effect
        ? { "@effect/ui": adapter.devDependencies?.["@effect/ui"] }
        : {}),
    };
    const files = new Map([
      ...coreFiles,
      ...adapterFiles,
      ["LICENSE", license],
    ]);
    const manifest = {
      ...selection,
      commit,
      files: Object.fromEntries(
        [...files].map(([file, content]) => [file, fileHash(content)])
      ),
      repository: registryUrl,
    };

    return { dependencies, files, manifest };
  } finally {
    await rm(checkout, { force: true, recursive: true });
  }
};

export const validateRegistryFiles = async (
  target: string,
  files: Map<string, string>,
  previous?: RegistryManifest
): Promise<void> => {
  const root = path.join(target, sourceDirectory);
  const conflicts = await Promise.all(
    [...files].map(async ([file, content]) => {
      const existing = await readIfPresent(path.join(root, file));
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
      const destination = path.join(root, file);
      await mkdir(path.dirname(destination), { recursive: true });
      await writeFile(destination, content);
    })
  );
  await writeFile(
    path.join(root, configName),
    `${JSON.stringify(manifest, null, 2)}\n`
  );
};
