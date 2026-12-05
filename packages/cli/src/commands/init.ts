import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { confirm, intro, log, note, outro, spinner } from "@clack/prompts";
import pc from "picocolors";

import { addStylesImport, findCssEntry } from "../core/css.ts";
import { frameworkLabel, isFrameworkSupported } from "../core/detect.ts";
import {
  implementationLabel,
  packageFor,
  requiresUiSdkLayer,
} from "../core/implementations.ts";
import { installPackages } from "../core/install.ts";
import { allDependencies } from "../core/package-json.ts";
import { addCommand, packageManagerLabel } from "../core/package-manager.ts";
import {
  chooseFramework,
  chooseImplementation,
  chooseInstallMode,
  choosePackageManager,
  chooseTarget,
  ensure,
} from "../core/prompts.ts";
import {
  loadRegistry,
  readRegistryManifest,
  relativeImport,
  sourceDirectory,
  validateRegistryFiles,
  writeRegistry,
} from "../core/registry.ts";
import type {
  Framework,
  InstallationSelection,
  WorkspaceTarget,
} from "../core/types.ts";
import { resolveTarget } from "../core/workspaces.ts";

export interface InitCommandOptions {
  cwd: string;
  css?: boolean;
  dryRun?: boolean;
  framework?: string;
  implementation?: string;
  install?: boolean;
  mode?: string;
  packageManager?: string;
  target?: string;
  yes?: boolean;
}

const minimumRuntime: Record<Framework, string> = {
  "effect-ui": "Effect ^4.1.6",
  react: "React 19+",
  solid: "Solid 2.0+",
};

const validateTarget = (
  target: WorkspaceTarget,
  framework: Framework
): void => {
  const detection = target.detections.find(
    (candidate) => candidate.framework === framework
  );

  if (target.detections.length > 0 && !detection) {
    throw new Error(
      `${target.name} does not look like a ${frameworkLabel(framework)} project.`
    );
  }

  if (detection && !isFrameworkSupported(framework, detection.version)) {
    const runtime =
      framework === "effect-ui" ? "Effect" : frameworkLabel(framework);
    throw new Error(
      `${runtime} ${detection.version} is unsupported. Nawet DS requires ${minimumRuntime[framework]}.`
    );
  }
};

const missingDependencies = (
  dependencies: Record<string, string | undefined>,
  installed: Record<string, string>
): string[] =>
  Object.entries(dependencies)
    .filter(
      ([name, range]) =>
        range &&
        !name.startsWith("@nawet/") &&
        (!installed[name] ||
          (range.startsWith("https://pkg.pr.new/") &&
            installed[name] !== range))
    )
    .map(([name, range]) => `${name}@${range}`);

const connectStyles = async (
  targetDir: string,
  packageName: string,
  selection: InstallationSelection,
  cssEntry?: string
): Promise<void> => {
  if (cssEntry) {
    const styleDirectory = relativeImport(
      path.dirname(cssEntry),
      path.join(targetDir, sourceDirectory)
    );
    const content = await readFile(cssEntry, "utf-8");
    const withoutLegacy = content
      .replace(`@import "${packageName}/styles.css";`, "")
      .replace(`@import '${packageName}/styles.css';`, "");
    const next = addStylesImport(withoutLegacy, {
      packageName: styleDirectory,
      selection,
    });
    if (next !== content) {
      await writeFile(cssEntry, next, "utf-8");
    }
    log.success(`Styles imported in ${cssEntry}.`);
  } else {
    log.warn("Could not find a Tailwind CSS entrypoint.");
    note(
      [
        ...(selection.mode !== "styles" &&
        requiresUiSdkLayer(selection.implementation)
          ? ["@layer ui-sdk;", ""]
          : []),
        "Follow your app’s stylesheet setup and import src/nawet/styles.css.",
      ].join("\n"),
      "Connect the copied stylesheet"
    );
  }
};

