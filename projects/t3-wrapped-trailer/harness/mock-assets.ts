import { Atom } from "effect/reactivity";
import { ICONS } from "./icons";

// The tiles ask for a project's favicon; the demo projects with their own picture answer here.
export const projectFaviconUrlAtom = Atom.family((request: { cwd: string; faviconPath?: string | null }) =>
  Atom.make(ICONS[request.faviconPath ?? ""] ?? null),
);
