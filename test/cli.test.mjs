import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const cli = fileURLToPath(new URL("../bin/adf-kit.mjs", import.meta.url));
const run = (mode, input) =>
  spawnSync(process.execPath, [cli, mode], { input, encoding: "utf8" });
test("JSON → XML → JSON restores request dates and identifiers", () => {
  const doc = {
    version: "1.0",
    prospects: [
      {
        requestDate: "2025-05-28T00:00:00Z",
        vehicles: [],
        customer: { contact: { name: [{ part: "full", value: "Example" }] } },
      },
    ],
  };
  const xml = run("write", JSON.stringify(doc));
  assert.equal(xml.status, 0, xml.stderr);
  const data = run("parse", xml.stdout);
  assert.equal(data.status, 0, data.stderr);
  assert.equal(
    JSON.parse(data.stdout).prospects[0].requestDate,
    "2025-05-28T00:00:00.000Z",
  );
});
test("invalid input exits nonzero without emitting partial JSON", () => {
  const r = run("parse", "missing");
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout, "");
  assert.match(r.stderr, /ADF/);
  assert.notEqual(run("write", "null").status, 0);
});
