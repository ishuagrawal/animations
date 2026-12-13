// GLSL for the painted world. Everything is a pure function of the uniforms (time included).
export const VS = `#version 300 es
in vec2 p; out vec2 vUv;
void main(){ vUv = p*0.5+0.5; gl_Position = vec4(p,0.,1.); }`;

const COMMON = `
float sq(float x){ return x*x; }
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n*17.13+3.1)); }
vec4 h42(vec2 p){ vec4 q = fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099)); q += dot(q, q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
vec4 h41(float p){ vec4 q = fract(vec4(p)*vec4(.1031,.1030,.0973,.1099)); q += dot(q, q.wzxy+33.33); return fract((q.xxyz+q.yzzw)*q.zywx); }
`;

// ---------------------------------------------------------------- tileable noise atlas (baked once)
// r: value fbm · g: billow (cauliflower) fbm · b: second value fbm · a: fine value noise
export const BAKE_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
${COMMON}
float vnoise(vec2 p, float per, float seed){
  vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  float a=h21(mod(i,per)+seed), b=h21(mod(i+vec2(1,0),per)+seed), c=h21(mod(i+vec2(0,1),per)+seed), d=h21(mod(i+vec2(1,1),per)+seed);
  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
}
float vfbm(vec2 uv, float base, float seed, int oct){
  float a=0.5, s=0., n=0., per=base;
  for(int k=0;k<8;k++){ if(k>=oct) break; s+=a*vnoise(uv*per, per, seed+float(k)*7.7); n+=a; a*=0.5; per*=2.; }
  return s/n;
}
float worley(vec2 p, float per, float seed){
  vec2 i=floor(p), f=fract(p); float d=1.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 g=vec2(float(x),float(y)); vec2 o2=h22(mod(i+g,per)+seed); vec2 r=g+o2-f; d=min(d,dot(r,r));
  }
  return d;
}
float bfbm(vec2 uv, float base, float seed, int oct){
  float a=0.5, s=0., n=0., per=base;
  for(int k=0;k<6;k++){ if(k>=oct) break; float w = 1.0 - clamp(worley(uv*per, per, seed+float(k)*3.1)*1.25, 0., 1.); s+=a*w; n+=a; a*=0.5; per*=2.; }
  return s/n;
}
void main(){
  o = vec4(vfbm(vUv, 4., 1.3, 7), bfbm(vUv, 6., 5.1, 5), vfbm(vUv, 4., 19.7, 7), vfbm(vUv, 64., 41.3, 3));
}`;

const CAMERA = `
uniform float uPitch, uF;
vec3 camRay(vec2 s){
  vec3 r = vec3(s.x-960., 540.-s.y, uF);
  float c=cos(uPitch), sn=sin(uPitch);
  return normalize(vec3(r.x, r.y*c + r.z*sn, -r.y*sn + r.z*c));
}`;

// ---------------------------------------------------------------- one world: sky, stars, aurora, clouds, ridges
export const WORLD_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform float uTime, uPxAng;
uniform sampler2D uNoise, uOverlay;
uniform float uOvAmt, uOvFlip;
uniform vec3 uZen, uMid, uHor; uniform float uMidEl;
uniform vec3 uBandCol; uniform float uBandAmt, uBandW;
uniform vec3 uGlowCol; uniform float uGlowAmt, uGlowW;
uniform vec2 uSun; uniform vec3 uSunCol; uniform float uSunAmt, uSunSize;
uniform float uStars, uMilky, uAurora, uAurEl, uMeteors;
uniform float uCu, uCuRimAmt, uCuSeed, uCuFlat, uCuBig; uniform vec3 uCuLit, uCuMid, uCuSh, uCuRim;
uniform float uDeck; uniform vec3 uDkLit, uDkSh;
uniform float uCirrus; uniform vec3 uCiCol;
uniform vec3 uMtFar, uMtNear, uMtLit; uniform float uMtLitAmt, uMtH;
uniform vec3 uHaze; uniform float uHazeAmt;
uniform float uLights, uDrift, uAzOff, uCuA;
${COMMON}
${CAMERA}
float nR(vec2 p){ return texture(uNoise, p).r; }
float nG(vec2 p){ return texture(uNoise, p).g; }
float nB(vec2 p){ return texture(uNoise, p).b; }

vec3 skyGrad(vec2 ae){
  float e = max(ae.y, 0.);
  vec3 c = mix(uHor, uMid, smoothstep(0., uMidEl, e));
  c = mix(c, uZen, smoothstep(uMidEl*0.55, uMidEl*3.4, e));
  float dAz = ae.x - uSun.x;
  float band = exp(-pow(max(e/uBandW, 0.), 1.4));
  c = mix(c, uBandCol, clamp(uBandAmt*band*(0.4+0.6*exp(-dAz*dAz/0.55)), 0., 1.));
  vec2 d = vec2(dAz, (ae.y-uSun.y)*1.5);
  c += uGlowCol * uGlowAmt * exp(-dot(d,d)/(uGlowW*uGlowW));
  c *= 0.975 + 0.05*nR(ae*0.23 + 0.11);
  return c;
}

float milky(vec2 ae, out float n){
  vec2 c0 = vec2(0.12, 0.30); vec2 dv = normalize(vec2(0.86, 0.52));
  vec2 r = ae - c0; float al = dot(r, dv); float m = dot(r, vec2(-dv.y, dv.x));
  float w = 0.105 + 0.03*sin(al*3.1);
  n = nR(vec2(al*0.33, m*0.8)+0.21);
  float lanes = smoothstep(0.34, 0.6, nB(vec2(al*0.55+0.5, m*2.0+0.13)));
  return exp(-m*m/(w*w)) * (0.3+1.0*n) * mix(0.35, 1., lanes);
}

vec3 starField(vec2 ae, float mw){
  vec3 c = vec3(0.);
  for (int l=0;l<3;l++){
    float sc = l==0 ? 250. : (l==1 ? 118. : 44.);
    vec2 g = ae*sc + float(l)*11.3; vec2 id = floor(g); vec2 f = fract(g)-0.5;
    vec4 h = h42(id + float(l)*31.7);
    float p = (l==0 ? 0.13 : (l==1 ? 0.12 : 0.07)) * (1.0 + mw*2.2);
    float ex = fract(h.w*7.13 + h.x*3.7);
    if (ex > p) continue;
    // stars wink out one by one as uStars falls
    float alive = smoothstep(0., 0.06, uStars - fract(h.x*5.31+h.y*1.7)*0.94);
    vec2 off = (h.xy-0.5)*0.74;
    float d = length(f-off)/sc;
    float mag = 0.25 + 0.75*pow(h.z, 2.2);
    float r = uPxAng * (l==0 ? 0.85 : (l==1 ? 1.15 : 1.7));
    float tw = 0.78 + 0.22*sin(uTime*(1.3+h.w*4.0)+h.w*50.);
    float core = exp(-d*d/(r*r));
    float halo = l==2 ? 0.22*exp(-d*d/(r*r*16.)) : 0.;
    vec3 tint = mix(vec3(0.72,0.84,1.0), vec3(1.0,0.84,0.76), step(0.86, h.y));
    tint = mix(tint, vec3(1.0,0.72,0.9), step(0.95, h.y));
    tint = mix(tint, vec3(1.), 0.45);
    c += tint * (core*1.5 + halo) * mag * tw * alive * (l==2 ? 1.8 : (l==1 ? 1.15 : 0.85));
  }
  return c;
}

vec3 aurora(vec2 ae){
  vec3 c = vec3(0.);
  for (int i=0;i<3;i++){
    float fi = float(i);
    float y0 = uAurEl + 0.075*fi + 0.05*sin(ae.x*(1.25+fi*0.55)+fi*2.1+uTime*0.045)
             + 0.08*(nR(vec2(ae.x*0.22+fi*0.31, 0.2+uTime*0.003))-0.5);
    float d = ae.y - y0;
    float edge = smoothstep(-0.010, 0.003, d);
    float body = edge * (0.85*exp(-max(d,0.)/0.026) + 0.62*exp(-max(d,0.)/(0.17+0.05*fi)));
    float rays = nR(vec2(ae.x*2.6+fi*0.37+uTime*0.008, 0.6+d*0.10));
    rays = 0.12 + 1.5*pow(max(smoothstep(0.25, 0.8, rays), 0.), 1.4);
    float fold = smoothstep(0.30, 0.62, nB(vec2(ae.x*0.42+fi*0.2-uTime*0.004, 0.35+fi*0.11)));
    vec3 cc = mix(vec3(0.36,1.0,0.80), vec3(0.28,0.66,1.0), smoothstep(0.0,0.07,d));
    cc = mix(cc, vec3(0.62,0.40,1.0), smoothstep(0.05,0.18,d));
    cc = mix(cc, vec3(1.0,0.38,0.66), smoothstep(0.15,0.36,d)*0.8);
    c += cc * body * rays * (0.25+0.75*fold) * (0.5 - 0.08*fi);
  }
  return c * uAurora * smoothstep(0.0, 0.07, ae.y);
}

vec3 meteors(vec2 ae){
  vec3 c = vec3(0.);
  for (int i=0;i<16;i++){
    float fi = float(i); vec4 h = h41(fi*3.7+1.3);
    float period = 2.2 + h.x*3.6;
    float ph = uTime/period + h.y;
    float cyc = floor(ph); float life = fract(ph)/0.34;
    if (life > 1.) continue;
    vec4 k = h41(fi*9.1 + cyc*17.3 + 4.);
    vec2 st = vec2(mix(-0.75,0.85,k.x), mix(0.14,0.62,k.y));
    vec2 dv = normalize(vec2(-0.62+0.22*(k.z-0.5), -0.74));
    float len = 0.09 + 0.16*k.w;
    vec2 head = st + dv*life*len*2.4;
    vec2 pa = ae - head;
    float al = clamp(dot(pa, -dv), 0., len*min(life*3.,1.));
    float dist = length(pa + dv*al);
    float w = uPxAng*(1.0 + 1.2*(1.-al/len));
    float I = exp(-dist*dist/(w*w)) * pow(max(1.-al/len, 0.), 1.5) * smoothstep(1.,0.75,life) * smoothstep(0.,0.08,life);
    float hd = exp(-dot(pa,pa)/(w*w*7.));
    c += mix(vec3(0.5,0.78,1.0), vec3(1.), 0.55) * (I*1.5 + hd*0.9*smoothstep(1.,0.75,life));
  }
  return c * uMeteors;
}

// painterly cumulus: each cloud is a heap of overlapping puffs (spheres with random depth), so the
// silhouette is scalloped and the shading breaks crisply where one puff sits in front of another.
void cloudLayer(inout vec3 col, vec2 ae, vec2 cell, float elBase, float rows, float cover, float seed, float aspect, float jy){
  float dr = uDrift*(0.6+seed*0.07);
  vec2 p = vec2(ae.x + dr, ae.y - elBase);
  vec2 id = floor(p/cell);
  for (int j=1;j>=-1;j--) for (int i=-1;i<=1;i++){
    vec2 cid = id + vec2(float(i), float(j));
    if (cid.y < 0. || cid.y >= rows) continue;
    vec4 h = h42(cid*1.37 + seed + uCuSeed);
    if (h.x > cover) continue;
    vec2 c = (cid + 0.5 + (h.yz-0.5)*vec2(0.7,jy)) * cell;
    float w = cell.x * mix(0.24, 0.50, h.w*h.w*0.5+h.w*0.5);
    vec2 lp = (p-c)/w;
    if (abs(lp.x) > 1.4 || lp.y < -0.4 || lp.y > 1.1*aspect+0.5) continue;
    vec2 nuv = lp*0.13 + h.zw*7.0 + vec2(uTime*0.0005, 0.);
    float nb = nG(nuv*1.6); float nb2 = nG(nuv*4.2+0.3);
    vec2 lq = lp + (vec2(nR(nuv*1.3+0.2), nB(nuv*1.3+0.5))-0.5)*0.20;
    float d = 1e3; vec3 nacc = vec3(0.,0.,1e-4); float wacc = 1e-4;
    float hmax = 0.62*aspect;
    for (int k=0;k<24;k++){
      vec4 g = h42(cid*3.1 + float(k)*7.7 + seed*1.9 + uCuSeed);
      bool core = k < 6;
      float x = g.x*2.-1.;
      x = core ? x*0.58 : sign(x)*pow(abs(x), 0.72)*0.98;
      float prof = 1.0 - pow(abs(x), 1.7);
      float r = core ? mix(0.26, 0.40, g.y)*(0.55+0.45*prof) : mix(0.08, 0.19, g.y)*(0.5+0.5*prof);
      float y = core ? r*0.78 + g.z*0.4*hmax*prof : hmax*prof*mix(0.3, 1.0, g.z) + r*0.3;
      vec2 dv = lq - vec2(x, y);
      float l2 = dot(dv,dv);
      float dk = sqrt(l2) - r;
      float hh = clamp(0.5 + 0.5*(d-dk)/0.05, 0., 1.);
      d = mix(d, dk, hh) - 0.05*hh*(1.-hh);
      if (l2 < r*r*1.2){
        // the puff nearest the eye wins, but softly, so creases between puffs stay painterly
        float zk = g.w*0.3 + (core ? 0.0 : 0.12) + sqrt(max(r*r - l2, 0.)) - max(dk,0.)*2.;
        float wk = exp(zk*16.);
        nacc += vec3(dv/r, sqrt(max(1.-l2/(r*r), 0.02))) * wk; wacc += wk;
      }
    }
    float dd = -d + (nb-0.5)*0.09 + (nb2-0.5)*0.045;
    float by = 0.05*(nR(nuv*5.+0.9)-0.5) + 0.03;
    dd = mix(dd, min(dd, (lp.y-by)*1.4), uCuFlat);
    if (dd < -0.16) continue;
    float a = smoothstep(0.0, 0.014, dd);
    vec2 L = normalize(vec2(uSun.x - (c.x - dr), uSun.y - (c.y+elBase)) + 1e-4);
    // macro form (one soft ellipsoid) carries the light; puffs add crisp painted lobes
    vec3 nm = normalize(vec3(lp.x*0.75, (lp.y-0.3*hmax-0.1)*1.5, 0.75));
    vec3 nbest = normalize(nacc/wacc);
    vec3 n3 = normalize(mix(nm, nbest, 0.42) + vec3((nb-0.5)*0.35, (nb2-0.5)*0.35, 0.));
    float lam = dot(n3, normalize(vec3(L*0.9, 0.42)));
    float brush = nR(nuv*3.1+0.37) - 0.5;
    float lum = lam*0.62 + 0.36 + brush*0.10 - uCuFlat*0.20*smoothstep(0.36, 0.02, lp.y);
    vec3 soft = mix(uCuSh, uCuMid, smoothstep(0.20, 0.50, lum));
    soft = mix(soft, uCuLit, smoothstep(0.48, 0.80, lum));
    vec3 crisp = mix(uCuSh, uCuMid, smoothstep(0.32, 0.36, lum));
    crisp = mix(crisp, uCuLit, smoothstep(0.60, 0.64, lum));
    vec3 cc = mix(soft, crisp, 0.38);
    cc *= 0.96 + 0.08*nb;
    float rim = smoothstep(0.07, 0.0, dd) * smoothstep(0.15, 0.7, dot(normalize(n3.xy+1e-4), L));
    cc = mix(cc, uCuRim, rim*uCuRimAmt);
    float wisp = smoothstep(-0.16, 0.0, dd) * (1.-a) * smoothstep(0.42, 0.7, nR(vec2(nuv.x*2.2, nuv.y*5.5)+0.7)) * 0.55;
    float hz = smoothstep(0.15, 0.0, ae.y) * uHazeAmt * 0.65;
    cc = mix(cc, uHaze, hz);
    col = mix(col, cc, clamp(a+wisp, 0., 1.)*uCuA);
  }
}

void main(){
  vec2 s = vec2(vUv.x*1920., (1.-vUv.y)*1080.);
  vec3 rd = camRay(s);
  float el = asin(clamp(rd.y,-1.,1.)); float az = atan(rd.x, rd.z) + uAzOff;
  vec2 ae = vec2(az, max(el, 0.0005));
  vec3 col = skyGrad(ae);

  // night sky
  if (uStars > 0.001 || uMilky > 0.001){
    float n; float mw = milky(ae, n) * uMilky;
    vec3 mwc = mix(vec3(0.16,0.20,0.52), vec3(0.50,0.40,0.86), n) * mw * 0.6 + vec3(0.55,0.65,1.0)*mw*mw*0.16;
    col += mwc * smoothstep(0.0, 0.14, ae.y);
    col += starField(ae, mw) * smoothstep(0.01, 0.13, ae.y) * step(0.001, uStars);
  }
  if (uAurora > 0.001) col += aurora(ae);
  if (uMeteors > 0.001) col += meteors(ae) * smoothstep(0.02, 0.1, ae.y);

  // sun disc
  if (uSunAmt > 0.001){
    float sd = length(vec2(az-uSun.x, el-uSun.y));
    col += uSunCol * uSunAmt * (smoothstep(uSunSize, uSunSize*0.6, sd)*1.8 + 0.5*exp(-sd*sd/(uSunSize*uSunSize*9.)));
  }

  // cirrus streaks and an alto deck on a ceiling plane
  if (rd.y > 0.012 && (uCirrus > 0.001 || uDeck > 0.001)){
    vec2 q = rd.xz / rd.y * 0.03; q.x += uDrift*0.05;
    float fadeH = smoothstep(0.015, 0.09, ae.y);
    if (uCirrus > 0.001){
      float n1 = nR(q*vec2(0.28,1.5)+0.4); float n2 = nB(q*vec2(0.7,3.9)+0.1);
      float ci = smoothstep(0.52, 0.8, n1*0.7+n2*0.45);
      col = mix(col, uCiCol, ci*uCirrus*fadeH*0.8*uCuA);
    }
    if (uDeck > 0.001){
      vec2 dq = q*vec2(1.25,0.9);
      float n1 = nR(dq); float n2 = nG(dq*2.1+0.37);
      float d = n1*0.72 + n2*0.5 - mix(1.05, 0.56, uDeck);
      float a = smoothstep(0.0, 0.06, d) * fadeH;
      vec2 Ld = normalize(vec2(sin(uSun.x), cos(uSun.x)));
      float n2l = nG((dq+Ld*0.006)*2.1+0.37);
      float lit = clamp((n2l-n2)*7. + 0.38 + (1.-smoothstep(0.0,0.3,d))*0.35, 0., 1.);
      lit *= mix(0.55, 1.0, exp(-sq(az-uSun.x)/0.9));
      vec3 dc = mix(uDkSh, uDkLit, smoothstep(0.32, 0.62, lit));
      dc = mix(dc, uHaze, smoothstep(0.14, 0.02, ae.y)*uHazeAmt*0.7);
      col = mix(col, dc, a*0.94*uCuA);
    }
  }

  // cumulus, far to near
  if (uCu > 0.001){
    if (uCuBig > 0.001) cloudLayer(col, ae, vec2(0.8, 1.2), -0.585, 1., uCuBig, 41.3, 1.7, 0.03);
    cloudLayer(col, ae, vec2(0.16, 0.05), 0.015, 2., uCu*0.95, 3.1, 0.6, 0.5);
    cloudLayer(col, ae, vec2(0.29, 0.13), 0.09, 2., uCu*0.72, 11.7, 0.95, 0.5);
    cloudLayer(col, ae, vec2(0.46, 0.26), 0.27, 3., uCu*0.62, 23.9, 1.1, 0.5);
  }

  // layered ridges: hazy far range, main range with two gaps for the sun, low forested hills
  float aa = uPxAng*1.2; float sgn = sign(az-uSun.x);
  // two permanent gaps where the lake runs to the horizon: the sun rises in one and sets in the other
  float notch = clamp(1.0 - 0.96*exp(-sq((az+0.34)/0.115)) - 0.96*exp(-sq((az-0.50)/0.115)), 0.02, 1.);
  {
    float r1 = nR(vec2(az*0.105+0.21, 0.13)); float r1b = nR(vec2(az*0.83+0.5, 0.31)); float r1c = nB(vec2(az*4.1, 0.6));
    float pk = nR(vec2(az*0.47+0.9, 0.71));
    float hF = (0.012 + 0.04*r1 + 0.055*pk + 0.02*(0.5+0.5*sin(az*2.3+0.6)) + 0.03*(r1b-0.5) + 0.004*r1c) * uMtH * mix(0.25, 1., notch);
    float m = smoothstep(hF+aa, hF-aa, el);
    if (m > 0.){
      float t = clamp(el/hF, 0., 1.);
      float band = nR(vec2(az*1.1+0.2, el*16.+0.3));
      float lit = smoothstep(0.44, 0.60, band + (t-0.5)*0.25);
      vec3 mc = mix(uMtFar, mix(uMtFar, uMtLit, 0.5), lit*uMtLitAmt);
      mc = mix(mc, uHaze, uHazeAmt*(0.42 + 0.36*(1.-t)));
      col = mix(col, mc, m);
    }
  }
  {
    float n1 = nR(vec2(az*0.52+0.63, 0.57));
    float r2b = nR(vec2(az*1.5+0.9, 0.77)); float r2c = nR(vec2(az*5.1+0.2, 0.2)); float r2d = nB(vec2(az*13.+0.2, 0.2));
    float x1 = (az-0.19)/0.15, x2 = (az+0.10)/0.11, x3 = (az-0.47)/0.10;
    float shape = 0.118/(1.+x1*x1) + 0.052/(1.+x2*x2) + 0.0*x3 + 0.11*smoothstep(0.62, 1.05, az) + 0.09*smoothstep(-0.52, -1.0, az);
    float hN = (0.004 + shape*(0.8+0.5*(n1-0.5)) + 0.034*(r2b-0.45) + 0.014*(r2c-0.5) + 0.003*r2d) * uMtH * notch;
    hN = max(hN, 0.004);
    float m = smoothstep(hN+aa, hN-aa, el);
    if (m > 0.){
      float t = clamp(el/hN, 0., 1.);
      // fields and forest in contour bands, big soft cloud shadows, a brushy fine texture
      float bandN = nR(vec2(az*1.7+0.4, el*24.+0.5)); float patch_ = nB(vec2(az*3.9+0.1, el*52.));
      float cloudSh = smoothstep(0.42, 0.62, nR(vec2(az*0.8+0.15+uDrift*0.3, el*4.0+0.3)));
      float fine = nG(vec2(az*7.0, el*26.));
      float lit = smoothstep(0.43, 0.56, bandN*0.6 + patch_*0.4 + (t-0.5)*0.12);
      lit *= mix(1., cloudSh, 0.75);
      vec3 mc = mix(uMtNear, uMtLit, lit*uMtLitAmt);
      mc *= 0.90 + 0.2*fine;
      mc = mix(mc, uHaze, uHazeAmt*(0.10 + 0.55*smoothstep(0.6, 0.0, t)));
      col = mix(col, mc, m);
    }
  }
  {
    float r3 = nR(vec2(az*0.31+0.11, 0.83)); float bump = nG(vec2(az*5.5+0.3, 0.45));
    float hC = (0.005 + 0.032*smoothstep(0.38, 0.8, r3) + 0.004*bump) * uMtH * mix(0.3, 1., notch);
    float m = smoothstep(hC+aa, hC-aa, el);
    if (m > 0.){
      float t = clamp(el/hC, 0., 1.);
      float crown = nG(vec2(az*5.5+0.3, el*30.+0.45));
      float lit = smoothstep(0.50, 0.60, crown + (t-0.5)*0.35 - sgn*0.03);
      vec3 mc = mix(uMtNear*0.76, mix(uMtNear, uMtLit, 0.85), lit*uMtLitAmt);
      mc = mix(mc, uHaze, uHazeAmt*(0.04 + 0.3*smoothstep(0.5, 0.0, t)));
      col = mix(col, mc, m);
    }
  }
  // far shore: a dark tree line, mist and town lights
  float shore = 0.0035 + 0.0035*nR(vec2(az*3.1, 0.9)) + 0.0015*nB(vec2(az*17., 0.4));
  float mS = smoothstep(shore+aa*0.7, shore-aa*0.7, el);
  col = mix(col, mix(uMtNear*0.66, uHaze, uHazeAmt*0.2), mS);
  if (uLights > 0.001 && el < 0.016){
    vec2 g = vec2(az*230., el*520.); vec2 id = floor(g); vec4 h = h42(id+3.3);
    if (h.x < 0.2 && el > 0.0015){
      float d = length((fract(g)-0.5-(h.yz-0.5)*0.6)*vec2(1.,2.3));
      vec3 lc = mix(vec3(1.0,0.82,0.5), vec3(0.8,0.92,1.0), step(0.7,h.w));
      lc = mix(lc, vec3(1.0,0.4,0.3), step(0.93,h.w));
      col += lc * exp(-d*d*38.) * uLights * (0.7+0.3*sin(uTime*2.+h.w*30.)) * 1.3;
    }
  }
  col = mix(col, uHaze, uHazeAmt * 0.55 * smoothstep(0.02, 0.0, el));

  if (uOvAmt > 0.){
    vec4 ov = texture(uOverlay, vec2(vUv.x, mix(1.-vUv.y, vUv.y, uOvFlip)));
    col = col*(1.-ov.a*uOvAmt) + ov.rgb*uOvAmt;
  }
  o = vec4(col, 1.);
}`;

