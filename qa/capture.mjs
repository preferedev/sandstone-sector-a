import { chromium } from "playwright";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
const cases = [
  "01_long_vanguard",
  "02_platform_carbine",
  "03_optical_scope",
  "04_avatar_closeup",
  "05_smoke_plume",
  "06_menu_hud",
  "07_inspect_gloves",
];
const output = process.env.QA_DIR || "qa";
await mkdir(output, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 4180 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROME,
  args: [
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--use-gl=angle",
    "--use-angle=gl",
    "--disable-gpu-vsync",
    "--disable-frame-rate-limit",
    "--ozone-platform=x11",
  ],
});
const issues = new Set();
try {
  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  });
  page.on("console", (msg) => {
    if (msg.type() === "error" || /WebGL.*(error|warning)/i.test(msg.text())) {
      issues.add(msg.text());
      console.error(msg.text());
    } else if (msg.type() === "warning") console.warn(msg.text().slice(0, 190));
  });
  page.on("pageerror", (e) => {
    issues.add(e.message);
    console.error(e);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) issues.add(r.status() + " " + r.url());
  });
  const ids = process.argv.slice(2).map(Number);
  for (const i of ids.length ? ids : [1, 2, 3, 4, 5, 6, 7]) {
    await page.goto(url + "?capture=" + i);
    await page.waitForSelector("body[data-ready]", {
      state: "attached",
      timeout: 60000,
    });
    await page.evaluate(() => document.fonts.ready);
    const perf = await page.evaluate(
      async (frames) => {
        const gl = document.querySelector("canvas").getContext("webgl2");
        const info = gl.getExtension("WEBGL_debug_renderer_info");
        const gpu = info
          ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
          : "unknown";
        const frame = () => new Promise(requestAnimationFrame);
        for (let n = 0; n < 15; n++) await frame();
        const pixels = new Uint8Array(4);
        const sync = () =>
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        sync();
        const start = performance.now();
        let last = start;
        const times = [];
        for (let n = 0; n < frames; n++) {
          await frame();
          // Drain the GPU queue so uncapped Chromium cannot count queued frames.
          sync();
          const now = performance.now();
          times.push(now - last);
          last = now;
        }
        times.sort((a, b) => a - b);
        return {
          gpu,
          fps: Math.round((10000 * frames) / (last - start)) / 10,
          p99Ms: +times[Math.ceil(frames * 0.99) - 1].toFixed(1),
          overBudget: times.filter((ms) => ms > 1000 / 60).length,
        };
      },
      Number(process.env.FRAMES || 300),
    );
    console.log(cases[i - 1], perf);
    if (perf.fps < 60) issues.add(cases[i - 1] + " below 60 FPS");
    await page.screenshot({
      path: output + "/" + cases[i - 1] + ".png",
      timeout: 30000,
    });
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
if (issues.size) throw Error([...issues].join("\n"));
