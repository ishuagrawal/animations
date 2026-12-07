// Dense architecture: stepped towers wearing the facade atlas, cornices and ribs,
// crowns (water tanks, spires, pyramids, antenna farms), fire escapes and signage.
import * as THREE from 'three';
import { instanced } from './city.js';
import { facadeMat } from './facade.js';
import { props, scatter } from './kit.js';
import { neon, screen, toon } from '../gfx/materials.js';
import { signTexture } from './art.js';
import { rng } from '../core/util.js';

const BOX = new THREE.BoxGeometry(1, 1, 1);
const OCT = new THREE.CylinderGeometry(.54, .54, 1, 8, 1).rotateY(Math.PI / 8);
const PYR = new THREE.ConeGeometry(.72, 1, 4).rotateY(Math.PI / 4);
const NEONS = ['#19e6ff', '#ff2bb0', '#ff2547', '#6bff9e', '#ffd23c', '#8a5bff'];

export const WORDS = ['RSA', 'TLS', 'SSH', 'KEYS', 'PKI', 'VAULT', 'HTTPS', 'AES', 'ROOT', 'HASH', 'ECDSA', 'PGP', '443', 'SUDO'];

let signMats = null, signKey = '';
function signSet(words) {
  const k = words.join();
  if (signKey !== k) {
    signKey = k;
    signMats = words.map((w, i) => screen(signTexture(w, NEONS[i % NEONS.length], { vertical: true }), { intensity: 1.3, scan: .12, seed: i }));
  }
  return signMats;
}

/**
 * opts: seed, x:[min,max], z:[min,max], cell, base, h:[min,max], clear(x,z) -> true | maxTop | null,
 *       detail(x,z) -> 0|1|2, look (facadeMat options), roofColors, capColor, signs (per tower chance),
 *       styles (atlas layer pool), words
 */
