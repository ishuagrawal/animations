// Render passes: key-light shadow map → ink (normal+depth) → colour (MSAA) → print composite.
// The composite draws ink lines from depth/normal discontinuities (boiling on twos), fakes depth
// of field with colour-plate misregistration instead of blur, lays the lettering overlay on top,
// and can flip a frame into a two-tone "impact frame".
import * as THREE from 'three';
import { U } from './materials.js';

const NORMAL_VERT = /* glsl */ `
  varying vec3 vVN; varying float vD;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vVN = normalize(normalMatrix * normal); vD = -mv.z; gl_Position = projectionMatrix * mv; }
`;
const NORMAL_FRAG = /* glsl */ `
  varying vec3 vVN; varying float vD;
  void main(){ vec3 n = normalize(vVN); if (!gl_FrontFacing) n = -n; gl_FragColor = vec4(n * 0.5 + 0.5, vD); }
`;

const COMP_FRAG = /* glsl */ `
  uniform sampler2D tColor, tNorm, tOver;
  uniform vec2 uPx;
  uniform float uRes, uFocus, uMis, uMisBase, uImpact, uFlash, uBoil, uVig;
  uniform vec2 uMisDir;
  uniform vec3 uImpA, uImpB, uInk;
  varying vec2 vUv;
  float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(h12(i),h12(i+vec2(1,0)),u.x), mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),u.x), u.y); }

  float inkAt(vec2 uv, float k){
    vec4 c = texture2D(tNorm, uv);
    vec4 l = texture2D(tNorm, uv - vec2(k, 0.) * uPx), r = texture2D(tNorm, uv + vec2(k, 0.) * uPx);
    vec4 d = texture2D(tNorm, uv - vec2(0., k) * uPx), u = texture2D(tNorm, uv + vec2(0., k) * uPx);
    float dc = c.a;
    // depth: second difference, so floors seen at grazing angles stay clean
    float lap = max(abs(l.a + r.a - 2. * dc), abs(u.a + d.a - 2. * dc)) / max(dc, 0.2);
    float de = smoothstep(0.012, 0.03, lap);
    vec3 nc = c.rgb * 2. - 1.;
    float nd = 1. - min(min(dot(nc, l.rgb * 2. - 1.), dot(nc, r.rgb * 2. - 1.)), min(dot(nc, u.rgb * 2. - 1.), dot(nc, d.rgb * 2. - 1.)));
    float ne = smoothstep(0.18, 0.32, nd);
    float far = 1. - smoothstep(25., 120., min(dc, 300.)) * 0.75;
    return max(de, ne * 0.9) * far;
  }

  void main(){
    vec2 uv = vUv;
    // line boil: the whole ink layer is re-traced every two frames
    vec2 j = (vec2(vn(uv * vec2(9., 6.) + uBoil * 3.1), vn(uv * vec2(7., 11.) - uBoil * 2.3)) - 0.5) * 1.4 * uRes * uPx;
    float k = 1.15 * uRes;
    float ink = inkAt(uv + j, k);
    ink = max(ink, inkAt(uv + j, k * 2.0) * 0.65); // thicker silhouettes

    vec4 nc = texture2D(tNorm, uv);
    float dc = nc.a;
    float coc = clamp(abs(dc - uFocus) / (uFocus * 1.1 + 1.5) - 0.12, 0., 1.);
    vec2 off = uMisDir * uPx * (coc * uMis + uMisBase) * 6.0 * uRes;
    vec3 col;
    col.r = texture2D(tColor, uv + off).r;
    col.g = texture2D(tColor, uv).g;
    col.b = texture2D(tColor, uv - off).b;
    // the out-of-focus plates also go slightly soft
    vec3 soft = (texture2D(tColor, uv + off * 0.5 + vec2(uPx.x, 0.) * 1.5).rgb + texture2D(tColor, uv - off * 0.5 - vec2(0., uPx.y) * 1.5).rgb) * 0.5;
    col = mix(col, soft, coc * 0.35);

    col = mix(col, uInk, ink * (1. - coc * 0.55));

    // impact frame: posterise to two flat inks
    float lum = dot(col, vec3(0.3, 0.59, 0.11));
    vec3 imp = mix(uImpB, uImpA, step(0.36, lum));
    imp = mix(imp, uImpB, ink);
    col = mix(col, imp, uImpact);

    vec4 o = texture2D(tOver, uv);
    col = mix(col, o.rgb, o.a);

    col = mix(col, vec3(1.0, 0.97, 0.9), uFlash);
    // paper: faint fibre grain + vignette
    vec2 fc = gl_FragCoord.xy / uRes;
    col *= 0.975 + 0.05 * h12(floor(fc * 0.5) + floor(uBoil * 7.));
    vec2 q = uv - 0.5;
    col *= 1. - uVig * pow(length(q * vec2(1.15, 1.0)) * 1.35, 2.6);
    gl_FragColor = vec4(col, 1.);
  }
`;

