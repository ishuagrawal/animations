// Records every chapter of the demo site as separate layers on a stopped clock:
//   frames/<chapter>/content/NNNN.png   the chapter's words and pictures with alpha, while they animate in
//   frames/<chapter>/plates/            sky, dimmer, nebula canvases, the settled content, a reference frame
// The video composites these itself, so it can move the layers at their own depths.
//
//   node capture/capture.mjs [chapter]   only re-records that chapter's animation (plates always refresh)
import { mkdir, writeFile, rm, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { open, VIEW } from "./stage.mjs";
import { CHOREO_CSS, choreograph } from "./choreo.mjs";

const OUT = resolve(import.meta.dirname, "../frames2");
const only = process.argv[2];
// Site time per video frame: the site's own entrances play at 0.8× so they read calmly at 60 fps.
const SPEED = 1.0;
const STEP = (1000 / 60) * SPEED;

const s = await open();
const { page } = s;
await page.addStyleTag({ content: CHOREO_CSS });
await page.addScriptTag({ content: `${choreograph.toString().replace("function choreograph", "window.__choreo = function")}\nwindow.__stagger = 1;` });
// choreograph() calls stagger(); define it in the page too.
await page.addScriptTag({ content: (await import("node:fs")).readFileSync(new URL("./choreo.mjs", import.meta.url), "utf8").match(/function stagger[\s\S]*?\n}\n/)[0] });

const rects = () =>
  page.evaluate(() => {
    const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return [r.x - sky.x, r.y - sky.y, r.width, r.height].map((v) => Math.round(v * 10) / 10);
    };
    const stage = document.querySelector('[data-wrapped-stage="enter"], [data-wrapped-stage="initial"]');
    const pick = (sel) => [...stage.querySelectorAll(sel)].map(box);
    return {
      h1: pick("h1"),
      header: pick("article > header, header"),
      art: pick("[data-wrapped-dither]"),
      pops: pick("[data-wrapped-pop]"),
      article: pick("article"),
      buttons: [...document.querySelectorAll("button")].filter((b) => b.textContent.trim()).map((b) => ({ text: b.textContent.trim(), box: box(b) })),
    };
  });

/** Plays the chapter in, one PNG of its content per video frame, until nothing is moving. */
async function record(name, { min = 0.6, max = 5 } = {}) {
  const dir = `${OUT}/${name}/content`;
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const clip = await s.stageRect();
  await s.mode("content");
  await s.transparent(true);
  let frame = 0;
  let state = await s.step();
  const t0 = Date.now();
  while (true) {
    await s.shot(`${dir}/${String(frame).padStart(4, "0")}.png`, clip);
    const elapsed = frame * STEP;
    if ((state.running === 0 && elapsed >= min * 1000) || elapsed >= max * 1000) break;
    state = await s.advance(STEP);
    frame += 1;
  }
  await s.transparent(false);
  await s.mode("all");
  console.log(name, frame + 1, "frames", ((Date.now() - t0) / 1000).toFixed(0), "s");
  return frame + 1;
}

/** Lets anything still moving finish, then keeps the chapter's layers and layout. */
async function finish(name, frames, extra = {}) {
  for (let i = 0; i < 10; i += 1) await s.advance(500);
  const dir = `${OUT}/${name}/plates`;
  const meta = await s.plates(dir);
  const layout = await rects();
  await writeFile(`${OUT}/${name}/meta.json`, JSON.stringify({ ...meta, frames, step: STEP, speed: SPEED, layout, ...extra }, null, 1));
}

/** The page around the stage (header, footer, frame), for shots that pull back to show the site. */
async function pagePlate(name) {
  await s.mode("page");
  await s.shot(`${OUT}/${name}/plates/page.png`, { x: 0, y: 0, width: VIEW.width, height: VIEW.height });
  await s.mode("all");
}

/** The cover's two pictures at their own pixels: the year (with its planet zero) and the launch scene. */
async function coverArt(dir) {
  const list = await page.evaluate(() => {
    const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
    const stage = document.querySelector('[data-wrapped-stage="initial"], [data-wrapped-stage="enter"]');
    return [...stage.querySelectorAll("[data-wrapped-dither] > canvas")].map((c, i) => {
      const r = c.getBoundingClientRect();
      c.parentElement.setAttribute("data-trailer-art", String(i));
      return { i, w: c.width, h: c.height, x: r.x - sky.x, y: r.y - sky.y, cw: r.width, ch: r.height,
        z: getComputedStyle(c.parentElement).zIndex, url: c.toDataURL("image/png") };
    });
  });
  const meta = [];
  for (const a of list) {
    await writeFile(`${dir}/art-${a.i}.png`, Buffer.from(a.url.split(",")[1], "base64"));
    const { url, ...rest } = a;
    meta.push(rest);
  }
  return meta;
}

