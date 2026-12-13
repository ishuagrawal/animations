// The film: builds the worlds once, then each frame asks the shot that owns time t for
// { scene, camera, post, overlay, hooks, mb }.
import * as THREE from 'three';
import { S, C, warp, OUT_DURATION } from './timeline.js';
import { buildDesk, spreadTex } from './world/desk.js';
import { buildDive } from './world/dive.js';
import { buildTown } from './world/town.js';
import { makeBigDrop } from './world/skydrop.js';
import { makeScroll } from './gl/washi.js';
import { makeClawd } from './chars/clawd.js';
import { makeFolk } from './chars/folk.js';
import { makeBrush, paintPot, stool, lanternRack, crate } from './world/props.js';
import { paper } from './kit/paper.js';
import { Sprites, puffAtlas, dropAtlas, blotAtlas, bloomAtlas, starAtlas, scrapAtlas } from './kit/fx.js';
import { initDesk } from './shots/act0_desk.js';
import { initDive } from './shots/act1_dive.js';
import { initTown, WORK } from './shots/act2_town.js';
import { initChase } from './shots/act3_chase.js';
import { initBattle } from './shots/act4_battle.js';
import { initEnd, ILLUS } from './shots/act5_end.js';
import { makeDragon } from './chars/dragon.js';
import { lantern } from './world/props.js';
import { slab } from './kit/paper.js';
import { woodMat } from './world/build.js';
import { makeDart, makeFan } from './kit/fold.js';
import { tex } from './kit/tex.js';
import './ui/overlay.js';

