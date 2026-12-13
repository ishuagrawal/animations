// Shot list -> frame renderer.
import { C } from './timeline.js';
import { shots } from './shots.js';
import { initScene, compose } from './scene.js';

export const film = {
  duration: C.end,
  shots,
  render: { supersample: 1 },
  async load() { initScene(); },
  // returns the finished frame as a canvas (the painter does lens, grain and fades itself)
  frame(t) {
    const s = shots.find(s => t >= s.start && t < s.end) || shots[shots.length - 1];
    return compose(s.state(Math.min(t, C.end - 1e-3)));
  },
};
