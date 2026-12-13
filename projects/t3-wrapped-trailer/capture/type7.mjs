// Sets the video's titles (assets/v7/type-spec.json, written by render/type6.py) in the site's display
// face, at twice the pixels: every word, and every digit a hero number's reels need, as its own image
// with alpha, plus where each sits in its line (assets/v7/type/metrics.json).
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "./lib.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, "assets/v7/type");
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const spec = JSON.parse(await readFile(resolve(ROOT, "assets/v7/type-spec.json"), "utf8"));

const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--font-render-hinting=none"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 700 }, deviceScaleFactor: 2 });
await page.setContent(`<html><head><style>
  html, body { margin: 0; background: transparent; }
  .line { position: absolute; left: 200px; top: 150px; white-space: nowrap; line-height: 0.92;
    font-family: -apple-system, BlinkMacSystemFont, "Inter Variable", system-ui, sans-serif; font-feature-settings: "tnum" 1; }
  .pc { display: inline; }
</style></head><body></body></html>`);

const metrics = {};
const PAD = 0.22; // em of room round each piece, for overhangs
for (const [key, block] of Object.entries(spec)) {
  metrics[key] = { lines: [] };
  for (const [li, line] of block.lines.entries()) {
    const parts = [{ ...line }];
    if (line.then) parts.push({ ...line.then, then: undefined });
    const info = await page.evaluate(({ parts, reel }) => {
      document.body.innerHTML = "";
      const div = document.createElement("div");
      div.className = "line";
      let word = 0;
      for (const [pi, part] of parts.entries()) {
        const wrap = document.createElement("span");
        wrap.style.fontSize = `${part.size}px`;
        wrap.style.fontWeight = String(part.weight ?? 800);
        wrap.style.letterSpacing = part.size >= 80 ? "-0.045em" : "-0.012em";
        if (pi > 0) wrap.style.marginLeft = "0.28em";
        for (const [text, color] of part.runs) {
          const isReel = reel && pi === 0;
          const tokens = isReel ? [...text] : text.split(/( )/).filter((s) => s.length);
          for (const tok of tokens) {
            if (tok === " ") { wrap.appendChild(document.createTextNode(" ")); word += 1; continue; }
            const s = document.createElement("span");
            s.className = "pc";
            s.style.color = color;
            s.textContent = tok;
            s.dataset.word = String(isReel ? 0 : word);
            if (isReel && /[0-9]/.test(tok)) s.dataset.digit = tok;
            s.dataset.size = String(part.size);
            wrap.appendChild(s);
          }
          if (!isReel) word += 0;
        }
        if (pi === 0 && parts.length > 1) word += 1;
        div.appendChild(wrap);
      }
      document.body.appendChild(div);
      const r = div.getBoundingClientRect();
      const pcs = [...div.querySelectorAll(".pc")].map((s, i) => {
        s.dataset.i = String(i);
        const b = s.getBoundingClientRect();
        return { i, x: b.x, y: b.y, w: b.width, h: b.height, word: Number(s.dataset.word), digit: s.dataset.digit ?? null, size: Number(s.dataset.size), text: s.textContent };
      });
      return { x: r.x, y: r.y, w: r.width, h: r.height, pcs };
    }, { parts, reel: !!line.reel });
    const out = { w: info.w, h: info.h, size: line.size, reel: !!line.reel, pieces: [] };
    let digitIndex = 0;
    for (const p of info.pcs) {
      const pad = p.size * PAD;
      const clip = { x: p.x - pad, y: p.y - pad, width: p.w + pad * 2, height: p.h + pad * 2 };
      await page.evaluate((i) => { for (const s of document.querySelectorAll(".pc")) s.style.visibility = s.dataset.i === String(i) ? "visible" : "hidden"; }, p.i);
      const file = `${key}-${li}-${p.i}.png`;
      await page.screenshot({ path: `${OUT}/${file}`, clip, omitBackground: true });
      const piece = { file, x: clip.x - info.x, y: clip.y - info.y, word: p.word, text: p.text };
      if (p.digit !== null && line.reel) {
        piece.digit = p.digit;
        piece.index = digitIndex++;
        if (!out.digits) {
          out.digits = {};
          for (let d = 0; d < 10; d += 1) {
            await page.evaluate(({ i, d }) => { const s = document.querySelector(`.pc[data-i="${i}"]`); s.dataset.keep = s.textContent; s.textContent = String(d); }, { i: p.i, d });
            const df = `${key}-${li}-digit${d}.png`;
            await page.screenshot({ path: `${OUT}/${df}`, clip, omitBackground: true });
            out.digits[String(d)] = df;
            await page.evaluate((i) => { const s = document.querySelector(`.pc[data-i="${i}"]`); s.textContent = s.dataset.keep; }, p.i);
          }
        }
      }
      out.pieces.push(piece);
    }
    metrics[key].lines.push(out);
  }
}
await writeFile(`${OUT}/metrics.json`, JSON.stringify(metrics, null, 1));
console.log(Object.keys(metrics).length, "blocks");
await browser.close();
