import { access, readFile, realpath } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { intro, log, note, outro } from "@clack/prompts";
import pc from "picocolors";
import { gte } from "semver";

import {
  findCssEntry,
  hasStylesImport,
  hasUiSdkLayer,
  uiSdkLayerPrecedesTailwind,
} from "../core/css.ts";
import {
  describeDetection,
  frameworkLabel,
  frameworkRuntimes,
  isFrameworkSupported,
} from "../core/detect.ts";
import {
  implementationLabel,
  packageFor,
  requiresUiSdkLayer,
} from "../core/implementations.ts";
import {
  chooseFramework,
  chooseImplementation,
  chooseTarget,
} from "../core/prompts.ts";
import {
  readRegistryManifest,
  readRegistryManifestAt,
  relativeImport,
  skillFile,
  sourceDirectory,
} from "../core/registry.ts";
import { resolveTarget } from "../core/workspaces.ts";

export interface DoctorCommandOptions {
  cwd: string;
  framework?: string;
  implementation?: string;
  target?: string;
  yes?: boolean;
}

type CheckLevel = "error" | "success" | "warn";

interface Check {
  level: CheckLevel;
  message: string;
}

const installedVersion = async (
  targetDir: string,
  packageName: string
): Promise<string | undefined> => {
  try {
    const require = createRequire(path.join(targetDir, "package.json"));
    const packageJsonPath = require.resolve(`${packageName}/package.json`);
    const packageJson = JSON.parse(
      await readFile(packageJsonPath, "utf-8")
    ) as { version?: string };

    return packageJson.version;
  } catch {
    return undefined;
  }
};

const reactCopies = async (targetDir: string): Promise<string[]> => {
  const copies = new Set<string>();

  try {
    const require = createRequire(path.join(targetDir, "package.json"));
    copies.add(await realpath(require.resolve("react/package.json")));
  } catch {
    // React is checked separately.
  }

  try {
    copies.add(
      await realpath(
        path.join(
          targetDir,
          "node_modules/@nawet/ds-react/node_modules/react/package.json"
        )
      )
    );
  } catch {
    // The common case: the package correctly uses the consumer's React.
  }

  return [...copies];
};

const add = (checks: Check[], level: CheckLevel, message: string): void => {
  checks.push({ level, message });
};

const installedSourceDirectory = (
  targetDir: string,
  packageName: string
): string | undefined => {
  try {
    const require = createRequire(path.join(targetDir, "package.json"));
    return path.dirname(require.resolve(`${packageName}/registry.json`));
  } catch {
    return undefined;
  }
};

const checkCopiedStyles = async (
  directory: string,
  checks: Check[]
): Promise<void> => {
  try {
    await Promise.all([
      access(path.join(directory, "styles.css")),
      access(path.join(directory, "core/styles/globals.css")),
    ]);
  } catch {
    add(checks, "error", "Copied styles are missing. Run nawet-ds init.");
  }
};

const checkStylesInstallation = async (targetDir: string): Promise<number> => {
  const checks: Check[] = [];
  await checkCopiedStyles(path.join(targetDir, sourceDirectory), checks);
  try {
    await access(path.join(targetDir, skillFile));
    add(checks, "success", "Nawet agent skill is installed.");
  } catch {
    add(checks, "error", "Nawet agent skill is missing. Run nawet-ds init.");
  }
  const tailwind = await installedVersion(targetDir, "tailwindcss");
  add(
    checks,
    tailwind && gte(tailwind, "4.0.0") ? "success" : "error",
    tailwind
      ? `tailwindcss ${tailwind}${gte(tailwind, "4.0.0") ? "" : " is not v4."}`
      : "Could not resolve tailwindcss."
  );
  const cssEntry = await findCssEntry(targetDir);
  if (cssEntry) {
    const styles = relativeImport(
      path.dirname(cssEntry),
      path.join(targetDir, sourceDirectory)
    );
    const connected = hasStylesImport(
      await readFile(cssEntry, "utf-8"),
      styles
    );
    add(
      checks,
      connected ? "success" : "error",
      connected
        ? `Styles imported in ${cssEntry}.`
        : `Add @import "${styles}/styles.css" to ${cssEntry}.`
    );
  } else {
    add(checks, "warn", "Could not find a Tailwind CSS entrypoint.");
  }
  for (const check of checks) {
    log[check.level](check.message);
  }
  const errors = checks.filter((check) => check.level === "error").length;
  outro(
    errors > 0
      ? pc.red("Nawet DS needs attention.")
      : pc.green("Nawet styling looks healthy.")
  );
  return errors > 0 ? 1 : 0;
};

