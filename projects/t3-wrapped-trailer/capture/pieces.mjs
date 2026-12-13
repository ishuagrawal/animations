// Takes each chapter apart for the motion version: the headline column on its own (animated in, as
// a frame sequence), every piece of the picture as its own transparent image with where it sits,
// and the raw numbers behind the calendar cells and the clock bars, so the video can rebuild them.
//
//   node capture/pieces.mjs        -> frames3/<chapter>/{header/NNNN.png, pieces/*.png, pieces.json}
import { mkdir, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { open } from "./stage.mjs";
import { CHOREO_CSS, choreograph } from "./choreo.mjs";

const OUT = resolve(import.meta.dirname, "../frames3");
const STEP = 1000 / 60;
const s = await open();
const { page } = s;
await page.addStyleTag({ content: CHOREO_CSS });
await page.addScriptTag({ content: `${choreograph.toString().replace("function choreograph", "window.__choreo = function")}` });
await page.addScriptTag({ content: (await import("node:fs")).readFileSync(new URL("./choreo.mjs", import.meta.url), "utf8").match(/function stagger[\s\S]*?\n}\n/)[0] });
await page.addStyleTag({ content: `
  [data-trailer-solo] [data-wrapped-stage] { visibility: hidden !important; }
  [data-trailer-solo] [data-trailer-show], [data-trailer-solo] [data-trailer-show] * { visibility: visible !important; }
  [data-trailer-nohead] [data-wrapped-stage] article > :not(header) { visibility: hidden !important; }
  [data-trailer-noart] [data-wrapped-stage] article > header { visibility: hidden !important; }
` });

const stageBox = (handle) =>
  page.evaluate((el) => {
    const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return [r.x - sky.x, r.y - sky.y, r.width, r.height];
  }, handle);

/** Each element matched by `sel` in the picture, alone, transparent, with its box. */
async function pieces(dir, name, sel, { attrs } = {}) {
  const handles = await page.$$(`[data-wrapped-stage="enter"] article ${sel}`);
  const out = [];
  await s.transparent(true);
  await s.mode("content");
  await page.evaluate(() => document.documentElement.setAttribute("data-trailer-solo", ""));
  const clip = await s.stageRect();
  for (const [n, h] of handles.entries()) {
    const inHeader = await h.evaluate((el) => !!el.closest("article > header"));
    if (inHeader) continue;
    const box = await stageBox(h);
    if (box[2] < 2 || box[3] < 2) continue;
    await h.evaluate((el) => el.setAttribute("data-trailer-show", ""));
    const file = `${name}-${String(out.length).padStart(2, "0")}.png`;
    await s.shot(`${dir}/${file}`, clip);
    const extra = attrs ? await h.evaluate(attrs) : {};
    await h.evaluate((el) => el.removeAttribute("data-trailer-show"));
    out.push({ file, box, ...extra });
  }
  await page.evaluate(() => document.documentElement.removeAttribute("data-trailer-solo"));
  await s.transparent(false);
  await s.mode("all");
  return out;
}

/** A whole layer with some parts hidden: `hide` runs in the page and returns an undo. */
async function layer(dir, file, setup) {
  await s.transparent(true);
  await s.mode("content");
  await page.evaluate(setup);
  await s.shot(`${dir}/${file}`, await s.stageRect());
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-trailer-tmp]")) {
      el.style.visibility = el.getAttribute("data-trailer-tmp");
      el.removeAttribute("data-trailer-tmp");
    }
    document.documentElement.removeAttribute("data-trailer-noart");
    document.documentElement.removeAttribute("data-trailer-nohead");
  });
  await s.transparent(false);
  await s.mode("all");
  return file;
}

async function headerSequence(dir, frames = 150) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => document.documentElement.setAttribute("data-trailer-nohead", ""));
  await s.transparent(true);
  await s.mode("content");
  const clip = await s.stageRect();
  for (let f = 0; f < frames; f += 1) {
    await s.shot(`${dir}/${String(f).padStart(4, "0")}.png`, clip);
    await s.advance(STEP);
  }
  await s.transparent(false);
  await s.mode("all");
  await page.evaluate(() => document.documentElement.removeAttribute("data-trailer-nohead"));
}

