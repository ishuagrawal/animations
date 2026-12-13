// Clawd, extruded from refs/claude-mascot.png. One unit = 18 px of the reference:
// body 8.2 x 6, eyes 1 x 1 at +-2.5, arms 2 x 2 centred on the body, four legs 1.05 wide.
// The group origin is the point between the feet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { custom, glow, neon, toon } from '../gfx/materials.js';
import { clamp, lerp, TAU } from '../core/util.js';

export const ORANGE = '#da7758';
export const LEG = 2.22;
export const BODY_Y = LEG + 3;           // body centre above the feet
export const LEG_X = [-3.55, -1.54, 1.48, 3.55];

const box = (w, h, d, r = .22) => new RoundedBoxGeometry(w, h, d, 3, r);

function eyeMaterial(side) {
  return custom(/* glsl */`
    uniform float uOpen, uTilt, uSquint, uScale, uShape, uSide, uGlint, uRefl, uLookX, uLookY, uBrow;
    uniform sampler2D tRefl;
    uniform vec3 uInk;
    float sdSeg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)); }
    void main() {
      vec2 p = (vUv - .5) * 2.4 / uScale;          // eye square spans -.5 .. .5
      p -= vec2(uLookX, uLookY) * .18;
      float inside;
      float aa = fwidth(p.x) * 1.2;
      if (uShape < .5) {
        float top = -.5 + uOpen * 1.0 + uTilt * p.x * uSide;
        float bot = -.5 + uSquint * .62 * (1.0 - p.x * p.x * 1.2);
        float d = max(abs(p.x) - .5, max(p.y - min(top, .5), bot - p.y));
        float lid = max(abs(p.x) - .56, abs(p.y - bot - .02) - .045);
        inside = 1.0 - smoothstep(-aa, aa, d);
        if (uOpen < .12) inside = 1.0 - smoothstep(-aa, aa, max(abs(p.x) - .58, abs(p.y - uTilt * p.x * uSide * .6) - .08));
      } else if (uShape < 1.5) {                   // happy ^
        float d = min(sdSeg(p, vec2(-.55, -.18), vec2(0.0, .3)), sdSeg(p, vec2(0.0, .3), vec2(.55, -.18))) - .14;
        inside = 1.0 - smoothstep(-aa, aa, d);
      } else if (uShape < 2.5) {                   // X
        float d = min(sdSeg(p, vec2(-.45, -.45), vec2(.45, .45)), sdSeg(p, vec2(-.45, .45), vec2(.45, -.45))) - .13;
        inside = 1.0 - smoothstep(-aa, aa, d);
      } else {                                     // > <
        float sx = p.x * -uSide;
        float d = min(sdSeg(vec2(sx, p.y), vec2(-.45, .4), vec2(.35, 0.0)), sdSeg(vec2(sx, p.y), vec2(.35, 0.0), vec2(-.45, -.4))) - .13;
        inside = 1.0 - smoothstep(-aa, aa, d);
      }
      // inked brow stroke that follows the lid
      if (uBrow > 0.0) {
        float by = min(-.5 + uOpen + uTilt * p.x * uSide, .5) + .2 + (1.0 - p.x * p.x * 2.0) * .04;
        float w = .075 * (1.0 - smoothstep(.2, .68, abs(p.x))) + .015;
        float brow = (1.0 - smoothstep(w - aa, w + aa, abs(p.y - by))) * step(abs(p.x), .68);
        if (brow * uBrow > .5) { oColor = vec4(uInk * 3.0 + vec3(.1, .02, .06), 1.0); writeND(vW, normalize(vN)); return; }
      }
      if (inside < .5) discard;
      vec3 c = uInk;
      if (uRefl > 0.0) {
        // glossy black bead: a dim curved reflection low in the eye, a coloured crescent, two hard glints
        vec2 ruv = p * (1.0 + .5 * dot(p, p)) + .5;
        vec3 r = texture(tRefl, ruv).rgb;
        float pool = smoothstep(.25, -.3, p.y + p.x * p.x * .5);
        c += r * r * uRefl * pool * .85;
        float cres = smoothstep(.06, .0, abs(length(p - vec2(0.0, .08)) - .46)) * smoothstep(.02, -.2, p.y);
        c += mix(uRimB, uRimA, smoothstep(-.3, .3, p.x)) * cres * 1.1;
      }
      float g1 = length(p - vec2(.17, .17)) - .13;
      float g2 = length(p - vec2(-.2, -.06)) - .055;
      c = mix(c, vec3(1.5), (1.0 - smoothstep(-aa, aa, g1)) * uGlint);
      c = mix(c, vec3(1.25), (1.0 - smoothstep(-aa, aa, g2)) * uGlint);
      oColor = vec4(c, 1.0);
      writeND(vW, normalize(vN));
    }`, {
    uOpen: { value: 1 }, uTilt: { value: 0 }, uSquint: { value: 0 }, uScale: { value: 1 }, uShape: { value: 0 },
    uSide: { value: side }, uGlint: { value: 0 }, uRefl: { value: 0 }, tRefl: { value: null },
    uLookX: { value: 0 }, uLookY: { value: 0 }, uBrow: { value: 0 }, uInk: { value: new THREE.Color('#07030d') },
  });
}

