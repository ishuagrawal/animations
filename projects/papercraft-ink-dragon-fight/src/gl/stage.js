// The renderer and its post chain: MSAA HDR scene → GTAO → depth of field → bloom → grade/tonemap.
// One instance is shared by every world; shots pass per-frame post params to render().
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// 16-tap Vogel-disk PCF instead of three's 5 taps: smoother penumbrae on paper edges.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /shadow = \(\s*texture\( shadowMap, vec3\( shadowCoord\.xy \+ vogelDiskSample\( 0, 5, phi \)[\s\S]*?\) \* 0\.2;/,
  'shadow = 0.0; for ( int i = 0; i < 16; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 16, phi ) * radius, shadowCoord.z ) ); shadow /= 16.0;');
if (!THREE.ShaderChunk.shadowmap_pars_fragment.includes('i < 16')) console.warn('shadow PCF patch did not apply');

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// Single-pass scatter-as-gather bokeh (golden-angle spiral), CoC from linear depth.
const DOF_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform vec2 uPx; uniform float uNear, uFar, uFocus, uAperture, uMaxBlur, uRadScale;
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).x; return (uNear * uFar) / (uFar - d * (uFar - uNear)); }
float blurSize(float z){ return clamp(abs(1.0 / uFocus - 1.0 / z) * uAperture, 0.0, uMaxBlur); }
void main(){
  float cz = viewZ(vUv); float cs = blurSize(cz);
  vec3 col = texture2D(tColor, vUv).rgb; float tot = 1.0; float r = uRadScale;
  for (float a = 0.0; r < uMaxBlur; a += 2.39996323) {
    vec2 tc = vUv + vec2(cos(a), sin(a)) * uPx * r;
    vec3 sc = texture2D(tColor, tc).rgb; float sz = viewZ(tc); float ss = blurSize(sz);
    if (sz > cz) ss = clamp(ss, 0.0, cs * 2.0);
    float m = smoothstep(r - 0.5, r + 0.5, ss);
    col += mix(col / tot, sc, m); tot += 1.0; r += uRadScale / r;
  }
  gl_FragColor = vec4(col / tot, 1.0);
}`;

// Final: downsample, exposure, PBR-neutral tonemap, grade, vignette, fades, sRGB.
const GRADE_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform vec2 uPx;
uniform float uExposure, uContrast, uSaturation, uVibrance, uVig, uVigSoft, uFade, uGrain, uSeed, uTintAmt, uLift, uImpact;
uniform vec3 uTint, uFadeCol, uShadowTint, uHighTint;
vec3 neutral(vec3 c){
  const float startCompression = 0.8 - 0.04; const float desaturation = 0.15;
  float x = min(c.r, min(c.g, c.b)); float offset = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= offset;
  float peak = max(c.r, max(c.g, c.b)); if (peak < startCompression) return c;
  float d = 1.0 - startCompression; float newPeak = 1.0 - d * d / (peak + d - startCompression);
  c *= newPeak / peak; float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0);
  return mix(c, newPeak * vec3(1.0), g);
}
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  // 4-tap box so supersampled buffers resolve cleanly
  vec3 c = 0.25 * (texture2D(tColor, vUv + uPx * vec2(-0.25, -0.25)).rgb + texture2D(tColor, vUv + uPx * vec2(0.25, -0.25)).rgb
                 + texture2D(tColor, vUv + uPx * vec2(-0.25, 0.25)).rgb + texture2D(tColor, vUv + uPx * vec2(0.25, 0.25)).rgb);
  c *= uExposure;
  c = neutral(max(c, 0.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  // split tone
  c = mix(c, c * uShadowTint * 2.0, (1.0 - smoothstep(0.0, 0.5, l)) * 0.5);
  c = mix(c, c * uHighTint * 2.0, smoothstep(0.5, 1.0, l) * 0.5);
  c = mix(c, c * uTint, uTintAmt);
  l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  c = mix(vec3(l), c, uSaturation + uVibrance * (1.0 - (mx - mn)));
  c = (c - 0.5) * uContrast + 0.5 + uLift;
  vec2 q = vUv - 0.5; float v = smoothstep(uVigSoft, 0.2, length(q * vec2(1.0, 0.82)));
  c *= mix(1.0 - uVig, 1.0, v);
  // impact frame: for a couple of frames the picture becomes brush and paper — black ink, bare paper, vermilion
  if (uImpact > 0.0) {
    float L2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float tooth = hash(floor(vUv * vec2(960.0, 540.0)) + 3.1);
    vec3 ink = mix(vec3(0.035, 0.032, 0.045), vec3(0.965, 0.935, 0.86), smoothstep(0.36, 0.46, L2 + (tooth - 0.5) * 0.06));
    ink = mix(ink, vec3(0.9, 0.17, 0.08), smoothstep(0.18, 0.4, c.r - max(c.g, c.b)));
    c = mix(c, ink, uImpact);
  }
  c = mix(c, uFadeCol, uFade);
  c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c += (hash(vUv * 1931.0 + uSeed) - 0.5) * uGrain;
  gl_FragColor = vec4(c, 1.0);
}`;

