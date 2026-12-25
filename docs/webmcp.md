# Browser tool registration across two WebMCP API shapes

Relay exercises the boundary described by [AI Connect #322](https://github.com/tensorpass/aiconnect/issues/322) in an independent app. It does not claim or implement the upstream issue.

The [WebMCP draft](https://webmachinelearning.github.io/webmcp/) describes registration via window.toolManager. [The issue](https://github.com/tensorpass/aiconnect/issues/322) describes document.modelContext with navigator.modelContext as a fallback. Testing for the method matters because the presence of a read interface does not guarantee that the object can register a tool.

| Registry | Registration | Result |
| --- | --- | --- |
| window.toolManager | await registerTool, nested naturalLanguageProperties | Relay JSON object |
| document.modelContext | flat properties when registerTool exists | MCP content blocks |
| navigator.modelContext | fallback when the first two cannot register | MCP content blocks |
| none | do not enumerate or register | guided investigation still works |

The [adapter](../src/webmcp.mjs) accepts only explicitly read-only definitions. Its contract is intentionally narrow. The Relay server returns JSON strings, so the modern result conversion assumes JSON. A general SDK adapter must also decide how to represent arbitrary text, images, failures, tool-name collisions and stale registrations. A single abort signal tears down a batch when registration fails partway through. The [tests](../test/lab.test.mjs) verify partial rollback and rejected calls with fake registries.

For the upstream roadmap, maintainers should settle the target API before a contribution changes their public interface. A public contribution would also need the repository's issue claim and peer reviews. Relay does not expose a write tool or alter the SDK's approval policy.

## Browser check on the public deployment

On 25 December 2026 the ChatGPT in-app browser discovered all four tools. Calling them through the browser returned 328 failures, the 900 ms to 180 ms change, trace r59-196 (HTTP 504), and a proposal to restore v2.8.3. The approval dialog remained a page control. After approval the browser exposed four fresh registrations and returned v2.8.3, zero errors and a null proposal. This check did not involve a model account.
