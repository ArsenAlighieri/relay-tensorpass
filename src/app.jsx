import React, { useEffect, useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { AiConnect, McpToolSource } from "@tensorpass/aiconnect";
import { AiConnectProvider, AiChatInline } from "@tensorpass/aiconnect-react";
import {
  Activity,
  History,
  Bot,
  CircleCheck,
  Check,
  ChevronDown,
  X,
  ShieldCheck,
  Search,
  RotateCcw,
  Server,
  Download,
  Layers,
  GitBranch,
  AudioLines,
  Play,
  CircleHelp,
  ArrowUpRight,
  Braces,
  FlaskConical,
} from "lucide-react";

import "@tensorpass/aiconnect-react/styles.css";
import "./style.css";
import { drills } from "./lab.mjs";
import { registerReadOnly } from "./webmcp.mjs";

const fmt = (n) => n.toLocaleString("en-US");
const stamp = (n) => "14:" + String(n).padStart(2, "0");
const keys = Object.keys(drills);
const labels = {
  read_metrics: "Read metrics",
  inspect_release: "Inspect release",
  sample_traces: "Sample traces",
  propose_recovery: "Preview recovery",
};
let client;
function Assistant({ source }) {
  client ??= new AiConnect(RELAY_SITE_KEY ? { siteKey: RELAY_SITE_KEY } : {});
  return (
    <div className="assistant">
      {!RELAY_SITE_KEY && (
        <p>
          Use AI Wallet for live answers. Free answers and TensorPass sign-in
          need a site key. The guided investigation works without an account.
        </p>
      )}
      <AiConnectProvider client={client} locale="en">
        <AiChatInline
          tools={source}
          title="Ask Relay"
          intro="Explore this simulated incident"
          credit={true}
          system="You are an incident responder for Relay. This is synthetic sandbox telemetry. Always inspect current metrics, release and traces before drawing conclusions. Cite trace IDs. Ask propose_recovery for a preview. Only the human can approve in the dashboard. Never claim that you executed changes."
          suggestions={[
            "What caused the errors?",
            "Which trace supports that?",
            "How should I recover?",
          ]}
        />
      </AiConnectProvider>
    </div>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modalbody">
        <div className="row">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Chart({ s }) {
  const [metric, choose] = useState("rate"),
    [cursor, setCursor] = useState(null);
  const series = s.minutes.map((row) => row[metric]);
  const unit = metric === "rate" ? "%" : metric === "p95" ? " ms" : "";
  const max = Math.max(
    metric === "rate" ? 25 : metric === "p95" ? 400 : 300,
    Math.ceil(Math.max(...series) / (metric === "rate" ? 5 : 100)) *
      (metric === "rate" ? 5 : 100),
  );
  const x = (n) => (n / 59) * 100,
    y = (n) => 100 - (n / max) * 100;
  const path = series
    .map((v, i) => (i ? "L" : "M") + x(i) + " " + y(v))
    .join(" ");
  const items = [
    ["rate", "Error rate", s.metrics.rate + "%", "10 min"],
    ["p95", "P95 latency", s.metrics.p95 + " ms", "1 min"],
    ["requests", "Requests", fmt(s.metrics.requests), "10 min"],
  ];
  return (
    <section className={"card metrics " + s.phase}>
      <div className="row">
        <h2>
          <Activity />
          Service health
        </h2>
        <span className="muted tiny">60 min replay · UTC</span>
      </div>
      <div className="stats">
        {items.map(([key, name, v, hint]) => (
          <button
            key={key}
            onClick={() => choose(key)}
            aria-pressed={key === metric}
          >
            <span>{name}</span>
            <strong>{v}</strong>
            <small>{hint}</small>
          </button>
        ))}
      </div>
      <div
        className={"plot " + (metric === "requests" ? "blue" : "")}
        tabIndex={0}
        role="slider"
        aria-label="Inspect replay minute"
        aria-valuemin={0}
        aria-valuemax={59}
        aria-valuenow={cursor ?? 59}
        aria-valuetext={stamp(cursor ?? 59) + " " + series[cursor ?? 59] + unit}
        onKeyDown={(e) => {
          if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            setCursor(
              Math.min(
                59,
                Math.max(0, (cursor ?? 59) + (e.key === "ArrowRight" ? 1 : -1)),
              ),
            );
          }
        }}
        onBlur={() => setCursor(null)}
        onPointerLeave={() => setCursor(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setCursor(
            Math.min(
              59,
              Math.max(0, Math.round(((e.clientX - r.left) / r.width) * 59)),
            ),
          );
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ top: i * 25 + "%" }}>
            <span>
              {+((max * (4 - i)) / 4).toFixed(1)}
              {unit}
            </span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".24" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
            </linearGradient>
          </defs>
          <path d={path + " L100 100 L0 100 Z"} fill="url(#area)" />
          <path
            d={path}
            fill="none"
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
        {[0, 15, 30, 45, 59].map((i) => (
          <span key={i} className="tick" style={{ left: x(i) + "%" }}>
            {stamp(i)}
          </span>
        ))}
        {s.phase !== "healthy" && (
          <div className="marker" style={{ left: x(32) + "%" }}>
            <span>{s.id === "traffic" ? "2× load" : "v2.8.4"}</span>
          </div>
        )}
        {s.phase === "recovered" && (
          <div className="marker restore" style={{ left: x(50) + "%" }}>
            <span>Restored</span>
          </div>
        )}
        {cursor !== null && (
          <div className="hair" style={{ left: x(cursor) + "%" }}>
            <b
              style={{
                transform: cursor > 36 ? "translateX(-105%)" : "translateX(5%)",
              }}
            >
              {stamp(cursor)} · {series[cursor]}
              {unit}
            </b>
            <i style={{ top: y(series[cursor]) + "%" }} />
          </div>
        )}
      </div>
    </section>
  );
}
function Evidence({ s, open }) {
  return (
    <section className="card trace">
      <div className="row inset">
        <h2>
          <Braces />
          Request traces
        </h2>
        <span className="muted tiny">Latest sample</span>
      </div>
      <div className="table">
        {s.logs.slice(0, 5).map((t) => (
          <button key={t.trace} onClick={() => open(t)}>
            <span className={"code c" + t.status}>{t.status}</span>
            <span>{t.reason}</span>
            <code>{t.trace}</code>
            <span>{t.ms} ms</span>
            <ArrowUpRight />
          </button>
        ))}
      </div>
    </section>
  );
}
function Ledger({ events }) {
  const exportLog = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(events, null, 2)], { type: "application/json" }),
    );
    link.download = "relay-audit.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  };
  return (
    <section className="card ledger">
      <div className="row">
        <h2>
          <History />
          Session history
        </h2>
        <button disabled={!events.length} onClick={exportLog}>
          <Download />
          Export JSON
        </button>
      </div>
      <p>Actions in this browser tab. Times use your local clock.</p>
      {events.map((e, i) => (
        <div className="entry" key={i}>
          <code>{new Date(e.time).toLocaleTimeString("en-GB")}</code>
          <b>{e.action}</b>
          <span>{e.detail}</span>
        </div>
      ))}
    </section>
  );
}
function App() {
  const [s, set] = useState(null),
    [events, log] = useState([]),
    [busy, lock] = useState(false),
    [err, fail] = useState(""),
    [result, report] = useState(null);
  const [modal, show] = useState(null),
    [tab, go] = useState("lab"),
    [support, web] = useState("Detecting browser");
  function record(action, detail) {
    log((old) =>
      [{ time: new Date().toISOString(), action, detail }, ...old].slice(
        0,
        150,
      ),
    );
  }
  const source = useMemo(() => {
    if (!s) return null;
    const mcp = new McpToolSource(
      "/api/mcp?drill=" + s.id + "&phase=" + s.phase,
      "relay",
      { announce: false },
    );
    return {
      listTools: (opts) => mcp.listTools(opts),
      callTool: async (name, args, options) => {
        try {
          const value = await mcp.callTool(name, args, options);
          if (typeof value !== "string" || value.startsWith("Tool error: "))
            throw Error("Invalid response from " + name);
          record(labels[name] || name, s.drill.name + " · MCP");
          return value;
        } catch (e) {
          record("Tool failed", name);
          throw e;
        }
      },
    };
  }, [s]);
  useEffect(() => {
    if (!source) return;
    let gone = false,
      dispose;
    registerReadOnly(source)
      .then((binding) => {
        if (gone) return binding.close();
        dispose = binding.close;
        web(
          binding.count
            ? binding.count + " WebMCP tools"
            : "WebMCP unavailable",
        );
      })
      .catch(() => web("WebMCP registration failed"));
    return () => {
      gone = true;
      dispose?.();
    };
  }, [source]);
  async function load(id, phase, action) {
    lock(true);
    fail("");
    show(null);
    try {
      const r = await fetch("/api/snapshot?drill=" + id + "&phase=" + phase);
      if (!r.ok) throw Error("Cannot load the replay. Try again.");
      const next = await r.json();
      if (next.id !== id || next.phase !== phase) throw Error("Unexpected replay. Try again.");
      if (phase === "recovered") {
        const sameLoad = s?.id === id && s.phase === "active" &&
          next.minutes.length === s.minutes.length &&
          next.minutes.every((m, i) => m.requests === s.minutes[i].requests);
        if (!sameLoad || next.metrics.errors !== 0)
          throw Error("Verification failed. Inspect the incident again.");
        next.before = s.metrics;
      }
      record(action, next.drill.name + " · " + next.release.revision);
      set(next);
      report(null);
    } catch (e) {
      fail(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    load("timeout", "active", "Opened replay");
  }, []);
  async function investigate() {
    lock(true);
    fail("");
    report(null);
    try {
      const tools = await source.listTools();
      const items = await Promise.all(
        Object.keys(labels).map(async (name) => {
          if (
            !tools.some((t) => t.name === name && t.annotations?.readOnlyHint)
          )
            throw Error("Expected read-only tool missing.");
          const value = JSON.parse(await source.callTool(name, {}));
          if (value.scenario !== s.id || value.phase !== s.phase)
            throw Error("Evidence changed. Run again.");
          return value;
        }),
      );
      const [metrics, release, traces, plan] = items;
      if (!plan.proposal || !traces.failures.length || !metrics.errors)
        throw Error("No active failure confirmed.");
      report({ metrics, release, traces, plan });
    } catch (e) {
      fail("Investigation stopped. " + e.message);
    } finally {
      lock(false);
    }
  }
  const close = () => {
    if (modal === "approve") record("Cancelled recovery", s.drill.name);
    show(null);
  };
  const active = s?.phase === "active";
  const restored = s?.phase === "recovered";
  const plan = result?.plan.proposal;
  return (
    <>
      <header>
        <div className="bar wrap">
          <div className="brand">
            <svg viewBox="0 0 34 34" width="34" height="34" fill="none">
              <path
                d="M3 17 12 5h10l-9 12h9L12 30H3l10-13zM23 17l8-12M17 30l9-12"
                stroke="currentColor"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </svg>
            Relay
          </div>
          <nav>
            <button aria-pressed={tab === "lab"} onClick={() => go("lab")}>
              <Activity />
              Incident lab
            </button>
            <button aria-pressed={tab === "log"} onClick={() => go("log")}>
              <History />
              Activity log
            </button>
          </nav>
          <button
            className="ask"
            disabled={!s || busy}
            onClick={() => show("chat")}
          >
            <Bot />
            Ask AI
          </button>
        </div>
      </header>
      <main className="wrap">
        {err && (
          <div role="alert">
            {err}{" "}
            {!s && (
              <button onClick={() => load("timeout", "active", "Retried")}>
                Retry
              </button>
            )}
          </div>
        )}
        {!s && !err && <p>Loading replay…</p>}
        {tab === "log" ? (
          <Ledger events={events} />
        ) : (
          s && (
            <>
              <div className="heading row">
                <div>
                  <div className="eyebrow">
                    <FlaskConical />
                    Sandbox <i /> INC–0{41 + keys.indexOf(s.id)}
                  </div>
                  <div className="title">
                    <h1>{s.drill.name}</h1>
                    <span className={"badge " + (active ? "warn" : "ok")}>
                      {active
                        ? "Investigating"
                        : restored
                          ? "Resolved"
                          : "Healthy"}
                    </span>
                  </div>
                </div>
                <div className="controls">
                  <label>
                    <Layers />
                    <select
                      aria-label="Scenario"
                      disabled={busy}
                      value={s.id}
                      onChange={(e) =>
                        load(e.target.value, "active", "Changed scenario")
                      }
                    >
                      {keys.map((k) => (
                        <option key={k} value={k}>
                          {drills[k].name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </label>
                  <button
                    disabled={busy}
                    onClick={() => load(s.id, "healthy", "Reset to baseline")}
                  >
                    <RotateCcw />
                    Reset
                  </button>
                </div>
              </div>
              <div className="layout">
                <div className="left">
                  <Chart s={s} />
                </div>
                <div className="right">
                  <section className="card guide">
                    <div className="row">
                      <h2>
                        <AudioLines />
                        Investigation
                      </h2>
                      <button
                        className="icon"
                        aria-label="About the integration"
                        onClick={() => show("about")}
                      >
                        <CircleHelp />
                      </button>
                    </div>
                    <div className="service">
                      <span>
                        <Server />
                        {s.drill.service}
                      </span>
                      <code>{s.release.revision}</code>
                    </div>
                    {active ? (
                      <>
                        <div className="steps">
                          <Step
                            title="Anomaly detected"
                            done
                            text={
                              fmt(s.metrics.errors) +
                              " of " +
                              fmt(s.metrics.requests) +
                              " requests failed in the last 10 minutes."
                            }
                          />
                          <Step
                            title="Check the evidence"
                            done={!!result}
                            current={!result}
                            text={
                              result
                                ? (s.id === "traffic"
                                    ? "Traffic doubled with no new release."
                                    : result.release.change +
                                      " changed from " +
                                      result.release.from +
                                      " to " +
                                      result.release.to +
                                      ".") +
                                  " Trace " +
                                  result.traces.failures[0].trace +
                                  " returned HTTP " +
                                  result.traces.failures[0].status +
                                  "."
                                : "Compare the release, traces and service metrics using four read-only MCP tools."
                            }
                          />
                          <Step
                            title={plan ? plan.action : "Review recovery"}
                            current={!!result}
                            text={
                              plan
                                ? "Target " +
                                  plan.target +
                                  ". Human approval required."
                                : "You decide whether to apply the suggested change."
                            }
                          />
                        </div>
                        <button
                          disabled={busy}
                          className="primary full"
                          onClick={plan ? () => show("approve") : investigate}
                        >
                          {plan ? <ShieldCheck /> : <Search />}
                          {busy
                            ? "Working…"
                            : plan
                              ? "Review plan"
                              : "Run investigation"}
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="success">
                          <CircleCheck />
                          <h3>
                            {restored ? "Recovery verified" : "Baseline ready"}
                          </h3>
                          <p>
                            {restored
                              ? "Replayed the same " + fmt(s.metrics.requests) +
                                " requests over the final ten minutes."
                              : "Start the failure at 14:32 to compare it with normal traffic."}
                          </p>
                          {restored && <div className="comparison">
                            <div><span>Failed requests</span><b>{s.before.errors} → {s.metrics.errors}</b></div>
                            <div><span>Latest p95</span><b>{s.before.p95} → {s.metrics.p95} ms</b></div>
                          </div>}
                        </div>
                        <button
                          className="primary full"
                          disabled={busy}
                          onClick={() =>
                            load(s.id, "active", "Injected incident")
                          }
                        >
                          <Play />
                          {restored ? "Replay incident" : "Inject failure"}
                        </button>
                      </>
                    )}
                    <button className="toolLink" onClick={() => show("about")}>
                      TensorPass AI Connect <span>·</span> MCP
                    </button>
                  </section>
                  <section className="card changes">
                    <h2>
                      <GitBranch />
                      Timeline
                    </h2>
                    <p>
                      <code>14:00</code>Baseline captured
                    </p>
                    {s.phase !== "healthy" && (
                      <p>
                        <code>14:32</code>
                        {s.id === "traffic"
                          ? "Traffic doubles"
                          : "v2.8.4 deployed"}
                      </p>
                    )}
                    {restored && (
                      <p>
                        <code>14:50</code>
                        {s.drill.target} verified
                      </p>
                    )}
                  </section>
                </div>
                <Evidence s={s} open={show} />
              </div>
              <footer>
                Simulated telemetry · No production access{" "}
                <span>{support}</span>
              </footer>
            </>
          )
        )}
      </main>
      {modal === "approve" && plan && (
        <Modal title="Review recovery" close={close}>
          <p>{plan.reason}. This will only change your replay.</p>
          <div className="summary">
            <b>{plan.action}</b>
            <p>
              Target <code>{plan.target}</code>
            </p>
            <p>Verify zero failed requests from 14:50 to 14:59 UTC.</p>
          </div>
          <div className="actions">
            <button onClick={close}>Cancel</button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                record("Approved recovery", plan.action + " · " + plan.target);
                load(s.id, "recovered", "Verified recovery");
              }}
            >
              <ShieldCheck />
              Approve simulation
            </button>
          </div>
        </Modal>
      )}
      {modal === "chat" && (
        <Modal title="TensorPass AI Connect" close={close}>
          <Assistant source={source} />
        </Modal>
      )}
      {modal === "about" && (
        <Modal title="How Relay investigates" close={close}>
          <p>
            The guided check calls TensorPass McpToolSource against a replay
            server. It runs without a language model. Ask AI connects a wallet
            to the same evidence.
          </p>
          {Object.entries(labels).map(([k, v]) => (
            <p className="pair" key={k}>
              <code>{k}</code>
              {v}
            </p>
          ))}
          <p>
            {support}. Browser agents can only read this sandbox. Approval stays
            in this tab.
          </p>
          <p><a href="https://github.com/ArsenAlighieri/relay-tensorpass" target="_blank" rel="noopener noreferrer">View source and tests on GitHub</a></p>
        </Modal>
      )}
      {modal?.trace && (
        <Modal title={"Trace " + modal.trace} close={close}>
          <p>{modal.reason}</p>
          <pre>{JSON.stringify(modal, null, 2)}</pre>
        </Modal>
      )}
    </>
  );
}
function Step({ title, text, done, current }) {
  return (
    <div className={"step " + (done ? "done" : current ? "current" : "")}>
      <span>{done ? <Check /> : null}</span>
      <div>
        <b>{title}</b>
        <p>{text}</p>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
