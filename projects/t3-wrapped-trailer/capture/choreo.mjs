// Restages each chapter's entrance for the trailer: the site's own elements, one by one, a little
// slower and springier than the site plays them, so every slide builds itself on camera.
// Runs in the page right after a chapter mounts, before its first frame is recorded.

export const CHOREO_CSS = `
@keyframes t-pop { from { opacity: 0; transform: translateY(18px) scale(0.62); } 55% { opacity: 1; } to { opacity: 1; transform: none; } }
@keyframes t-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes t-rise { from { opacity: 0; transform: translateY(26px); } to { opacity: 1; transform: none; } }
@keyframes t-grow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes t-cell { from { opacity: 0; transform: scale(0.15); } 60% { opacity: 1; } to { opacity: 1; transform: none; } }
@keyframes t-wipe-up { from { clip-path: inset(100% 0 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes t-sweep { from { clip-path: polygon(100% 0, 100% 0, 100% 0); } to { clip-path: polygon(100% 0, -120% 0, 100% 260%); } }
@keyframes t-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes t-line { from { transform: translate3d(0, 112%, 0); } to { transform: none; } }
@keyframes t-light { 0% { opacity: 0; transform: scale(2.6); } 35% { opacity: 1; } to { opacity: 1; transform: none; } }

/* Headlines rise line by line, then the rest of the column follows. */
[data-trailer-choreo] [data-wrapped-line] > span { animation: t-line 680ms cubic-bezier(0.22, 1, 0.36, 1) both !important; animation-delay: calc(var(--i, 0) * 110ms + 40ms) !important; }
[data-trailer-choreo] article > header [data-wrapped-in], [data-trailer-choreo] article header > p { animation: t-rise 560ms cubic-bezier(0.22, 1, 0.36, 1) both !important; animation-delay: calc(380ms + var(--i, 0) * 50ms) !important; }
[data-trailer-choreo] article header [data-wrapped-pop] { animation: t-pop 520ms cubic-bezier(0.34, 1.45, 0.64, 1) both !important; animation-delay: calc(520ms + var(--i, 0) * 70ms) !important; }
`;

/** Sets each element's entrance by hand: `items` in order, `start` ms, `gap` ms apart. */
function stagger(items, { anim, dur, ease = "cubic-bezier(0.34, 1.45, 0.64, 1)", start = 0, gap = 80, delay }) {
  items.forEach((el, n) => {
    const d = delay ? delay(el, n) : start + n * gap;
    el.style.setProperty("animation", `${anim} ${dur}ms ${ease} ${d}ms both`, "important");
  });
}

