import { TIMELINE } from '../timeline.js';
import { stage, look } from './common.js';
import { act1 } from './act1.js';
import { act2 } from './act2.js';
import { act3 } from './act3.js';
import { act4 } from './act4.js';

const placeholder = id => () => {
  const { scene, camera } = stage(40);
  look(camera, [0, 0, 20], [0, 0, 0]);
  return { scene, camera, frame(t, c) { c.g.fillStyle = '#fff'; c.g.font = '90px "Bangers"'; c.g.fillText(id, 100, 160); return {}; } };
};

const acts = { ...act1, ...act2, ...act3, ...act4 };
export const SHOTS = Object.fromEntries(TIMELINE.map(s => [s.id, acts[s.id] || placeholder(s.id)]));
