import { serve } from "../preview.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("evidence", { recursive: true });
const server = serve();
const browser = await chromium.launch();
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width > 500 ? 990 : 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    page.setDefaultTimeout(7000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      await page.screenshot({
        path: "evidence/" + width + "-" + name + ".png",
        fullPage: true,
      });
    };
    try {
      await page.goto("http://127.0.0.1:4173");
      await page.getByRole("heading", { name: "Checkout timeouts" }).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await shot("initial");
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      for (const scenario of ["timeout", "pool", "traffic"]) {
        if (scenario !== "timeout")
          await page.getByLabel("Scenario").selectOption(scenario);
        await click("Run investigation");
        await page.getByText("Review plan", { exact: true }).waitFor();
        if (scenario === "timeout") await shot("evidence");
        await click("Review plan");
        await click("Cancel");
        await click("Review plan");
        await click("Approve simulation");
        await page.getByText("Recovery verified").waitFor();
        await page.getByText("Failed requests", { exact: true }).waitFor();
        if (scenario === "timeout") {
          await page.getByText("328 → 0", {exact: true}).waitFor();
          await page.getByText(/same 2,113 requests/).waitFor();
        }
        if (scenario === "timeout") await shot("recovered");
      }
      await click("Reset");
      await click("Inject failure");
      await page.locator(".table button").first().click();
      await click("Close");
      await click("Activity log");
      assert.equal(
        await page.getByText("Approved recovery", { exact: true }).count(),
        3,
      );
      await click("Incident lab");
      await click("Ask AI");
      await page.locator(".assistant textarea").first().waitFor();
      await shot("wallet");
      await page.keyboard.press("Escape");
      assert.deepEqual(errors, []);
      console.log(
        "Passed all three incident, cancellation, approval and assistant flows at " +
          width,
      );
    } catch (e) {
      await shot("failed");
      console.log(await page.locator("body").innerText());
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