// ---------------------------------------------------------------- water: A above the horizon, B mirrored below
export const WATER_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uNoise, uSurf, uOvA;
uniform float uOvAAmt;
uniform vec3 uCam; uniform float uTime, uPov;
uniform vec3 uDeep, uReflTint, uGlitCol, uMist; uniform float uDeepAmt, uRipple, uGlit, uGlitAz, uMistAmt, uSurfAmt, uDash;
uniform vec4 uRing[6]; uniform vec3 uRingCol[6];
${COMMON}
${CAMERA}
void main(){
  vec2 s = vec2(vUv.x*1920., (1.-vUv.y)*1080.);
  vec3 rd = camRay(s);
  vec3 col; vec2 nrm = vec2(0.); float amp = 0.;
  if (rd.y >= -0.0002) { col = texture(uA, vUv).rgb; }
  else {
    float tH = uCam.y / -rd.y; vec3 P = uCam + rd*tH; vec2 wp = P.xz;
    float tt = uTime;
    vec2 u1 = wp*vec2(0.019,0.046) + vec2(tt*0.0035, tt*0.006);
    vec2 u2 = wp*vec2(0.057,0.121) + vec2(-tt*0.005, tt*0.010);
    vec2 u3 = wp*vec2(0.21,0.43) + vec2(tt*0.012, -tt*0.017);
    nrm = (texture(uNoise,u1).rb-0.5)*1.0 + (texture(uNoise,u2).rb-0.5)*0.55 + (texture(uNoise,u3).rb-0.5)*0.22;
    vec3 add = vec3(0.);
    for (int k=0;k<6;k++){
      vec4 R = uRing[k]; if (R.w <= 0.) continue;
      float age = tt - R.z; if (age < 0. || age > 7.) continue;
      vec2 dv = wp - R.xy; float r = length(dv);
      float rad = 0.12 + age*0.85; float wd = 0.07 + age*0.05;
      float x = (r-rad)/wd; float pk = exp(-x*x*0.6) * exp(-age*0.55) * R.w * smoothstep(0.,0.12,age);
      float wv = sin(x*3.4);
      nrm += normalize(dv+1e-5) * wv * pk * 2.2;
      add += uRingCol[k] * pk * sq(0.5+0.5*wv) * 0.85;
    }
    float grazing = clamp(-rd.y, 0., 1.);
    amp = uRipple * mix(0.0035, 0.034, smoothstep(0.0, 0.4, grazing));
    vec2 uvB = vec2(vUv.x, 1.-vUv.y) + vec2(nrm.x*0.55, nrm.y)*amp;
    vec3 refl = texture(uB, uvB).rgb*0.5 + texture(uB, uvB+vec2(0., amp*0.22)).rgb*0.25 + texture(uB, uvB-vec2(0., amp*0.22)).rgb*0.25;
    float deep = uDeepAmt * mix(smoothstep(0.02, 0.5, grazing), 0.25, uPov);
    col = mix(refl*uReflTint, uDeep, deep);
    // sun / moon glitter: short bright dashes, strongest far away under the light
    if (uGlit > 0.001){
      float g1 = texture(uNoise, wp*vec2(0.09,0.75)+vec2(tt*0.012, tt*0.05)).a;
      float g2 = texture(uNoise, wp*vec2(0.033,0.19)-vec2(tt*0.004, tt*0.021)).r;
      float gaz = atan(rd.x, rd.z) - uGlitAz;
      float band = exp(-gaz*gaz/0.045) * smoothstep(4., 22., tH) + 0.22*smoothstep(30., 140., tH);
      col += uGlitCol * uGlit * smoothstep(0.585, 0.66, g1*0.62+g2*0.5) * band * 1.5;
    }
    // small wind dashes
    if (uDash > 0.001){
      float d1 = texture(uNoise, wp*vec2(0.05,0.62)+vec2(-tt*0.006, tt*0.02)).a;
      float d2 = texture(uNoise, wp*vec2(0.013,0.07)+0.4).b;
      col *= 1.0 - uDash*0.24*smoothstep(0.6, 0.68, d1*0.55+d2*0.55)*smoothstep(3., 12., tH);
    }
    col = mix(col, uMist, uMistAmt*smoothstep(0.013, 0.0, grazing));
    col += add;
    // things of world A that stand in front of the water (the near shore, Claude)
    vec4 oa = texture(uOvA, vec2(vUv.x, 1.-vUv.y));
    col = col*(1.-oa.a*uOvAAmt) + oa.rgb*uOvAAmt;
  }
  vec4 sf = texture(uSurf, vec2(vUv.x, 1.-vUv.y) + nrm*amp*0.35);
  col = col*(1.-sf.a*uSurfAmt) + sf.rgb*uSurfAmt;
  o = vec4(col, 1.);
}`;

// ---------------------------------------------------------------- bloom + lens flare + finishing
export const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uTexel; uniform float uThr;
void main(){
  vec3 c = vec3(0.);
  c += texture(uTex, vUv+uTexel*vec2(-.5,-.5)).rgb; c += texture(uTex, vUv+uTexel*vec2(.5,-.5)).rgb;
  c += texture(uTex, vUv+uTexel*vec2(-.5,.5)).rgb;  c += texture(uTex, vUv+uTexel*vec2(.5,.5)).rgb;
  c *= 0.25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(uThr, uThr+0.35, l), 1.);
}`;
export const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uDir;
void main(){
  vec3 c = texture(uTex, vUv).rgb*0.1964825501511404;
  c += (texture(uTex, vUv+uDir*1.411764705882353).rgb + texture(uTex, vUv-uDir*1.411764705882353).rgb)*0.2969069646728344;
  c += (texture(uTex, vUv+uDir*3.2941176470588234).rgb + texture(uTex, vUv-uDir*3.2941176470588234).rgb)*0.09447039785044732;
  c += (texture(uTex, vUv+uDir*5.176470588235294).rgb + texture(uTex, vUv-uDir*5.176470588235294).rgb)*0.010381362401148057;
  o = vec4(c, 1.);
}`;
export const FINAL_FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uTex, uB1, uB2, uTop, uNoise;
uniform float uBloom, uDiffuse, uTime, uFade, uWhite, uTopAmt, uVig, uGrain, uCa, uSeed, uRays, uPaint;
uniform vec2 uRes;
uniform vec3 uFlare[2]; uniform vec3 uFlareCol[2];
${COMMON}
vec3 flare(vec2 s, vec3 F, vec3 fc){
  if (F.z <= 0.) return vec3(0.);
  vec2 d = s - F.xy; float len = length(d); float a = atan(d.y, d.x);
  vec3 c = vec3(0.);
  float rays = pow(abs(cos(a*3.0+0.35)), 120.) + 0.35*pow(abs(cos(a*2.0-0.5)), 260.);
  c += fc * rays * exp(-len/95.) * 0.6;
  c += fc * exp(-abs(d.y)/2.6) * exp(-abs(d.x)/420.) * 0.42;
  c += fc * exp(-abs(d.x)/2.2) * exp(-abs(d.y)/170.) * 0.6;
  c += fc * exp(-len*len/(46.*46.)) * 0.55;
  float ring = exp(-sq((len-250.)/9.));
  vec3 rb = 0.5+0.5*cos(6.2831*((len-250.)/26. + vec3(0.0,0.33,0.67)));
  c += rb * ring * 0.10 * smoothstep(0.2, 1.0, 0.6+0.4*cos(a*2.+1.));
  vec2 ctr = vec2(960.,540.); vec2 ax = ctr - F.xy;
  for (int i=0;i<4;i++){
    float k = 0.35 + float(i)*0.42; vec2 gp = F.xy + ax*k; float gr = 16. + float(i)*13.;
    float gd = length(s-gp);
    c += mix(fc, vec3(0.6,0.8,1.0), 0.5) * smoothstep(gr, gr*0.75, gd) * 0.035;
  }
  return c * F.z;
}
void main(){
  // slight chromatic aberration towards the corners, as in the reference's upscaled frames
  vec2 dca = (vUv - 0.5) * uCa / uRes * 2.0;
  vec3 col = vec3(texture(uTex, vUv + dca).r, texture(uTex, vUv).g, texture(uTex, vUv - dca).b);
  vec3 b1 = texture(uB1, vUv).rgb, b2 = texture(uB2, vUv).rgb;
  col += (b1*0.55 + b2*0.75) * uBloom;
  col = mix(col, max(col, b2*1.2), uDiffuse);
  vec2 s = vec2(vUv.x*1920., (1.-vUv.y)*1080.);
  col += flare(s, uFlare[0], uFlareCol[0]) + flare(s, uFlare[1], uFlareCol[1]);
  // light shafts: the bright pass smeared away from the sun
  if (uRays > 0.001 && uFlare[0].z > 0.){
    vec2 sunUv = vec2(uFlare[0].x/1920., 1.-uFlare[0].y/1080.);
    vec3 acc = vec3(0.); float ws = 0.; float j = h21(gl_FragCoord.xy)/18.;
    for (int i=0;i<18;i++){ float k = float(i)/18. + j; float w = 1.-k*0.7; acc += texture(uB1, mix(vUv, sunUv, k*0.94)).rgb*w; ws += w; }
    col += acc/ws * uRays * uFlare[0].z;
  }
  // the tooth of the paint: a faint fixed texture over everything
  float pt = texture(uNoise, vUv*vec2(4.8,2.7)).a*0.55 + texture(uNoise, vUv*vec2(1.6,0.9)+0.37).b*0.45;
  col *= 1.0 + (pt-0.5)*uPaint;
  // soft shoulder
  vec3 x = max(col-0.82, 0.); col = min(col, 0.82) + 0.18*(1.-exp(-x/0.18*1.1));
  // things close to the lens (drawn in 2D, already out of focus)
  vec4 tp = texture(uTop, vec2(vUv.x, 1.-vUv.y));
  col = col*(1.-tp.a*uTopAmt) + tp.rgb*uTopAmt;
  col = mix(col, vec3(1.), uWhite);
  // vignette, fade, grain held on twos
  vec2 c = vUv - 0.5; float asp = uRes.x/uRes.y; c.x *= asp;
  float maxr2 = 0.25*asp*asp + 0.25;
  col *= 1.0 - uVig * smoothstep(0.25, 1.05, dot(c,c)/maxr2*1.15);
  col *= uFade;
  col += (h21(floor(gl_FragCoord.xy*0.5) + uSeed) - 0.5) * uGrain * (0.4 + 0.6*uFade);
  col += (h21(gl_FragCoord.xy + fract(uTime)*91.7) - 0.5) / 255.;
  o = vec4(clamp(col, 0., 1.), 1.);
}`;
