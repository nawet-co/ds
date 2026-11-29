import { coerce, gte, minVersion, satisfies } from "semver";

import { allDependencies } from "./package-json.ts";
import type { Framework, FrameworkDetection, PackageJson } from "./types.ts";
import { frameworks } from "./types.ts";

const REACT_DEPENDENCIES = [
  "react",
  "react-dom",
  "next",
  "@remix-run/react",
  "@tanstack/react-router",
  "@tanstack/react-start",
  "@astrojs/react",
  "vite-plugin-react",
  "@vitejs/plugin-react",
] as const;

const SOLID_DEPENDENCIES = [
  "solid-js",
  "@solidjs/web",
  "@solidjs/start",
  "@solidjs/router",
  "vite-plugin-solid",
  "@solidjs/vite-plugin",
] as const;

const META_FRAMEWORKS: { dependency: string; name: string }[] = [
  { dependency: "next", name: "Next.js" },
  { dependency: "astro", name: "Astro" },
  { dependency: "@remix-run/react", name: "Remix" },
  { dependency: "@tanstack/react-start", name: "TanStack Start" },
  { dependency: "@solidjs/start", name: "SolidStart" },
  { dependency: "expo", name: "Expo" },
];

const frameworkDependencies: Record<Framework, readonly string[]> = {
  "effect-ui": ["@effect/ui"],
  react: REACT_DEPENDENCIES,
  solid: SOLID_DEPENDENCIES,
};

export const frameworkRuntimes = {
  "effect-ui": { label: "Effect UI", minimum: "4.1.6", name: "effect" },
  react: { label: "React", minimum: "19.0.0", name: "react" },
  solid: { label: "Solid", minimum: "2.0.0", name: "solid-js" },
} as const;

export const normalizeVersion = (range?: string): string | undefined => {
  if (!range) {
    return undefined;
  }

  if (range.includes(":") && !range.startsWith("npm:")) {
    return undefined;
  }

  const parsed =
    minVersion(range) ??
    coerce(range) ??
    (range.startsWith("npm:") ? coerce(range.slice("npm:".length)) : null);

  return parsed?.version;
};

export const detectFrameworks = (
  packageJson: PackageJson
): FrameworkDetection[] => {
  const dependencies = allDependencies(packageJson);
  const detections: FrameworkDetection[] = [];

  for (const framework of frameworks) {
    const evidence = frameworkDependencies[framework].filter(
      (name) => dependencies[name] !== undefined
    );

    if (evidence.length === 0) {
      continue;
    }

    const versionSource = dependencies[frameworkRuntimes[framework].name];
    const metaFramework = META_FRAMEWORKS.find(
      ({ dependency }) => dependencies[dependency] !== undefined
    )?.name;

    detections.push({
      evidence,
      framework,
      metaFramework,
      version: normalizeVersion(versionSource),
    });
  }

  return detections;
};

export const isFrameworkSupported = (
  framework: Framework,
  version?: string
): boolean => {
  if (!version) {
    return true;
  }

  const { minimum } = frameworkRuntimes[framework];

  return framework === "effect-ui"
    ? satisfies(version, `^${minimum}`)
    : gte(version, minimum);
};

export const frameworkLabel = (framework: Framework): string =>
  frameworkRuntimes[framework].label;

export const describeDetection = (detection: FrameworkDetection): string => {
  const version = detection.version ? ` ${detection.version}` : "";
  const runtime =
    detection.framework === "effect-ui" && version
      ? ` · Effect${version}`
      : version;
  const meta = detection.metaFramework ? ` · ${detection.metaFramework}` : "";
  return `${frameworkLabel(detection.framework)}${runtime}${meta}`;
};
