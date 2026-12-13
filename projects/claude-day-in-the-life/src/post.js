// Print pipeline. The scene is drawn at 2× into a float target with a depth texture, then:
//   ink    — outlines from depth jumps and creases (normals rebuilt from depth), with a wobble
//   bloom  — on the downsampled result
//   print  — "defocus" as misregistered colour plates instead of blur, a dot screen in the
//            tones, paper grain, glitch slices, grade
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { VU } from './verse.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const Ink = {
  uniforms: {
    tColor: { value: null }, tDepth: { value: null }, uTexel: { value: new THREE.Vector2() },
    uNear: { value: 0.25 }, uFar: { value: 2000 }, uTime: { value: 0 }, uInk: { value: 1 }, uWidth: { value: 2.6 },
    uProjInv: { value: new THREE.Matrix4() }, uInkCol: { value: new THREE.Color(0x120a1c) },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 uTexel; uniform float uNear, uFar, uTime, uInk, uWidth;
    uniform mat4 uProjInv; uniform vec3 uInkCol;
    float D(vec2 uv){ return texture2D(tDepth, uv).x; }
    vec3 P(vec2 uv){ vec4 c = uProjInv * vec4(uv * 2.0 - 1.0, D(uv) * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
    vec3 Nr(vec2 uv){ vec3 p = P(uv); return normalize(cross(P(uv + vec2(uTexel.x, 0.0)) - p, P(uv + vec2(0.0, uTexel.y)) - p)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
    void main(){
      vec3 col = texture2D(tColor, vUv).rgb;
      float d0 = D(vUv);
      float z0 = uNear * uFar / (uFar - d0 * (uFar - uNear));
      float boil = floor(uTime * 12.0) * 7.31;
      float w = uWidth * (0.62 + 0.75 * noise(vUv * vec2(70.0, 40.0) + boil));
      vec2 o = uTexel * w;
      float dl = abs(D(vUv + vec2(o.x, 0.0)) + D(vUv - vec2(o.x, 0.0)) - 2.0 * d0) + abs(D(vUv + vec2(0.0, o.y)) + D(vUv - vec2(0.0, o.y)) - 2.0 * d0);
      float rel = dl * z0 * (uFar - uNear) / (uNear * uFar);
      float e = smoothstep(0.012, 0.03, rel);
      if (d0 < 0.99999) {
        vec3 n0 = Nr(vUv);
        float nd = max(max(1.0 - dot(n0, Nr(vUv + vec2(o.x, 0.0))), 1.0 - dot(n0, Nr(vUv - vec2(o.x, 0.0)))),
                       max(1.0 - dot(n0, Nr(vUv + vec2(0.0, o.y))), 1.0 - dot(n0, Nr(vUv - vec2(0.0, o.y)))));
        e = max(e, smoothstep(0.2, 0.45, nd) * smoothstep(110.0, 35.0, z0));
      }
      e *= mix(1.0, 0.5, smoothstep(60.0, 320.0, z0)) * uInk;
      vec3 ink = mix(uInkCol, col * 0.12, 0.35);
      gl_FragColor = vec4(mix(col, ink, e), 1.0);
    }`,
};

const Print = {
  uniforms: {
    tDiffuse: { value: null },
    uFocus: { value: 0.5 }, uBand: { value: 0.16 }, uBlur: { value: 1 }, uAspect: { value: 16 / 9 }, uRes: { value: 1080 },
    uSat: { value: 1.1 }, uVig: { value: 0.3 }, uTint: { value: new THREE.Color(1, 1, 1) },
    uFade: { value: 0 }, uFadeCol: { value: new THREE.Color(0, 0, 0) }, uTime: { value: 0 },
    uGlitch: { value: 0 }, uCA: { value: 1 }, uDots: { value: 1 }, uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) },
    uImpact: { value: 0 }, uImpA: { value: new THREE.Color(0, 0, 0) }, uImpB: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform sampler2D tDiffuse;
    uniform float uFocus, uBand, uBlur, uAspect, uRes, uSat, uVig, uFade, uTime, uGlitch, uCA, uDots, uFlash;
    uniform vec3 uTint, uFadeCol, uFlashCol, uImpA, uImpB; uniform float uImpact;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    vec3 S(vec2 uv){ return texture2D(tDiffuse, uv).rgb; }
    void main(){
      vec2 uv = vUv;
      float tick = floor(uTime * 15.0);
      // glitch: slices jump sideways, plates separate
      float gl = 0.0;
      if (uGlitch > 0.001) {
        float band = floor(uv.y * (10.0 + hash(vec2(tick, 3.0)) * 26.0));
        float h = hash(vec2(band, tick));
        if (h < uGlitch * 0.55) { uv.x += (hash(vec2(band, tick + 9.0)) - 0.5) * 0.16 * uGlitch; gl = 1.0; }
      }
      // defocus = plates out of register (never a soft blur)
      float d = abs(uv.y - uFocus);
      float def = uBlur * smoothstep(uBand, uBand + 0.38, d);
      vec2 q = vUv - 0.5;
      float ca = (uCA * (0.5 + dot(q, q) * 5.0) + def * 5.5 + uGlitch * 9.0 + gl * 6.0) / uRes;
      vec2 dir = vec2(0.94 / uAspect, 0.34) * ca;
      vec3 c0 = S(uv);
      vec3 col = vec3(S(uv + dir).r, c0.g, S(uv - dir).b);
      float gd = min(def, 1.0);
      col.g = mix(col.g, 0.5 * (S(uv + dir * 0.6).g + S(uv - dir * 0.6).g), gd);
      col.r = mix(col.r, 0.5 * (col.r + S(uv + dir * 2.0).r), gd * 0.6);
      col.b = mix(col.b, 0.5 * (col.b + S(uv - dir * 2.0).b), gd * 0.6);
      // dot screen riding in the tones
      float l = clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
      vec2 pp = mat2(0.866, -0.5, 0.5, 0.866) * (vUv * vec2(uAspect, 1.0) * uRes) / 5.0;
      float dt = length(fract(pp) - 0.5) * 1.414;
      float m = smoothstep(dt - 0.22, dt + 0.22, (1.0 - l) * 0.95 - 0.08);
      col *= 1.0 - m * 0.1 * uDots;
      // grade
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(mix(vec3(lum), col, uSat), 0.0) * uTint;
      col *= 1.0 - uVig * smoothstep(0.25, 0.9, length(q * vec2(1.0, 0.82)) * 1.25);
      // paper tooth
      float g = hash(floor(vUv * vec2(uAspect, 1.0) * uRes / 1.5) + tick * 3.7);
      col *= 0.965 + 0.07 * g;
      if (gl > 0.5) col = mix(col, col.gbr * 1.3, 0.35);
      // impact frame: the whole picture drops to two inks for a beat
      if (uImpact > 0.5) col = mix(uImpA, uImpB, smoothstep(0.2, 0.26, dot(col, vec3(0.2126, 0.7152, 0.0722)) + (dt - 0.5) * 0.1));
      col = mix(col, uFlashCol, uFlash);
      col = mix(col, uFadeCol, uFade);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export class Post {
  constructor(renderer, w, h, ss = 2) {
    this.renderer = renderer;
    this.ss = ss;
    const mk = (depth) => {
      const rt = new THREE.WebGLRenderTarget(w * ss, h * ss, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      if (depth) {
        rt.depthTexture = new THREE.DepthTexture(w * ss, h * ss, THREE.UnsignedIntType);
        rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
      }
      return rt;
    };
    this.rtScene = mk(true);
    this.rtInk = mk(false);
    this.inkMat = new THREE.ShaderMaterial(Ink);
    this.inkQuad = new FullScreenQuad(this.inkMat);
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
    this.composer.addPass(new TexturePass(this.rtInk.texture));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.45, 0.7, 1.25);
    this.composer.addPass(this.bloom);
    this.print = new ShaderPass(Print);
    this.composer.addPass(this.print);
    this.composer.addPass(new OutputPass());
    this.setSize(w, h);
  }
  setSize(w, h) {
    const s = this.ss;
    this.rtScene.setSize(w * s, h * s);
    this.rtInk.setSize(w * s, h * s);
    this.composer.setSize(w, h);
    this.print.uniforms.uAspect.value = w / h;
    this.print.uniforms.uRes.value = 1080;
    this.inkMat.uniforms.uTexel.value.set(1 / (w * s), 1 / (h * s));
    this.inkMat.uniforms.uWidth.value = 1.25 * s * (h / 1080);
    VU.uVerse.value.x = 1080 / (h * s);
  }
  render(scene, camera, fx, time) {
    const r = this.renderer, u = this.print.uniforms, k = this.inkMat.uniforms;
    VU.uVerse.value.y = Math.floor(time * 12) / 12;
    r.setRenderTarget(this.rtScene);
    r.clear();
    r.render(scene, camera);
    k.tColor.value = this.rtScene.texture;
    k.tDepth.value = this.rtScene.depthTexture;
    k.uNear.value = camera.near;
    k.uFar.value = camera.far;
    k.uProjInv.value.copy(camera.projectionMatrixInverse);
    k.uTime.value = time;
    k.uInk.value = fx.ink ?? 1;
    r.setRenderTarget(this.rtInk);
    this.inkQuad.render(r);
    r.setRenderTarget(null);
    u.uFocus.value = fx.focus ?? 0.5;
    u.uBand.value = fx.band ?? 0.16;
    u.uBlur.value = fx.blur ?? 1;
    u.uSat.value = fx.sat ?? 1.1;
    u.uVig.value = fx.vig ?? 0.3;
    u.uTint.value.set(fx.tint ?? 0xffffff);
    u.uFade.value = fx.fade ?? 0;
    u.uFadeCol.value.set(fx.fadeCol ?? 0x000000);
    u.uTime.value = time;
    u.uGlitch.value = fx.glitch ?? 0;
    u.uCA.value = fx.ca ?? 1;
    u.uDots.value = fx.screen ?? 1;
    u.uFlash.value = fx.flash ?? 0;
    u.uFlashCol.value.set(fx.flashCol ?? 0xffffff);
    u.uImpact.value = fx.impact ? 1 : 0;
    if (fx.impact) { u.uImpA.value.set(fx.impact[0]); u.uImpB.value.set(fx.impact[1]); }
    this.bloom.strength = fx.bloom ?? 0.45;
    r.toneMappingExposure = fx.exposure ?? 1;
    this.composer.render();
  }
}
