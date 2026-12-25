import { sample, descriptions, resultFor } from "./lab.mjs";
import { assets } from "relay:assets";

const tools = Object.entries(descriptions).map(([name, description]) => ({
  name,
  description,
  annotations: { readOnlyHint: true, openWorldHint: false },
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
}));
const serverInfo = { name: "relay-lab", version: "0.1.0" };
const capabilities = { tools: {} };
const headers = {
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};
const json = (data, status = 200) => Response.json(data, { status, headers });
export async function route(req) {
  const url = new URL(req.url);
  const path = url.pathname;
  if (Object.hasOwn(assets, path)) {
    const [type, body] = assets[path];
    return new Response(body, {
      headers: { ...headers, "content-type": type },
    });
  }
  const id = url.searchParams.get("drill") || "timeout";
  const phase = url.searchParams.get("phase") || "active";
  if (path === "/api/snapshot") {
    try {
      return json(sample(id, phase));
    } catch {
      return json({ error: "Invalid scenario" }, 400);
    }
  }
  if (path !== "/api/mcp") return new Response("Not found", { status: 404 });
  if (req.method !== "POST")
    return new Response(null, { status: 405, headers: { allow: "POST" } });
  if (req.headers.get("origin") && req.headers.get("origin") !== url.origin)
    return new Response(null, { status: 403 });
  if (!req.headers.get("content-type")?.includes("application/json"))
    return new Response(null, { status: 415 });
  const reader = req.body?.getReader();
  let size = 0,
    raw = "";
  const decoder = new TextDecoder();
  if (reader)
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > 16384) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      raw += decoder.decode(value, { stream: true });
    }
  let msg;
  const send = (fields) =>
    json({ jsonrpc: "2.0", id: msg?.id ?? null, ...fields });
  const error = (code, message) => send({ error: { code, message } });
  try {
    msg = JSON.parse(raw + decoder.decode());
  } catch {
    return error(-32700, "Parse error");
  }
  if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string")
    return error(-32600, "Invalid request");
  if (msg.id === undefined) return new Response(null, { status: 202 });
  const ok = (result) =>
    send({ result: { resultType: "complete", ...result } });
  switch (msg.method) {
    case "server/discover":
      return ok({
        ttlMs: 0,
        cacheScope: "private",
        serverInfo,
        capabilities,
        supportedVersions: ["2026-07-28"],
      });
    case "initialize":
      return ok({ serverInfo, capabilities, protocolVersion: "2025-11-25" });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools, ttlMs: 0, cacheScope: "private" });
    case "tools/call": {
      const { name, arguments: args = {} } = msg.params || {};
      if (
        typeof name !== "string" ||
        !Object.hasOwn(descriptions, name) ||
        !args ||
        typeof args !== "object" ||
        Array.isArray(args) ||
        Object.keys(args).length
      )
        return error(-32602, "Unknown tool or invalid arguments");
      try {
        return ok({
          content: [
            {
              type: "text",
              text: JSON.stringify(resultFor(sample(id, phase), name)),
            },
          ],
        });
      } catch {
        return error(-32602, "Invalid scenario");
      }
    }
    default:
      return error(-32601, "Method not found");
  }
}
export default { fetch: route };
