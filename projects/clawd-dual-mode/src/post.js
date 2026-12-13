// Finishing pipeline. The scene is drawn supersampled into a float target with depth, then:
//   ao      — contact occlusion from depth (objects darken the card; the card never darkens itself)
//   dof     — a small-aperture lens: single-pass gather blur driven by depth
//   bloom   — only values above white glow (screens, fire, neon)
//   final   — impact frames (flat inks + neon contour, the "Duality" look), flash, lens fringing,
//             vignette, grain
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const AO = {
  uniforms: {
    tColor: { value: null }, tDepth: { value: null }, uProjInv: { value: new THREE.Matrix4() }, uP: { value: new THREE.Vector2() },
    uTexel: { value: new THREE.Vector2() }, uRadius: { value: 0.28 }, uAO: { value: 1 }, uTint: { value: new THREE.Color(0.2, 0.1, 0.16) },
  },
  vertexShader: VERT,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform mat4 uProjInv; uniform vec2 uP, uTexel; uniform float uRadius, uAO; uniform vec3 uTint;
    vec3 VP(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 c = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return c.xyz / c.w; }
    float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main(){
      vec4 c = texture2D(tColor, vUv);
      if (uAO < 0.001) { gl_FragColor = c; return; }
      vec3 p = VP(vUv);
      vec3 x1 = VP(vUv + vec2(uTexel.x, 0.0)) - p, x0 = p - VP(vUv - vec2(uTexel.x, 0.0));
      vec3 y1 = VP(vUv + vec2(0.0, uTexel.y)) - p, y0 = p - VP(vUv - vec2(0.0, uTexel.y));
      vec3 n = normalize(cross(abs(x1.z) < abs(x0.z) ? x1 : x0, abs(y1.z) < abs(y0.z) ? y1 : y0));
      float z = -p.z;
      vec2 rUV = uP * uRadius / (2.0 * z);
      float rot = ign(gl_FragCoord.xy) * 6.2831853;
      bool isObj = c.a > 0.5;
      float occ = 0.0;
      const int N = 16;
      for (int i = 0; i < N; i++) {
        float fi = (float(i) + 0.5) / float(N);
        float a = float(i) * 2.39996 + rot;
        vec2 suv = vUv + vec2(cos(a), sin(a)) * sqrt(fi) * rUV;
        float sa = texture2D(tColor, suv).a;
        vec3 v = VP(suv) - p;
        float d2 = dot(v, v);
        float vn = dot(v, n) - 0.006 - 0.004 * z;
        float w = (isObj || sa > 0.5) ? 1.0 : 0.0;
        occ += w * max(0.0, vn) / (d2 + 0.0006) * uRadius * smoothstep(uRadius * uRadius * 1.6, uRadius * uRadius * 0.6, d2);
      }
      float ao = clamp(1.0 - uAO * occ / float(N) * 1.5, 0.0, 1.0);
      ao = mix(1.0, ao, isObj ? 1.0 : 0.75);
      c.rgb *= mix(uTint, vec3(1.0), ao);
      gl_FragColor = c;
    }`,
};

const DOF = {
  uniforms: {
    tDiffuse: { value: null }, tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 100 }, uFocus: { value: 6 }, uAperture: { value: 0 },
    uMax: { value: 14 }, uTexel: { value: new THREE.Vector2() },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv; uniform sampler2D tDiffuse, tDepth; uniform float uNear, uFar, uFocus, uAperture, uMax; uniform vec2 uTexel;
    float Z(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNear * uFar / (uFar - d * (uFar - uNear)); }
    float coc(float z){ return clamp(abs(1.0 / uFocus - 1.0 / z) * uAperture, 0.0, uMax); }
    void main(){
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (uAperture < 0.001) { gl_FragColor = vec4(col, 1.0); return; }
      float cz = Z(vUv), cs = coc(cz);
      float tot = 1.0, radius = 0.7;
      for (int i = 0; i < 90; i++) {
        if (radius >= uMax) break;
        float ang = float(i) * 2.39996323;
        vec2 tc = vUv + vec2(cos(ang), sin(ang)) * uTexel * radius;
        vec3 sc = texture2D(tDiffuse, tc).rgb;
        float sz = Z(tc), ss = coc(sz);
        if (sz > cz) ss = clamp(ss, 0.0, cs * 2.0);
        float m = smoothstep(radius - 0.5, radius + 0.5, ss);
        col += mix(col / tot, sc, m);
        tot += 1.0;
        radius += 0.7 / radius;
      }
      gl_FragColor = vec4(col / tot, 1.0);
    }`,
};

