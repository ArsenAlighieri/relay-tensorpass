// Opt-in check against the published, read-only sandbox. No credentials or wallet.
import { strict as assert } from "node:assert";
import { McpToolSource } from "@tensorpass/aiconnect";
import { drills, descriptions, sample, resultFor } from "../src/lab.mjs";

const origin = "https://relay-incident-lab-arsen.arsenalighieri.chatgpt.site";
const home = await fetch(origin, { redirect: "error" });
assert.equal(home.status, 200);
assert.match(await home.text(), /Relay · Incident Lab/);
for (const id of Object.keys(drills)) {
  for (const phase of ["active", "recovered"]) {
    const source = new McpToolSource(
      origin + "/api/mcp?drill=" + id + "&phase=" + phase,
      "relay-smoke",
      { announce: false },
    );
    const tools = await source.listTools();
    assert.deepEqual(
      tools.map((tool) => tool.name).sort(),
      Object.keys(descriptions).sort(),
    );
    const expected = sample(id, phase);
    for (const { name, annotations } of tools) {
      assert.equal(annotations?.readOnlyHint, true);
      const answer = JSON.parse(await source.callTool(name, {}));
      assert.deepEqual(answer, resultFor(expected, name));
    }
    const { errors, requests, p95 } = expected.metrics;
    console.log(id, phase, { errors, requests, p95 });
  }
}
console.log("Verified 24 live tool results through TensorPass AI Connect.");
