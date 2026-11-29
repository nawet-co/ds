import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { sourceDirectory, validateRegistryFiles } from "./registry.ts";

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
