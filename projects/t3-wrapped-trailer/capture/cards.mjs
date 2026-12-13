// The two cards the video adds, set inside the real site so they use its type, palette and button:
//   frames/question/   "What kind of dev / were you?" in the personality chapter's sky, one layer per line
//   frames/end/        "What's your year?", the address pill and the small print, over the cover's sky
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { open } from "./stage.mjs";

const OUT = resolve(import.meta.dirname, "../frames");
const s = await open();
const { page } = s;

const box = (sel) =>
  page.evaluate((sel) => {
    const sky = document.querySelector("[data-wrapped-sky]").getBoundingClientRect();
    const r = document.querySelector(sel).getBoundingClientRect();
    return [r.x - sky.x, r.y - sky.y, r.width, r.height];
  }, sel);

/** One element of the card alone, with alpha, plus where it sits on the stage. */
async function part(dir, name, sel) {
  await page.evaluate((sel) => {
    for (const el of document.querySelectorAll("[data-trailer-part]")) el.style.visibility = el.matches(sel) ? "visible" : "hidden";
  }, sel);
  await s.transparent(true);
  await s.mode("content");
  await s.shot(`${dir}/${name}.png`, await s.stageRect());
  await s.transparent(false);
  await s.mode("all");
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("[data-trailer-part]")) el.style.visibility = "visible";
  });
  return { name, box: await box(sel) };
}

const settle = async () => {
  await s.settleInput();
  for (let i = 0; i < 12; i += 1) await s.advance(500);
};

// The Start button's own markup, reused for the address pill.
const startHtml = await page.getByRole("button", { name: "Start Wrapped" }).evaluate((b) => b.outerHTML);

await page.getByRole("button", { name: "Start Wrapped" }).click();
await page.mouse.move(2, 2);
await settle();

// ---------------------------------------------------------------- the question
await page.evaluate(() => document.querySelector('[aria-label="Go to chapter 11"]').click());
await page.mouse.move(2, 2);
await settle();
{
  const dir = `${OUT}/question/plates`;
  await mkdir(dir, { recursive: true });
  await page.evaluate(() => {
    const stage = document.querySelector('[data-wrapped-stage="enter"]');
    stage.querySelector("article").style.visibility = "hidden";
    const card = document.createElement("div");
    card.setAttribute("data-trailer-card", "");
    card.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;z-index:3";
    card.innerHTML = `<h1 data-wrapped-display="" data-wrapped-size="hero" style="text-align:center;margin:0">
      <span data-trailer-part="" id="q1" style="display:block;padding:0 0.08em">What kind of dev</span>
      <span data-trailer-part="" id="q2" style="display:block;padding:0 0.08em 0.12em;color:var(--w-accent)">were you?</span>
    </h1>`;
    stage.appendChild(card);
  });
  await settle();
  const parts = [await part(dir, "q1", "#q1"), await part(dir, "q2", "#q2")];
  await s.shot(`${dir}/reference.png`, await s.stageRect());
  await writeFile(`${OUT}/question/meta.json`, JSON.stringify({ parts }, null, 1));
  await page.evaluate(() => {
    document.querySelector("[data-trailer-card]").remove();
    document.querySelector('[data-wrapped-stage="enter"] article').style.visibility = "";
  });
}

// ---------------------------------------------------------------- the end card, over the cover's sky
await page.evaluate(() => document.querySelector('[aria-label="Go to chapter 1"]').click());
await page.mouse.move(2, 2);
await settle();
{
  const dir = `${OUT}/end/plates`;
  await mkdir(dir, { recursive: true });
  await page.evaluate((startHtml) => {
    const stage = document.querySelector('[data-wrapped-stage="enter"], [data-wrapped-stage="initial"]');
    stage.querySelector("article").style.visibility = "hidden";
    const card = document.createElement("div");
    card.setAttribute("data-trailer-card", "");
    card.style.cssText = "position:absolute;left:0;right:0;top:57%;display:flex;flex-direction:column;align-items:center;z-index:3";
    const pill = document.createElement("div");
    pill.innerHTML = startHtml;
    const button = pill.firstElementChild;
    button.setAttribute("data-trailer-part", "");
    button.id = "pill";
    button.removeAttribute("disabled");
    // Same pill, the site's address instead of its label.
    const label = [...button.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
    if (label) label.textContent = "t3-wrapped.vercel.app";
    else button.firstChild.textContent = "t3-wrapped.vercel.app";
    card.innerHTML = `<h1 data-wrapped-display="" data-wrapped-size="title" style="text-align:center;margin:0">
        <span data-trailer-part="" id="head" style="display:block;padding:0 0.08em 0.1em">What's <span style="color:var(--w-accent)">your year?</span></span>
      </h1>
      <div style="height:34px"></div>`;
    card.appendChild(button);
    const small = document.createElement("p");
    small.setAttribute("data-trailer-part", "");
    small.id = "small";
    small.className = "font-mono text-[11px] text-center";
    small.style.cssText = "margin-top:22px;color:color-mix(in oklab, var(--w-fg) 58%, transparent);letter-spacing:0";
    small.textContent = "Reads T3 Code on your own computers. Nothing is uploaded or collected.";
    card.appendChild(small);
    const fine = document.createElement("p");
    fine.setAttribute("data-trailer-part", "");
    fine.id = "fine";
    fine.className = "font-mono text-[10px] text-center";
    fine.style.cssText = "position:absolute;left:0;right:0;bottom:22px;color:color-mix(in oklab, var(--w-fg) 40%, transparent)";
    fine.textContent = "Unofficial. Not affiliated with or endorsed by T3 Tools, Inc.";
    stage.appendChild(card);
    stage.appendChild(fine);
  }, startHtml);
  await settle();
  const parts = [
    await part(dir, "head", "#head"),
    await part(dir, "pill", "#pill"),
    await part(dir, "small", "#small"),
    await part(dir, "fine", "#fine"),
  ];
  // The pill as the pointer rests on it.
  const pill = page.locator("#pill");
  const b = await pill.boundingBox();
  await page.mouse.move(b.x + b.width * 0.6, b.y + b.height * 0.55);
  await settle();
  parts.push(await part(dir, "pill-hover", "#pill"));
  await page.mouse.move(2, 2);
  await settle();
  await s.shot(`${dir}/reference.png`, await s.stageRect());
  await writeFile(`${OUT}/end/meta.json`, JSON.stringify({ parts }, null, 1));
}

console.log("errors", s.errors.slice(0, 5));
await s.browser.close();
s.site.close();
