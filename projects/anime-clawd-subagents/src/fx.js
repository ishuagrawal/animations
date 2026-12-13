// Effects, all computed from time (no simulation state, so any frame renders alone):
// sparkles, frost puffs, falling shaved ice, cold mist, dust in the light, dew drops and drips,
// the syrup bead, fireworks (streak bursts, launch trails, a flash that lights the cels and the
// river), and the title card.
import * as THREE from 'three';
import { CUE } from './timeline.js';
import { LIGHT } from './cel.js';
import { Glass } from './glass.js';
import { POS } from './props.js';
import { mesh, clamp, smooth, lerp, rng, canvasTex } from './kit.js';

const h1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function pointsLayer(max, additive) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), size = new Float32Array(max), kind = new Float32Array(max);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uScale: { value: 1000 } },
    vertexShader: `attribute vec4 aCol; attribute float aSize, aKind; uniform float uScale; varying vec4 vCol; varying float vKind;
      void main(){ vCol = aCol; vKind = aKind; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = clamp(aSize * uScale / -mv.z, 0.0, 400.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec4 vCol; varying float vKind;
      void main(){
        vec2 p = gl_PointCoord - 0.5; float r = length(p); float a;
        if (vKind < 0.5) a = smoothstep(0.5, 0.0, r);                                   // soft dot
        else if (vKind < 1.5) { float s = max(smoothstep(0.08, 0.0, abs(p.x)) * smoothstep(0.5, 0.0, abs(p.y)), smoothstep(0.08, 0.0, abs(p.y)) * smoothstep(0.5, 0.0, abs(p.x))); a = max(s, smoothstep(0.18, 0.0, r)); } // 4-point star
        else if (vKind < 2.5) { float an = atan(p.y, p.x); float edge = 0.3 + 0.14 * sin(an * 3.0 + vCol.a * 40.0) + 0.06 * sin(an * 7.0); a = smoothstep(edge, edge - 0.06, r); } // ice shard (cel)
        else { a = smoothstep(0.5, 0.3, r) * (0.75 + 0.25 * smoothstep(0.1, 0.4, r)); }   // painted wisp
        gl_FragColor = vec4(vCol.rgb, vCol.a * a);
        if (gl_FragColor.a < 0.003) discard;
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.layers.set(1);
  let n = 0;
  return {
    pts, mat,
    begin() { n = 0; },
    add(x, y, z, r, g, b, a, s, k) {
      if (n >= max || a <= 0.002) return;
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
      col[n * 4] = r; col[n * 4 + 1] = g; col[n * 4 + 2] = b; col[n * 4 + 3] = a;
      size[n] = s; kind[n] = k; n++;
    },
    end() {
      geo.setDrawRange(0, n);
      for (const k of ['position', 'aCol', 'aSize', 'aKind']) geo.attributes[k].needsUpdate = true;
    },
  };
}

export function buildFx(scene, props, city) {
  const S = props.S;
  const add = pointsLayer(4000, true), norm = pointsLayer(3000, false);
  norm.pts.renderOrder = 7; add.pts.renderOrder = 8;
  scene.add(norm.pts, add.pts);

  // fireworks: every star is a comet — a hot head and a tail of fading sparks — drawn as additive
  // point sprites (the anime way: thick, glowing, colour-shifting trails, not hairlines)
  const fwPts = pointsLayer(26000, true);
  fwPts.pts.renderOrder = 9;
  scene.add(fwPts.pts);
  // kind: peony (round, with a contrasting inner ring), chrysanthemum (long trails), willow (gold, drooping)
  const BURSTS = [
    { t: CUE.fireworkBurst, launch: CUE.fireworkLaunch, x: 160, y: 520, r: 460, kind: 'chrys', c: [[1.0, 0.55, 0.16], [1.0, 0.85, 0.45]], pistil: [0.35, 0.75, 1.0] },
    { t: CUE.firework2, launch: CUE.firework2 - 0.9, x: -520, y: 380, r: 270, kind: 'peony', c: [[1.0, 0.38, 0.66], [1.0, 0.82, 0.95]], pistil: [0.7, 1.0, 0.55] },
    { t: CUE.firework3, launch: CUE.firework3 - 0.9, x: 640, y: 460, r: 360, kind: 'willow', c: [[1.0, 0.7, 0.28], [1.0, 0.86, 0.5]], pistil: [0.45, 0.9, 1.0] },
  ];
  const FZ = -3050;

  // drops (dew on the berry, drips off the tray, the syrup bead)
  const dropM = Glass({ tint: 0xe8f8ff, edge: 0x6aaec4, fill: 0.25 });
  const dew = mesh(new THREE.SphereGeometry(0.05, 14, 10), dropM, scene, [0, -50, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  const drips = [0, 1].map(() => mesh(new THREE.SphereGeometry(0.045, 12, 8), dropM, scene, [0, -50, 0], [0, 0, 0], { cast: false, recv: false, noLine: true }));
  const beadM = new THREE.MeshBasicMaterial({ color: 0xff3348 });
  const bead = mesh(new THREE.SphereGeometry(0.06, 14, 10), beadM, scene, [0, -50, 0], [0, 0, 0], { cast: false, recv: false, noLine: true });
  for (const d of [dew, ...drips]) d.renderOrder = 9;

  // title card
  const title = canvasTex(1920, 1080, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = '600 76px "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';
    const tw = g.measureText("Clawd's Kakigōri").width;
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3;
    g.strokeRect(w / 2 - tw / 2 - 46, h / 2 - 84, tw + 92, 132);
    g.fillText("Clawd's Kakigōri", w / 2, h / 2 - 16);
    g.font = '400 30px "Hiragino Maru Gothic ProN", "Hiragino Sans", sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillText('かき氷 · a summer evening, made in code', w / 2, h / 2 + 96);
    // Clawd's sprite above the title
    const CLAWD = ['..########..', '..#.####.#..', '############', '############', '..########..', '..########..', '..#.#..#.#..', '..#.#..#.#..'];
    const ps = 9, sx = w / 2 - 6 * ps, sy = h / 2 - 84 - 30 - 8 * ps;
    g.fillStyle = '#d97757';
    CLAWD.forEach((r, j) => [...r].forEach((ch, k) => { if (ch === '#') g.fillRect(sx + k * ps, sy + j * ps, ps, ps); }));
  }, { linear: true }); // composited in display space by post.js, so sample it raw

  const v = new THREE.Vector3();
  return {
    title,
    update(t, shot, camera) {
      add.begin(); norm.begin();
      add.mat.uniforms.uScale.value = norm.mat.uniforms.uScale.value = fwPts.mat.uniforms.uScale.value = (camera ? 1080 / (2 * Math.tan((camera.fov * Math.PI) / 360)) : 1000);
      const sunUp = clamp((LIGHT.uSunCol.value.r - 0.3) / 0.8);

      // spawn sparkles: stars bursting from the screen as each helper pops out
      CUE.spawn.forEach((s0, i) => {
        const age = t - s0;
        if (age < 0 || age > 0.7) return;
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2 + i, sp = 0.9 + h1(k + i * 7) * 1.2;
          const r = sp * (1 - Math.exp(-age * 6)) * 0.6;
          add.add(-12.45 + r * 0.8 * Math.abs(Math.cos(a)), 1.85 + r * Math.sin(a), [0.35, 1.25, 2.2][i] - 0.2 + r * Math.cos(a), 1, 0.95, 0.8, (1 - age / 0.7) * 0.9, 0.09 * (1 - age / 0.7) + 0.02, 1);
        }
      });
      // the crack: a frost puff and ice chips
      {
        const age = t - CUE.trayCrack;
        if (age >= 0 && age < 1.6) {
          for (let k = 0; k < 36; k++) {
            const a = h1(k) * Math.PI * 2, rr = 0.5 + h1(k + 9) * 0.9, up = 0.2 + h1(k + 3) * 0.5;
            const e = 1 - Math.exp(-age * 3.5);
            norm.add(POS.tray[0] + Math.cos(a) * rr * e * 0.9, 0.55 + up * e + age * 0.12, POS.tray[2] + Math.sin(a) * rr * e * 1.4 + 0.5, 0.97, 0.99, 1, 0.42 * (1 - age / 1.6), 0.28 + 0.4 * e, 3);
          }
          if (age < 0.6) for (let k = 0; k < 22; k++) {
            const a = h1(k + 40) * Math.PI * 2, sp = 0.8 + h1(k + 50) * 1.6;
            add.add(POS.tray[0] + Math.cos(a) * sp * age, 0.6 + sp * age * 1.4 - 4.5 * age * age, POS.tray[2] + Math.sin(a) * sp * age * 1.5 + 0.5, 0.9, 0.97, 1, (1 - age / 0.6), 0.05, 1);
          }
        }
      }
      // shaved ice falling from the blade into the bowl (and a little spray)
      if (t > CUE.shaveFrom && t < CUE.shaveTo + 0.6) {
        const bowl = S.bowlG.position;
        const surf = props.S.bowlG.children.length ? 0 : 0;
        const topY = 1.0 + 1.0 * smooth(30.5, 34, t);
        const N = 520;
        for (let k = 0; k < N; k++) {
          const ph = (t * 0.9 + h1(k)) % 1;
          const born = t - ph / 0.9;
          if (born < CUE.shaveFrom || born > CUE.shaveTo) continue;
          const a = h1(k + 1) * Math.PI * 2, rr = Math.sqrt(h1(k + 2)) * 0.62;
          const y = 2.15 - ph * 2.4;
          if (y < topY) continue;
          const drift = Math.sin(t * 3 + k) * 0.03;
          const spray = k % 11 === 0 && t > 32.9 && t < 34.0 ? ph * 1.3 : 0;
          const x = bowl.x + Math.cos(a) * rr + drift + spray * 0.8, z = bowl.z + Math.sin(a) * rr + spray * 1.0;
          const tw = 0.6 + 0.4 * Math.sin(t * 20 + k);
          norm.add(x, y, z, 0.97, 0.99, 1, 0.92, 0.018 + h1(k + 5) * 0.03, 2);
          if (k % 5 === 0) add.add(x, y, z, 1, 0.95, 0.85, 0.5 * tw * sunUp, 0.06, 1);
        }
      }
      // the frost cap shaken off
      {
        const age = t - CUE.shakeOff;
        if (age >= 0 && age < 0.7) for (let k = 0; k < 30; k++) {
          const a = h1(k + 70) * Math.PI * 2, sp = 0.6 + h1(k + 80) * 1.2;
          norm.add(6.25 + Math.cos(a) * sp * age, 0.62 + sp * age * 1.2 - 5 * age * age, 1.75 + Math.sin(a) * sp * age, 0.98, 1, 1, (1 - age / 0.7), 0.05, 2);
        }
      }
      // cold mist curling off the finished kakigōri
      if (t > 46 && t < 61) {
        const b = S.bowlG.position;
        for (let k = 0; k < 26; k++) {
          const ph = (t * 0.22 + h1(k + 100)) % 1;
          const a = h1(k + 101) * Math.PI * 2;
          // cold air sinks: it rolls off the lower sides and spills over the rim
          const r = 0.95 + ph * 0.9;
          norm.add(b.x + Math.cos(a + ph * 0.4) * r, 1.45 - ph * 1.1, b.z + Math.sin(a + ph * 0.4) * r * 0.9, 0.95, 0.97, 1, 0.09 * Math.sin(ph * Math.PI) * smooth(46, 49, t) * (1 - smooth(59, 61, t)), 0.35 + ph * 0.6, 3);
        }
      }
      // cold breath off the ice tray
      if ((t > 3.6 && t < 5.2) || (t > 21.2 && t < 24.2)) {
        for (let k = 0; k < 18; k++) {
          const ph = (t * 0.3 + h1(k + 300)) % 1;
          const x = POS.tray[0] + (h1(k + 301) - 0.5) * 1.8, z = POS.tray[2] + (h1(k + 302) - 0.5) * 3.8;
          norm.add(x + ph * 0.25, 0.6 + ph * 0.7, z, 0.96, 0.98, 1, 0.13 * Math.sin(ph * Math.PI), 0.3 + ph * 0.5, 3);
        }
      }
      // dust and pollen hanging in the low sun
      if (sunUp > 0.05) {
        for (let k = 0; k < 140; k++) {
          const x = -12 + h1(k + 200) * 24 + Math.sin(t * 0.3 + k) * 0.3, y = 0.3 + h1(k + 201) * 5 + Math.sin(t * 0.21 + k * 1.3) * 0.25, z = -2.6 + h1(k + 202) * 6;
          add.add(x, y, z, 1, 0.9, 0.7, 0.35 * sunUp * (0.5 + 0.5 * Math.sin(t * 2 + k)), 0.025, 0);
        }
      }
      // the dew drop sliding off the hanging berry (in the berry's frame)
      {
        const g = S.berry;
        if (t > 2.6 && t < 4.0) {
          const slide = smooth(2.8, 3.5, t), fall = clamp((t - CUE.dewDrop) / 0.35);
          v.set(0.17 - 0.12 * slide, 0.1 - 0.38 * slide - 1.6 * fall * fall, 0.17 - 0.1 * slide);
          v.applyMatrix4(g.matrixWorld);
          dew.position.copy(v);
          dew.scale.set(1, 1 + 0.4 * slide, 1);
        } else dew.position.y = -50;
      }
      // tray drips
      CUE.trayDrip.forEach((c, i) => {
        const d = drips[i];
        const grow = smooth(c - 0.4, c, t), fall = clamp((t - c) / 0.28);
        if (t > c - 0.4 && t < c + 0.3) { d.position.set(POS.tray[0] + 1.12, 0.52 - 0.6 * fall * fall, POS.tray[2] + 1.2 - i * 0.7); d.scale.setScalar(0.4 + 0.6 * grow); }
        else d.position.y = -50;
        if (t > c + 0.28 && t < c + 0.55) { const a = (t - c - 0.28) / 0.27; for (let k = 0; k < 6; k++) add.add(POS.tray[0] + 1.12 + Math.cos(k) * a * 0.15, 0.02 + a * 0.12 * (1 - a), POS.tray[2] + 1.2 - i * 0.7 + Math.sin(k) * a * 0.15, 0.9, 0.97, 1, 0.8 * (1 - a), 0.03, 1); }
      });
      // the bead of red at the bottle mouth, then its drop onto the snow
      {
        const world = props.world;
        if (false && world) {
          world.mouthAt(0, world.cradleAt(0, t), v);
          const grow = smooth(45.2, CUE.drip, t), fall = clamp((t - CUE.drip) / 0.3);
          bead.position.set(v.x, v.y - 0.05 - 1.4 * fall * fall, v.z + 0.02);
          bead.scale.set(0.5 + 0.5 * grow, 0.5 + 0.7 * grow + fall * 0.5, 0.5 + 0.5 * grow);
          beadM.color.setRGB(1, 0.2, 0.28).multiplyScalar(0.8 + 0.6 * sunUp);
        } else bead.position.y = -50;
      }
      // fireworks
      fwPts.begin();
      const flash = new THREE.Color(0, 0, 0);
      let fwx = 0, fwAmt = 0;
      const fwc = new THREE.Color();
      for (let b = 0; b < BURSTS.length; b++) {
        const B = BURSTS[b];
        // launch: a rising spark with a glittering wake
        if (t > B.launch && t < B.t) {
          const u = (t - B.launch) / (B.t - B.launch);
          for (let k = 0; k < 26; k++) {
            const uu = Math.max(0, u - k * 0.012), yy = lerp(-70, B.y, 1 - (1 - uu) * (1 - uu));
            const tw = k === 0 ? 1 : (0.55 + 0.45 * Math.sin(t * 50 + k * 2.1)) * (1 - k / 26);
            fwPts.add(B.x + Math.sin(uu * 30) * 2 + (h1(k + b * 50) - 0.5) * k * 0.6, yy - k * 0.4, FZ, 1, 0.82, 0.55, tw, k === 0 ? 16 : 7, 0);
          }
        }
        const age = t - B.t;
        if (age < 0 || age > 4.0) continue;
        const R = rng(31 + b * 17);
        const willow = B.kind === 'willow';
        const life = willow ? 3.6 : 2.7;
        const NS = willow ? 300 : 380;
        const drag = willow ? 3.4 : 2.6, grav = willow ? 46 : 24;
        const e = (a) => 1 - Math.exp(-Math.max(a, 0) * drag);
        const TAIL = willow ? 16 : 11, dt = willow ? 0.06 : 0.035;
        for (let k = 0; k < NS; k++) {
          const yk = 1 - (2 * (k + 0.5)) / NS, rk = Math.sqrt(1 - yk * yk), th = k * 2.39996 + R() * 0.05;
          const sp = B.r * (0.88 + R() * 0.2);
          const dx = Math.cos(th) * rk, dy = yk, dz = Math.sin(th) * rk;
          const hot = R() < 0.25;
          const c = hot ? B.c[1] : B.c[0];
          const ph = R() * 100;
          for (let j = 0; j < TAIL; j++) {
            const a = age - j * dt;
            if (a < 0) break;
            const ee = e(a);
            const x = B.x + dx * sp * ee, y = B.y + dy * sp * ee - grav * a * a, z = FZ + dz * sp * ee * 0.6;
            const life01 = clamp(1 - a / life);
            if (life01 <= 0) continue;
            const tailK = j / TAIL;
            // the head burns white-hot and colours as it cools; the tail fades and warms toward gold
            let fade = Math.pow(life01, 1.3) * (1 - tailK) * (1 - tailK);
            if (a > life * 0.62) fade *= 0.45 + 0.55 * Math.max(0, Math.sin(t * 46 + ph + j)); // the twinkle at the end
            const heat = j === 0 ? clamp(1 - a * 2.2) : 0;
            const r = lerp(c[0], 1.0, heat) * (1 - tailK * 0.1), g = lerp(c[1], 0.95, heat) * (1 - tailK * 0.35), bl = lerp(c[2], 0.85, heat) * (1 - tailK * 0.7);
            fwPts.add(x, y, z, r, g, bl, (j === 0 ? 0.85 : 0.5) * fade, j === 0 ? 17 : 12 - tailK * 7, 0);
          }
        }
        // the inner ring (pistil): a smaller, faster-fading sphere in a contrasting colour
        if (!willow || age < 1.4) {
          const NP = 140;
          for (let k = 0; k < NP; k++) {
            const yk = 1 - (2 * (k + 0.5)) / NP, rk = Math.sqrt(1 - yk * yk), th = k * 2.39996;
            const sp = B.r * 0.42;
            for (let j = 0; j < 5; j++) {
              const a = age - j * 0.03;
              if (a < 0) break;
              const ee = e(a), lf = clamp(1 - a / 1.5);
              const f = Math.pow(lf, 1.6) * (1 - j / 5);
              fwPts.add(B.x + Math.cos(th) * rk * sp * ee, B.y + yk * sp * ee - 18 * a * a, FZ + Math.sin(th) * rk * sp * ee * 0.6, B.pistil[0], B.pistil[1], B.pistil[2], f, j === 0 ? 12 : 8, 0);
            }
          }
        }
        // glitter: crackling sparks scattered through the shell late in its life
        if (age > 1.0) {
          const NG = 260;
          for (let k = 0; k < NG; k++) {
            const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * B.r * 1.05, yy = (R() * 2 - 1) * B.r * 0.95;
            const on = Math.sin(t * 38 + k * 7.1) > 0.55 ? 1 : 0;
            const f = on * smooth(1.0, 1.5, age) * clamp(1 - (age - 1.4) / 2.2);
            fwPts.add(B.x + Math.cos(a) * rr, B.y + yy - grav * age * age * 0.9, FZ, 1, 0.92, 0.75, f * 0.9, 6, 1);
          }
        }
        // core glow + the flash on the world
        const fl = Math.exp(-age * 2.4);
        add.add(B.x, B.y, FZ, B.c[0][0], B.c[0][1], B.c[0][2], 0.7 * fl, 620, 0);
        add.add(B.x, B.y, FZ, 1, 0.95, 0.85, 0.9 * Math.exp(-age * 9), 160, 0);
        fwc.setRGB(...B.c[0]);
        flash.add(fwc.clone().multiplyScalar(0.55 * fl));
        if (fl > fwAmt) { fwAmt = fl; fwx = B.x; }
      }
      fwPts.end();
      LIGHT.uFlash.value.copy(flash);
      if (city) { city.U.uFw.value.copy(flash).multiplyScalar(2.2); city.U.uFwX.value.set(fwx, 0); }

      add.end(); norm.end();
    },
  };
}
