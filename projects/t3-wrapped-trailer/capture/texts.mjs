// Type the video sets in the site's own styles:
//   frames3/texts/youre.png, name-<kind>.png   the personality headline, one name at a time
//   frames3/texts/brand.png                     the T3 wordmark and WRAPPED lockup from the site's header
//   frames3/texts/end-*.png                     the closing card's lines, small print included
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { open } from "./stage.mjs";

const OUT = resolve(import.meta.dirname, "../frames3/texts");
await mkdir(OUT, { recursive: true });
const s = await open();
const { page } = s;
const meta = {};

const settle = async () => {
  await s.settleInput();
  for (let i = 0; i < 12; i += 1) await s.advance(500);
};
const box = (sel) =>
  page.evaluate((sel) => {
    const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
    const r = document.querySelector(sel).getBoundingClientRect();
    return [r.x - sky.x, r.y - sky.y, r.width, r.height];
  }, sel);

/** One marked element alone on a clear background. */
async function solo(name, sel) {
  await page.evaluate((sel) => {
    document.documentElement.setAttribute("data-trailer-solo2", "");
    for (const el of document.querySelectorAll("[data-trailer-only]")) el.removeAttribute("data-trailer-only");
    document.querySelector(sel).setAttribute("data-trailer-only", "");
  }, sel);
  await s.transparent(true);
  await s.mode("content");
  await s.shot(`${OUT}/${name}.png`, await s.stageRect());
  await s.transparent(false);
  await s.mode("all");
  meta[name] = await box(sel);
  await page.evaluate(() => document.documentElement.removeAttribute("data-trailer-solo2"));
}
await page.addStyleTag({ content: `
  [data-trailer-solo2] [data-wrapped-stage] { visibility: hidden !important; }
  [data-trailer-solo2] [data-trailer-only], [data-trailer-solo2] [data-trailer-only] * { visibility: visible !important; }
` });

await page.getByRole("button", { name: "Start Wrapped" }).click();
await page.mouse.move(2, 2);
await settle();

// ---------------------------------------------------------------- the personality headline, every name
await page.evaluate(() => document.querySelector('[aria-label="Go to chapter 11"]').click());
await page.mouse.move(2, 2);
await settle();
const lines = await page.evaluate(() => {
  const ls = [...document.querySelectorAll('[data-wrapped-stage="enter"] h1 [data-wrapped-line]')];
  ls.forEach((l, i) => l.setAttribute("data-trailer-line", String(i)));
  return ls.map((l) => l.textContent);
});
console.log("lines", lines);
await solo("youre", '[data-trailer-line="0"]');
const NAMES = { orchestrator: "Orchestrator", nightowl: "Night Owl", polyglot: "Polyglot", remote: "Remote Operator", shipper: "Shipper", minmaxer: "Min‑Maxer" };
for (const [kind, name] of Object.entries(NAMES)) {
  await page.evaluate((text) => {
    const line = document.querySelector('[data-trailer-line="1"]');
    const inner = line.firstElementChild;
    inner.textContent = `${text}.`;
    line.style.whiteSpace = "nowrap";
    line.style.overflow = "visible";
  }, name);
  await settle();
  await solo(`name-${kind}`, '[data-trailer-line="1"] > span');
}

// ---------------------------------------------------------------- the closing card, over the cover's sky
await page.evaluate(() => document.querySelector('[aria-label="Go to chapter 1"]').click());
await page.mouse.move(2, 2);
await settle();
const startHtml = await page.getByRole("button", { name: "Start Wrapped" }).evaluate((b) => b.outerHTML);
const wordmark = await page.evaluate(() => document.querySelector('header svg[aria-label="T3 Code"]').outerHTML);
await page.evaluate(({ startHtml, wordmark }) => {
  const stage = document.querySelector('[data-wrapped-stage="enter"], [data-wrapped-stage="initial"]');
  stage.querySelector("article").style.visibility = "hidden";
  const card = document.createElement("div");
  card.style.cssText = "position:absolute;left:0;right:0;top:0;bottom:0;z-index:3";
  card.innerHTML = `
    <div id="brand" style="position:absolute;left:50%;top:34px;transform:translateX(-50%);display:flex;align-items:center;gap:16px;color:var(--w-fg)">
      ${wordmark.replace('class="', 'style="height:34px;width:56px" class="')}
      <span style="height:30px;width:1px;background:color-mix(in oklab, var(--w-fg) 35%, transparent)"></span>
      <span class="font-mono" style="font-size:17px;font-weight:600;letter-spacing:0.2em;text-transform:uppercase">Wrapped</span>
    </div>
    <div style="position:absolute;left:0;right:0;top:57%;display:flex;flex-direction:column;align-items:center">
      <h1 data-wrapped-display="" data-wrapped-size="title" style="text-align:center;margin:0">
        <span id="head" style="display:block;padding:0 0.08em 0.1em">What's <span style="color:var(--w-accent)">your year?</span></span>
      </h1>
      <div style="height:34px"></div>
      <div id="pillwrap"></div>
      <p id="small" class="font-mono" style="margin-top:22px;font-size:11.5px;text-align:center;color:color-mix(in oklab, var(--w-fg) 66%, transparent)">Reads T3 Code on your own computers. Nothing is uploaded or collected.</p>
      <p id="fine" class="font-mono" style="margin-top:6px;font-size:11.5px;text-align:center;color:color-mix(in oklab, var(--w-fg) 66%, transparent)">Unofficial. Not affiliated with or endorsed by T3 Tools, Inc.</p>
    </div>`;
  const pill = document.createElement("div");
  pill.innerHTML = startHtml;
  const button = pill.firstElementChild;
  button.id = "pill";
  const label = [...button.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
  if (label) label.textContent = "t3-wrapped.vercel.app";
  card.querySelector("#pillwrap").appendChild(button);
  stage.appendChild(card);
}, { startHtml, wordmark });
await settle();
for (const id of ["brand", "head", "pill", "small", "fine"]) await solo(`end-${id}`, `#${id}`);
await writeFile(`${OUT}/meta.json`, JSON.stringify(meta, null, 1));
console.log(meta, s.errors.slice(0, 3));
await s.browser.close();
s.site.close();
