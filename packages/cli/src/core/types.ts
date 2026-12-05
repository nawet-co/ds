export const frameworks = ["react", "solid", "effect-ui"] as const;

export type Framework = (typeof frameworks)[number];

export type Implementation = "base-ui" | "ui-sdk" | "effect-ui-kit";

export interface ImplementationOption {
  hint: string;
  implementation: Implementation;
  label: string;
}

export interface FrameworkSelection {
  framework: Framework;
  implementation: Implementation;
}

export type InstallMode = "styles" | "components";

export type InstallationSelection =
  | { mode: "styles"; framework?: never; implementation?: never }
  | (FrameworkSelection & { mode?: "components" });

export type PackageManager = "pnpm" | "npm" | "yarn" | "bun";

export interface PackageJson {
  name?: string;
  version?: string;
  private?: boolean;
  packageManager?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  workspaces?: string[] | { packages?: string[] };
}

export interface WorkspaceTarget {
  dir: string;
  name: string;
  packageJson: PackageJson;
  packageJsonPath: string;
  detections: FrameworkDetection[];
}

export interface FrameworkDetection {
  framework: Framework;
  evidence: string[];
  version?: string;
  metaFramework?: string;
}

export interface ResolveTargetOptions {
  cwd: string;
  target?: string;
}
