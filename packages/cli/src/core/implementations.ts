import type {
  Framework,
  Implementation,
  ImplementationOption,
} from "./types.ts";

const REACT_IMPLEMENTATIONS: ImplementationOption[] = [
  {
    hint: "@nawet/ds-react",
    implementation: "base-ui",
    label: "shadcn + Base UI",
  },
  {
    hint: "@nawet/ds-react-ui-sdk",
    implementation: "ui-sdk",
    label: "UI SDK",
  },
];

const SOLID_IMPLEMENTATIONS: ImplementationOption[] = [
  {
    hint: "@nawet/ds-solid-ui-sdk",
    implementation: "ui-sdk",
    label: "UI SDK",
  },
];

const EFFECT_UI_IMPLEMENTATIONS: ImplementationOption[] = [
  {
    hint: "@nawet/ds-effect-ui",
    implementation: "effect-ui-kit",
    label: "Effect UI Kit",
  },
];

const IMPLEMENTATIONS: Record<Framework, ImplementationOption[]> = {
  "effect-ui": EFFECT_UI_IMPLEMENTATIONS,
  react: REACT_IMPLEMENTATIONS,
  solid: SOLID_IMPLEMENTATIONS,
};

const PACKAGES: Record<Framework, Partial<Record<Implementation, string>>> = {
  "effect-ui": {
    "effect-ui-kit": "@nawet/ds-effect-ui",
  },
  react: {
    "base-ui": "@nawet/ds-react",
    "ui-sdk": "@nawet/ds-react-ui-sdk",
  },
  solid: {
    "ui-sdk": "@nawet/ds-solid-ui-sdk",
  },
};

// React defaults to Base UI when prompts are skipped with --yes.
const DEFAULT_IMPLEMENTATIONS: Record<Framework, Implementation> = {
  "effect-ui": "effect-ui-kit",
  react: "base-ui",
  solid: "ui-sdk",
};

const IMPLEMENTATION_LABELS: Record<Implementation, string> = {
  "base-ui": "shadcn + Base UI",
  "effect-ui-kit": "Effect UI Kit",
  "ui-sdk": "UI SDK",
};

export const implementationsFor = (
  framework: Framework
): ImplementationOption[] => IMPLEMENTATIONS[framework];

export const isImplementation = (value: string): value is Implementation =>
  value === "base-ui" || value === "ui-sdk" || value === "effect-ui-kit";

export const supportsImplementation = (
  framework: Framework,
  implementation: Implementation
): boolean => Boolean(PACKAGES[framework][implementation]);

export const defaultImplementation = (framework: Framework): Implementation =>
  DEFAULT_IMPLEMENTATIONS[framework];

export const implementationLabel = (implementation: Implementation): string =>
  IMPLEMENTATION_LABELS[implementation];

export const packageFor = (
  framework: Framework,
  implementation: Implementation
): string => {
  const packageName = PACKAGES[framework][implementation];

  if (!packageName) {
    throw new Error(
      `${framework} does not have a ${implementationLabel(implementation)} implementation.`
    );
  }

  return packageName;
};

/** UI SDK requires `@layer ui-sdk;` above the Tailwind import. */
export const requiresUiSdkLayer = (implementation: Implementation): boolean =>
  implementation === "ui-sdk";