const ctx = {};
let shots = [];
export const film = {
  duration: OUT_DURATION,
  render: { supersample: 1.5 },
  async load(stage) {
    ctx.stage = stage;
    ctx.desk = buildDesk(stage);
    ctx.dive = buildDive();
    const T = ctx.town = buildTown(stage), sc = T.scene;
    ctx.cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.3, 1400);
    // cast
    ctx.clawd = makeClawd(); sc.add(ctx.clawd.root);
    ctx.folk = Array.from({ length: 12 }, (_, i) => { const f = makeFolk(i + 1); sc.add(f.root); return f; });
    // the painter's things
    ctx.brush = makeBrush({ len: 0.34, w: 0.05, tuft: 0.17 }); ctx.clawd.hand(1).add(ctx.brush.group);
    ctx.stool = stool({ h: 0.5 }); sc.add(ctx.stool);
    ctx.rack = lanternRack({ n: 5, painted: 2 }); sc.add(ctx.rack);
    ctx.crate = crate({ s: 0.5, base: '#c98a45' }); sc.add(ctx.crate);
    ctx.pot = paintPot({ color: '#ee3b24', s: 0.9 }); sc.add(ctx.pot);
    // the lantern being painted: vermilion spreads down it with a brushy edge
    { const l = ctx.rack.userData.items[2], body = l.children[0], m = paper({ color: '#fbf4e4', gloss: 0.55 }), U = { uPaintK: { value: 0 } };
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = sh => { prev(sh); Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; uniform float uPaintK;').replace('#include <color_fragment>', `#include <color_fragment>
          { float a = atan(vLp.z, vLp.x); float edge = uPaintK * 1.25 - (0.5 - vLp.y) - 0.06 * sin(a * 7.0) - 0.04 * sin(a * 17.0 + 2.0);
            float rib = 0.82 + 0.18 * abs(sin(a * 4.0)); diffuseColor.rgb = mix(diffuseColor.rgb * rib, vec3(0.86, 0.045, 0.025) * rib, smoothstep(0.0, 0.05, edge) * step(0.001, uPaintK)); }`); };
      m.customProgramCacheKey = () => 'worklantern'; body.material = m; ctx.workLantern = { paint: U.uPaintK }; }
    // ground blot (the first drip)
    { const sh = new THREE.Shape(), n = 22; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = 1 + 0.16 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 9); i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: '#040406', roughness: 0.3, envMapIntensity: 0.25, transparent: true })); m.rotation.x = -Math.PI / 2; m.visible = false; sc.add(m);
      ctx.blotAt = (x, z, r, a) => { m.visible = r > 0.001 && a > 0; m.position.set(x, 0.012, z); m.scale.setScalar(Math.max(0.001, r)); m.material.opacity = a; }; }
    ctx.bigDrop = makeBigDrop(); sc.add(ctx.bigDrop.mesh);
    // the card Clawd becomes (his picture printed on a sheet), which folds into a dart
    { const c = document.createElement('canvas'); c.width = 512; c.height = 580; const x = c.getContext('2d'), u = 34, cx = 256, cy = 300;
      x.fillStyle = '#fbf5e6'; x.fillRect(0, 0, 512, 580);
      const shape = e => { x.fillRect(cx - 4 * u - e, cy - 4 * u - e, 8 * u + 2 * e, 6 * u + 2 * e); x.fillRect(cx - 6 * u - e, cy - 2 * u - e, 12 * u + 2 * e, 2 * u + 2 * e); for (const lx of [-4, -2, 1, 3]) x.fillRect(cx + lx * u - e, cy + 2 * u - e, u + 2 * e, 2 * u + 2 * e); };
      x.shadowColor = 'rgba(60,30,10,.25)'; x.shadowBlur = 14; x.shadowOffsetY = 6; x.fillStyle = '#ffffff'; shape(16); x.shadowColor = 'transparent';
      x.fillStyle = '#2a1512'; shape(7); x.fillStyle = '#DA7758'; shape(0); x.fillStyle = '#0d0b0c'; x.fillRect(cx - 3 * u, cy - 3 * u, u, u); x.fillRect(cx + 2 * u, cy - 3 * u, u, u);
      ctx.dart = makeDart({ W: 1.5, H: 1.7, print: tex(c, { wrap: false }) }); ctx.dartRoot = new THREE.Group(); ctx.dartRoot.add(ctx.dart.group); ctx.dartRoot.visible = false; sc.add(ctx.dartRoot); }
    // battle canvas
    ctx.scroll = makeScroll({ w: 15.2, h: 6.5 }); T.theatre.scrollAnchor.add(ctx.scroll.group);
    // the fight: dragon, festival brush (one in the rack, one for his hand), four pots of colour
    ctx.dragon = makeDragon({ scale: 1 }); sc.add(ctx.dragon.group); ctx.dragon.group.visible = false;
    ctx.bigBrush = makeBrush({ len: 1.15, w: 0.085, tuft: 0.42 }); ctx.clawd.hand(1).add(ctx.bigBrush.group); ctx.bigBrush.group.visible = false;
    ctx.rackBrush = makeBrush({ len: 1.15, w: 0.085, tuft: 0.42 }); ctx.rackBrush.group.position.set(-6.95, 1.1 + 0.25, -13.75); ctx.rackBrush.group.rotation.z = 0.16; ctx.rackBrush.setColor('#efe2c4', 0); sc.add(ctx.rackBrush.group);
    { const wm = woodMat('#8a5a34', 'pole'); for (const x of [-7.5, -6.5]) { const p = slab(0.1, 1.5, 0.1, { face: wm, edge: wm }); p.position.set(x, 1.1 + 0.75, -13.9); p.castShadow = true; sc.add(p); } const b = slab(1.2, 0.1, 0.1, { face: wm, edge: wm }); b.position.set(-7.0, 1.1 + 1.45, -13.9); sc.add(b); }
    ctx.pots = ['#f6b21a', '#1f4fe0', '#12b37c', '#ee3b24'].map(c => { const p = paintPot({ color: c, s: 1.05 }); sc.add(p); return p; });
    ctx.fan = makeFan(); sc.add(ctx.fan.group);
    // sky lanterns for the ending: paper lanterns let go over the square
    { const g = new THREE.SphereGeometry(1, 12, 9); g.scale(0.22, 0.28, 0.22); const im = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.35, 0.72, 0.26), fog: false }), 44); im.frustumCulled = false; im.count = 0; sc.add(im); ctx.skyLanterns = im; }
    // the last lantern (its own light)
    { const g = lantern({ color: '#ee3b24', s: 0.46 }), body = g.children[0], src = body.material, m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; m.emissiveMap = m.map; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = 0; body.material = m; g.visible = false; sc.add(g); ctx.lastLantern = { group: g, mat: m }; }
    // fx batches (kept in the town scene)
    ctx.fx = { blots: new Sprites(80, blotAtlas(), { order: 18 }), drops: new Sprites(900, dropAtlas(), { order: 22 }), blooms: new Sprites(120, bloomAtlas(), { order: 19 }), stars: new Sprites(160, starAtlas(), { mode: 'add', order: 24 }), puffs: new Sprites(400, puffAtlas(), { mode: 'art', order: 23 }), scraps: new Sprites(1400, scrapAtlas(), { order: 21 }) };
    for (const b of Object.values(ctx.fx)) sc.add(b.mesh);
    // where the props live in each part of the story
    ctx.setProps = mode => {
      const calm = mode === 'town';
      ctx.stool.position.set(...WORK.stool); ctx.rack.position.set(...WORK.rack); ctx.crate.position.set(...WORK.crate); ctx.pot.position.set(...WORK.pot);
      for (const o of [ctx.stool, ctx.rack, ctx.crate, ctx.pot]) o.visible = calm || mode === 'flood';
    };
    shots = [initDesk(ctx), ...initDive(ctx), ...initTown(ctx), ...initChase(ctx), ...initBattle(ctx), ...initEnd(ctx)];
    // the storybook picture: the calm town, photographed from the hill
    ctx.desk.setSpread(spreadTex(this.capture(S.townWide + 2.0, ILLUS)).canvas);
    // …and the same view at the very end of the story (the page the book lies open at afterwards)
    ctx.desk.setSpread(spreadTex(this.capture(C.outOfPage + 0.3, ILLUS), { caption: ['And the lanterns burned all night', 'beneath the dragon in the sky.'], chapter: 'The End' }).canvas);
  },
  // render the town as it is at time t from a fixed camera into a 2D canvas (for the book's pages)
  capture(t, view) {
    const T = ctx.town, cam = ctx.cam, st = ctx.stage, sh = shots.find(s => t >= s.start && t < s.end), f = sh.draw(t);
    cam.fov = view.fov; cam.position.set(...view.p); cam.up.set(0, 1, 0); cam.lookAt(...view.l); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); T.fitSun([4, 0, -4], 70);
    st.render(T.scene, cam, { ...(f.post || {}), aperture: 0, fade: 0, vig: 0.1 }, f.hooks || {});
    const c = document.createElement('canvas'); c.width = st.W; c.height = st.H; c.getContext('2d').drawImage(st.canvas, 0, 0); return c;
  },
  shot(t) { return shots.find(a => t >= a.start && t < a.end) || shots[shots.length - 1]; },
  // t is screen time; the shots are written in story time
  draw(t) { const s = warp(t); return this.shot(s).draw(s); },
};