const settle = async (n = 12) => {
  for (let i = 0; i < n; i += 1) await s.advance(500);
};

const CHAPTERS = ["tokens", "threads", "places", "calendar", "clock", "models", "crew", "money", "shipped", "archetype", "summary"];
await s.advance(3000);
await page.getByRole("button", { name: "Start Wrapped" }).click();
await page.mouse.move(2, 2);

for (const [index, name] of CHAPTERS.entries()) {
  if (index > 0) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.evaluate((scene) => window.__choreo(scene), name);
  await s.settleInput();
  const dir = `${OUT}/${name}`;
  await mkdir(`${dir}/pieces`, { recursive: true });
  // The headline column, entering, then everything settles before the pieces are taken.
  await headerSequence(`${dir}/header`);
  await settle();
  const meta = { stage: await s.stageRect(), pieces: {} };
  const P = (key, sel, opts) => pieces(`${dir}/pieces`, key, sel, opts).then((list) => (meta.pieces[key] = list));

  if (name === "tokens") {
    await P("art", "[data-wrapped-dither]");
    await P("label", "div[data-wrapped-in]");
    await P("leader", "svg[data-wrapped-in]");
    await P("axis", "[data-wrapped-halo]", { attrs: (el) => ({ text: el.textContent.trim() }) });
    meta.canvas = await page.evaluate(() => {
      const c = document.querySelector('[data-wrapped-stage="enter"] article [data-wrapped-dither] canvas');
      return { w: c.width, h: c.height, url: c.toDataURL("image/png") };
    });
  }
  if (name === "threads") {
    await P("tile", "[data-wrapped-pop]", { attrs: (el) => ({ text: el.textContent.trim().slice(0, 40) }) });
  }
  if (name === "places") {
    await P("label", "div[data-wrapped-in], span[data-wrapped-in]:not([data-wrapped-dither])", { attrs: (el) => ({ text: el.textContent.trim() }) });
    await P("art", "[data-wrapped-dither]");
  }
  if (name === "calendar") {
    meta.cells = await page.evaluate(() => {
      const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
      const svgs = [...document.querySelectorAll('[data-wrapped-stage="enter"] article svg')];
      const graph = svgs.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
      return [...graph.querySelectorAll("rect")].map((r) => {
        const b = r.getBoundingClientRect();
        const cs = getComputedStyle(r);
        return { x: b.x - sky.x, y: b.y - sky.y, w: b.width, h: b.height, fill: cs.fill, opacity: Number(cs.opacity) * Number(cs.fillOpacity || 1), rx: Number(r.getAttribute("rx") || 0) };
      }).filter((c) => c.w < 40 && c.w > 1);
    });
    meta.layers = {
      frame: await layer(`${dir}/pieces`, "graph-frame.png", () => {
        document.documentElement.setAttribute("data-trailer-noart", "");
        document.documentElement.removeAttribute("data-trailer-noart");
        document.documentElement.setAttribute("data-trailer-noart", "");
        const svgs = [...document.querySelectorAll('[data-wrapped-stage="enter"] article svg')];
        const graph = svgs.sort((a, b) => b.getBoundingClientRect().width - a.getBoundingClientRect().width)[0];
        for (const r of graph.querySelectorAll("rect")) {
          if (r.getBoundingClientRect().width < 40) { r.setAttribute("data-trailer-tmp", r.style.visibility || ""); r.style.visibility = "hidden"; }
        }
      }),
    };
  }
  if (name === "clock") {
    meta.bars = await page.evaluate(() => {
      const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
      const svg = document.querySelector('[data-wrapped-stage="enter"] [data-wrapped-swirl]');
      const box = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      const k = box.width / vb.width;
      return {
        centre: [box.x - sky.x + box.width / 2, box.y - sky.y + box.height / 2],
        unit: k,
        bars: [...svg.querySelectorAll("g > rect")].map((r, hour) => ({
          hour, y: Number(r.getAttribute("y")), h: Number(r.getAttribute("height")), w: Number(r.getAttribute("width")),
          fill: r.getAttribute("fill"), opacity: Number(r.getAttribute("opacity") || 1),
        })),
      };
    });
    meta.moon = await stageBox(await page.$('[data-wrapped-stage="enter"] [data-wrapped-planet-in]'));
    meta.layers = {
      dial: await layer(`${dir}/pieces`, "dial.png", () => {
        document.documentElement.setAttribute("data-trailer-noart", "");
        for (const el of document.querySelectorAll('[data-wrapped-stage="enter"] [data-wrapped-swirl] g > rect, [data-wrapped-stage="enter"] [data-wrapped-planet-in]')) {
          el.setAttribute("data-trailer-tmp", el.style.visibility || ""); el.style.visibility = "hidden";
        }
      }),
    };
  }
  if (name === "models") {
    await P("orbit", "[data-wrapped-orbit-in]");
    await P("body", "[data-wrapped-fade], [data-wrapped-planet-in]", { attrs: (el) => ({ text: el.textContent.trim() }) });
  }
  if (name === "money") {
    await P("receipt", "[data-wrapped-receipt-slot]");
    meta.lines = await page.evaluate(() => {
      const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
      const slot = document.querySelector('[data-wrapped-stage="enter"] [data-wrapped-receipt-slot]');
      return [...slot.querySelectorAll("*")].filter((el) => el.children.length === 0 && el.textContent.trim()).map((el) => {
        const r = el.getBoundingClientRect();
        return { y: r.y - sky.y, h: r.height, text: el.textContent.trim() };
      });
    });
  }
  if (name === "shipped") {
    await P("label", "span[data-wrapped-in], div[data-wrapped-in]:not([data-wrapped-dither])", { attrs: (el) => ({ text: el.textContent.trim() }) });
    meta.canvas = await page.evaluate(() => {
      const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
      const c = document.querySelector('[data-wrapped-stage="enter"] article [data-wrapped-dither] canvas');
      const r = c.getBoundingClientRect();
      return { w: c.width, h: c.height, box: [r.x - sky.x, r.y - sky.y, r.width, r.height], url: c.toDataURL("image/png") };
    });
  }
  if (name === "archetype" || name === "summary") {
    meta.canvases = await page.evaluate(() => {
      const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
      return [...document.querySelectorAll('[data-wrapped-stage="enter"] article canvas')].map((c) => {
        const r = c.getBoundingClientRect();
        return { w: c.width, h: c.height, box: [r.x - sky.x, r.y - sky.y, r.width, r.height], url: c.toDataURL("image/png") };
      });
    });
    meta.tones = await page.evaluate(() => {
      const st = getComputedStyle(document.querySelector('[data-wrapped-stage="enter"]'));
      return Object.fromEntries(["--w-bg", "--w-bg-2", "--w-accent", "--w-fg", "--w-muted", "--w-line"].map((k) => [k, st.getPropertyValue(k).trim()]));
    });
    if (name === "summary") await P("card", "[data-wrapped-flip]");
  }
  // The whole picture (no headline), settled, for reference and for anything not taken apart.
  meta.layers = { ...(meta.layers ?? {}), art: await layer(`${dir}/pieces`, "art-all.png", () => document.documentElement.setAttribute("data-trailer-noart", "")) };
  for (const key of ["canvas"]) {
    if (meta[key]?.url) {
      await writeFile(`${dir}/pieces/${key}.png`, Buffer.from(meta[key].url.split(",")[1], "base64"));
      delete meta[key].url;
    }
  }
  if (meta.canvases) {
    for (const [n, c] of meta.canvases.entries()) {
      await writeFile(`${dir}/pieces/canvas-${n}.png`, Buffer.from(c.url.split(",")[1], "base64"));
      delete c.url;
      c.file = `canvas-${n}.png`;
    }
  }
  await writeFile(`${dir}/pieces.json`, JSON.stringify(meta, null, 1));
  console.log(name, Object.entries(meta.pieces).map(([k, v]) => `${k}:${v.length}`).join(" "), meta.cells ? `cells:${meta.cells.length}` : "", meta.bars ? `bars:${meta.bars.bars.length}` : "");
}
console.log("errors", s.errors.slice(0, 5));
await s.browser.close();
s.site.close();
