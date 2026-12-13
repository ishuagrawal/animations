import { TIMELINE } from '../timeline.js';
import { stage, look } from './common.js';
import { theft } from './theft.js';
import { chase } from './chase.js';
import { siege } from './siege.js';
import { rescue } from './rescue.js';

const placeholder = id => () => {
  const { scene, camera } = stage(40);
  look(camera, [0, 0, 20], [0, 0, 0]);
  return { scene, camera, frame(t, c) { c.g.fillStyle = '#fff'; c.g.font = '90px "Bangers"'; c.g.fillText(id, 100, 160); return {}; } };
};

const acts = { ...theft, ...chase, ...siege, ...rescue };
export const SHOTS = Object.fromEntries(TIMELINE.map(s => [s.id, acts[s.id] || placeholder(s.id)]));
