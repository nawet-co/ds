import { cancel, isCancel, select } from "@clack/prompts";

import { describeDetection, frameworkLabel } from "./detect.ts";
import {
  defaultImplementation,
  implementationLabel,
  implementationsFor,
  isImplementation,
  supportsImplementation,
} from "./implementations.ts";
import { detectPackageManager } from "./package-manager.ts";
import type {
  Framework,
  Implementation,
  InstallMode,
  PackageManager,
  WorkspaceTarget,
} from "./types.ts";
import { frameworks } from "./types.ts";

export class CancelledError extends Error {
  constructor(message = "Cancelled.") {
    super(message);
    this.name = "CancelledError";
  }
}

export const ensure = <T>(value: T | symbol): T => {
  if (isCancel(value)) {
    cancel("Cancelled.");
    throw new CancelledError();
  }

  return value as T;
};

const isFramework = (value: string): value is Framework =>
  frameworks.some((framework) => framework === value);

const isPackageManager = (value: string): value is PackageManager =>
  ["pnpm", "npm", "yarn", "bun"].includes(value);

export const chooseInstallMode = async (
  explicit: string | undefined,
  yes: boolean
): Promise<InstallMode> => {
  if (explicit) {
    if (explicit !== "styles" && explicit !== "components") {
      throw new Error(
        `Unknown install mode "${explicit}". Use styles or components.`
      );
    }
    return explicit;
  }
  if (yes) {
    return "components";
  }
  return ensure<InstallMode>(
    await select<InstallMode>({
      message: "What should Nawet DS install?",
      options: [
        {
          hint: "Apply Nawet to your own components",
          label: "Styling + agent skill",
          value: "styles",
        },
        {
          hint: "Include ready-made framework components",
          label: "Styling + agent skill + components",
          value: "components",
        },
      ],
    })
  );
};

export const chooseTarget = async (
  candidates: WorkspaceTarget[],
  yes: boolean
): Promise<WorkspaceTarget> => {
  const [first] = candidates;

  if (first && candidates.length === 1) {
    return first;
  }

  if (yes) {
    throw new Error(
      "Multiple workspaces detected. Pass -c <path> to select one."
    );
  }

  return ensure<WorkspaceTarget>(
    await select<WorkspaceTarget>({
      message: "Which workspace should receive Nawet DS?",
      options: candidates.map((candidate) => ({
        hint: candidate.detections
          .map((detection) => describeDetection(detection))
          .join(" · "),
        label: candidate.name,
        value: candidate,
      })),
    })
  );
};

export const chooseFramework = async (
  target: WorkspaceTarget,
  explicit: string | undefined,
  yes: boolean
): Promise<Framework> => {
  if (explicit) {
    if (!isFramework(explicit)) {
      throw new Error(
        `Unknown framework "${explicit}". Use react, solid, or effect-ui.`
      );
    }

    return explicit;
  }

  const [first] = target.detections;

  if (target.detections.length === 1 && first) {
    return first.framework;
  }

  if (yes) {
    throw new Error(
      "Framework detection is ambiguous. Pass --framework react, --framework solid, or --framework effect-ui."
    );
  }

  const options: {
    disabled?: boolean;
    hint: string;
    label: string;
    value: Framework;
  }[] = target.detections.map((detection) => ({
    hint: detection.evidence.join(", "),
    label: frameworkLabel(detection.framework),
    value: detection.framework,
  }));

  if (options.length === 0) {
    options.push(
      ...frameworks.map((framework) => ({
        hint: `No ${frameworkLabel(framework)} dependency found`,
        label: frameworkLabel(framework),
        value: framework,
      }))
    );
  }

  return ensure<Framework>(
    await select<Framework>({
      message: "Which framework should Nawet DS target?",
      options,
    })
  );
};

export const chooseImplementation = async (
  framework: Framework,
  explicit: string | undefined,
  yes: boolean
): Promise<Implementation> => {
  const options = implementationsFor(framework);

  // A framework with one implementation needs no prompt.
  if (options.length === 1) {
    const [only] = options;

    if (!only) {
      throw new Error(`${frameworkLabel(framework)} has no implementation.`);
    }

    if (explicit && explicit !== only.implementation) {
      throw new Error(
        `${frameworkLabel(framework)} only supports ${implementationLabel(only.implementation)}.`
      );
    }

    return only.implementation;
  }

  if (explicit) {
    if (!isImplementation(explicit)) {
      throw new Error(
        `Unknown implementation "${explicit}". Use base-ui, ui-sdk, or effect-ui-kit.`
      );
    }

    if (!supportsImplementation(framework, explicit)) {
      throw new Error(
        `${frameworkLabel(framework)} does not support ${implementationLabel(explicit)}.`
      );
    }

    return explicit;
  }

  if (yes) {
    return defaultImplementation(framework);
  }

  return ensure<Implementation>(
    await select<Implementation>({
      message: `Which implementation should ${frameworkLabel(framework)} use?`,
      options: options.map((option) => ({
        hint: option.hint,
        label: option.label,
        value: option.implementation,
      })),
    })
  );
};

export const choosePackageManager = async (
  target: WorkspaceTarget,
  explicit: string | undefined,
  yes: boolean
): Promise<PackageManager> => {
  if (explicit) {
    if (!isPackageManager(explicit)) {
      throw new Error(
        `Unknown package manager "${explicit}". Use pnpm, npm, yarn, or bun.`
      );
    }

    return explicit;
  }

  const detected = await detectPackageManager(target.dir);

  if (detected) {
    return detected;
  }

  if (yes) {
    throw new Error(
      "Could not detect a package manager. Pass --package-manager <manager>."
    );
  }

  return ensure<PackageManager>(
    await select<PackageManager>({
      message: "Which package manager should install the packages?",
      options: ["pnpm", "npm", "yarn", "bun"].map((manager) => ({
        label: manager,
        value: manager as PackageManager,
      })),
    })
  );
};
