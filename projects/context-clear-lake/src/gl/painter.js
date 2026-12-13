// WebGL2 painter: renders world A (Claude's) and world B (the human's), mirrors B into the lake,
// then blooms and finishes. One instance, one canvas; everything is driven by uniforms.
import { VS, BAKE_FS, WORLD_FS, WATER_FS, BRIGHT_FS, BLUR_FS, FINAL_FS } from './shaders.js';

export class Painter {
  constructor(w, h) {
    this.w = w; this.h = h;
    const canvas = this.canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const gl = this.gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, premultipliedAlpha: false, alpha: false });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.float = !!gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('OES_texture_float_linear');
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.progs = {
      bake: this.program(BAKE_FS), world: this.program(WORLD_FS), water: this.program(WATER_FS),
      bright: this.program(BRIGHT_FS), blur: this.program(BLUR_FS), final: this.program(FINAL_FS),
    };
    // targets
    this.tA = this.target(w, h); this.tB = this.target(w, h); this.tC = this.target(w, h);
    const w2 = w >> 1, h2 = h >> 1, w4 = w >> 2, h4 = h >> 2;
    this.b1a = this.target(w2, h2); this.b1b = this.target(w2, h2);
    this.b2a = this.target(w4, h4); this.b2b = this.target(w4, h4);
    // overlays uploaded from 2D canvases
    this.ovA = this.canvasTex(); this.ovB = this.canvasTex(); this.surf = this.canvasTex(); this.top = this.canvasTex();
    this.bake();
  }
  program(fs) {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        const m = /ERROR: \d+:(\d+)/.exec(log);
        const line = m ? src.split('\n')[+m[1] - 1] : '';
        throw new Error('shader: ' + log + '\n>> ' + line);
      }
      return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(pr));
    const uni = {};
    const n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(pr, i);
      const name = info.name.replace(/\[0\]$/, '');
      uni[name] = { loc: gl.getUniformLocation(pr, info.name), type: info.type, size: info.size };
    }
    return { pr, uni };
  }
  target(w, h) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('fbo incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo, w, h };
  }
  canvasTex() {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return tex;
  }
  upload(tex, canvas) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  bake() {
    const gl = this.gl, N = 1024;
    const tex = this.noise = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, N, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, N, N);
    gl.useProgram(this.progs.bake.pr);
    this.quad();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(fbo);
  }
  quad() {
    const gl = this.gl;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // set uniforms from a plain object; textures: { tex } bound to successive units
  use(prog, vals) {
    const gl = this.gl;
    gl.useProgram(prog.pr);
    let unit = 0;
    for (const name in prog.uni) {
      const u = prog.uni[name]; const v = vals[name];
      if (v === undefined) { if (!this._warned?.has(name)) { (this._warned ||= new Set()).add(name); console.warn('uniform not set: ' + name); } continue; }
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v.flat ? v.flat() : v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v.flat ? v.flat() : v); break;
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(u.loc, unit); unit++; break;
        default: throw new Error('uniform type ' + u.type + ' for ' + name);
      }
    }
  }
  pass(prog, vals, target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.w : this.w, target ? target.h : this.h);
    this.use(prog, vals);
    this.quad();
  }
  camU(cam) { return { uPitch: cam.pitch, uF: cam.f, uPxAng: 1 / (cam.f * this.h / 1080), uCam: [cam.x, cam.y, cam.z] }; }

  // frame = { time, camA, camB, lookA, lookB, ovA, ovB, ovBFlip, water, surf, fin }
  render(fr) {
    const P = this.progs;
    if (fr.ovA) this.upload(this.ovA, fr.ovA);
    if (fr.ovB) this.upload(this.ovB, fr.ovB);
    if (fr.surf) this.upload(this.surf, fr.surf);
    if (fr.top) this.upload(this.top, fr.top);
    const base = { uTime: fr.time, uNoise: this.noise };
    this.pass(P.world, { ...base, ...this.camU(fr.camA), ...fr.lookA, uOverlay: this.ovA, uOvAmt: fr.ovA ? 1 : 0, uOvFlip: 0 }, this.tA);
    this.pass(P.world, { ...base, ...this.camU(fr.camB), ...fr.lookB, uOverlay: this.ovB, uOvAmt: fr.ovB ? 1 : 0, uOvFlip: fr.ovBFlip ? 1 : 0 }, this.tB);
    this.pass(P.water, { ...base, ...this.camU(fr.camA), ...fr.water, uA: this.tA.tex, uB: this.tB.tex, uSurf: this.surf, uSurfAmt: fr.surf ? 1 : 0, uOvA: this.ovA, uOvAAmt: fr.ovA ? 1 : 0 }, this.tC);
    // bloom
    this.pass(P.bright, { uTex: this.tC.tex, uTexel: [1 / this.w, 1 / this.h], uThr: fr.fin.thr ?? 0.72 }, this.b1a);
    this.pass(P.blur, { uTex: this.b1a.tex, uDir: [1 / this.b1a.w, 0] }, this.b1b);
    this.pass(P.blur, { uTex: this.b1b.tex, uDir: [0, 1 / this.b1a.h] }, this.b1a);
    this.pass(P.bright, { uTex: this.b1a.tex, uTexel: [1 / this.b1a.w, 1 / this.b1a.h], uThr: -1 }, this.b2a);
    for (let i = 0; i < 2; i++) {
      this.pass(P.blur, { uTex: this.b2a.tex, uDir: [1.6 / this.b2a.w, 0] }, this.b2b);
      this.pass(P.blur, { uTex: this.b2b.tex, uDir: [0, 1.6 / this.b2a.h] }, this.b2a);
    }
    const f = fr.fin;
    this.pass(P.final, {
      uTex: this.tC.tex, uB1: this.b1a.tex, uB2: this.b2a.tex, uTop: this.top, uTopAmt: fr.top ? 1 : 0, uTime: fr.time,
      uBloom: f.bloom ?? 0.6, uDiffuse: f.diffuse ?? 0.12, uFade: f.fade ?? 1, uWhite: f.white ?? 0,
      uVig: f.vig ?? 0.2, uGrain: f.grain ?? 0.02, uCa: f.ca ?? 0.5, uSeed: f.seed ?? 0, uRes: [this.w, this.h],
      uNoise: this.noise, uRays: f.rays ?? 0, uPaint: f.paint ?? 0.05,
      uFlare: f.flare || [[0, 0, 0], [0, 0, 0]], uFlareCol: f.flareCol || [[1, 1, 1], [1, 1, 1]],
    }, null);
    this.gl.finish();
    return this.canvas;
  }
}