// Scarf tail: a ribbon solved analytically from the knot so any frame can be rendered alone.
class Tail {
  constructor(len, width, color, edge) {
    this.n = 26; this.len = len; this.width = width;
    const verts = (this.n + 1) * 2;
    const idx = [];
    for (let i = 0; i < this.n; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const mk = (mat) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(verts * 2), 2));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
      return m;
    };
    this.cloth = mk(toon(color, { mask: 1, emissive: '#04202a', side: THREE.DoubleSide, rim: .4 }));
    this.stripe = mk(neon(edge, 1.35, { mask: 1, side: THREE.DoubleSide }));
  }
  // anchor, flow (direction it streams), wave amplitude, time, phase. World space.
  update(anchor, flow, amp, t, phase, scale) {
    const dir = flow.clone().normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(dir);
    if (side.lengthSq() < .01) side.set(1, 0, 0);
    side.normalize();
    const up = dir.clone().cross(side).normalize();
    const pts = [];
    const L = this.len * scale;
    for (let i = 0; i <= this.n; i++) {
      const s = i / this.n;
      const w = Math.sin(s * 9.5 - t * 13 + phase) * amp * s * scale;
      const w2 = Math.sin(s * 6.1 - t * 8.3 + phase * 2.1) * amp * .7 * s * scale;
      pts.push(anchor.clone().addScaledVector(dir, s * L).addScaledVector(up, w).addScaledVector(side, w2)
        .add(new THREE.Vector3(0, -s * s * L * .12 * (1 - clamp(flow.length() / 3)), 0)));
    }
    const write = (mesh, from, to) => {
      const p = mesh.geometry.attributes.position, n = mesh.geometry.attributes.normal, u = mesh.geometry.attributes.uv;
      for (let i = 0; i <= this.n; i++) {
        const s = i / this.n;
        const tan = pts[Math.min(i + 1, this.n)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
        const wd = tan.clone().cross(side).normalize();
        const twist = Math.sin(s * 5 - t * 6 + phase) * .9 * s;
        wd.applyAxisAngle(tan, twist);
        const half = this.width * scale * .5 * (1 - s * .45);
        const nrm = tan.clone().cross(wd).normalize();
        for (let k = 0; k < 2; k++) {
          const f = k ? to : from;
          const v = pts[i].clone().addScaledVector(wd, half * f).addScaledVector(nrm, mesh === this.stripe ? .03 * scale : 0);
          p.setXYZ(i * 2 + k, v.x, v.y, v.z);
          n.setXYZ(i * 2 + k, nrm.x, nrm.y, nrm.z);
          u.setXY(i * 2 + k, s, k);
        }
      }
      p.needsUpdate = n.needsUpdate = u.needsUpdate = true;
    };
    write(this.cloth, -1, 1);
    write(this.stripe, .55, .82);
  }
}

function makeBlade(len) {
  const s = new THREE.Shape();
  s.moveTo(0, -.34); s.lineTo(len * .62, -.3); s.lineTo(len, .12); s.lineTo(len * .7, .12); s.lineTo(len * .62, .34);
  s.lineTo(0, .34); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .07, bevelThickness: .07, bevelSegments: 1 });
  g.translate(0, 0, -.11);
  return g;
}