const chooseInstallation = async (
  target: WorkspaceTarget,
  options: InitCommandOptions,
  previous?: InstallationSelection
): Promise<{ selection: InstallationSelection; packageName: string }> => {
  const mode = await chooseInstallMode(
    options.mode ?? (previous ? (previous.mode ?? "components") : undefined),
    Boolean(options.yes)
  );
  if (mode === "styles" && (options.framework || options.implementation)) {
    throw new Error(
      "--framework and --implementation apply only to --mode components."
    );
  }
  let selection: InstallationSelection = { mode: "styles" };
  let packageName = "@nawet/ds-core";
  if (mode === "components") {
    const framework = await chooseFramework(
      target,
      options.framework,
      Boolean(options.yes)
    );
    validateTarget(target, framework);
    const implementation = await chooseImplementation(
      framework,
      options.implementation ?? previous?.implementation,
      Boolean(options.yes)
    );
    selection = { framework, implementation, mode };
    packageName = packageFor(framework, implementation);
  }
  if (
    previous &&
    ((previous.mode ?? "components") !== mode ||
      previous.framework !== selection.framework ||
      previous.implementation !== selection.implementation)
  ) {
    throw new Error(
      "This workspace already has a different Nawet DS mode or implementation in src/nawet. Use a fresh destination or migrate the existing installation first."
    );
  }

  return { packageName, selection };
};

export const runInit = async (options: InitCommandOptions): Promise<number> => {
  intro(pc.bold("Nawet DS"));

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
  const previous = await readRegistryManifest(target.dir);
  const { selection, packageName } = await chooseInstallation(
    target,
    options,
    previous
  );
  const mode = selection.mode ?? "components";

  const manager = await choosePackageManager(
    target,
    options.packageManager,
    Boolean(options.yes)
  );
  const source = await loadRegistry(packageName, selection);
  await validateRegistryFiles(target.dir, source.files, previous);
  const installed = allDependencies(target.packageJson);
  const packages = missingDependencies(source.dependencies, installed);
  const cssEntry = await findCssEntry(target.dir);

  if (!options.yes) {
    const proceed = ensure(
      await confirm({
        initialValue: true,
        message: `Copy Nawet DS from ${source.manifest.commit.slice(0, 12)} into ${target.name}?`,
      })
    );

    if (!proceed) {
      log.info("Installation cancelled.");
      return 0;
    }
  }

  note(
    [
      `Target       ${target.name}`,
      `Mode         ${mode === "styles" ? "Styling + agent skill" : "Styling + agent skill + components"}`,
      ...(selection.mode === "styles"
        ? []
        : [
            `Framework    ${frameworkLabel(selection.framework)}`,
            `Behavior     ${implementationLabel(selection.implementation)}`,
          ]),
      "Agent skill  .agents/skills/nawet-design/SKILL.md",
      `Manager      ${packageManagerLabel(manager)}`,
      `Source       ${source.manifest.repository} @ ${source.manifest.commit}`,
      `Destination  ${sourceDirectory}`,
      `Dependencies ${packages.join(", ") || "already declared"}`,
      `CSS          ${cssEntry ? path.relative(target.dir, cssEntry) : "not detected"}`,
    ].join("\n"),
    "Install plan"
  );

  if (options.dryRun) {
    outro(pc.dim("Dry run complete. Nothing was written."));
    return 0;
  }

  if (packages.length > 0 && options.install === false) {
    const { args, command } = addCommand(manager, packages);
    log.info(`Skipped install. Run ${command} ${args.join(" ")} manually.`);
  } else if (packages.length > 0) {
    const s = spinner();
    s.start("Installing packages");
    try {
      await installPackages(manager, packages, { cwd: target.dir });
      s.stop("Packages installed.");
    } catch (error) {
      s.stop(pc.red("Installation failed."));
      throw error;
    }
  }

  await writeRegistry(target.dir, source.files, source.manifest);
  log.success(`Copied Nawet DS into ${sourceDirectory}.`);

  if (options.css !== false) {
    await connectStyles(target.dir, packageName, selection, cssEntry);
  }

  outro(pc.green("Nawet DS is ready."));

  return 0;
};
