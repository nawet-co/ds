import assert from "node:assert/strict";
import test from "node:test";

import { chooseInstallMode } from "./prompts.ts";

test("supports explicit install modes and preserves the unattended components default", async () => {
  assert.equal(await chooseInstallMode("styles", true), "styles");
  assert.equal(await chooseInstallMode("components", true), "components");
  assert.equal(await chooseInstallMode(undefined, true), "components");
  await assert.rejects(
    chooseInstallMode("unknown", true),
    /Unknown install mode/u
  );
});