export const POST_DEFAULT = {
  exposure: 1, contrast: 1.04, saturation: 1.08, vibrance: 0.12, lift: 0,
  vig: 0.22, vigSoft: 0.95, fade: 0, fadeCol: [0, 0, 0], grain: 0.012, impact: 0,
  tint: [1, 1, 1], tintAmt: 0, shadowTint: [0.5, 0.5, 0.5], highTint: [0.5, 0.5, 0.5],
  ao: 1, aoRadius: 0.6, aoScale: 1.1,
  focus: 20, aperture: 0, maxBlur: 16,
  bloom: 0.16, bloomRadius: 0.5, bloomThreshold: 1.0,
};

export class Stage {
  constructor(W, H, ss = 1.5) {
    this.W = W; this.H = H; this.ss = ss;
    const w = this.w = Math.round(W * ss), h = this.h = Math.round(H * ss);
    this.canvas = document.createElement('canvas');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(1); r.setSize(W, H, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; // the grade pass encodes
    r.autoClear = true; r.localClippingEnabled = true;
    this.maxAniso = r.capabilities.getMaxAnisotropy();

    const depth = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.rtMain = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth, colorSpace: THREE.LinearSRGBColorSpace });
    const mk = () => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.rtA = mk(); this.rtB = mk();

