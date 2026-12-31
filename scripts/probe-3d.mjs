import { chromium } from "@playwright/test";
const b = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errs = [];
p.on(
  "console",
  (m) =>
    m.type() === "error" &&
    !m.location().url.includes("_vercel") &&
    errs.push(m.text()),
);
await p.addInitScript(() => {
  window.__raf = 0;
  for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) {
    for (const fn of ["drawArrays", "drawElements"]) {
      const o = C.prototype[fn];
      C.prototype[fn] = function (...a) {
        window.__raf++;
        return o.apply(this, a);
      };
    }
  }
});
await p.goto("http://localhost:3111/");
await p.waitForTimeout(5000);
console.log(
  "canvas:",
  await p.locator("canvas").count(),
  "mem/cores:",
  await p.evaluate(() => [
    navigator.deviceMemory,
    navigator.hardwareConcurrency,
  ]),
);
const rate = async () => {
  const a = await p.evaluate(() => window.__raf);
  await p.waitForTimeout(1000);
  return (await p.evaluate(() => window.__raf)) - a;
};
console.log("draw calls/s on hero:", await rate());
await p.evaluate(() =>
  window.scrollTo(0, document.documentElement.scrollHeight),
);
await p.waitForTimeout(1500);
console.log("draw calls/s scrolled away:", await rate());
console.log("errors:", JSON.stringify(errs));
await b.close();
