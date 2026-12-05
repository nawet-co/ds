import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { collectRegistry, skillFile, writeRegistry } from "../core/registry.ts";
import { runDoctor } from "./doctor.ts";

test("doctor checks a styling-only app without framework dependencies and detects a missing skill", async () => {
  const target = await mkdtemp(path.join(tmpdir(), "nawet-doctor-"));
  try {
    const source = await collectRegistry(
      path.resolve(import.meta.dirname, "../../../.."),
      "@nawet/ds-core",
      { mode: "styles" },
      "local-test"
    );
    await writeRegistry(target, source.files, source.manifest);
    await writeFile(
      path.join(target, "package.json"),
      JSON.stringify({ name: "plain-app" })
    );
    const tailwind = path.join(target, "node_modules/tailwindcss");
    await mkdir(tailwind, { recursive: true });
    await writeFile(
      path.join(tailwind, "package.json"),
      JSON.stringify({ name: "tailwindcss", version: "4.0.0" })
    );
    await writeFile(
      path.join(target, "src/index.css"),
      '@import "tailwindcss";\n@import "./nawet/styles.css";\n'
    );
    assert.equal(await runDoctor({ cwd: target, yes: true }), 0);
    await rm(path.join(target, skillFile));
    assert.equal(await runDoctor({ cwd: target, yes: true }), 1);
  } finally {
    await rm(target, { force: true, recursive: true });
  }
});
