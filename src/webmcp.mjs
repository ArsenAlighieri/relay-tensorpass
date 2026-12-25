// Opt in only explicitly read-only tools. This is an application adapter, not an SDK patch.
export async function registerReadOnly(source, host = globalThis) {
  const registry = [
    host.toolManager,
    host.document?.modelContext,
    host.navigator?.modelContext,
  ].find((x) => typeof x?.registerTool === "function");
  if (!registry) return { count: 0, close() {} };
  const modern = registry === host.toolManager;
  const lifecycle = new AbortController();
  const registered = [];
  function close() {
    if (lifecycle.signal.aborted) return;
    lifecycle.abort();
    if (!modern)
      for (const name of registered) {
        try {
          registry.unregisterTool?.(name);
        } catch {
          /* already removed by signal */
        }
      }
  }
  try {
    for (const tool of await source.listTools()) {
      if (tool.annotations?.readOnlyHint !== true) continue;
      const { name, description, inputSchema } = tool;
      const execute = async (args = {}) => {
        lifecycle.signal.throwIfAborted();
        const value = await source.callTool(name, args, {
          signal: lifecycle.signal,
        });
        if (typeof value === "string" && value.startsWith("Tool error: "))
          throw Error(value);
        if (modern)
          return typeof value === "string" ? JSON.parse(value) : value;
        return {
          content:
            typeof value === "string" ? [{ type: "text", text: value }] : value,
        };
      };
      const properties = {
        description,
        inputSchema,
        annotations: { readOnlyHint: true },
      };
      await registry.registerTool(
        modern
          ? { name, execute, naturalLanguageProperties: properties }
          : { name, execute, ...properties },
        { signal: lifecycle.signal },
      );
      registered.push(name);
    }
    return { count: registered.length, close };
  } catch (e) {
    close();
    throw e;
  }
}