// The factor-fork: two blades (one for each prime) driven by a ring of spinning sieve fins.
function makeGauntlet() {
  const g = new THREE.Group();
  const metal = toon('#3a4a8c', { mask: 1, emissive: '#05061c' });
  const dark = toon('#1b1c46', { mask: 1 });
  const lime = toon('#d9ef8a', { mask: 1, emissive: '#2a3008' });
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 1.9, 10), metal);
  cuff.rotation.z = Math.PI / 2; cuff.position.x = 1.35; g.add(cuff);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.62, .16, 6, 10), dark);
  lip.rotation.y = Math.PI / 2; lip.position.x = 2.3; g.add(lip);
  const fins = new THREE.Group(); fins.position.x = .35; g.add(fins);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    const f = new THREE.Mesh(box(.3, 1.0, .34, .08), i % 2 ? dark : metal);
    f.position.set(0, Math.cos(a) * 1.85, Math.sin(a) * 1.85); f.rotation.x = a;
    fins.add(f);
  }
  const coils = [];
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(1.72 - i * .02, .075, 6, 24), neon('#ff2bb0', 2.0, { mask: 1 }));
    c.rotation.y = Math.PI / 2; c.position.x = .85 + i * .45; g.add(c); coils.push(c);
  }
  const blades = new THREE.Group(); blades.position.x = 2.2; g.add(blades);
  const edges = [];
  for (const s of [1, -1]) {
    const b = new THREE.Mesh(makeBlade(4.6), lime);
    b.position.y = s * .72; b.scale.y = s;
    blades.add(b);
    const e = new THREE.Mesh(box(3.2, .09, .12, .03), neon(s > 0 ? '#ff2bb0' : '#19e6ff', 2.4, { mask: 1 }));
    e.position.set(1.7, s * .72, .24); blades.add(e); edges.push(e);
    for (let k = 0; k < 3; k++) {
      const rivet = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .1, 8), dark);
      rivet.rotation.x = Math.PI / 2; rivet.position.set(.35 + k * .5, s * .72 - s * .16, .2); blades.add(rivet);
    }
  }
  const core = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), glow('#ff2bb0', 1, { depthTest: false }));
  core.position.set(2.2, 0, 1.4); g.add(core);
  g.userData = { fins, coils, blades, core };
  return g;
}