// The command intentionally keeps all user-facing checks in one readable flow.
// eslint-disable-next-line complexity
export const runDoctor = async (
  options: DoctorCommandOptions
): Promise<number> => {
  intro(pc.bold("Nawet DS doctor"));

  const resolved = await resolveTarget({
    cwd: options.cwd,
    target: options.target,
  });

  if (resolved.candidates.length === 0) {
    log.error(
      "No workspace found. Run this inside an app package or pass -c <path>."
    );
    return 1;
  }

  const target = await chooseTarget(resolved.candidates, Boolean(options.yes));
  const local = await readRegistryManifest(target.dir);
  if (local?.mode === "styles") {
    if (options.framework || options.implementation) {
      throw new Error(
        "This is a styling-only installation; framework and implementation checks do not apply."
      );
    }
    return await checkStylesInstallation(target.dir);
  }
  const framework = await chooseFramework(
    target,
    options.framework,
    Boolean(options.yes)
  );
  const implementation = await chooseImplementation(
    framework,
    options.implementation ?? local?.implementation,
    Boolean(options.yes)
  );
  const packageName = packageFor(framework, implementation);
  const checks: Check[] = [];
  const localPackageSource = installedSourceDirectory(target.dir, "ds");
  const installedPackageName = localPackageSource ? "ds" : packageName;
  const installedSource =
    localPackageSource ?? installedSourceDirectory(target.dir, packageName);
  const copiedFrom = installedSource ?? path.join(target.dir, sourceDirectory);
  const copied = installedSource
    ? await readRegistryManifestAt(installedSource)
    : local;
  if (copied) {
    await checkCopiedStyles(copiedFrom, checks);
    const matches =
      copied.framework === framework &&
      copied.implementation === implementation;
    add(
      checks,
      matches ? "success" : "error",
      matches
        ? `Copied source at ${copied.commit}`
        : "The selected implementation differs from the copied source."
    );
  } else {
    const versions = await Promise.all(
      [packageName, "@nawet/ds-core"].map(async (name) => ({
        name,
        version: await installedVersion(target.dir, name),
      }))
    );
    for (const { name, version } of versions) {
      add(
        checks,
        version ? "success" : "error",
        version
          ? `${name} ${version}`
          : `${name} is not installed. Run nawet-ds init.`
      );
    }
  }

  const detection = target.detections.find(
    (candidate) => candidate.framework === framework
  );

  if (detection) {
    const runtimeName = frameworkRuntimes[framework].name;
    const installedRuntime = await installedVersion(target.dir, runtimeName);
    const runtimeVersion = installedRuntime ?? detection.version;

    if (framework === "effect-ui" && !installedRuntime) {
      add(checks, "error", "Could not resolve effect.");
    } else if (isFrameworkSupported(framework, runtimeVersion)) {
      add(
        checks,
        "success",
        `${runtimeName} ${runtimeVersion ?? "version unknown"} is supported`
      );
    } else {
      add(checks, "error", `${runtimeName} ${runtimeVersion} is unsupported.`);
    }
  } else {
    add(
      checks,
      "warn",
      `Could not verify ${frameworkLabel(framework)} from package.json.`
    );
  }

  if (framework === "effect-ui") {
    const uiVersion = await installedVersion(target.dir, "@effect/ui");
    if (uiVersion) {
      add(checks, "success", `@effect/ui ${uiVersion}`);
    } else {
      add(checks, "error", "@effect/ui is not installed.");
    }
  }

  const tailwind = await installedVersion(target.dir, "tailwindcss");
  if (tailwind && gte(tailwind, "4.0.0")) {
    add(checks, "success", `tailwindcss ${tailwind}`);
  } else if (tailwind) {
    add(checks, "error", `tailwindcss ${tailwind} is not v4.`);
  } else {
    add(checks, "warn", "Could not resolve tailwindcss.");
  }

  if (framework === "react") {
    const copies = await reactCopies(target.dir);
    if (copies.length > 1) {
      add(
        checks,
        "error",
        "Multiple React copies detected. React must resolve from the consumer app."
      );
    } else if (copies.length === 1) {
      add(checks, "success", "Single React instance.");
    }
  }

  const cssEntry = await findCssEntry(target.dir);
  if (cssEntry) {
    const content = await readFile(cssEntry, "utf-8");
    const styles =
      local && !installedSource
        ? relativeImport(path.dirname(cssEntry), copiedFrom)
        : installedPackageName;
    if (hasStylesImport(content, styles)) {
      add(checks, "success", `Styles imported in ${cssEntry}.`);
    } else {
      add(
        checks,
        "error",
        `Add @import "${styles}/styles.css" to ${cssEntry}.`
      );
    }

    if (requiresUiSdkLayer(implementation)) {
      if (hasUiSdkLayer(content)) {
        if (uiSdkLayerPrecedesTailwind(content)) {
          add(checks, "success", "UI SDK cascade layer is declared first.");
        } else {
          add(
            checks,
            "error",
            `Move @layer ui-sdk; above @import "tailwindcss" in ${cssEntry}.`
          );
        }
      } else {
        add(
          checks,
          "error",
          `Add @layer ui-sdk; to the top of ${cssEntry} for UI SDK.`
        );
      }
    }
  } else {
    add(checks, "warn", "Could not find a Tailwind CSS entrypoint.");
  }

  for (const check of checks) {
    const message = `${pc.dim(check.message)}`;

    if (check.level === "success") {
      log.success(message);
    } else if (check.level === "warn") {
      log.warn(message);
    } else {
      log.error(message);
    }
  }

  const errors = checks.filter((check) => check.level === "error").length;

  note(
    [
      `Target       ${target.name}`,
      `Framework    ${describeDetection({ evidence: [], framework })}`,
      `Behavior     ${implementationLabel(implementation)}`,
      `Detections   ${target.detections.map(describeDetection).join(", ") || "none"}`,
      `Errors       ${errors}`,
    ].join("\n"),
    "Result"
  );

  if (errors > 0) {
    outro(pc.red("Nawet DS needs attention."));
    return 1;
  }

  outro(pc.green("Nawet DS looks healthy."));
  return 0;
};
