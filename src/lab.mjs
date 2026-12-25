// One synthetic request per observation. Every chart and tool reads this same trace.
export const drills = {
  timeout: {
    name: "Checkout timeouts",
    service: "checkout",
    change: "Payment deadline",
    before: "900 ms",
    after: "180 ms",
    status: 504,
    reason: "Payment deadline exceeded",
    fix: "Roll back checkout",
    target: "v2.8.3",
  },
  pool: {
    name: "Pool exhaustion",
    service: "inventory",
    change: "Connection limit",
    before: "64",
    after: "12",
    status: 503,
    reason: "No available database connection",
    fix: "Roll back inventory",
    target: "v2.8.3",
  },
  traffic: {
    name: "Traffic surge",
    service: "gateway",
    change: "Replica count",
    before: "3",
    after: "3",
    status: 429,
    reason: "Admission limit reached",
    fix: "Scale gateway",
    target: "6 replicas",
  },
};
export function sample(id, phase, seed = 41) {
  const drill = drills[id];
  if (
    !Object.hasOwn(drills, id) ||
    !["active", "healthy", "recovered"].includes(phase)
  )
    throw Error("Unknown drill");
  let n = seed;
  const random = () => (n = (1664525 * n + 1013904223) >>> 0) / 4294967296;
  const minutes = [],
    traces = [];
  for (let m = 0; m < 60; m++) {
    const incident = phase !== "healthy" && m >= 32;
    const restored = phase === "recovered" && m >= 50;
    const degraded = incident && !restored;
    const count =
      Math.floor(212 + 25 * Math.sin(m / 5) + 32 * random()) *
      (id === "traffic" && incident ? 2 : 1);
    const times = [];
    let errors = 0;
    for (let i = 0; i < count; i++) {
      const payment = 45 + 161 * random();
      const connections = Math.floor(4 + 11 * random());
      const load = Math.floor(random() * count);
      // Draw the same retry delay for a request even if the recovery prevents it.
      // Otherwise the random stream shifts and the replay compares different loads.
      const wouldFail =
        id === "timeout"
          ? payment > 180
          : id === "pool"
            ? connections > 12
            : load >= 3 * 122;
      const failed = degraded ? wouldFail :
        id === "timeout" ? payment > 900 :
        id === "pool" ? connections > 64 : load >= (restored ? 6 : 3) * 122;
      const base = 26 + random() * 32;
      const service = id === "timeout"
        ? Math.min(payment, degraded ? 180 : 900)
        : 85 * random();
      const retry = incident && wouldFail ? 430 + 170 * random() + 95 * Math.sin(m / 2) : 0;
      const duration = Math.round(base + service + (failed ? retry : 0));
      times.push(duration);
      if (failed) errors++;
      if (failed || i === count - 1)
        traces.push({
          minute: m,
          trace: "r" + m + "-" + i,
          status: failed ? drill.status : 200,
          ms: duration,
          reason: failed ? drill.reason : "Request completed",
          service: drill.service,
        });
    }
    times.sort((a, b) => a - b);
    minutes.push({
      minute: m,
      requests: count,
      errors,
      p95: times[Math.ceil(count * 0.95) - 1],
      rate: +((100 * errors) / count).toFixed(1),
    });
  }
  const last = minutes.slice(-10);
  const sum = (key) => last.reduce((total, row) => total + row[key], 0);
  const metrics = {
    window: "last 10 simulated minutes",
    requests: sum("requests"),
    errors: sum("errors"),
    rate: +((100 * sum("errors")) / sum("requests")).toFixed(1),
    p95: minutes.at(-1).p95,
  };
  const revision = id === "traffic" || phase !== "active" ? "v2.8.3" : "v2.8.4";
  const release = {
    service: drill.service,
    revision,
    minute: phase === "healthy" ? null : phase === "recovered" ? 50 : 32,
    change: phase === "healthy" ? "Baseline" : id === "traffic" && phase === "active" ? "Inbound traffic doubled" : drill.change,
    from: id === "traffic" && phase === "active" ? "1×" : phase === "recovered" ? drill.after : drill.before,
    to: id === "traffic" && phase === "active" ? "2×" :
      phase === "healthy"
        ? drill.before
        : phase === "recovered"
          ? id === "traffic"
            ? "6"
            : drill.before
          : drill.after,
  };
  const proposal = metrics.errors
    ? {
        action: drill.fix,
        target: drill.target,
        from: revision,
        reason: drill.reason,
      }
    : null;
  return {
    id,
    phase,
    drill,
    minutes,
    metrics,
    release,
    proposal,
    logs: traces.slice(-10).reverse(),
    failures: traces.filter((t) => t.status !== 200).slice(-5).reverse(),
  };
}
export const descriptions = {
  read_metrics:
    "Read the last ten simulated minutes and latest p95 in milliseconds.",
  inspect_release:
    "Inspect the running revision and configuration or traffic change.",
  sample_traces:
    "Read recent simulated requests and example failures with trace IDs.",
  propose_recovery:
    "Preview a recovery plan. Only a person in the Relay interface may apply it.",
};
export function resultFor(s, name) {
  const data = {
    read_metrics: s.metrics,
    inspect_release: s.release,
    sample_traces: { recent: s.logs.slice(0, 3), failures: s.failures },
    propose_recovery: { proposal: s.proposal },
  };
  if (!Object.hasOwn(data, name)) throw Error("Unknown tool");
  return { sandbox: true, scenario: s.id, phase: s.phase, ...data[name] };
}
