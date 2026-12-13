// s01_dawn · bars 0–4 (0.0–9.6 s). One continuous crane move: over the dawn sea, in toward the shore,
// swinging inland, settling into a 3/4 wide on the nest (castle left, palm right), then a slow push-in on
// Haiku's small egg with a sparkle glint at 8.4 s (twinkle sfx). Nobody on screen: Opus and Sonnet are
// inside the castle and Haiku is still in its egg. The big Fable egg sits under its leaves, unemphasised.

const SHOT_END = 9.6;
const GLINT = 8.4; // AUDIO.md: twinkle on Haiku's egg

// Timed camera keys (shot-local seconds). Position and target are smooth cubic splines through these,
// with zero velocity at the first and last frame, so the move eases in and out.
const CAM_P = [
  [0.0, [2.0, 3.2, -16.0]],   // over the glittering dawn sea
  [2.4, [6.9, 2.8, -9.0]],    // glide toward the shore, dropping a little
  [4.8, [10.0, 2.2, 1.2]],    // out east, clear of the palm, the view swinging inland
  [7.2, [1.8, 1.3, 9.0]],     // gentle 3/4 wide on the nest
  [9.6, [-0.2, 0.8, 4.3]],    // slow push-in on Haiku's egg
];
const CAM_T = [
  [0.0, [0.0, 2.0, -40.0]],   // the pastel horizon
  [2.4, [-2.0, 1.6, -26.0]],  // still out over the water
  [4.8, [-0.6, 1.2, -0.6]],   // the nest comes into view
  [7.2, [0.0, 0.45, -0.8]],   // the nest, centred
  [9.6, [-1.2, 0.24, 0.1]],   // Haiku's egg, held right of centre so the big egg is cut by the frame
];

// Cubic Hermite through timed keys. Interior velocities are Catmull-Rom (non-uniform), zero at the ends.
function spline(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][1].slice();
  if (t >= keys[n - 1][0]) return keys[n - 1][1].slice();
  let i = 0;
  while (t >= keys[i + 1][0]) i++;
  const [t0, p0] = keys[i];
  const [t1, p1] = keys[i + 1];
  const dt = t1 - t0, u = (t - t0) / dt, u2 = u * u, u3 = u2 * u;
  const vel = (j, k) => (j === 0 || j === n - 1 ? 0 : (keys[j + 1][1][k] - keys[j - 1][1][k]) / (keys[j + 1][0] - keys[j - 1][0]));
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = (u3 - 2 * u2 + u) * dt, h01 = -2 * u3 + 3 * u2, h11 = (u3 - u2) * dt;
  return [0, 1, 2].map((k) => h00 * p0[k] + h10 * vel(i, k) + h01 * p1[k] + h11 * vel(i + 1, k));
}

export default {
  id: 's01_dawn',
  update(ctx) {
    const { t, lt, W, post, cam, burst, E } = ctx;

    // Dawn sky, sea and eggs come from defaultWorldState (eggs shut, castle shut, leaf down). Cast stays hidden.
    const P = spline(CAM_P, lt);
    const T = spline(CAM_T, lt);

    // Handheld drift, only on the close push: about 1 cm of travel and under 0.3 degrees of yaw/pitch.
    const drift = E.prog(lt, 6.4, SHOT_END) ** 2;
    P[0] += 0.01 * drift * E.noise1(lt * 0.9, 4);
    P[1] += 0.008 * drift * E.noise1(lt * 0.7, 5);
    T[0] += 0.02 * drift * E.noise1(lt * 1.1, 6);
    T[1] += 0.01 * drift * E.noise1(lt * 0.8, 7);

    // Never below the terrain (the sea floor and dunes come from beach.js).
    const gh = W.groundHeight(P[0], P[2]);
    if (P[1] < gh + 0.6) P[1] = gh + 0.6;

    // Deep focus at the start, shallower by the push-in.
    const k = E.inOutSine(E.prog(lt, 0, SHOT_END));
    post.dof.aperture = 0.010 + 0.018 * k;
    post.dof.maxBlur = 0.006 + 0.005 * k; // the big Fable egg behind goes soft
    cam({ pos: P, target: T, fov: 35 });

    // Glint on Haiku's shell: a declarative burst, re-emitted every frame it is alive.
    if (t >= GLINT) {
      const [ex, , ez] = W.ANCHORS.hEgg;
      burst({ type: 'sparkle', t0: GLINT, pos: [ex + 0.01, 0.24, ez + 0.18], count: 16, seed: 8, dur: 1.2, dir: [0, 0.05, 0], spread: 0.2, scale: 1.1 });
    }
  },
};
