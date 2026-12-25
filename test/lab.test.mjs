import test from "node:test";
import assert from "node:assert/strict";
import { sample, drills } from "../src/lab.mjs";
import { registerReadOnly } from "../src/webmcp.mjs";
import { serve } from "../preview.mjs";
import { McpToolSource } from "@tensorpass/aiconnect";
for (const id of Object.keys(drills))
  test(id + " windows, trace evidence and recovery", () => {
    const active = sample(id, "active"),
      recovered = sample(id, "recovered");
    assert(active.metrics.errors > 0);
    assert.equal(active.failures[0].status, active.drill.status);
    assert.equal(recovered.metrics.errors, 0);
    assert.equal(recovered.proposal, null);
    assert.deepEqual(
      active.minutes.slice(0, 50),
      recovered.minutes.slice(0, 50),
    );
    assert.equal(sample(id, "healthy").metrics.errors, 0);
    assert.equal(
      active.metrics.errors,
      active.minutes.slice(-10).reduce((s, m) => s + m.errors, 0),
    );
  });
for (const id of Object.keys(drills)) {
  test(id + " recovery replays the same load across seeds", () => {
    for (const seed of [0, 1, 41, 1024]) {
      const active = sample(id, "active", seed);
      const recovered = sample(id, "recovered", seed);
      assert.deepEqual(active.minutes.map(m => m.requests), recovered.minutes.map(m => m.requests));
      assert.equal(active.metrics.requests, recovered.metrics.requests);
      assert.equal(recovered.metrics.errors, 0);
      assert.equal(recovered.release.minute, 50);
      if (id !== "traffic") assert.equal(recovered.release.from, active.release.to);
      else assert.equal(recovered.release.to, "6");
    }
  });
}
test("TensorPass MCP client discovers tools and reads server evidence", async (t) => {
  const server = serve(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once("listening", resolve));
  const url =
    "http://127.0.0.1:" +
    server.address().port +
    "/api/mcp?drill=pool&phase=active";
  const source = new McpToolSource(url, "relay", { announce: false });
  const tools = await source.listTools();
  assert.equal(tools.length, 4);
  for (const tool of tools) {
    assert.equal(tool.annotations.readOnlyHint, true);
    const data = JSON.parse(await source.callTool(tool.name, {}));
    assert.equal(data.scenario, "pool");
  }
  for (const params of [
    { name: "approve" },
    { name: "read_metrics", arguments: { revision: 5 } },
    { name: "__proto__" },
  ]) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        method: "tools/call",
        id: 1,
        params,
      }),
    });
    assert.equal((await response.json()).error.code, -32602);
  }
});
for (const api of ["toolManager", "document", "navigator", "unsupported"])
  test("WebMCP lifecycle " + api, async () => {
    let tool, signal;
    const registry = {
      registerTool(t, opts) {
        tool = t;
        signal = opts.signal;
      },
    };
    const host =
      api === "toolManager"
        ? { toolManager: registry }
        : api === "unsupported"
          ? {}
          : { [api]: { modelContext: registry } };
    const source = {
      listTools: async () => [
        { name: "x", annotations: { readOnlyHint: true } },
        { name: "write" },
      ],
      callTool: async () => '{"ok":true}',
    };
    const binding = await registerReadOnly(source, host);
    if (api === "unsupported") return assert.equal(binding.count, 0);
    assert.equal(binding.count, 1);
    assert.equal(tool.name, "x");
    const value = await tool.execute({});
    assert(
      api === "toolManager" ? value.ok : value.content[0].text.includes("true"),
    );
    source.callTool = async () => "Tool error: failure";
    await assert.rejects(() => tool.execute({}), /failure/);
    binding.close();
    binding.close();
    assert(signal.aborted);
    await assert.rejects(() => tool.execute({}));
  });
test("failed registration rolls back earlier tools", async () => {
  let signal;
  const tool = (name) => ({ name, annotations: { readOnlyHint: true } });
  await assert.rejects(() =>
    registerReadOnly(
      { listTools: async () => [tool("a"), tool("b")] },
      {
        toolManager: {
          registerTool(t, o) {
            if (t.name === "b") throw Error("duplicate");
            signal = o.signal;
          },
        },
      },
    ),
  );
  assert(signal.aborted);
});
