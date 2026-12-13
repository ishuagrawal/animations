// The colour card. A studio cove — floor sweeping up into a back wall — drawn analytically by one
// full-screen shader so it is a perfectly even field of colour, yet still a real place: it writes
// true depth, takes shadows (a shadow-catcher lies on the floor), has a pool of light under the
// subject, and its graphics (dots, rays, grid, code rain, the big role glyph, paint) are anchored
// to the wall so they parallax when the camera moves.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lerp, canvasTex, MONO } from './kit.js';

export const WALL_Z = -7;

const BG_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform mat4 uInvVP, uVP; uniform vec3 uCam;
  uniform vec3 uWall, uWallTop, uFloor, uPatCol, uIconCol, uRainCol;
  uniform vec4 uPat;   // dots, stripes, rays, grid
  uniform vec4 uPat2;  // rain, ring radius, ring amount, floor grid
  uniform vec4 uSpot;  // x, y, radius, amount
  uniform vec4 uIcon;  // x, y, height, amount
  uniform vec3 uRay;   // centre x, y, rotation
  uniform float uIconRot, uTime, uPool, uPaint, uDotDir;
  uniform sampler2D tIcon, tGlyph, tPaint;
  const float WZ = ${WALL_Z.toFixed(1)};
  float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){
    vec4 f = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 rd = normalize(f.xyz / f.w - uCam);
    float tW = rd.z < -1e-5 ? (WZ - uCam.z) / rd.z : 1e9;
    float tF = rd.y < -1e-5 ? -uCam.y / rd.y : 1e9;
    bool onFloor = tF < tW;
    vec3 P = uCam + rd * min(min(tF, tW), 400.0);
    // s: distance along the cove — negative on the floor (toward camera), positive up the wall
    float s = onFloor ? -(P.z - WZ) : P.y;
    vec2 q = vec2(P.x, s);

    vec3 base = mix(uFloor, uWall, smoothstep(-5.5, 1.4, s));
    base = mix(base, uWallTop, smoothstep(1.2, 7.5, s));
    if (onFloor) {
      float r = length(P.xz - vec2(0.0, 0.3));
      base *= 1.0 + uPool * exp(-r * r / 7.0);
    }
    vec2 sd = (q - uSpot.xy) / vec2(1.35, 1.0);
    base *= 1.0 + uSpot.w * exp(-dot(sd, sd) / (uSpot.z * uSpot.z));

    // graphics live on the wall and fade out as the cove rolls down into the floor
    float wallK = smoothstep(-1.6, 0.6, s);
    float pat = 0.0;
    if (uPat.x > 0.001) {
      mat2 R = mat2(0.866, -0.5, 0.5, 0.866);
      vec2 g = R * q / 0.34;
      float grad = clamp(0.5 + (q.x * cos(uDotDir) + (s - 2.5) * sin(uDotDir)) * 0.11, 0.0, 1.0);
      float rad = grad * 0.62;
      float aa = fwidth(g.x) * 1.2;
      pat = max(pat, uPat.x * (1.0 - smoothstep(rad - aa, rad + aa, length(fract(g) - 0.5))) * step(0.02, grad));
    }
    if (uPat.y > 0.001) {
      float v = (q.x + q.y * 0.7) / 1.5 - uTime * 0.06;
      float aa = fwidth(v) * 1.2;
      float st = abs(fract(v) - 0.5) * 2.0;
      pat = max(pat, uPat.y * smoothstep(0.5 - aa, 0.5 + aa, st));
    }
    if (uPat.z > 0.001) {
      vec2 d = q - uRay.xy;
      float a = atan(d.y, d.x) + uRay.z;
      float w = a / 6.2831853 * 18.0;
      float aa = fwidth(w) * 1.2;
      float st = abs(fract(w) - 0.5) * 2.0;
      pat = max(pat, uPat.z * smoothstep(0.5 - aa, 0.5 + aa, st) * smoothstep(0.3, 1.6, length(d)));
    }
    if (uPat.w > 0.001) {
      vec2 gq = q / 0.62;
      vec2 gl = abs(fract(gq - 0.5) - 0.5) / max(fwidth(gq), vec2(1e-4));
      pat = max(pat, uPat.w * (1.0 - min(min(gl.x, gl.y) / 1.3, 1.0)));
    }
    base = mix(base, uPatCol, pat * wallK);
    if (uPat2.w > 0.001 && onFloor) {
      vec2 gq = P.xz / 0.62;
      vec2 gl = abs(fract(gq - 0.5) - 0.5) / max(fwidth(gq), vec2(1e-4));
      float line = 1.0 - min(min(gl.x, gl.y) / 1.3, 1.0);
      base = mix(base, uPatCol, line * uPat2.w * smoothstep(-22.0, -3.0, s));
    }
    // the role glyph
    if (uIcon.w > 0.001) {
      vec2 iq = (q - uIcon.xy) / uIcon.z;
      float c = cos(uIconRot), sn = sin(uIconRot);
      iq = mat2(c, -sn, sn, c) * iq + 0.5;
      if (iq.x > 0.0 && iq.x < 1.0 && iq.y > 0.0 && iq.y < 1.0) base = mix(base, uIconCol, texture2D(tIcon, iq).a * uIcon.w * wallK);
    }
    // code rain
    if (uPat2.x > 0.001) {
      float cw = 0.2;
      float colId = floor(q.x / cw);
      float sp = 1.6 + h11(colId) * 2.6;
      float yy = q.y + uTime * sp + h11(colId + 7.0) * 30.0;
      float row = floor(yy / cw);
      float head = fract(-(yy) / (cw * 26.0) + 0.0);
      float trail = pow(head, 5.0);
      float gid = floor(h21(vec2(colId, row + floor(uTime * (2.0 + h11(colId + 3.0) * 5.0)))) * 64.0);
      vec2 cell = vec2(fract(q.x / cw), fract(yy / cw));
      vec2 guv = (vec2(mod(gid, 8.0), floor(gid / 8.0)) + cell) / 8.0;
      float gm = texture2D(tGlyph, guv).r;
      float on = step(0.35, h11(colId + 19.0));
      vec3 rc = mix(uRainCol, vec3(1.0), smoothstep(0.9, 1.0, head)) * (0.12 + 1.9 * trail);
      base += rc * gm * on * uPat2.x * smoothstep(-3.0, 1.0, s);
    }
    // shock ring
    if (uPat2.z > 0.001) {
      float rr = length(q - uRay.xy);
      base = mix(base, uPatCol, uPat2.z * smoothstep(0.35, 0.0, abs(rr - uPat2.y)) * wallK);
    }
    // paint laid over the cove (wall and floor share one canvas)
    if (uPaint > 0.001) {
      vec2 puv = vec2(q.x / 20.0 + 0.5, (s + 12.0) / 19.5);
      if (puv.x > 0.0 && puv.x < 1.0 && puv.y > 0.0 && puv.y < 1.0) {
        vec4 pc = texture2D(tPaint, puv);
        base = mix(base, pc.rgb, pc.a * uPaint);
      }
    }
    vec4 cp = uVP * vec4(P, 1.0);
    gl_FragDepth = clamp(cp.z / cp.w * 0.5 + 0.5, 0.0, 0.999999);
    gl_FragColor = vec4(base, 0.0);
  }`;

// 8×8 atlas of terminal-ish glyphs for the code rain
function glyphAtlas() {
  const t = canvasTex(512, 512, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 512, 512);
    g.fillStyle = '#fff';
    g.font = `700 46px ${MONO}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const chars = '01{}[]()<>=+-*/;:#$%&!?_|\\^~ABCDEFXYZabcdefghkmnpqrstuvwxyz23456789';
    for (let i = 0; i < 64; i++) g.fillText(chars[i % chars.length], (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34);
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// ---- looks ---------------------------------------------------------------------------------
const COLOR_KEYS = new Set(['wall', 'wallTop', 'floor', 'col', 'sky', 'ground', 'patCol', 'iconCol', 'rainCol', 'shadowCol']);
export const BASE_LOOK = {
  wall: 0xd97757, wallTop: 0xd97757, floor: 0xe08766, pool: 0.22, spot: [0, 1.2, 3.2, 0.14],
  patCol: 0xffffff, dots: 0, dotDir: -0.6, stripes: 0, rays: 0, grid: 0, floorGrid: 0, rain: 0, rainCol: 0x39ff88,
  ray: [0, 0.9, 0], ring: [0, 0],
  icon: null, iconPos: [2.6, 2.4, 3.6], iconAmt: 0, iconCol: 0xffffff, iconRot: 0,
  paint: 0,
  shadowCol: 0x5a2212, shadowOp: 0.42,
  key: { col: 0xfff3e2, i: 2.25, dir: [-3.2, 6.5, 5.5] },
  hemi: { sky: 0xffffff, ground: 0xd97757, i: 0.72 },
  rimA: { col: 0xffffff, i: 0.9, dir: [-5, 3, -5] },
  rimB: { col: 0xffffff, i: 0.7, dir: [5, 2.5, -4] },
  env: 0.42,
  pl: [{ col: 0xffffff, i: 0, pos: [0, 1, 1], dist: 6 }, { col: 0xffffff, i: 0, pos: [0, 1, 1], dist: 6 }, { col: 0xffffff, i: 0, pos: [0, 1, 1], dist: 6 }],
};
const _a = new THREE.Color(), _b = new THREE.Color();
function mixVal(key, a, b, k) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (typeof a === 'number' && typeof b === 'number') return COLOR_KEYS.has(key) ? _a.set(a).lerp(_b.set(b), k).getHex() : lerp(a, b, k);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => mixVal(key, v, b[i], k));
  if (a && b && typeof a === 'object' && !a.isTexture) {
    const out = {};
    for (const kk of new Set([...Object.keys(a), ...Object.keys(b)])) out[kk] = mixVal(kk, a[kk], b[kk], k);
    return out;
  }
  return k < 0.5 ? a : b;
}
// blend two looks (numbers lerp, colours lerp in linear light, everything else switches at 50%)
export const mixLook = (a, b, k) => (k <= 0 ? a : k >= 1 ? b : mixVal('', a, b, k));
// a look = the base with overrides (one level deep for the light objects)
export function look(o) {
  const out = { ...BASE_LOOK, ...o };
  for (const kk of ['key', 'hemi', 'rimA', 'rimB']) out[kk] = { ...BASE_LOOK[kk], ...(o[kk] ?? {}) };
  out.pl = BASE_LOOK.pl.map((p, i) => ({ ...p, ...((o.pl ?? [])[i] ?? {}) }));
  return out;
}

