// Render pipeline (contract §pipeline). Owns the renderer, the PMREM environment and the
// post chain: RenderPass → GTAO → DOF → Bloom → OutputPass → FinalPass (display-space grade,
// polaroid layout, overlay composite). A pure function of its inputs: no time, no randomness.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { polaroidGeom } from './polaroid.js';

const VW = 1920; // virtual canvas (polaroid + overlay coordinates)
const VH = 1080;
const _hidden = []; // objects hidden for the DOF depth pass (reused each frame)

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---------- depth of field: real depth buffer + depth-aware golden-angle gather ----------
// aperture and maxBlur are fractions of the image HEIGHT (so 960x540 stills match 1920x1080).
// CoC = aperture * |z - focus| / z * COC_SLOPE, clamped to maxBlur. With the defaults and focus 3 m,
// an object at 6 m gets about 0.75 of max blur and the far horizon reaches max.
const DOF = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    uFocus: { value: 3 },
    uAperture: { value: 0.018 },
    uMaxBlur: { value: 0.006 },
    uNear: { value: 0.05 },
    uFar: { value: 600 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse; uniform sampler2D tDepth;
    uniform float uFocus, uAperture, uMaxBlur, uNear, uFar; uniform vec2 uRes;
    varying vec2 vUv;
    const float COC_SLOPE = 0.5;

    // view distance (m, positive) of the surface at uv; empty sky (depth 1) is very far
    float viewDist(vec2 uv) {
      float d = texture2D(tDepth, uv).x;
      if (d >= 0.99999) return uFar;
      return -perspectiveDepthToViewZ(d, uNear, uFar);
    }
    // circle-of-confusion radius in pixels
    float cocPx(float z) {
      return clamp(uAperture * abs(z - uFocus) / max(z, 0.05) * COC_SLOPE, 0.0, uMaxBlur) * uRes.y;
    }
    void main() {
      float z0 = viewDist(vUv);
      float r0 = cocPx(z0);
      vec4 centre = texture2D(tDiffuse, vUv);
      // gather radius = max blur, so a blurred foreground can spill onto sharp background
      float R = uMaxBlur * uRes.y;
      float ang0 = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec3 acc = centre.rgb; float wsum = 1.0;
      const int N = 40;
      for (int i = 0; i < N; i++) {
        float fi = float(i) + 0.5;
        float rr = sqrt(fi / float(N));
        float a = fi * 2.39996323 + ang0;
        float dd = rr * R;                                       // distance from this pixel, px
        vec2 suv = vUv + vec2(cos(a), sin(a)) * dd / uRes;       // circular, in pixels
        vec3 sc = texture2D(tDiffuse, suv).rgb;
        float zs = viewDist(suv);
        float rs = cocPx(zs);
        float reach = clamp(rs - dd + 1.0, 0.0, 1.0);            // the sample's own disc covers this pixel
        // a background sample may not bleed over a sharp pixel (its own object occludes it)
        float occl = zs > z0 ? smoothstep(0.5, 2.0, r0) : 1.0;
        float w = reach * occl;
        acc += sc * w; wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, centre.a);
    }`,
};

// ---------- final display-space pass ----------
const FINAL = {
  uniforms: {
    tDiffuse: { value: null },
    tOverlay: { value: null },
    uOvOn: { value: 0 },
    uSeed: { value: 0 },
    uGrain: { value: 0 },
    uCA: { value: 0 },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uWarm: { value: 0 },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uGain: { value: new THREE.Vector3(1, 1, 1) },
    uVig: { value: 0 },
    uVigCol: { value: new THREE.Vector3(0.12, 0.06, 0.04) },
    uFadeCol: { value: new THREE.Vector3(0, 0, 0) },
    uFadeAmt: { value: 0 },
    uFlash: { value: 0 },
    uPolaOn: { value: 0 },
    uPC: { value: new THREE.Vector2(960, 540) },
    uPHalf: { value: new THREE.Vector2(960, 540) },
    uPBorder: { value: 0 },
    uPChin: { value: 0 },
    uPRot: { value: 0 },
    uPBg: { value: new THREE.Vector3(0.93, 0.89, 0.81) },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform sampler2D tOverlay; uniform float uOvOn;
    uniform float uSeed, uGrain, uCA, uSat, uContrast, uWarm, uVig, uFadeAmt, uFlash;
    uniform vec3 uLift, uGain, uVigCol, uFadeCol, uPBg;
    uniform float uPolaOn, uPBorder, uPChin, uPRot;
    uniform vec2 uPC, uPHalf;
    varying vec2 vUv;
    const vec3 PAPER = vec3(0.984, 0.973, 0.945);

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    // scene colour at uv: CA, saturation, contrast, warmth, lift/gain, vignette, fade, flash
    vec3 gradeAt(vec2 uv) {
      vec2 sh = (uv - 0.5) * uCA * 4.0;
      vec3 c = vec3(texture2D(tDiffuse, uv + sh).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - sh).b);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uContrast + 0.5;
      c *= vec3(1.0 + 0.10 * uWarm, 1.0 + 0.02 * uWarm, 1.0 - 0.12 * uWarm);
      c = c * uGain + uLift * (1.0 - c);
      float r = length(uv - 0.5) / 0.7071;
      float v = smoothstep(0.5, 1.1, r) * uVig;
      c *= mix(vec3(1.0), uVigCol * 3.5, v);
      c = mix(c, uFadeCol, uFadeAmt);
      c += uFlash;
      return c;
    }

    void main() {
      vec2 uv = vUv;
      vec2 vp = vec2(uv.x * ${VW}.0, (1.0 - uv.y) * ${VH}.0);   // virtual 1920x1080, y down
      vec3 col;
      if (uPolaOn > 0.5) {
        float c = cos(uPRot), s = sin(uPRot);
        vec2 d = vp - uPC;
        vec2 L = vec2(d.x * c + d.y * s, -d.x * s + d.y * c);     // polaroid local coords
        if (abs(L.x) <= uPHalf.x && abs(L.y) <= uPHalf.y) {
          col = gradeAt(vec2(L.x / (2.0 * uPHalf.x) + 0.5, 0.5 - L.y / (2.0 * uPHalf.y)));
        } else {
          vec2 fmin = vec2(-uPHalf.x - uPBorder, -uPHalf.y - uPBorder);
          vec2 fmax = vec2(uPHalf.x + uPBorder, uPHalf.y + uPChin);
          if (L.x >= fmin.x && L.x <= fmax.x && L.y >= fmin.y && L.y <= fmax.y) {
            col = PAPER + (hash12(floor(gl_FragCoord.xy) + 7.0) - 0.5) * 0.02;
          } else {
            vec2 cen = 0.5 * (fmin + fmax), hs = 0.5 * (fmax - fmin);
            vec2 q = abs(L - cen - vec2(0.0, 10.0)) - hs;          // drop shadow, 10 px down
            float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
            float sh = 0.25 * (1.0 - smoothstep(-4.0, 25.0, sdf));  // ~25 px soft edge
            col = uPBg * (1.0 - sh);
          }
        }
      } else {
        col = gradeAt(uv);
      }
      col += (hash12(floor(gl_FragCoord.xy) + uSeed * vec2(19.19, 47.13)) - 0.5) * uGrain * 2.0;
      if (uOvOn > 0.5) {
        vec4 ov = texture2D(tOverlay, uv);                          // premultiplied, display space
        col = ov.rgb + col * (1.0 - ov.a);
      }
      gl_FragColor = vec4(col, 1.0);
    }`,
};

