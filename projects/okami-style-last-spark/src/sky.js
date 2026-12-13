// Sky, sun, far mountains, clouds and wind — the painted backdrop.
//   • a dome: flat colour overhead (the game's day sky has no gradient), soft-edged horizontal colour
//     bands near the horizon at dawn and dusk (measured dusk ramp #1e1a4b → … → #ede6c2)
//   • the sun: a swirling red-orange disc with a black rim and 16 alternating flame rays (Ōkami)
//   • far mountains: painted blue-grey silhouettes with snow, no ink, sinking into haze; plus one
//     great peak drawn as a single ink line (the game's Fuji)
//   • kasumi bands: flat stacked rounded cloud bands on the horizon, no outline
//   • swirl clouds: puffy outlined clouds with ink spirals, mid-distance
//   • wind ribbons: white-cyan glowing ribbons that loop through the sky
import * as THREE from 'three';
import { Ink, Wash } from './ink.js';
import { clamp, lerp, smooth, colorTrack, track, hash, rng, TAU } from './kit.js';
import { fbm, vnoise } from './terrain.js';

const SKY_VS = `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`;
const SKY_FS = `
precision highp float;
varying vec3 vDir;
uniform vec3 uTop, uB0, uB1, uB2, uB3;
uniform float uBand, uSunAz;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main() {
  vec3 d = normalize(vDir);
  float el = d.y;
  float az = atan(d.x, d.z);
  // bands bend up toward the sun's azimuth (the glow side) and wobble like a wash
  float toward = 0.5 + 0.5 * cos(az - uSunAz);
  float wob = (vn(vec2(az * 3.0, 0.5)) - 0.5) * 0.03;
  float e = el - wob - 0.02 * toward;
  vec3 c = uTop;
  float k = uBand;
  c = mix(c, uB0, smoothstep(0.32 * k + 0.02, 0.22 * k, e) * (0.55 + 0.45 * toward));
  c = mix(c, uB1, smoothstep(0.2 * k + 0.015, 0.12 * k, e) * (0.4 + 0.6 * toward));
  c = mix(c, uB2, smoothstep(0.1 * k + 0.012, 0.05 * k, e) * (0.3 + 0.7 * toward));
  c = mix(c, uB3, smoothstep(0.04 * k + 0.01, 0.0, e) * (0.2 + 0.8 * toward));
  // below the horizon: the haze colour (hidden by terrain mostly)
  c = mix(c, uB3, smoothstep(0.0, -0.05, el));
  gl_FragColor = vec4(c, 1.0);
}`;

function sunTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  // 16 alternating flame rays
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, len = i % 2 ? 0.36 : 0.47, w = i % 2 ? 0.075 : 0.1;
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.globalAlpha = 0.65;
    g.fillStyle = i % 2 ? '#e8743a' : '#d6403c';
    g.beginPath();
    g.moveTo(-S * w * 0.5, -S * 0.17);
    g.quadraticCurveTo(-S * w * 0.15, -S * len * 0.75, 0, -S * len);
    g.quadraticCurveTo(S * w * 0.35, -S * len * 0.7, S * w * 0.5, -S * 0.17);
    g.closePath(); g.fill();
    g.restore();
  }
  g.globalAlpha = 1;
  // the disc: swirling reds with a black rim
  const r = S * 0.2;
  const grd = g.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
  grd.addColorStop(0, '#f08a4a'); grd.addColorStop(0.6, '#e45b33'); grd.addColorStop(1, '#bd4320');
  g.fillStyle = grd; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(160,48,24,0.8)'; g.lineWidth = S * 0.012; g.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    g.beginPath();
    for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * TAU * 1.4 + k * 2.1, rr = r * (0.15 + 0.7 * u); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
  g.strokeStyle = '#060403'; g.lineWidth = S * 0.018;
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// a far mountain range as a curved strip with a painted silhouette top
function range(radius, a0, a1, base, peak, seed, col, snow, layer) {
  const N = 220, pos = [], colA = [], idx = [];
  const ct = new THREE.Color(col), cs = new THREE.Color(snow), cb = new THREE.Color(col).lerp(new THREE.Color(0xdfe6ee), 0.55);
  for (let i = 0; i <= N; i++) {
    const a = lerp(a0, a1, i / N);
    const u = i / N;
    const h = base + peak * (Math.pow(fbm(u * 6 + seed, seed * 0.3, 5), 1.6) * 1.8 + 0.12 * Math.sin(u * 40 + seed));
    const x = Math.sin(a) * radius, z = Math.cos(a) * radius;
    pos.push(x, h, z, x, -40, z);
    // snow on the top quarter of the tall bits, a wash fading down to haze
    const c1 = ct.clone().lerp(cs, smooth(base + peak * 0.75, base + peak * 0.95, h) * 0.9);
    colA.push(c1.r, c1.g, c1.b, cb.r, cb.g, cb.b);
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  m.layers.set(2);
  m.renderOrder = -10 + layer;
  return m;
}

// kasumi: flat stacked rounded bands (canvas) on billboards at the horizon
function kasumiTexture(seed) {
  const W = 1024, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const R = rng(seed);
  for (let k = 0; k < 3; k++) {
    const y = H * (0.3 + k * 0.22), x0 = W * (0.05 + R() * 0.2), x1 = W * (0.75 + R() * 0.2), r = H * (0.09 + R() * 0.04);
    g.fillStyle = `rgba(255,255,255,${0.85 - k * 0.15})`;
    g.beginPath(); g.moveTo(x0, y + r); g.arc(x0, y, r, Math.PI / 2, Math.PI * 1.5); g.lineTo(x1, y - r); g.arc(x1, y, r, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// an Ōkami swirl cloud: a cluster of puffs (white, outlined) with ink spiral curls on its face
export function swirlCloud(seed, size = 20) {
  const g = new THREE.Group();
  const R = rng(seed);
  const mat = Ink(0xf7f5ee, { shade: 0xc8d8ff, shadeAmt: 0.55, rag: 0.4, texAmt: 0.04, line: size * 0.012, selfLit: 0.12 });
  const geo = new THREE.SphereGeometry(1, 40, 24);
  const n = 7 + Math.floor(R() * 5);
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5;
    const r = size * (0.18 + 0.14 * Math.sin(Math.PI * (u + 0.5)) + 0.06 * R());
    const m = new THREE.Mesh(geo, mat);
    m.position.set(u * size * 1.1, r * 0.35 + R() * size * 0.08, (R() - 0.5) * size * 0.25);
    m.scale.set(r * 1.1, r * 0.78, r * 0.7);
    m.userData.line = size * 0.012;
    g.add(m);
    puffs.push(m);
  }
  // spiral curls (ink) on the front of the biggest puffs
  const ink = new THREE.MeshBasicMaterial({ color: 0x0a0806 });
  for (let k = 0; k < 3; k++) {
    const p = puffs[Math.floor(n * (0.25 + 0.25 * k))];
    const pts = [];
    const turns = 1.4;
    for (let i = 0; i <= 50; i++) {
      const u = i / 50, a = u * TAU * turns, rr = (0.15 + 0.6 * u);
      pts.push(new THREE.Vector3(Math.cos(a) * rr * 0.9, Math.sin(a) * rr * 0.7, 0));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.025, 6), ink);
    tube.position.copy(p.position).add(new THREE.Vector3(0, 0, p.scale.z * 0.98));
    tube.scale.set(p.scale.x * 0.55, p.scale.y * 0.55, 1);
    tube.layers.set(1);
    g.add(tube);
  }
  return g;
}

// wind ribbon: a looping curve drawn as a travelling glowing stroke (white core, cyan halo)
function windRibbon(seed, center, scale) {
  const R = rng(seed);
  const pts = [];
  const loops = 1 + Math.floor(R() * 2);
  for (let i = 0; i <= 120; i++) {
    const u = i / 120;
    const a = u * TAU * loops + R() * 0.0;
    const x = (u - 0.5) * 2.4 + Math.cos(a) * 0.35 * Math.sin(Math.PI * u);
    const y = Math.sin(a) * 0.35 * Math.sin(Math.PI * u) + 0.3 * Math.sin(u * 3 + seed);
    const z = Math.sin(a * 0.5) * 0.3;
    pts.push(new THREE.Vector3(x, y, z).multiplyScalar(scale).add(center));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mk = (r, col, op) => {
    const geo = new THREE.TubeGeometry(curve, 360, r, 8);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uHead: { value: 0 }, uLen: { value: 0.35 }, uCol: { value: new THREE.Color(col) }, uOp: { value: op } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uHead, uLen, uOp; uniform vec3 uCol;
        void main(){ float d = uHead - vUv.x; if (d < 0.0 || d > uLen) discard; float k = 1.0 - d / uLen; float tip = smoothstep(0.0, 0.04, d);
          gl_FragColor = vec4(uCol * uOp * k * tip, 1.0); }`,
    });
    const m = new THREE.Mesh(geo, mat);
    m.layers.set(1);
    m.frustumCulled = false;
    return m;
  };
  const g = new THREE.Group();
  const halo = mk(scale * 0.03, 0x6fd4ff, 0.35), core = mk(scale * 0.011, 0xffffff, 0.95);
  g.add(halo, core);
  g.userData.set = (head, len) => { for (const m of [halo, core]) { m.material.uniforms.uHead.value = head; m.material.uniforms.uLen.value = len; } };
  return g;
}

export function buildSky(scene) {
  const U = { uTop: { value: new THREE.Color() }, uB0: { value: new THREE.Color() }, uB1: { value: new THREE.Color() }, uB2: { value: new THREE.Color() }, uB3: { value: new THREE.Color() }, uBand: { value: 1 }, uSunAz: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4000, 64, 32), new THREE.ShaderMaterial({ uniforms: U, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false }));
  dome.layers.set(1);
  dome.frustumCulled = false;
  dome.renderOrder = -100;
  scene.add(dome);
  // sun
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: sunTexture(), transparent: true, depthWrite: false, fog: false }));
  sun.layers.set(1);
  sun.renderOrder = -90;
  scene.add(sun);
  // far mountains: three painted layers + the ink-line peak
  const ranges = new THREE.Group();
  ranges.add(range(1500, -Math.PI, Math.PI, 30, 260, 1.3, 0x8fb0c8, 0xf2f2ee, 0));
  ranges.add(range(1000, -Math.PI, Math.PI, 10, 190, 4.7, 0x729ebe, 0xeeeeea, 1));
  ranges.add(range(650, -Math.PI * 0.55, Math.PI * 0.55, -5, 120, 8.1, 0x5f8a8a, 0xe8ece6, 2));
  scene.add(ranges);
  // the ink-line peak (a Fuji drawn with one stroke) in the east-north-east
  const peak = new THREE.Group();
  {
    const pts = [];
    for (let i = 0; i <= 80; i++) {
      const u = i / 80 - 0.5;
      const y = 320 * (1 - Math.pow(Math.abs(u) * 2, 0.62)) * (Math.abs(u) < 0.06 ? 0.985 + 0.02 * Math.cos(u * 140) : 1);
      pts.push(new THREE.Vector3(u * 900, y + 10 * fbm(u * 8, 1.0), 0));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 3.2, 6), new THREE.MeshBasicMaterial({ color: 0x0b0a10 }));
    tube.layers.set(1);
    peak.add(tube);
    // two short ridge strokes down its flank
    for (const s of [-1, 1]) {
      const r = [];
      for (let i = 0; i <= 20; i++) { const u = i / 20; r.push(new THREE.Vector3(s * (20 + u * 120), 300 - u * 160 - 10 * Math.sin(u * 5), 0)); }
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r), 40, 2.0, 5), tube.material);
      tb.layers.set(1);
      peak.add(tb);
    }
    peak.position.set(1300, 20, 900);
    peak.lookAt(0, 40, 0);
    peak.renderOrder = -9;
    scene.add(peak);
  }
  // kasumi bands around the horizon
  const kas = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU + 0.2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(700, 175), new THREE.MeshBasicMaterial({ map: kasumiTexture(i + 3), transparent: true, depthWrite: false, opacity: 0.7, fog: false }));
    m.position.set(Math.sin(a) * 1250, 70 + 60 * hash(i), Math.cos(a) * 1250);
    m.lookAt(0, m.position.y, 0);
    m.layers.set(1);
    m.renderOrder = -8;
    kas.add(m);
  }
  scene.add(kas);
  // swirl clouds in the mid-distance
  const swirls = new THREE.Group();
  const SW = [[-140, 90, 160, 24], [160, 110, 220, 30], [-60, 120, 320, 34], [220, 75, 40, 22], [-240, 85, 60, 26], [80, 140, 420, 40], [-200, 130, 300, 30]];
  SW.forEach(([x, y, z, s], i) => { const c = swirlCloud(i * 7 + 1, s); c.position.set(x, y, z); c.lookAt(0, y, 40); swirls.add(c); });
  scene.add(swirls);
  // wind ribbons high over the mountain
  const ribbons = [];
  const RB = [[[-30, 70, 60], 60], [[40, 85, 110], 70], [[-10, 95, 160], 80], [[30, 60, 20], 45]];
  RB.forEach(([c, s], i) => { const r = windRibbon(i * 13 + 5, new THREE.Vector3(...c), s); scene.add(r); ribbons.push(r); });

  const sunDir = new THREE.Vector3();
  // backdrop materials the curse tints (they are unlit, so the Ink curse field doesn't reach them)
  const tintMats = new Set();
  for (const g of [ranges, kas, swirls]) g.traverse((o) => { if (o.isMesh && o.material && !o.material.userData.noTint) tintMats.add(o.material); });
  for (const m of tintMats) m.userData.base = m.color.clone();
  return {
    dome, sun, ranges, kas, swirls, ribbons, U,
    sunDir,
    update(t, camera, env) {
      // colours and sun
      env.top && U.uTop.value.copy(env.top);
      U.uB0.value.copy(env.b0); U.uB1.value.copy(env.b1); U.uB2.value.copy(env.b2); U.uB3.value.copy(env.b3);
      U.uBand.value = env.band;
      sunDir.copy(env.sunDir).normalize();
      U.uSunAz.value = Math.atan2(sunDir.x, sunDir.z);
      dome.position.copy(camera.position);
      sun.position.copy(camera.position).addScaledVector(sunDir, 3000);
      sun.quaternion.copy(camera.quaternion);
      sun.rotateZ(t * 0.05);
      sun.scale.setScalar(env.sunSize ?? 520);
      sun.visible = sunDir.y > -0.08 && (env.sunSize ?? 520) > 2;
      // the curse tints the painted backdrop; the wind ribbons fade out under it
      const tint = env.tint;
      for (const m of tintMats) { if (tint) m.color.copy(m.userData.base).multiply(tint); else m.color.copy(m.userData.base); }
      for (const r of ribbons) r.visible = (env.ribbons ?? 1) > 0.02;
      for (const r of ranges.children) r.position.set(camera.position.x * 0.9, 0, camera.position.z * 0.9);
      kas.position.set(camera.position.x, 0, camera.position.z);
      // ribbons: each travels along its loop, staggered
      ribbons.forEach((r, i) => {
        const period = 5.5 + i * 1.3;
        const ph = ((t + i * 2.1) % period) / period;
        r.userData.set(ph * 1.5, 0.38);
      });
      swirls.children.forEach((c, i) => { c.position.x += 0; c.rotation.z = 0.02 * Math.sin(t * 0.2 + i); });
    },
  };
}
