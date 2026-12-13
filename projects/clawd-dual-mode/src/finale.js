// Finale — after the six-beat roll call (drawn by the cards themselves): a crash-zoom back to
// plain Clawd, then every hat lands on him, one per beat, the stack wobbles, he winks, and the
// title returns with half the frame in negative.
import * as THREE from 'three';
import { makeClawd, blinkAt } from './clawd.js';
import { headphones, bardCap, mortarboard, deerstalker, goggles, beret } from './costumes.js';
import { titleLook, drawTitle } from './intro.js';
import { F, SPB } from './timeline.js';
import { project, sparkle } from './cardkit.js';
import { group, kf, seg, kick, clamp, lerp, easeOut, o5, back, easeIn, smooth, mixCam, shakeCam, pulse } from './kit.js';

export function make() {
  const root = new THREE.Group();
  const clawd = makeClawd();
  root.add(clawd.root);
  // the stack: each hat in its own drop group above the last
  const hats = [];
  const add = (build, y, o = {}) => {
    const g = group(o.hip ? clawd.hip : clawd.top, 0, 0, 0);
    const inner = group(g, 0, y, o.z ?? 0, [0, o.yaw ?? 0, 0]);
    build(inner);
    hats.push({ g, y, i: hats.length, hip: !!o.hip });
  };
  add((p) => headphones(p, { mic: false }), 0, { hip: true });
  add((p) => bardCap(p), 0.135);
  add((p) => mortarboard(p), 0.335, { yaw: -0.3 });
  add((p) => deerstalker(p), 0.475, { yaw: 0.12 });
  add((p) => goggles(p).g.scale.setScalar(0.92), 0.565, { z: 0.24 });
  add((p) => beret(p), 0.685, { yaw: 0.4 });

  const CAM = {
    far: { p: [0, 1.6, 15], t: [0, 0.9, 0], fov: 30 },
    near: { p: [0, 1.05, 5.6], t: [0, 0.72, 0], fov: 28 },
    stack: { p: [0, 1.15, 5.5], t: [0, 0.98, 0], fov: 28 },
    hold: { p: [0.2, 1.0, 5.9], t: [0.14, 0.86, 0], fov: 28 },
    end: { p: [0.2, 1.0, 5.5], t: [0.14, 0.86, 0], fov: 28 },
  };
  return {
    group: root,
    update(lb, env) {
      const t = lb * SPB, ov = env.ov;
      // ---- hats
      const landed = hats.filter((h) => lb >= F.hat0 + h.i).length;
      const wob = kf(lb, [[F.wobble, 0], [F.wobble + 0.6, 1, easeOut], [F.wink - 0.4, 0.75], [F.wink, 0.1, o5], [24, 0.06]]);
      const sway = Math.sin((lb - F.wobble) * Math.PI * 1.5) * wob;
      for (const h of hats) {
        const at = F.hat0 + h.i, u = lb - at;
        h.g.visible = u > -0.75;
        if (!h.g.visible) continue;
        const fall = u < 0 ? lerp(3.6, 0, easeIn(seg(u, -0.75, 0))) : 0;
        const sq = u >= 0 ? kick(u, 0, 7) * Math.cos(u * 12) : 0;
        const lean = sway * 0.045 * (h.i + 1);
        h.g.position.set(h.hip ? 0 : lean * (h.y + 0.2) * 2.2, fall + sq * -0.02, 0);
        h.g.rotation.set(0, 0, h.hip ? 0 : -lean * 1.3 + (u < 0 ? (1 - seg(u, -0.75, 0)) * (h.i % 2 ? 0.5 : -0.5) : 0));
        h.g.scale.set(1 + sq * 0.12, 1 - sq * 0.16, 1 + sq * 0.12);
      }
      // ---- Clawd
      const hit = hats.reduce((a, h) => Math.max(a, kick(lb, F.hat0 + h.i, 7) * (lb >= F.hat0 + h.i ? 1 : 0)), 0);
      const arrive = kick(lb, F.card, 6) * (lb >= F.card ? 1 : 0);
      const wink = lb >= F.wink;
      clawd.pose({
        sy: 1 - hit * 0.16 - arrive * 0.2 * Math.cos((lb - F.card) * 9) + (wink ? kick(lb, F.wink, 7) * 0.1 : 0),
        roll: sway * 0.05, pos: [sway * 0.03, 0, 0],
        look: lb < F.hat0 ? kf(lb, [[F.card, [0, 0]], [8.4, [0, 0]], [8.6, [-0.9, 0], o5], [9.3, [-0.9, 0]], [9.5, [0.9, 0], o5], [9.9, [0.9, 0.4]]])
          : wink ? [0, 0] : [sway * 0.6, lb < F.wobble ? 0.9 : 0.6],
        aL: [0.15 + hit * 0.5 + wob * 0.55 + sway * 0.3, 0.15, 0, 1], aR: [0.15 + hit * 0.5 + wob * 0.55 - sway * 0.3, 0.15, 0, 1],
        legs: [0, 1, 2, 3].map((i) => sway * (i < 2 ? 0.2 : -0.2)),
        eye: lb >= F.hat0 && lb < F.wobble && hit > 0.4 ? 'squeeze' : lb >= F.wobble && lb < F.wink - 0.3 ? 'wide' : 'normal',
        wink: wink && lb < F.wink + 1.2 ? 1 : 0, blink: lb > F.wink + 1.2 ? blinkAt(t, 2.2, 0.4) : 0,
      });

      // ---- camera: crash zoom in, ease back as the stack grows
      let cam;
      if (lb < F.card) cam = mixCam(CAM.far, CAM.near, easeIn(seg(lb, F.slam, F.card)) * 0.985);
      else if (lb < F.hat0) cam = mixCam(CAM.near, CAM.stack, smooth(seg(lb, 9.2, 10)));
      else if (lb < F.title) cam = mixCam(CAM.stack, CAM.hold, smooth(seg(lb, F.wink - 0.5, F.title)));
      else cam = mixCam(CAM.hold, CAM.end, smooth(seg(lb, F.title, F.end)));
      cam = shakeCam(cam, t, Math.max(arrive * 0.8, hit * 0.3, wink ? kick(lb, F.wink, 5) * 0.3 : 0, lb >= F.title ? kick(lb, F.title, 4) * 0.5 : 0), 0.012);

      // ---- lettering
      if (lb < F.card) ov.speed(seg(lb, F.slam, F.slam + 0.3) * (1 - seg(lb, F.card - 0.1, F.card)) * 0.6, 'rgba(42,26,20,0.45)', 0.5, 0.52, Math.floor(lb * 6), 0.2);
      if (wink) {
        const [sx, sy] = project(cam, 0.31, 0.7, 0.3);
        sparkle(ov, sx, sy, seg(lb, F.wink, F.wink + 0.6), 150, '#ffffff');
      }
      const inv = lb >= F.title ? lerp(0.7, 0.06, o5(seg(lb, F.title, F.title + 0.35))) : 2;
      if (lb >= F.title) drawTitle(ov, lb - F.title, lb - F.title - 1, inv, (lb - F.title - 2) / 0.6);
      const fade = seg(lb, F.end - 1.2, F.end - 0.1);
      const fx = {
        aperture: 2.4, focus: Math.hypot(cam.p[1] - 0.7, cam.p[2]), bloom: 0.25, inv,
        flash: lb < F.card ? Math.max(kick(lb, F.slam, 5), 0) * 0.9 : Math.max(arrive * 0.5, lb >= F.title ? kick(lb, F.title, 9) * 0.4 : 0),
        zoom: lb < F.card ? seg(lb, F.slam + 0.4, F.card) * 0.8 : 0, fade,
      };
      return { cam, look: titleLook, fx, lightFocus: [0, 0.8, 0] };
    },
  };
}
