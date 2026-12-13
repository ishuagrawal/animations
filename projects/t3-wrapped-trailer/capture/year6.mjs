// The cover's year art, redrawn with the site's own algorithm (wrappedCover.ts coverYear) in the same
// browser, in three parts: the full art (to check the port), the digits and their glow alone, and
// the planet's geometry. The video draws the planet and its orbit live.
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "./lib.mjs";

const OUT = resolve(import.meta.dirname, "../assets/v6");
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--force-color-profile=srgb"] });
const page = await browser.newPage({ deviceScaleFactor: 1 });
await page.setContent("<html><body style='margin:0;background:#000'></body></html>");
const result = await page.evaluate(() => {
  const DISPLAY_FONT = "-apple-system, BlinkMacSystemFont, 'Inter Variable', system-ui, sans-serif";
  const NIGHT = "#06041a", DEEP = "#140b3a", VIOLET = "#3a1aa6", BRIGHT = "#5a2bff", LAVENDER = "#8f80ff", PALE = "#d9d2ff", WHITE = "#ffffff";
  const BAYER = (() => {
    let matrix = [[0]];
    while (matrix.length < 8) {
      const size = matrix.length;
      const next = Array.from({ length: size * 2 }, () => Array.from({ length: size * 2 }, () => 0));
      for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
        const value = matrix[y][x] * 4;
        next[y][x] = value; next[y][x + size] = value + 2; next[y + size][x] = value + 3; next[y + size][x + size] = value + 1;
      }
      matrix = next;
    }
    return Float32Array.from(matrix.flat().map((v) => (v + 0.5) / 64));
  })();
  function fastHash2(x, y) {
    let h = Math.imul(x | 0, 0x8da6b343) ^ Math.imul(y | 0, 0xd8163841);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    h ^= h >>> 15;
    return (h >>> 0) * 2.3283064365386963e-10;
  }
  const noise2 = (x, y) => {
    const cx = Math.floor(x), cy = Math.floor(y), tx = x - cx, ty = y - cy;
    const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
    const a = fastHash2(cx, cy), b = fastHash2(cx + 1, cy), c = fastHash2(cx, cy + 1), d = fastHash2(cx + 1, cy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  };
  const rgb = (color) => { const v = parseInt(color.replace("#", "").slice(0, 6), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
  const packRgba = (color) => { const [r, g, b] = rgb(color); return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; };
  const mix = (from, to, amount) => { const a = rgb(from), b = rgb(to); return "#" + a.map((c, i) => Math.round(c + (b[i] - c) * amount).toString(16).padStart(2, "0")).join(""); };
  function blur(source, w, h, radius) {
    let from = Float32Array.from(source), to = new Float32Array(source.length);
    const span = radius * 2 + 1;
    for (let pass = 0; pass < 3; pass += 1) {
      for (let y = 0; y < h; y += 1) { let sum = 0;
        for (let x = -radius; x < w + radius; x += 1) {
          if (x + radius < w) sum += from[y * w + x + radius];
          if (x - radius - 1 >= 0) sum -= from[y * w + x - radius - 1];
          if (x >= 0 && x < w) to[y * w + x] = sum / span; } }
      [from, to] = [to, from];
      for (let x = 0; x < w; x += 1) { let sum = 0;
        for (let y = -radius; y < h + radius; y += 1) {
          if (y + radius < h) sum += from[(y + radius) * w + x];
          if (y - radius - 1 >= 0) sum -= from[(y - radius - 1) * w + x];
          if (y >= 0 && y < h) to[y * w + x] = sum / span; } }
      [from, to] = [to, from];
    }
    return from;
  }
  function draw(withPlanet) {
    const w = 360, h = 200, accent = "#d2ff4d";
    const pixels = new Uint32Array(w * h);
    const bayer = (x, y) => BAYER[((y & 7) << 3) | (x & 7)];
    const ink = { lime: packRgba(accent), limeDark: packRgba(mix(accent, NIGHT, 0.45)), limePale: packRgba(mix(accent, WHITE, 0.55)),
      night: packRgba(NIGHT), deep: packRgba(DEEP), violet: packRgba(VIOLET), bright: packRgba(BRIGHT), lavender: packRgba(LAVENDER), pale: packRgba(PALE) };
    const set = (x, y, c) => { if (x < 0 || y < 0 || x >= w || y >= h) return; pixels[(y | 0) * w + (x | 0)] = c; };
    const rampF = (inks, value, x, y) => inks[Math.max(0, Math.min(inks.length - 1, Math.floor(value * (inks.length - 1) + bayer(x + 3, y + 5))))];
    const mask = document.createElement("canvas"); mask.width = w; mask.height = h;
    const context = mask.getContext("2d");
    context.font = `800 100px ${DISPLAY_FONT}`;
    const digits = "2026".split("");
    const advance = digits.map((d) => context.measureText(d).width);
    const scale = (w * 0.86) / advance.reduce((s, v) => s + v, 0);
    context.font = `800 ${100 * scale}px ${DISPLAY_FONT}`;
    context.textBaseline = "middle"; context.fillStyle = "#fff";
    const planets = []; let cursor = w * 0.07;
    digits.forEach((d, i) => { const width = advance[i] * scale; if (d === "0") planets.push({ x: cursor + width / 2, y: h / 2 }); else context.fillText(d, cursor, h / 2); cursor += width; });
    const alpha = context.getImageData(0, 0, w, h).data;
    const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h && alpha[(y * w + x) * 4 + 3] > 127;
    let top = h, bottom = 0;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) if (inside(x, y)) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const radius = ((bottom - top) / 2) * 1.04;
    const solid = new Float32Array(w * h);
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) solid[y * w + x] = inside(x, y) ? 1 : 0;
    const near = blur(solid, w, h, 3), far = blur(solid, w, h, 9);
    const digitInks = [ink.limeDark, ink.lime, ink.limePale];
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      if (!solid[y * w + x]) { const glow = 0.55 * near[y * w + x] + 0.75 * far[y * w + x];
        if (glow > 0.05 && glow * 0.7 > bayer(x, y)) set(x, y, glow > 0.55 ? ink.limeDark : glow > 0.3 ? ink.lavender : ink.bright); }
      if (inside(x, y)) { const t = (y - top) / Math.max(1, bottom - top); set(x, y, rampF(digitInks, 0.62 - 0.38 * t, x, y)); }
    }
    if (withPlanet) {
      const planetInks = [ink.night, ink.deep, ink.violet, ink.bright, ink.lavender, ink.pale];
      for (const planet of planets) {
        const ring = (front) => { for (let step = 0; step < 52; step += 1) { const angle = (step / 52) * Math.PI * 2;
          if (Math.sin(angle) > 0 !== front) continue;
          const ex = Math.cos(angle) * radius * 1.62, ey = Math.sin(angle) * radius * 0.36;
          const x = Math.round(planet.x + ex * Math.cos(-0.32) - ey * Math.sin(-0.32));
          const y = Math.round(planet.y + ex * Math.sin(-0.32) + ey * Math.cos(-0.32));
          const color = front ? ink.lime : ink.limeDark;
          set(x, y, color); set(x + 1, y, color); set(x, y + 1, color); set(x + 1, y + 1, color); } };
        ring(false);
        for (let y = Math.floor(planet.y - radius - 2); y <= planet.y + radius + 2; y += 1)
          for (let x = Math.floor(planet.x - radius - 2); x <= planet.x + radius + 2; x += 1) {
            const dx = (x + 0.5 - planet.x) / radius, dy = (y + 0.5 - planet.y) / radius, reach = dx * dx + dy * dy;
            if (reach > 1.1) continue;
            if (reach > 1) { set(x, y, ink.night); continue; }
            const facing = -dx * 0.55 - dy * 0.6;
            if (reach > 0.9 && facing > 0.2) { set(x, y, ink.lime); continue; }
            const light = Math.max(0, facing + Math.sqrt(1 - reach) * 0.58);
            const land = noise2(dx * 3.2 + 4, dy * 3.2) > 0.56 ? 0.16 : 0;
            set(x, y, rampF(planetInks, Math.min(1, light * 0.95 + land), x, y));
          }
        ring(true);
      }
    }
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const cx = c.getContext("2d"); const img = cx.createImageData(w, h);
    new Uint32Array(img.data.buffer).set(pixels); cx.putImageData(img, 0, 0);
    return { url: c.toDataURL("image/png"), planet: planets[0], radius, top, bottom };
  }
  return { full: draw(true), digits: draw(false) };
});
for (const [name, r] of Object.entries(result)) {
  await writeFile(`${OUT}/year-${name}.png`, Buffer.from(r.url.split(",")[1], "base64"));
}
await writeFile(`${OUT}/year.json`, JSON.stringify({ planet: result.full.planet, radius: result.full.radius, top: result.full.top, bottom: result.full.bottom }, null, 1));
console.log(result.full.planet, result.full.radius);
await browser.close();