export class Clawd {
  constructor(o = {}) {
    const { scarf = true, glowLift = '#2c0f10', color = ORANGE, tint = ['#12a9c4', '#0d8ba6', '#c9fff6'] } = o;
    this.root = new THREE.Group();
    this.skin = toon(color, { mask: 1, emissive: glowLift, unique: true, rim: .35, dots: .8 });
    const skin = this.skin;

    this.core = new THREE.Group(); this.root.add(this.core);         // squash & stretch about the feet
    this.torso = new THREE.Group(); this.torso.position.y = BODY_Y; this.core.add(this.torso);
    this.body = new THREE.Mesh(box(8.2, 6, 4.6, .32), skin); this.torso.add(this.body);

    this.eyes = [-1, 1].map(s => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), eyeMaterial(s));
      m.position.set(s * 2.5, 1.52, 2.315);
      this.torso.add(m);
      return m;
    });

    this.arms = [-1, 1].map(s => {
      const pivot = new THREE.Group(); pivot.position.set(s * 3.9, 0, 0); this.torso.add(pivot);
      const mesh = new THREE.Mesh(box(2.2, 2, 2.1, .22), skin); mesh.position.x = s * 1.2; pivot.add(mesh);
      pivot.userData = { side: s, mesh };
      return pivot;
    });

    this.legs = LEG_X.map((x, i) => {
      const pivot = new THREE.Group(); pivot.position.set(x, LEG + .25, 0); this.core.add(pivot);
      const mesh = new THREE.Mesh(box(1.05, LEG + .4, 2.5, .18), skin); mesh.position.y = -(LEG + .4) / 2 + .15; pivot.add(mesh);
      pivot.userData = { i, mesh };
      return pivot;
    });

    this.tails = [];
    this.scarfOn = scarf;
    if (scarf) {
      const band = new THREE.Mesh(box(8.42, .95, 4.84, .3), toon(tint[0], { mask: 1, emissive: '#04202a', rim: .4 }));
      band.position.y = -1.62; this.torso.add(band);
      const stripe = new THREE.Mesh(box(8.46, .16, 4.88, .06), neon(tint[2], 1.2, { mask: 1 }));
      stripe.position.y = -1.45; this.torso.add(stripe);
      const knot = new THREE.Mesh(box(1.3, 1.3, 1.5, .3), toon(tint[1], { mask: 1, emissive: '#031c24' }));
      knot.position.set(-3.7, -1.62, -2.3); this.torso.add(knot);
      this.knot = knot;
      this.tails = [new Tail(11, 1.5, tint[0], tint[2]), new Tail(8.5, 1.15, tint[1], '#ff6fd0')];
      this.tailGroup = new THREE.Group();
      for (const t of this.tails) this.tailGroup.add(t.cloth, t.stripe);
    }

    this.gauntlet = makeGauntlet();
    this.gauntlet.visible = false;
    this.arms[1].add(this.gauntlet);
    this.flow = new THREE.Vector3(-1, .15, -.5);
    this.flutter = .9;
    this.reset();
  }

  addTo(scene) {
    scene.add(this.root);
    if (this.tailGroup) scene.add(this.tailGroup);
    return this;
  }

  reset() {
    this.core.scale.set(1, 1, 1);
    this.torso.rotation.set(0, 0, 0); this.torso.position.set(0, BODY_Y, 0);
    for (const a of this.arms) { a.rotation.set(0, 0, 0); a.scale.set(1, 1, 1); a.position.set(a.userData.side * 3.9, 0, 0); }
    for (const l of this.legs) { l.rotation.set(0, 0, 0); l.scale.set(1, 1, 1); l.position.set(LEG_X[l.userData.i], LEG + .25, 0); }
    this.face();
    return this;
  }

  face(o = {}) {
    const { open = 1, tilt = 0, squint = 0, scale = 1, shape = 0, glint = .0, refl = 0, reflTex = null, lookX = 0, lookY = 0, wink = null, brow = 0 } = o;
    for (const e of this.eyes) {
      const u = e.material.uniforms;
      u.uOpen.value = open; u.uTilt.value = tilt; u.uSquint.value = squint; u.uScale.value = scale; u.uShape.value = shape;
      u.uGlint.value = glint; u.uBrow.value = brow; u.uRefl.value = refl; u.tRefl.value = reflTex; u.uLookX.value = lookX; u.uLookY.value = lookY;
      if (wink !== null && u.uSide.value === wink) u.uShape.value = 1;
    }
  }

  // squash > 1 stretches tall, < 1 flattens; volume is preserved
  squash(s) { this.core.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); }

  // Arm: raise (+ up), swing (+ forward), reach (extension).
  arm(i, raise = 0, swing = 0, reach = 0) {
    const a = this.arms[i], s = a.userData.side;
    a.rotation.set(0, -s * swing, s * raise);
    a.userData.mesh.position.x = s * (1.2 + reach);
  }
  leg(i, swing = 0, splay = 0, len = 1) {
    const l = this.legs[i];
    l.rotation.set(swing, 0, splay);
    l.scale.y = len;
  }

  run(phase, amp = 1) {
    const c = Math.sin(phase * TAU), c2 = Math.sin(phase * TAU + Math.PI);
    this.leg(0, c * .95 * amp, -.08); this.leg(2, c * .75 * amp);
    this.leg(1, c2 * .75 * amp); this.leg(3, c2 * .95 * amp, .08);
    this.arm(0, -.15 + c2 * .35, c2 * .9 * amp);
    this.arm(1, -.15 + c * .35, c * .9 * amp);
    const bob = Math.abs(Math.cos(phase * TAU)) * .75 * amp;
    this.torso.position.y = BODY_Y + bob;
    for (const l of this.legs) l.position.y = LEG + .25 + bob;
  }

  breathe(t, amt = 1) {
    const b = Math.sin(t * 2.6) * .11 * amt;
    this.torso.position.y = BODY_Y + b;
    this.arm(0, Math.sin(t * 2.6 - .5) * .05 * amt);
    this.arm(1, Math.sin(t * 2.6 - .5) * .05 * amt);
  }

  gaunt(on, extend = 1, charge = 1, t = 0) {
    this.gauntlet.visible = on;
    if (!on) return;
    const { fins, coils, blades, core } = this.gauntlet.userData;
    this.gauntlet.position.set(.9, 0, 0);
    fins.rotation.x = t * (2 + charge * 14);
    blades.scale.set(Math.max(.02, extend), Math.max(.02, extend), 1);
    coils.forEach((c, i) => c.scale.setScalar(1 + Math.max(0, Math.sin(t * 18 - i * 1.3)) * .09 * charge));
    core.material.uniforms.uFade.value = charge * (.45 + .15 * Math.sin(t * 31));
  }

  // Call after posing: places the scarf tails in the world.
  update(t) {
    this.root.updateMatrixWorld(true);
    if (!this.scarfOn || !this.knot) return;
    const scale = this.root.scale.x;
    const a = new THREE.Vector3();
    this.knot.getWorldPosition(a);
    this.tails[0].update(a, this.flow, this.flutter, t, 0, scale);
    this.tails[1].update(a.clone().add(new THREE.Vector3(.2 * scale, -.5 * scale, 0)), this.flow.clone().add(new THREE.Vector3(0, -.35, .15)), this.flutter * 1.15, t, 2.4, scale);
  }
}
