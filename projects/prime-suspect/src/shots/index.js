import { TIMELINE } from '../timeline.js';
import { stage, look } from './common.js';
import { journey } from './journey.js';
import { open } from './open.js';
import { lock } from './lock.js';
import { deep } from './deep.js';
import { night } from './night.js';

const placeholder = id => () => {
  const { scene, camera } = stage(40);
  look(camera, [0, 0, 20], [0, 0, 0]);
  return { scene, camera, frame(t, c) { c.g.fillStyle = '#fff'; c.g.font = '90px "Bangers"'; c.g.fillText(id, 100, 160); return {}; } };
};

const acts = { ...open, ...journey, ...lock, ...deep, ...night };
export const SHOTS = Object.fromEntries(TIMELINE.map(s => [s.id, acts[s.id] || placeholder(s.id)]));
