// Director: owns the per-frame contract. For a global time t it resets every piece of state to its
// story-continuity default, lets the active shot pose the world/cast/camera/post, then renders.
// Shots never keep state between frames — any frame can be rendered in any order.

import * as THREE from 'three';
import * as E from './core/ease.js';
import * as TL from './core/timeline.js';
import { SHOTS, EV } from './core/timeline.js';
import { defaultWorldState, ANCHORS, groundHeight } from './world/index.js';
import { SHOT_MODULES } from './shots/index.js';

export function createDirector({ pipeline, scene, camera, world, cast, fx, overlay, testModule = null }) {
  const tmpTarget = new THREE.Vector3();

  function shotAt(t) {
    for (const s of SHOTS) if (t >= s.start && t < s.end) return s;
    return t < 0 ? SHOTS[0] : SHOTS[SHOTS.length - 1];
  }

  function renderAt(t) {
    const shot = shotAt(t);
    const mod = testModule || SHOT_MODULES[shot.id];

    // ---- reset everything to continuity defaults ----
    const state = defaultWorldState(t);
    const post = pipeline.defaultPost();
    const emotes = [];
    const particles = [];
    overlay.clear();
    for (const rig of cast.all) { rig.hide(); rig.defaults = { t }; rig.root.scale.set(1, 1, 1); } // shots may squeeze/tuck via root.scale
    cast.haiku.defaults = { t, hat: t >= EV.hatLand };
    post.frameSeed = Math.round(t * TL.FPS);
    let focusDist = null;
    let worldT = t; // ctx.freeze(tf) makes the world, FX and breathing render as if at tf (freeze-frames)

    const ctx = {
      t,
      lt: t - shot.start,
      shot,
      world: state,
      W: { ANCHORS, groundHeight },
      cast,
      post,
      overlay,
      scene, // tests only — shots must not add objects
      camera,
      E,
      TL,
      /** Set the camera. pos/target: [x,y,z]. fov in degrees (vertical). focus: distance override for DOF. */
      cam({ pos, target, fov = 35, roll = 0, focus = null }) {
        camera.position.set(pos[0], pos[1], pos[2]);
        tmpTarget.set(target[0], target[1], target[2]);
        camera.up.set(0, 1, 0);
        camera.lookAt(tmpTarget);
        if (roll) camera.rotateZ(roll);
        if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
        focusDist = focus ?? camera.position.distanceTo(tmpTarget);
      },
      /** Freeze-frame: world, FX and character idle motion render at time tf. Call BEFORE posing. */
      freeze(tf) {
        worldT = tf;
        for (const rig of cast.all) rig.defaults = { ...rig.defaults, t: tf };
      },
      /** Queue an emote icon. pos: [x,y,z] world (usually rig.anchor('head') + a lift). */
      emote(type, t0, dur, pos, scale = 1, seed = 0) { emotes.push({ type, t0, dur, pos, scale, seed }); },
      /** Queue a particle burst (see fx/particles.js for types and fields). */
      burst(spec) { particles.push(spec); },
    };

    // sane default camera so a missing shot never renders garbage
    ctx.cam({ pos: [0, 2.2, 7], target: [0, 0.6, 0], fov: 35 });

    if (mod && mod.update) mod.update(ctx);

    world.update(worldT, state);
    fx.emotes.update(worldT, emotes);
    fx.particles.update(worldT, particles, camera);
    if (post.dof && post.dof.focus == null) post.dof.focus = focusDist;
    pipeline.render(scene, camera, post, overlay);
    return { shot: shot.id };
  }

  return { renderAt, shotAt };
}