    this.gtao = new GTAOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), w, h);
    this.gtao.setGBuffer(depth, undefined);
    this.gtao.updateGtaoMaterial({ samples: 16, distanceExponent: 1, distanceFallOff: 1, thickness: 1, screenSpaceRadius: false });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });

    this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.3, 0.5, 0.9);

    this.quad = new FullScreenQuad();
    this.dofMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: DOF_FRAG, depthTest: false, depthWrite: false,
      uniforms: { tColor: { value: null }, tDepth: { value: depth }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) }, uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 10 }, uAperture: { value: 0 }, uMaxBlur: { value: 16 }, uRadScale: { value: 0.9 } },
    });
    this.copyMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'precision highp float; varying vec2 vUv; uniform sampler2D tColor; void main(){ gl_FragColor = texture2D(tColor, vUv); }', uniforms: { tColor: { value: null } }, depthTest: false, depthWrite: false });
    this.gradeMat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: GRADE_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: null }, uPx: { value: new THREE.Vector2(1 / w, 1 / h) },
        uExposure: { value: 1 }, uContrast: { value: 1 }, uSaturation: { value: 1 }, uVibrance: { value: 0 }, uLift: { value: 0 },
        uVig: { value: 0 }, uVigSoft: { value: 0.95 }, uImpact: { value: 0 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color(0, 0, 0) },
        uGrain: { value: 0 }, uSeed: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uTintAmt: { value: 0 },
        uShadowTint: { value: new THREE.Color(0.5, 0.5, 0.5) }, uHighTint: { value: new THREE.Color(0.5, 0.5, 0.5) },
      },
    });
    this.pmrem = new THREE.PMREMGenerator(r);
  }

  // Render `scene` through the chain into the visible canvas. `hooks.pre(renderer)` runs before the
  // main pass (planar reflections etc.).
  render(scene, camera, P = {}, hooks = {}) {
    const r = this.renderer, p = { ...POST_DEFAULT, ...P };
    camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    hooks.pre?.(r);
    r.setRenderTarget(this.rtMain); r.clear(); r.render(scene, camera);

    let read = this.rtMain, write = this.rtA;
    const swap = () => { read = write; write = read === this.rtA ? this.rtB : this.rtA; };
    if (p.ao > 0) {
      const g = this.gtao; g.camera = camera; g.blendIntensity = p.ao;
      g.gtaoMaterial.uniforms.radius.value = p.aoRadius; g.gtaoMaterial.uniforms.scale.value = p.aoScale;
      g.render(r, write, read); swap();
    } else { this.copyMat.uniforms.tColor.value = read.texture; this.quad.material = this.copyMat; r.setRenderTarget(write); this.quad.render(r); swap(); }
    if (p.aperture > 0) {
      const u = this.dofMat.uniforms;
      u.tColor.value = read.texture; u.uNear.value = camera.near; u.uFar.value = camera.far;
      u.uFocus.value = p.focus; u.uAperture.value = p.aperture * this.ss; u.uMaxBlur.value = p.maxBlur * this.ss;
      this.quad.material = this.dofMat; r.setRenderTarget(write); this.quad.render(r); swap();
    }
    if (p.bloom > 0) {
      this.bloom.strength = p.bloom; this.bloom.radius = p.bloomRadius; this.bloom.threshold = p.bloomThreshold;
      this.bloom.render(r, null, read, 0, false);
    }
    const u = this.gradeMat.uniforms;
    u.tColor.value = read.texture; u.uExposure.value = p.exposure; u.uContrast.value = p.contrast; u.uSaturation.value = p.saturation;
    u.uVibrance.value = p.vibrance; u.uLift.value = p.lift; u.uVig.value = p.vig; u.uVigSoft.value = p.vigSoft;
    u.uImpact.value = p.impact; u.uFade.value = p.fade; u.uFadeCol.value.setRGB(...p.fadeCol); u.uGrain.value = p.grain; u.uSeed.value = p.seed || 0;
    u.uTint.value.setRGB(...p.tint); u.uTintAmt.value = p.tintAmt; u.uShadowTint.value.setRGB(...p.shadowTint); u.uHighTint.value.setRGB(...p.highTint);
    this.quad.material = this.gradeMat; r.setRenderTarget(null); this.quad.render(r);
    return this.canvas;
  }

  // Image-based lighting from a tiny procedural sky (gradient dome + soft sun + ground bounce).
  makeEnv({ top = '#3a8fd8', horizon = '#cfe8f5', ground = '#8a7a66', sun = '#fff2d8', sunDir = [0.4, 0.7, 0.5], sunSize = 0.06, sunPower = 18 } = {}) {
    const sc = new THREE.Scene();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, gnd: { value: new THREE.Color(ground) }, sun: { value: new THREE.Color(sun) }, sd: { value: new THREE.Vector3(...sunDir).normalize() }, ss: { value: sunSize }, sp: { value: sunPower } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 top, hor, gnd, sun, sd; uniform float ss, sp;
        void main(){ vec3 d = normalize(vD); float y = d.y;
          vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.55)) : mix(hor * 0.85, gnd, pow(-y, 0.4));
          float s = max(dot(d, sd), 0.0); c += sun * (pow(s, 1.0 / ss) * sp + pow(s, 6.0) * 0.6);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), mat));
    const rt = this.pmrem.fromScene(sc, 0.02);
    mat.dispose();
    return rt.texture;
  }
}

// A directional key light with a soft, tightly fitted shadow. Call fit() per shot to move the shadow box.
export function makeSun({ color = '#fff1dc', intensity = 3, mapSize = 4096, radius = 3, bias = -0.0004, normalBias = 0.03 } = {}) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.castShadow = true; l.shadow.mapSize.set(mapSize, mapSize); l.shadow.radius = radius; l.shadow.bias = bias; l.shadow.normalBias = normalBias;
  l.fit = (center, dir, extent = 30, depth = 120) => {
    const d = new THREE.Vector3(...dir).normalize();
    l.target.position.set(...center); l.position.copy(l.target.position).addScaledVector(d, depth * 0.5);
    const c = l.shadow.camera; c.left = -extent; c.right = extent; c.top = extent; c.bottom = -extent; c.near = 0.1; c.far = depth; c.updateProjectionMatrix();
    l.target.updateMatrixWorld(); l.updateMatrixWorld();
  };
  return l;
}