export function metropolis(opts) {
  const {
    seed = 1, x = [-200, 200], z = [-200, 200], cell = 30, base = 0, h = [30, 120], clear = null, detail = () => 2,
    look = {}, trim = '#2a2466', prop = ['#2c2864', '#3a2a70', '#221e52', '#43307c'], signs = .35, styles = [0, 1, 2, 3, 4, 5, 6, 7],
    words = WORDS, lamps = ['#ff2547', '#19e6ff', '#ffffff'], jitter = 1,
  } = opts;
  const r = rng(seed);
  const group = new THREE.Group();
  const towers = [], octs = [], cornices = [], ribs = [], pyramids = [], spires = [], lights = [], items = [];
  const list = [];
  const accent = () => r.int(0, 3);

  for (let gx = x[0]; gx <= x[1]; gx += cell) {
    for (let gz = z[0]; gz <= z[1]; gz += cell) {
      const cx = gx + r.range(-.12, .12) * cell * jitter, cz = gz + r.range(-.12, .12) * cell * jitter;
      let w = r.range(.5, .8) * cell, d = r.range(.5, .8) * cell;
      let height = r.range(h[0], h[1]);
      if (r() < .07) height *= 1.35;
      const lim = clear ? clear(cx, cz) : null;
      if (lim === true) continue;
      if (typeof lim === 'number') height = Math.min(height, lim - base);
      if (height < 6) continue;
      const lod = detail(cx, cz);
      const style = r.pick(styles), acc = accent();
      const sd = r() * 100;
      const info = [sd, style, acc, 0];
      const tiers = lod === 0 ? 1 : r() < .55 ? r.int(2, 3) : 1;
      const oct = lod > 0 && tiers === 1 && r() < .12;
      let y = base, tw = w, td = d;
      const budget = typeof lim === 'number';
      for (let k = 0; k < tiers; k++) {
        const th = k === tiers - 1 ? base + height - y : height * (k === 0 ? r.range(.5, .68) : r.range(.2, .3));
        if (th <= 1) break;
        (oct ? octs : towers).push({ p: [cx, y + th / 2, cz], s: [tw, th, td], info: [sd + k, k && r() < .4 ? r.pick(styles) : style, acc, 0] });
        y += th;
        if (lod > 0 && !oct) {
          cornices.push({ p: [cx, y, cz], s: [tw, lod > 1 ? 1.25 : .9, td], c: trim });
          if (lod > 1 && th > 24 && r() < .5) for (let yy = y - 13; yy > y - th + 4; yy -= 13) cornices.push({ p: [cx, yy, cz], s: [tw * .985, .55, td * .985], c: trim });
          if (lod > 1 && r() < .4) {
            const n = Math.max(2, Math.floor(tw / 4.5));
            for (let i = 0; i <= n; i++) {
              const rx = cx - tw / 2 + i * tw / n;
              ribs.push({ p: [rx, y - th / 2, cz + td / 2 + .2], s: [.42, th, .42], c: trim });
              ribs.push({ p: [rx, y - th / 2, cz - td / 2 - .2], s: [.42, th, .42], c: trim });
            }
          }
        }
        const shrink = r.range(.62, .84);
        if (k < tiers - 1) {
          // dress the setback terrace
          if (lod > 1) {
            for (let i = 0; i < 4; i++) items.push({ k: r.pick(['ac', 'vents', 'shed']), p: [cx + r.sign() * tw * .41, y, cz + r.range(-.4, .4) * td], ry: r.int(0, 3) * 1.57, s: r.range(.55, .9), c: r.pick(prop) });
            items.push({ k: 'railing', p: [cx, y + .6, cz + td / 2 - .2], s: [tw / 10, 1, 1], c: trim });
          }
          tw *= shrink; td *= shrink;
        }
      }
      const top = y;
      list.push({ x: cx, z: cz, w, d, tw, td, h: height, top, lod, acc });

      // crowns
      const k = r();
      if (lod > 0) {
        if (k < .13 && !budget) {
          const ph = Math.min(tw, td) * r.range(.7, 1.5);
          pyramids.push({ p: [cx, top + ph / 2, cz], s: [tw, ph, td], c: trim });
          lights.push({ p: [cx, top + ph + .4, cz], s: [.6, .6, .6], c: r.pick(lamps) });
        } else if (k < .27 && !budget) {
          const sh = r.range(10, 26);
          spires.push({ p: [cx, top + sh * .25, cz], s: [tw * .3, sh * .5, td * .3], c: trim }, { p: [cx, top + sh * .75, cz], s: [.5, sh * .55, .5], c: trim });
          lights.push({ p: [cx, top + sh * 1.03, cz], s: [.55, .55, .55], c: r.pick(lamps) });
        } else {
          const spots = lod > 1 ? r.int(4, 9) : r.int(1, 3);
          for (let i = 0; i < spots; i++) {
            const kind = r.pick(lod > 1 ? ['ac', 'ac', 'vents', 'vents', 'shed', 'waterTower', 'dish', 'antenna', 'skylight'] : ['ac', 'shed', 'waterTower', 'antenna']);
            const s = r.range(.65, 1.15) * Math.min(1, tw / 16);
            const px = cx + r.range(-.36, .36) * tw, pz = cz + r.range(-.36, .36) * td;
            items.push({ k: kind, p: [px, top + .3, pz], ry: r.int(0, 3) * 1.57 + r.range(-.2, .2), s, c: r.pick(prop) });
            if (kind === 'antenna') lights.push({ p: [px, top + .3 + 18.6 * s, pz], s: [.4, .4, .4], c: r.pick(lamps) });
          }
          if (lod > 1) for (const [ox, oz, ry, len] of [[0, td / 2 - .25, 0, tw], [0, -td / 2 + .25, 0, tw], [tw / 2 - .25, 0, 1.5708, td], [-tw / 2 + .25, 0, 1.5708, td]])
            items.push({ k: 'railing', p: [cx + ox, top + .5, cz + oz], ry, s: [len / 10, 1, 1], c: trim });
        }
      }
      if (lod > 1 && r() < .3) items.push({ k: 'fireEscape', p: [cx + r.range(-.2, .2) * w, base + r.range(.2, .6) * height, cz + d / 2 + .1], s: 1, c: trim });
    }
  }

  const mat = facadeMat(look);
  if (towers.length) group.add(instanced(BOX, mat, towers, true));
  if (octs.length) group.add(instanced(OCT, mat, octs, true));
  const solid = toon('#ffffff', { rim: .2 });
  if (cornices.length) group.add(instanced(props.cornice(), solid, cornices));
  if (ribs.length) group.add(instanced(BOX, solid, ribs));
  if (pyramids.length) group.add(instanced(PYR, toon('#ffffff', { rim: .7 }), pyramids));
  if (spires.length) group.add(instanced(BOX, solid, spires));
  if (lights.length) group.add(instanced(BOX, neon('#ffffff', 2.4), lights));
  scatter(group, items);

  if (signs > 0) {
    const mats = signSet(words);
    const plane = new THREE.PlaneGeometry(1, 1);
    for (const t of list) {
      if (t.lod < 2 || r() > signs) continue;
      const face = r.int(0, 3), wid = r.range(2.2, 4.2), hei = wid * r.range(3.2, 4.8);
      const m = new THREE.Mesh(plane, mats[r.int(0, mats.length - 1)]);
      m.scale.set(wid, hei, 1);
      const y = base + Math.max(hei * .6, t.h * r.range(.25, .6));
      const along = r.range(-.3, .3), e = .6;
      if (face === 0) m.position.set(t.x + along * t.w, y, t.z + t.d / 2 + e);
      else if (face === 1) { m.position.set(t.x + along * t.w, y, t.z - t.d / 2 - e); m.rotation.y = Math.PI; }
      else if (face === 2) { m.position.set(t.x + t.w / 2 + e, y, t.z + along * t.d); m.rotation.y = Math.PI / 2; }
      else { m.position.set(t.x - t.w / 2 - e, y, t.z + along * t.d); m.rotation.y = -Math.PI / 2; }
      group.add(m);
    }
  }
  group.userData.list = list;
  return group;
}
