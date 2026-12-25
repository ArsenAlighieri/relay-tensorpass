# Relay · Incident Lab

Investigate a checkout failure using [TensorPass AI Connect](https://github.com/tensorpass/aiconnect). Follow a trace from a latency spike to the configuration change that caused it, review a proposed rollback, and check the next ten minutes of traffic.

[**Open the live demo**](https://relay-incident-lab-arsen.arsenalighieri.chatgpt.site/) · [Watch the browser recording](docs/relay-demo.webm) · [See the integration](src/app.jsx) · [Read the WebMCP compatibility notes](docs/webmcp.md)

![Checkout replay with 328 failed requests and a deployment marker](docs/checkout.png)

## Try a drill

No account is needed for the guided flow. Open **Run investigation**, then **Review plan** and **Approve simulation**. The two replays use the same synthetic requests. Only the simulated intervention changes. The optional **Ask AI** button uses a visitor's AI Wallet.

1. Select **Checkout timeouts**. At 14:32 the version changes from v2.8.3 to v2.8.4. Click **P95 latency**, then open a 504 trace.
2. Click **Run investigation**. The real TensorPass `McpToolSource` discovers the server and makes four read-only calls. The guided investigation is deterministic and runs without an LLM.
3. Open **Review plan** and cancel. The errors remain. Review again and choose **Approve simulation**. The client requests the recovered replay and checks that the last ten buckets contain zero errors.
4. Open **Activity log** to export a JSON record for this tab. Try **Traffic surge** to see why rollback is sometimes the wrong response.

| Reproducible fault | Evidence | Expected intervention |
| --- | --- | --- |
| Checkout timeout | Deadline drops from 900 to 180 ms, HTTP 504 | Roll back checkout |
| Inventory pool exhaustion | Connection limit drops from 64 to 12, HTTP 503 | Roll back inventory |
| Gateway surge | Traffic doubles while the release stays fixed, HTTP 429 | Scale from three replicas to six |

The checkout drill produces 328 failures in 2,113 requests over the final ten simulated minutes. The percentages and nearest-rank p95 are calculated from seeded synthetic requests. The service capacity, retry delay and failure thresholds are model inputs. No production traffic, user records, real deployment credentials or infrastructure writes are involved.

## One tool source, three entry points

- **Guided investigation** calls the [MCP endpoint](src/worker.mjs) through the TensorPass SDK. The tool results include the active drill and phase so mixed evidence is rejected.
- **Ask AI** opens the SDK's React chat using the same source. A visitor with a compatible AI Wallet can ask which trace supports a diagnosis. The browser tests open the chat without sending a prompt or authenticating a provider. Set the public `TENSORPASS_SITE_KEY` at build time for a registered domain. This demo has no site key and disables MCP endpoint announcements.
- **WebMCP** registers explicitly read-only tools when supported. The adapter unregisters them on a phase change or unmount. Its compatibility tests use fake registries.

```mermaid
flowchart LR
  UI[Guided check] --> SDK[McpToolSource]
  Chat[AI Connect chat] --> SDK
  Agent[Browser agent] --> Filter[Read-only adapter] --> SDK
  SDK --> MCP[POST /api/mcp]
  MCP --> Engine[Seeded replay]
  Human[Review in dashboard] --> Phase[Change preview phase]
  Phase --> Snapshot[GET /api/snapshot] --> Engine
```

The worker implements the discovery, list and call subset of MCP used by the app. It serves the client and API from one origin. Every replay is stateless. Approval changes a UI projection and provides a teaching interaction. Production authorization is outside this demo. The audit list lives in memory for the current page and holds up to 150 entries. A real actuator would require server-side identity and permission checks, an expiring action binding, idempotency and durable receipts.

## Reproduce

Use Node 26 and npm. Run the **Verify Relay** workflow manually in GitHub Actions, or use the commands below.

```sh
npm ci
npm run build
npm test
npx playwright install chromium --only-shell
npm run e2e
node test/demo.mjs
npm start
```

Open [the preview](http://127.0.0.1:4173). The deployment bundle is a single Worker ES module at `dist/server/index.js`. The build embeds fonts, CSS and the React client. The recording is generated from the built app by Playwright. The caption strip is added during capture.

The checks cover the three replay models, a real TensorPass MCP client against the HTTP endpoint, unknown calls and invalid arguments, WebMCP registration and cleanup, desktop and mobile investigation, cancellation, approval, trace inspection and chat rendering. Live model answers and production infrastructure are outside these checks.

## Check the public endpoint

Run `node test/public.mjs` after installing dependencies, or select **Compare the live MCP endpoint** in the [manual check](https://github.com/ArsenAlighieri/relay-tensorpass/actions/workflows/verify.yml). It verifies the exact tool inventory and 24 results through the TensorPass client across all three drills, both before and after recovery. No credentials are needed.

Related SDK work · [Test per-call idempotency and approval across a session restart](https://github.com/tensorpass/aiconnect/pull/1485). The test uses a stateful bookshop server. Relay's own endpoint is stateless.

## Attribution

Built with TensorPass AI Connect 0.1.27, React, Lucide, Inter and esbuild. Source, tests, documentation and the recording script were prepared with OpenAI GPT-6 in Codex. This is an independent application. No upstream endorsement or merged contribution is implied.
