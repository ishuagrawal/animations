// Draws every persona badge with the site's own art code, in the personality chapter's inks.
import { personaSurface } from "../../snapshot/site/src/components/wrapped/WrappedArt";
import { TONES } from "../../snapshot/site/src/components/wrapped/wrappedTones";

const p = TONES.magenta;
const inks = { night: p.bg, nebula: p.bg2, accent: p.accent, fg: p.fg };
const kinds = ["orchestrator", "nightowl", "polyglot", "remote", "shipper", "minmaxer"] as const;
const out: Record<string, string> = {};
for (const kind of kinds) {
  const surface = personaSurface(kind, inks, 160);
  if (surface) out[kind] = surface.canvas.toDataURL("image/png");
}
(window as unknown as { __personas: Record<string, string> }).__personas = out;
