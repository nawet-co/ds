import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import {
  collectRegistry,
  readRegistryManifest,
  skillFile,
  sourceDirectory,
  validateRegistryFiles,
  writeRegistry,
} from "./registry.ts";

test("allows refreshing a pristine copy and protects locally edited files", async () => {
  const target = await mkdtemp(path.join(tmpdir(), "nawet-refresh-"));
  try {
    const root = path.join(target, sourceDirectory);
    const name = "styles.css";
    const file = path.join(root, name);
    const initial = "/* original */";
    const update = new Map([[name, "/* updated */"]]);
    const manifest = {
      commit: "previous",
      files: { [name]: createHash("sha256").update(initial).digest("hex") },
      framework: "react",
      implementation: "base-ui",
      repository: "https://github.com/nawet-co/ds.git",
    } as const;

    await mkdir(root, { recursive: true });
    await writeFile(file, initial);
    await validateRegistryFiles(target, update, manifest);

    const custom = "/* local edit */";
    await writeFile(file, custom);
    await assert.rejects(
      validateRegistryFiles(target, update, manifest),
      /styles\.css/u
    );
    assert.equal(await readFile(file, "utf-8"), custom);
  } finally {
    await rm(target, { force: true, recursive: true });
  }
});

const repositoryRoot = path.resolve(import.meta.dirname, "../../../..");

test("styles-only installs a usable core and discoverable skill without adapter dependencies", async () => {
  const source = await collectRegistry(
    repositoryRoot,
    "@nawet/ds-core",
    { mode: "styles" },
    "local-test"
  );
  assert.equal(
    source.files.get("styles.css"),
    '@import "./core/styles/globals.css";\n'
  );
  assert.ok(source.files.has("core/recipes/button.ts"));
  assert.ok(source.files.has("core/STYLING.md"));
  assert.ok(source.files.has(skillFile));
  assert.equal(
    [...source.files.keys()].some((file) => file.startsWith("components/")),
    false
  );
  for (const name of [
    "react",
    "react-dom",
    "@base-ui/react",
    "@ui-sdk/react",
    "@effect/ui",
  ]) {
    assert.equal(name in source.dependencies, false);
  }
  assert.ok(source.dependencies.tailwindcss);
  const target = await mkdtemp(path.join(tmpdir(), "nawet-styles-"));
  try {
    await writeRegistry(target, source.files, source.manifest);
    assert.equal(
      await readFile(path.join(target, skillFile), "utf-8"),
      source.files.get(skillFile)
    );
    const manifest = await readRegistryManifest(target);
    assert.equal(manifest?.mode, "styles");
    await validateRegistryFiles(target, source.files, source.manifest);
    await writeFile(path.join(target, skillFile), "Locally customized skill");
    await assert.rejects(
      validateRegistryFiles(target, source.files, source.manifest),
      /SKILL\.md/u
    );
  } finally {
    await rm(target, { force: true, recursive: true });
  }
});

test("components install shares the core and skill and rewrites adapter imports", async () => {
  const source = await collectRegistry(
    repositoryRoot,
    "@nawet/ds-react",
    {
      framework: "react",
      implementation: "base-ui",
      mode: "components",
    },
    "local-test"
  );
  assert.ok(source.files.has("components/button.tsx"));
  assert.ok(source.files.has(skillFile));
  assert.ok(source.dependencies["@base-ui/react"]);
  assert.match(
    source.files.get("styles.css") ?? "",
    /\.\/core\/styles\/globals\.css/u
  );
  assert.match(
    source.files.get("components/button.tsx") ?? "",
    /\.\.\/core\/recipes\/button/u
  );
});