// Sprites, points, lines and anything that doesn't write depth (glows, ghosts, particles) would put
// fake depth into the DOF buffer, so they are hidden for the depth pass only.
function noDepthWrite(m) {
  return Array.isArray(m) ? m.every((x) => x.depthWrite === false) : m.depthWrite === false;
}
function hideForDepth(scene) {
  scene.traverseVisible((o) => {
    if (o.isPoints || o.isSprite || o.isLine || (o.material && noDepthWrite(o.material))) {
      o.visible = false;
      _hidden.push(o);
    }
  });
}

export function createPipeline({ canvas, width, height }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // flagged once per frame in render(), not once per pass

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  // passes start against placeholder scene/camera; render() points them at the real ones
  const dummyScene = new THREE.Scene();
  const dummyCam = new THREE.PerspectiveCamera(35, width / height, 0.05, 600);

  const sceneRT = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, sceneRT);
  composer.setPixelRatio(1);
  composer.setSize(width, height);

  const renderPass = new RenderPass(dummyScene, dummyCam);
  const gtao = new GTAOPass(dummyScene, dummyCam, width, height, undefined, {
    radius: 0.16, distanceExponent: 1.5, thickness: 0.8, scale: 1.0, samples: 16,
  });
  const dof = new ShaderPass(DOF);
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.35, 0.88);
  const output = new OutputPass();
  const final = new ShaderPass(FINAL);
  final.renderToScreen = true;
  composer.addPass(renderPass);
  composer.addPass(gtao);
  composer.addPass(dof);
  composer.addPass(bloom);
  composer.addPass(output);
  composer.addPass(final);
  dof.uniforms.uRes.value.set(width, height);

  // DOF depth: a real depth buffer at full resolution (no MSAA), filled by a cheap override material.
  // Half resolution misreads depth on subject edges (nearest sampling picks background depth), which
  // blurs the rim of in-focus objects with background colour.
  const depthTex = new THREE.DepthTexture(width, height);
  const depthRT = new THREE.WebGLRenderTarget(width, height, { depthTexture: depthTex, samples: 0 });
  const depthMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide });
  dof.uniforms.tDepth.value = depthTex;

  // overlay: premultiplied canvas, display space (no colour-space decode), uploaded when dirty
  const ovTex = new THREE.CanvasTexture(document.createElement('canvas'));
  ovTex.colorSpace = THREE.NoColorSpace;
  ovTex.premultiplyAlpha = true;
  ovTex.flipY = true;
  ovTex.generateMipmaps = false;
  ovTex.minFilter = THREE.LinearFilter;
  ovTex.magFilter = THREE.LinearFilter;
  final.uniforms.tOverlay.value = ovTex;
  let ovOn = false;

  return {
    renderer,
    envMap,
    defaultPost() {
      return {
        exposure: 1.0,
        bloom: { strength: 0.22, radius: 0.35, threshold: 0.88 },
        dof: { enabled: true, focus: null, aperture: 0.018, maxBlur: 0.006 },
        ao: 0.7,
        grade: {
          saturation: 1.1, contrast: 1.05, warmth: 0.0, lift: [0, 0, 0], gain: [1, 1, 1],
          vignette: 0.28, vignetteColor: [0.12, 0.06, 0.04], grain: 0.022, aberration: 0.0012,
        },
        fade: { color: [0, 0, 0], amount: 0 },
        flash: 0,
        polaroid: { amount: 0, tilt: -0.045, bg: [0.93, 0.89, 0.81] },
        frameSeed: 0,
      };
    },
    render(scene, camera, post, overlay) {
      const u = final.uniforms;
      const g = post.grade;
      renderer.toneMappingExposure = post.exposure;
      renderer.shadowMap.needsUpdate = true; // exactly one shadow update per frame

      renderPass.scene = scene; renderPass.camera = camera;
      gtao.scene = scene; gtao.camera = camera;
      gtao.enabled = post.ao > 0;
      gtao.blendIntensity = post.ao;

      const dofOn = !!post.dof.enabled;
      dof.enabled = dofOn;
      if (dofOn) {
        const du = dof.uniforms;
        du.uFocus.value = post.dof.focus ?? 5;
        du.uAperture.value = post.dof.aperture;
        du.uMaxBlur.value = post.dof.maxBlur;
        du.uNear.value = camera.near;
        du.uFar.value = camera.far;
        // depth-only pass: no background, fog or sprites/points, and no shadow update
        // (shadow maps are view-independent and are rendered by the colour pass)
        const prevRT = renderer.getRenderTarget();
        const bg = scene.background, fog = scene.fog, override = scene.overrideMaterial;
        const shadows = renderer.shadowMap.enabled;
        hideForDepth(scene);
        scene.background = null; scene.fog = null; scene.overrideMaterial = depthMat;
        renderer.shadowMap.enabled = false;
        renderer.setRenderTarget(depthRT);
        renderer.render(scene, camera);
        renderer.setRenderTarget(prevRT);
        scene.background = bg; scene.fog = fog; scene.overrideMaterial = override;
        renderer.shadowMap.enabled = shadows;
        for (const o of _hidden) o.visible = true;
        _hidden.length = 0;
      }

      bloom.strength = post.bloom.strength;
      bloom.radius = post.bloom.radius;
      bloom.threshold = post.bloom.threshold;

      u.uSeed.value = post.frameSeed || 0;
      u.uGrain.value = g.grain;
      u.uCA.value = g.aberration;
      u.uSat.value = g.saturation;
      u.uContrast.value = g.contrast;
      u.uWarm.value = g.warmth;
      u.uLift.value.set(...g.lift);
      u.uGain.value.set(...g.gain);
      u.uVig.value = g.vignette;
      u.uVigCol.value.set(...g.vignetteColor);
      u.uFadeCol.value.set(...post.fade.color);
      u.uFadeAmt.value = post.fade.amount;
      u.uFlash.value = post.flash;

      const pa = post.polaroid.amount || 0;
      u.uPolaOn.value = pa > 0.0005 ? 1 : 0;
      if (u.uPolaOn.value) {
        const pg = polaroidGeom(pa, post.polaroid.tilt);
        u.uPC.value.set(pg.cx, pg.cy);
        u.uPHalf.value.set(pg.w / 2, pg.h / 2);
        u.uPBorder.value = pg.border;
        u.uPChin.value = pg.chin;
        u.uPRot.value = pg.rot;
        u.uPBg.value.set(...post.polaroid.bg);
      }

      if (overlay && overlay.canvas) {
        if (ovTex.image !== overlay.canvas) { ovTex.image = overlay.canvas; ovTex.needsUpdate = true; }
        if (overlay.dirty) { ovTex.needsUpdate = true; ovOn = true; overlay.dirty = false; }
      }
      u.uOvOn.value = ovOn ? 1 : 0;

      composer.render();
    },
  };
}
