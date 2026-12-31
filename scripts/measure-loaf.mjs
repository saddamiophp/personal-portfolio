// Ad-hoc LoAF probe: node scripts/measure-loaf.mjs [url]
// Prints long animation frames during load vs. during a full-page scroll.
import { chromium } from "@playwright/test";

const url = process.argv[2] ?? "http://localhost:3111/";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.addInitScript(() => {
  window.__loaf = [];
  new PerformanceObserver((l) =>
    l.getEntries().forEach((e) =>
      window.__loaf.push({
        t: Math.round(e.startTime),
        d: Math.round(e.duration),
        scripts: e.scripts.map(
          (s) =>
            `${s.invoker}:${s.sourceURL.split("/").pop()}:${Math.round(s.duration)}`,
        ),
      }),
    ),
  ).observe({ type: "long-animation-frame", buffered: true });
});
await page.goto(url);
await page.waitForTimeout(2500);
const load = await page.evaluate(() => window.__loaf.splice(0));
const h = await page.evaluate(() => document.documentElement.scrollHeight);
for (let y = 0; y < h; y += 400) {
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(40);
}
await page.waitForTimeout(500);
const scroll = await page.evaluate(() => window.__loaf.splice(0));
console.log("load:", JSON.stringify(load));
console.log("scroll:", JSON.stringify(scroll));
await browser.close();
