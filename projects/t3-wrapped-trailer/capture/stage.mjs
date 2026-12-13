// Drives the demo site on a stopped clock and captures a chapter as separate layers: the sky, the
// nebula canvases (at their native pixels), the dimmer behind the words, and the content with alpha.
import { writeFile, mkdir } from "node:fs/promises";
import { chromium, serve } from "./lib.mjs";

export const VIEW = { width: 1600, height: 1038 };
export const DPR = 2;

const BASE_CSS = `
/* The video draws its own travel between chapters, so the site's swipe and the outgoing copy stay out. */
[data-wrapped-stage="leave"], [data-wrapped-backdrop="leave"], [data-wrapped-sky-layer="leave"] { display: none !important; }
[data-wrapped-stage="enter"], [data-wrapped-backdrop="enter"] > *, [data-wrapped-sky-layer="enter"] { animation: none !important; }
`;
const FLAT = `[data-wrapped-shell] { border-radius: 0 !important; }`;
const MODES = {
  page: "",
  all: FLAT,
  content: FLAT + `
    [data-wrapped-sky-layer], [data-wrapped-backdrop], [data-wrapped-scrim] { visibility: hidden !important; }
    [data-wrapped-sky]::after { display: none !important; }
    [data-wrapped-sky], [data-wrapped-shell], [data-trailer-clear] { background: transparent !important; transition: none !important; box-shadow: none !important; }
    [data-slot="dialog-backdrop"] { display: none !important; }
  `,
  sky: FLAT + `
    [data-wrapped-backdrop], [data-wrapped-scrim], [data-wrapped-stage] { visibility: hidden !important; }
    [data-wrapped-sky]::after { display: none !important; }
  `,
  scrim: FLAT + `
    [data-wrapped-sky-layer], [data-wrapped-backdrop], [data-wrapped-stage] { visibility: hidden !important; }
    [data-wrapped-sky]::after { display: none !important; }
    [data-wrapped-sky], [data-wrapped-shell], [data-trailer-clear] { background: transparent !important; transition: none !important; box-shadow: none !important; }
    [data-slot="dialog-backdrop"] { display: none !important; }
  `,
};

export async function open({ settle = 7000 } = {}) {
  const site = await serve();
  const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--hide-scrollbars", "--force-device-scale-factor=2"] });
  const context = await browser.newContext({
    viewport: VIEW, deviceScaleFactor: DPR, colorScheme: "dark", locale: "en-US",
    timezoneId: "America/Los_Angeles", acceptDownloads: true,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.clock.install({ time: new Date("2026-12-07T16:00:00-08:00") });
  await page.goto(site.url);
  await page.getByRole("button", { name: "Start Wrapped" }).waitFor();
  await page.addStyleTag({ content: BASE_CSS });
  await page.evaluate(() => {
    const s = document.createElement("style");
    s.id = "trailer-mode";
    document.head.appendChild(s);
    // Every ancestor of the stage paints nothing in the alpha passes.
    let el = document.querySelector("[data-wrapped-shell]");
    while (el && el !== document.documentElement) { el.setAttribute("data-trailer-clear", ""); el = el.parentElement; }
    document.documentElement.setAttribute("data-trailer-clear", "");
    document.body.setAttribute("data-trailer-clear", "");
    for (const b of document.querySelectorAll('[data-slot="dialog-backdrop"]')) b.setAttribute("data-trailer-clear", "");
  });
  await page.waitForTimeout(settle);
  await page.clock.pauseAt(new Date("2026-12-07T16:05:00-08:00"));
  await page.evaluate(() => {
    const starts = new WeakMap();
    window.__step = (now) => {
      let running = 0, end = 0;
      for (const a of document.getAnimations()) {
        let s = starts.get(a);
        if (s === undefined) { s = now; starts.set(a, s); a.pause(); }
        a.currentTime = Math.max(0, now - s);
        const e = a.effect.getComputedTiming().endTime;
        if (now - s < e) { running += 1; end = Math.max(end, s + e); }
      }
      return { running, end };
    };
  });

  let now = 0;
  const step = () => page.evaluate((t) => window.__step(t), now);
  /** Advances the page's clock by `ms` of site time. */
  const advance = async (ms) => {
    const whole = Math.round(ms * 1000) / 1000;
    await page.clock.runFor(whole);
    now += whole;
    return step();
  };
  const settleInput = async () => { await page.waitForTimeout(150); return step(); };
  const mode = (name) => page.evaluate((css) => { document.getElementById("trailer-mode").textContent = css; }, MODES[name]);
  const stageRect = () => page.evaluate(() => {
    const r = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
  const transparent = (on) => cdp.send("Emulation.setDefaultBackgroundColorOverride", on ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {});
  const shot = async (path, clip, { format = "png", quality } = {}) => {
    const { data } = await cdp.send("Page.captureScreenshot", {
      format, quality, optimizeForSpeed: true, captureBeyondViewport: false,
      clip: { ...clip, scale: 1 },
    });
    await writeFile(path, Buffer.from(data, "base64"));
  };
  /** The chapter's nebula canvases at their own resolution, with where they sit on the stage. */
  const canvases = async (dir) => {
    const list = await page.evaluate(() => {
      const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
      const span = document.querySelector('[data-wrapped-backdrop="enter"], [data-wrapped-backdrop="static"]');
      if (!span) return [];
      return [...span.querySelectorAll("canvas")].map((c) => {
        const r = c.getBoundingClientRect();
        const cs = getComputedStyle(c);
        return { layer: c.dataset.wrappedLayer, w: c.width, h: c.height, x: r.x - sky.x, y: r.y - sky.y, cw: r.width, ch: r.height,
          opacity: cs.opacity, transform: cs.transform, url: c.toDataURL("image/png") };
      });
    });
    await mkdir(dir, { recursive: true });
    const meta = [];
    for (const c of list) {
      await writeFile(`${dir}/${c.layer}.png`, Buffer.from(c.url.split(",")[1], "base64"));
      const { url, ...rest } = c;
      meta.push(rest);
    }
    return meta;
  };
  /** Every layer of the chapter as it stands now. */
  const plates = async (dir) => {
    await mkdir(dir, { recursive: true });
    const clip = await stageRect();
    await mode("sky"); await shot(`${dir}/sky.png`, clip);
    await transparent(true);
    await mode("scrim"); await shot(`${dir}/scrim.png`, clip);
    await mode("content"); await shot(`${dir}/content.png`, clip);
    await transparent(false);
    await mode("all"); await shot(`${dir}/all.png`, clip);
    const meta = { stage: clip, canvases: await canvases(dir) };
    await writeFile(`${dir}/plates.json`, JSON.stringify(meta, null, 1));
    return meta;
  };
  return { site, browser, page, cdp, errors, advance, step, settleInput, mode, stageRect, transparent, shot, canvases, plates,
    get now() { return now; } };
}