export function choreograph(scene) {
  const stage = document.querySelector('[data-wrapped-stage="enter"], [data-wrapped-stage="initial"]');
  if (!stage) return 0;
  document.documentElement.setAttribute("data-trailer-choreo", "");
  const art = [...stage.querySelectorAll("article *")].filter((el) => !el.closest("article > header") && !el.closest("header"));
  const inArt = (sel) => art.filter((el) => el.matches(sel));
  const box = (el) => el.getBoundingClientRect();
  const spring = "cubic-bezier(0.34, 1.5, 0.64, 1)";
  const out = "cubic-bezier(0.22, 1, 0.36, 1)";

  if (scene === "tokens") {
    // The rocket fills from the bottom stage up, then its readouts click in from the top down.
    stagger(inArt("[data-wrapped-dither]"), { anim: "t-wipe-up", dur: 1150, ease: "cubic-bezier(0.45, 0, 0.2, 1)", start: 120 });
    const halos = inArt("[data-wrapped-halo]");
    stagger(halos.sort((a, b) => box(b).top - box(a).top), { anim: "t-fade", dur: 300, ease: out, start: 250, gap: 160 });
    const leaders = inArt("svg[data-wrapped-in], div[data-wrapped-in]").filter((el) => !el.matches("[data-wrapped-halo]"));
    const rows = [...new Set(leaders.map((el) => Math.round(box(el).top / 6)))];
    stagger(leaders, { anim: "t-pop", dur: 460, ease: spring, delay: (el) => 900 + rows.indexOf(Math.round(box(el).top / 6)) * 0 + leaders.filter((o) => box(o).top < box(el).top - 3).length * 55 });
  }

  if (scene === "threads") {
    // Biggest project first, then the rest one by one.
    stagger(inArt("[data-wrapped-pop]"), { anim: "t-pop", dur: 560, ease: spring, start: 260, gap: 115 });
  }

  if (scene === "places") {
    stagger(inArt("[data-wrapped-dither][data-wrapped-in]"), { anim: "t-fade", dur: 600, ease: out, start: 0 });
    const lights = inArt("[data-wrapped-light]");
    stagger(lights, { anim: "t-light", dur: 320, ease: "cubic-bezier(0.2, 0.8, 0.3, 1)", delay: (el, n) => 300 + ((n * 37) % lights.length) * 5 });
    const paths = inArt("svg path").filter((p) => p.getTotalLength && p.getTotalLength() > 40);
    paths.forEach((p) => { p.setAttribute("pathLength", "1"); p.style.strokeDasharray = "1"; });
    stagger(paths, { anim: "t-draw", dur: 700, ease: "cubic-bezier(0.45, 0, 0.2, 1)", start: 480, gap: 150 });
    stagger(inArt("div[data-wrapped-in], span[data-wrapped-in]").filter((el) => !el.matches("[data-wrapped-dither]")), { anim: "t-pop", dur: 440, ease: spring, start: 700, gap: 110 });
  }

  if (scene === "calendar") {
    const graph = inArt("svg").sort((a, b) => box(b).width * box(b).height - box(a).width * box(a).height)[0];
    const g = graph ? box(graph) : null;
    const cells = inArt("svg rect").filter((r) => g && box(r).width < 40);
    stagger(cells, { anim: "t-cell", dur: 300, ease: spring, delay: (el) => 260 + ((box(el).left - g.left) / g.width) * 1250 + ((box(el).top - g.top) / g.height) * 120 });
    cells.forEach((el) => { el.style.transformBox = "fill-box"; el.style.transformOrigin = "center"; });
    const lines = inArt("svg path").filter((p) => p.getTotalLength && p.getTotalLength() > 30);
    lines.forEach((p) => { p.setAttribute("pathLength", "1"); p.style.strokeDasharray = "1"; });
    stagger(lines, { anim: "t-draw", dur: 600, ease: out, start: 1500, gap: 80 });
    stagger(inArt("svg text"), { anim: "t-fade", dur: 400, ease: out, delay: (el) => 300 + ((box(el).left - (g ? g.left : 0)) / (g ? g.width : 1)) * 1250 });
  }

  if (scene === "clock") {
    // The moon first, then the day's bars grow out one hour at a time, all the way round.
    stagger(inArt("[data-wrapped-planet-in]"), { anim: "t-fade", dur: 700, ease: out, start: 60 });
    const swirl = inArt("[data-wrapped-swirl]");
    swirl.forEach((el) => el.style.setProperty("animation", "none", "important"));
    const bars = inArt("[data-wrapped-swirl] g > rect");
    bars.forEach((el) => { el.style.transformBox = "fill-box"; el.style.transformOrigin = "50% 100%"; });
    stagger(bars, { anim: "t-grow", dur: 460, ease: spring, start: 260, gap: 52 });
    stagger(inArt("[data-wrapped-swirl] text, [data-wrapped-swirl] textPath, [data-wrapped-swirl] circle"), { anim: "t-fade", dur: 500, ease: out, start: 400, gap: 90 });
    stagger(inArt("[data-wrapped-in], [data-wrapped-fade]").filter((el) => !el.matches("[data-wrapped-planet-in]")), { anim: "t-fade", dur: 500, ease: out, start: 1300, gap: 100 });
  }

  if (scene === "models") {
    stagger(inArt("[data-wrapped-orbit-in]"), { anim: "wrapped-orbit-in", dur: 900, ease: "cubic-bezier(0.16, 1, 0.3, 1)", start: 120 });
    const bodies = inArt("[data-wrapped-fade]");
    // The top model's eclipse first (the biggest), then the rest by size.
    bodies.sort((a, b) => box(b).width * box(b).height - box(a).width * box(a).height);
    stagger(bodies, { anim: "t-pop", dur: 560, ease: spring, start: 260, gap: 150 });
  }

  if (scene === "money") {
    stagger(inArt("[data-wrapped-print]"), { anim: "wrapped-print", dur: 1900, ease: "linear", start: 0 });
  }

  if (scene === "shipped") {
    stagger(inArt("[data-wrapped-dither]"), { anim: "t-sweep", dur: 1250, ease: "cubic-bezier(0.4, 0, 0.2, 1)", start: 100 });
    const labels = inArt("[data-wrapped-in]").filter((el) => !el.matches("[data-wrapped-dither]"));
    labels.sort((a, b) => box(a).top - box(b).top);
    stagger(labels, { anim: "t-pop", dur: 420, ease: spring, start: 700, gap: 70 });
  }

  if (scene === "archetype") {
    const parts = inArt("[data-wrapped-dither], [data-wrapped-fade], [data-wrapped-planet-in]");
    stagger(parts, { anim: "t-pop", dur: 700, ease: spring, start: 200, gap: 120 });
  }

  if (scene === "summary") {
    stagger(inArt("[data-wrapped-flip]"), { anim: "wrapped-flip", dur: 800, ease: "cubic-bezier(0.3, 1.2, 0.4, 1)", start: 300 });
  }
  return 1;
}