const Final = {
  uniforms: {
    tDiffuse: { value: null }, tMask: { value: null }, tDepth: { value: null },
    uAspect: { value: 16 / 9 }, uRes: { value: 1080 }, uTime: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 100 }, uTexel: { value: new THREE.Vector2() },
    uSat: { value: 1.06 }, uVig: { value: 0.22 }, uCA: { value: 0.6 }, uGrain: { value: 0.035 }, uContrast: { value: 1.04 },
    uFlash: { value: 0 }, uFlashCol: { value: new THREE.Color(1, 1, 1) }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color(0, 0, 0) },
    uImpact: { value: 0 }, uImpA: { value: new THREE.Color() }, uImpA2: { value: new THREE.Color() }, uImpB: { value: new THREE.Color() },
    uImpB2: { value: new THREE.Color() }, uImpC: { value: new THREE.Color() }, uImpCtr: { value: new THREE.Vector2(0.5, 0.5) }, uImpSeed: { value: 0 },
    uZoom: { value: 0 }, uInv: { value: 2 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv; uniform sampler2D tDiffuse, tMask, tDepth;
    uniform float uAspect, uRes, uTime, uNear, uFar, uSat, uVig, uCA, uGrain, uContrast, uFlash, uFade, uImpact, uImpSeed, uZoom, uInv;
    uniform vec2 uTexel, uImpCtr; uniform vec3 uFlashCol, uFadeCol, uImpA, uImpA2, uImpB, uImpB2, uImpC;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float Z(vec2 uv){ float d = texture2D(tDepth, uv).x; return uNear * uFar / (uFar - d * (uFar - uNear)); }
    float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
    vec3 S(vec2 uv){ return texture2D(tDiffuse, uv).rgb; }
    void main(){
      vec2 q = vUv - 0.5;
      float r2 = dot(q, q);
      // radial zoom smear (speed) + lens fringing
      vec3 col;
      vec2 dir = q * (uCA * (0.4 + r2 * 3.0)) / uRes * 2.2;
      if (uZoom > 0.001) {
        col = vec3(0.0);
        for (int i = 0; i < 10; i++) {
          float k = 1.0 - uZoom * (float(i) + hash(gl_FragCoord.xy)) / 10.0 * 0.22;
          col += S(0.5 + q * k);
        }
        col /= 10.0;
      } else {
        col = vec3(S(vUv + dir).r, S(vUv).g, S(vUv - dir).b);
      }
      // impact frame: the picture collapses to flat inks with a neon contour
      if (uImpact > 0.001) {
        float m = texture2D(tMask, vUv).r;
        float mx = m, mn = m;
        float w = 3.2;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.785398;
          float t = texture2D(tMask, vUv + vec2(cos(a), sin(a)) * uTexel * w).r;
          mx = max(mx, t); mn = min(mn, t);
        }
        float edge = smoothstep(0.25, 0.6, mx - mn);
        float z0 = Z(vUv);
        float dz = abs(Z(vUv + vec2(uTexel.x * 1.6, 0.0)) + Z(vUv - vec2(uTexel.x * 1.6, 0.0)) - 2.0 * z0)
                 + abs(Z(vUv + vec2(0.0, uTexel.y * 1.6)) + Z(vUv - vec2(0.0, uTexel.y * 1.6)) - 2.0 * z0);
        edge = max(edge, smoothstep(0.012, 0.03, dz / z0) * step(0.5, mx));
        float l = lum(col);
        float cl = max(abs(lum(S(vUv + vec2(uTexel.x * 1.4, 0.0))) - lum(S(vUv - vec2(uTexel.x * 1.4, 0.0)))), abs(lum(S(vUv + vec2(0.0, uTexel.y * 1.4))) - lum(S(vUv - vec2(0.0, uTexel.y * 1.4)))));
        edge = max(edge, smoothstep(0.1, 0.22, cl) * step(0.5, m) * 0.9);
        vec3 fill = mix(uImpB, uImpB2, smoothstep(0.26, 0.3, l));
        fill = mix(uImpC, fill, smoothstep(0.02, 0.05, l));
        // manga speed wedges behind
        vec2 d = (vUv - uImpCtr) * vec2(uAspect, 1.0);
        float ang = atan(d.y, d.x);
        float wedge = floor(ang / 6.2831853 * 90.0);
        float hh = hash(vec2(wedge, uImpSeed));
        float rays = step(0.55, hh) * smoothstep(0.16 + hh * 0.3, 0.2 + hh * 0.3, length(d));
        vec3 bgc = mix(uImpA, uImpA2, rays);
        vec3 o = mix(bgc, fill, m);
        o = mix(o, uImpC, edge);
        col = mix(col, o, uImpact);
      }
      // the other side: everything right of a diagonal is the negative
      if (uInv < 1.5) {
        float d = (vUv.x - 0.5) + (vUv.y - 0.5) * 0.3 - uInv;
        float k = smoothstep(-0.0015, 0.0015, d);
        vec3 neg = clamp(vec3(0.93) - col, 0.0, 1.0);
        col = mix(col, neg, k);
        col += vec3(1.0) * smoothstep(0.006, 0.0, abs(d)) * 0.9;
      }
      float lm = lum(col);
      col = max(mix(vec3(lm), col, uSat), 0.0);
      col = (col - 0.18) * uContrast + 0.18;
      col *= 1.0 - uVig * smoothstep(0.2, 0.95, length(q * vec2(1.0, 0.85)) * 1.3);
      float g = hash(floor(vUv * vec2(uAspect, 1.0) * uRes) + floor(uTime * 30.0) * 3.7);
      col *= 1.0 + (g - 0.5) * 2.0 * uGrain;
      col = mix(col, uFlashCol, uFlash);
      col = mix(col, uFadeCol, uFade);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }`,
};

export class Post {
  constructor(renderer, w, h, ss = 2) {
    this.renderer = renderer;
    this.ss = ss;
    const mk = (depth, s) => {
      const rt = new THREE.WebGLRenderTarget(w * s, h * s, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      if (depth) {
        rt.depthTexture = new THREE.DepthTexture(w * s, h * s, THREE.UnsignedIntType);
        rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
      }
      return rt;
    };
    this.rtScene = mk(true, ss);
    this.rtAO = mk(false, ss);
    this.rtMask = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 });
    this.maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.aoMat = new THREE.ShaderMaterial(AO);
    this.aoQuad = new FullScreenQuad(this.aoMat);
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }));
    this.composer.addPass(new TexturePass(this.rtAO.texture));
    this.dof = new ShaderPass(DOF);
    this.composer.addPass(this.dof);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.6, 1.0);
    this.composer.addPass(this.bloom);
    this.final = new ShaderPass(Final);
    this.composer.addPass(this.final);
    this.composer.addPass(new OutputPass());
    this.setSize(w, h);
  }
  setSize(w, h) {
    const s = this.ss;
    this.w = w;
    this.h = h;
    this.rtScene.setSize(w * s, h * s);
    this.rtAO.setSize(w * s, h * s);
    this.rtMask.setSize(w, h);
    this.composer.setSize(w, h);
    this.aoMat.uniforms.uTexel.value.set(1 / (w * s), 1 / (h * s));
    this.dof.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.final.uniforms.uTexel.value.set(1 / w, 1 / h);
    this.final.uniforms.uAspect.value = w / h;
    this.final.uniforms.uRes.value = h;
  }
  // hide: objects left out of the impact-frame silhouette (the card itself)
  render(scene, camera, fx, time, hide = []) {
    const r = this.renderer, a = this.aoMat.uniforms, d = this.dof.uniforms, u = this.final.uniforms;
    r.setRenderTarget(this.rtScene);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, camera);
    const impact = fx.impact ? 1 : 0;
    if (impact) {
      const vis = hide.map((o) => o.visible);
      hide.forEach((o) => (o.visible = false));
      scene.overrideMaterial = this.maskMat;
      const mask = camera.layers.mask;
      camera.layers.set(0);
      r.setRenderTarget(this.rtMask);
      r.clear();
      r.render(scene, camera);
      camera.layers.mask = mask;
      scene.overrideMaterial = null;
      hide.forEach((o, i) => (o.visible = vis[i]));
    }
    a.tColor.value = this.rtScene.texture;
    a.tDepth.value = this.rtScene.depthTexture;
    a.uProjInv.value.copy(camera.projectionMatrixInverse);
    a.uP.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]);
    a.uAO.value = fx.ao ?? 1;
    a.uRadius.value = fx.aoR ?? 0.3;
    a.uTint.value.set(fx.aoTint ?? 0x3a1c2a);
    r.setRenderTarget(this.rtAO);
    this.aoQuad.render(r);
    r.setRenderTarget(null);

    d.tDepth.value = this.rtScene.depthTexture;
    d.uNear.value = camera.near;
    d.uFar.value = camera.far;
    d.uFocus.value = fx.focus ?? 6;
    d.uAperture.value = (fx.aperture ?? 0) * (this.h / 1080);
    d.uMax.value = 16 * (this.h / 1080);

    u.tMask.value = this.rtMask.texture;
    u.tDepth.value = this.rtScene.depthTexture;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uTime.value = time;
    u.uSat.value = fx.sat ?? 1.06;
    u.uVig.value = fx.vig ?? 0.22;
    u.uCA.value = fx.ca ?? 0.6;
    u.uGrain.value = fx.grain ?? 0.035;
    u.uContrast.value = fx.contrast ?? 1.04;
    u.uFlash.value = fx.flash ?? 0;
    u.uFlashCol.value.set(fx.flashCol ?? 0xffffff);
    u.uFade.value = fx.fade ?? 0;
    u.uFadeCol.value.set(fx.fadeCol ?? 0x000000);
    u.uZoom.value = fx.zoom ?? 0;
    u.uInv.value = fx.inv ?? 2;
    u.uImpact.value = impact;
    if (impact) {
      const I = fx.impact;
      u.uImpA.value.set(I.a);
      u.uImpA2.value.set(I.a2 ?? I.a);
      u.uImpB.value.set(I.b);
      u.uImpB2.value.set(I.b2 ?? I.b);
      u.uImpC.value.set(I.c);
      u.uImpCtr.value.set(I.ctr?.[0] ?? 0.5, I.ctr?.[1] ?? 0.5);
      u.uImpSeed.value = I.seed ?? 0;
    }
    this.bloom.strength = fx.bloom ?? 0.35;
    this.bloom.radius = fx.bloomR ?? 0.6;
    this.bloom.threshold = fx.bloomT ?? 1.9;
    r.toneMappingExposure = fx.exposure ?? 1;
    this.composer.render();
  }
}