export class Stage {
  constructor(renderer) {
    const scene = (this.scene = new THREE.Scene());
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();

    const blank = canvasTex(4, 4, () => {});
    this.paint = canvasTex(2048, 1536, () => {});
    this.u = {
      uInvVP: { value: new THREE.Matrix4() }, uVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
      uWall: { value: new THREE.Color() }, uWallTop: { value: new THREE.Color() }, uFloor: { value: new THREE.Color() },
      uPatCol: { value: new THREE.Color() }, uIconCol: { value: new THREE.Color() }, uRainCol: { value: new THREE.Color() },
      uPat: { value: new THREE.Vector4() }, uPat2: { value: new THREE.Vector4() }, uSpot: { value: new THREE.Vector4() },
      uIcon: { value: new THREE.Vector4() }, uRay: { value: new THREE.Vector3() }, uIconRot: { value: 0 },
      uTime: { value: 0 }, uPool: { value: 0.2 }, uPaint: { value: 0 }, uDotDir: { value: 0 },
      tIcon: { value: blank }, tGlyph: { value: glyphAtlas() }, tPaint: { value: this.paint },
    };
    this.blank = blank;
    const bg = (this.bg = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: BG_FRAG,
        depthFunc: THREE.AlwaysDepth,
        depthWrite: true,
        extensions: { fragDepth: true },
      }),
    ));
    bg.frustumCulled = false;
    bg.renderOrder = -1000;
    scene.add(bg);

    // shadow catcher on the floor
    const floor = (this.floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.4, depthWrite: false })));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.002, WALL_Z + 20);
    floor.receiveShadow = true;
    floor.renderOrder = -900;
    scene.add(floor);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
    this.key = new THREE.DirectionalLight(0xffffff, 3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    Object.assign(this.key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 40 });
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 5;
    this.rimA = new THREE.DirectionalLight(0xffffff, 1);
    this.rimB = new THREE.DirectionalLight(0xffffff, 1);
    this.pl = [0, 1, 2].map(() => new THREE.PointLight(0xffffff, 0, 6, 1.6));
    scene.add(this.hemi, this.key, this.key.target, this.rimA, this.rimA.target, this.rimB, this.rimB.target, ...this.pl);
    this.focus = new THREE.Vector3(0, 0.5, 0);
  }
  // push a look onto the uniforms and lights; call once per frame after the camera is placed
  apply(L, camera, time) {
    const u = this.u;
    camera.updateMatrixWorld();
    u.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uInvVP.value.copy(u.uVP.value).invert();
    u.uCam.value.copy(camera.position);
    u.uWall.value.set(L.wall);
    u.uWallTop.value.set(L.wallTop);
    u.uFloor.value.set(L.floor);
    u.uPatCol.value.set(L.patCol);
    u.uIconCol.value.set(L.iconCol);
    u.uRainCol.value.set(L.rainCol);
    u.uPat.value.set(L.dots, L.stripes, L.rays, L.grid);
    u.uPat2.value.set(L.rain, L.ring[0], L.ring[1], L.floorGrid);
    u.uSpot.value.set(L.spot[0], L.spot[1], L.spot[2], L.spot[3]);
    u.uIcon.value.set(L.iconPos[0], L.iconPos[1], L.iconPos[2], L.icon ? L.iconAmt : 0);
    u.uIconRot.value = L.iconRot;
    u.tIcon.value = L.icon ?? this.blank;
    u.uRay.value.set(L.ray[0], L.ray[1], L.ray[2]);
    u.uTime.value = time;
    u.uPool.value = L.pool;
    u.uPaint.value = L.paint;
    u.uDotDir.value = L.dotDir;
    this.floor.material.color.set(L.shadowCol);
    this.floor.material.opacity = L.shadowOp;
    const f = this.focus;
    const dl = (light, d) => {
      light.color.set(d.col);
      light.intensity = d.i;
      light.position.set(f.x + d.dir[0], f.y + d.dir[1], f.z + d.dir[2]);
      light.target.position.copy(f);
    };
    dl(this.key, L.key);
    dl(this.rimA, L.rimA);
    dl(this.rimB, L.rimB);
    this.hemi.color.set(L.hemi.sky);
    this.hemi.groundColor.set(L.hemi.ground);
    this.hemi.intensity = L.hemi.i;
    this.scene.environmentIntensity = L.env;
    L.pl.forEach((p, i) => {
      const l = this.pl[i];
      l.color.set(p.col);
      l.intensity = p.i;
      l.position.set(p.pos[0], p.pos[1], p.pos[2]);
      l.distance = p.dist ?? 6;
    });
  }
}
