// Capture the real dashboard. The subtitle strip is the only overlay.
import { chromium } from "playwright";
import { serve } from "../preview.mjs";
import { mkdir } from "node:fs/promises";
await mkdir("evidence", { recursive: true });
const server = serve();
const browser = await chromium.launch();
const size = { width: 1440, height: 1000 };
const context = await browser.newContext({
  viewport: size,
  recordVideo: { dir: "recordings", size },
});
const page = await context.newPage();
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const caption = async (text, ms = 4000) => {
  await page.evaluate((t) => {
    const tag =
      document.getElementById("demo-caption") || document.createElement("div");
    tag.id = "demo-caption";
    tag.style.cssText =
      "position:fixed;bottom:0;left:0;right:0;z-index:500;background:#0e2134;color:white;text-align:center;font:560 23px/1.5 Inter,sans-serif;padding:20px;border-top:3px solid #88f0ce";
    tag.textContent = t;
    document.body.appendChild(tag);
  }, text);
  await page.waitForTimeout(ms);
};
try {
  await page.goto("http://127.0.0.1:4173");
  await click("Reset");
  await page.getByText("Baseline ready").waitFor();
  await caption(
    "Relay   /   Rehearse a checkout incident with TensorPass AI Connect.",
  );
  await click("Inject failure");
  await caption(
    "At 14:32, checkout v2.8.4 goes live. In the last ten minutes, 328 requests fail.",
  );
  await page.getByRole("button", { name: /P95 latency/ }).click();
  await caption("The latest p95 jumps to 691 ms. Is the release responsible?");
  await click("Run investigation");
  await page.getByText("Review plan", { exact: true }).waitFor();
  await caption(
    "Four read-only MCP calls connect the symptoms to a payment deadline change.",
    4800,
  );
  await click("Activity log");
  await caption(
    "Each tool call appears in the session log. The guided check needs no AI account.",
  );
  await click("Incident lab");
  await caption(
    "The deadline fell from 900 ms to 180 ms. Relay proposes the previous release.",
  );
  await click("Review plan");
  await page.waitForTimeout(3100);
  await click("Cancel");
  await caption(
    "Cancel keeps the incident active. No MCP tool can approve a change.",
  );
  await click("Review plan");
  await page.waitForTimeout(1600);
  await click("Approve simulation");
  await page.getByText("Recovery verified").waitFor();
  await caption(
    "After approval, Relay checks ten simulated minutes. Zero requests failed.",
    4600,
  );
  await page.getByLabel("Scenario").selectOption("traffic");
  await click("Run investigation");
  await page.getByText("Review plan", { exact: true }).waitFor();
  await caption(
    "A second drill has no new release. Traffic doubled, so the plan adds capacity.",
    5000,
  );
  await caption(
    "Relay   /   Three simulated incidents. Four read-only tools. One human decision.",
  );
} finally {
  await context.close();
  await page.video().saveAs("evidence/relay-demo.webm");
  await browser.close();
  server.close();
}