const want = (name) => !only || only === name;
await mkdir(OUT, { recursive: true });

// ---------------------------------------------------------------- cover
await s.advance(4000);
{
  const dir = `${OUT}/cover/plates`;
  await mkdir(dir, { recursive: true });
  await finish("cover", 1);
  await pagePlate("cover");
  const art = await coverArt(dir);
  // The cover's words without its two pictures, which the video draws from their own pixels.
  await s.page.addStyleTag({ content: `[data-trailer-hide-art] [data-trailer-art] { visibility: hidden !important; }` });
  await page.evaluate(() => document.documentElement.setAttribute("data-trailer-hide-art", ""));
  const clip = await s.stageRect();
  await s.transparent(true);
  await s.mode("content");
  await s.shot(`${dir}/content-noart.png`, clip);
  // The headline alone, rising line by line, for the opening.
  await page.evaluate(() => {
    const header = document.querySelector('[data-wrapped-stage] article > header');
    for (const el of header.children) if (el.tagName !== "H1") el.setAttribute("data-trailer-hidden", el.style.visibility || "");
    for (const el of header.children) if (el.tagName !== "H1") el.style.visibility = "hidden";
    for (const span of header.querySelectorAll("[data-wrapped-line] > span")) {
      span.style.setProperty("animation", "none", "important");
      void span.offsetWidth;
    }
  });
  await s.settleInput();
  await page.evaluate(() => {
    const spans = [...document.querySelectorAll('[data-wrapped-stage] article > header [data-wrapped-line] > span')];
    spans.forEach((span, n) => span.style.setProperty("animation", `t-line 720ms cubic-bezier(0.22, 1, 0.36, 1) ${n * 130}ms both`, "important"));
  });
  await s.settleInput();
  await mkdir(`${OUT}/cover/title`, { recursive: true });
  for (let f = 0; f < 72; f += 1) {
    await s.shot(`${OUT}/cover/title/${String(f).padStart(4, "0")}.png`, clip);
    await s.advance(1000 / 60);
  }
  await page.evaluate(() => {
    const header = document.querySelector('[data-wrapped-stage] article > header');
    for (const el of header.children) if (el.hasAttribute("data-trailer-hidden")) { el.style.visibility = el.getAttribute("data-trailer-hidden"); el.removeAttribute("data-trailer-hidden"); }
  });
  // The Start button as the pointer arrives and presses it.
  const start = page.getByRole("button", { name: "Start Wrapped" });
  const box = await start.boundingBox();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.55);
  await s.settleInput();
  const hover = [];
  for (let i = 0; i < 24; i += 1) {
    await s.shot(`${dir}/hover-${String(i).padStart(2, "0")}.png`, clip);
    await s.advance(1000 / 60);
  }
  await page.mouse.down();
  await s.settleInput();
  for (let i = 0; i < 6; i += 1) await s.advance(1000 / 60);
  await s.shot(`${dir}/pressed.png`, clip);
  await s.transparent(false);
  await s.mode("all");
  await page.evaluate(() => document.documentElement.removeAttribute("data-trailer-hide-art"));
  const meta = JSON.parse(await readFile(`${OUT}/cover/meta.json`, "utf8"));
  meta.art = art;
  meta.start = [box.x - meta.stage.x, box.y - meta.stage.y, box.width, box.height];
  await writeFile(`${OUT}/cover/meta.json`, JSON.stringify(meta, null, 1));
  await page.mouse.up();
  await page.mouse.move(2, 2);
}

// ---------------------------------------------------------------- chapters
const CHAPTERS = ["tokens", "threads", "places", "calendar", "clock", "models", "crew", "money", "shipped", "archetype", "summary"];
for (const [index, name] of CHAPTERS.entries()) {
  if (index > 0) await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.evaluate((scene) => window.__choreo(scene), name);
  await s.settleInput();
  let frames;
  if (want(name)) frames = await record(name, { min: 3.0, max: 4.2 });
  else {
    for (let i = 0; i < 12; i += 1) await s.advance(500);
    frames = (await readdir(`${OUT}/${name}/content`).catch(() => [])).length;
  }
  await finish(name, frames);
  if (name === "summary") await pagePlate("summary");
}

console.log("errors", s.errors.slice(0, 5));
await s.browser.close();
s.site.close();
