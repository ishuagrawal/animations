import { Atom } from "effect/reactivity";
import { MACHINES } from "./data";
const connected = new Map(
  MACHINES.map(({ id, label }) => [id, { connection: { phase: "connected" }, entry: { target: { label } } }]),
);
export const environmentPresentations = { presentationsAtom: Atom.make(connected) };