export class Post {
  constructor(renderer, W, H) {
    this.renderer = renderer;
    this.W = W;
    this.H = H;
    this.rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, depthBuffer: true });
    this.rtNorm = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: true });
    this.rtNorm.texture.minFilter = this.rtNorm.texture.magFilter = THREE.NearestFilter;
    const S = 2048;
    this.rtShadow = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true });
    this.rtShadow.depthTexture = new THREE.DepthTexture(S, S, THREE.UnsignedIntType);
    U.uShadowMap.value = this.rtShadow.depthTexture;
    U.uShadowTexel.value.set(1 / S, 1 / S);
    this.lightCam = new THREE.OrthographicCamera(-16, 16, 16, -16, 1, 140);
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    this.normMat = new THREE.ShaderMaterial({ vertexShader: NORMAL_VERT, fragmentShader: NORMAL_FRAG, side: THREE.DoubleSide });
    this.comp = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.rtColor.texture },
        tNorm: { value: this.rtNorm.texture },
        tOver: { value: null },
        uPx: { value: new THREE.Vector2(1 / W, 1 / H) },
        uRes: { value: H / 1080 },
        uFocus: { value: 4 },
        uMis: { value: 1 },
        uMisBase: { value: 0 },
        uMisDir: { value: new THREE.Vector2(1, 0.35).normalize() },
        uImpact: { value: 0 },
        uImpA: { value: new THREE.Color(1.0, 0.95, 0.86) },
        uImpB: { value: new THREE.Color(0.08, 0.05, 0.12) },
        uInk: { value: new THREE.Color(0.08, 0.06, 0.13) },
        uFlash: { value: 0 },
        uBoil: { value: 0 },
        uVig: { value: 0.35 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: COMP_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.comp);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    U.uRes.value = H / 1080;
  }
  setSize(W, H) {
    this.W = W;
    this.H = H;
    this.rtColor.setSize(W, H);
    this.rtNorm.setSize(W, H);
    this.comp.uniforms.uPx.value.set(1 / W, 1 / H);
    this.comp.uniforms.uRes.value = H / 1080;
    U.uRes.value = H / 1080;
  }
  // Fit the ortho shadow camera around `center`, looking down the key light.
  updateShadow(center) {
    const cam = this.lightCam;
    const dir = U.uKeyDir.value;
    // snap the centre to whole shadow texels along the light's axes so the map doesn't crawl
    const texel = 32 / 2048;
    const c = center.clone();
    cam.position.copy(c).addScaledVector(dir, 60);
    cam.up.set(0, 1, 0);
    cam.lookAt(c);
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    const lc = c.clone().applyMatrix4(inv);
    const sx = Math.round(lc.x / texel) * texel - lc.x, sy = Math.round(lc.y / texel) * texel - lc.y;
    cam.position.add(new THREE.Vector3(sx, sy, 0).applyQuaternion(cam.quaternion));
    cam.updateMatrixWorld();
    cam.updateProjectionMatrix();
    U.uShadowMat.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  render(scene, camera, overlayTex, fx) {
    const r = this.renderer;
    const c = this.comp.uniforms;
    // 1. shadow depth from the key light
    scene.overrideMaterial = this.depthMat;
    r.setRenderTarget(this.rtShadow);
    r.clear();
    r.render(scene, this.lightCam);
    // 2. normals + view depth for the ink
    scene.overrideMaterial = this.normMat;
    camera.layers.set(0);
    r.setRenderTarget(this.rtNorm);
    r.setClearColor(0x8080ff, 9999);
    r.clear();
    r.render(scene, camera);
    // 3. colour
    scene.overrideMaterial = null;
    camera.layers.enable(1);
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(this.rtColor);
    r.clear();
    r.render(scene, camera);
    // 4. print composite
    c.tOver.value = overlayTex;
    c.uFocus.value = fx.focus;
    c.uMis.value = fx.mis;
    c.uMisBase.value = fx.misBase;
    c.uImpact.value = fx.impact;
    c.uFlash.value = fx.flash;
    c.uBoil.value = fx.boil;
    if (fx.impA) c.uImpA.value.copy(fx.impA);
    r.setRenderTarget(null);
    r.render(this.quadScene, this.quadCam);
  }
}
