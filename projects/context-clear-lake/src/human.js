// The human on the other side: a cel figure posed from joint positions (front view, metres, origin at
// the feet, y up). Seen small and through rippling water, so shapes are simple and silhouette-first.
import { lerp, clamp, TAU } from './core.js';
import { css, mixc, mulc } from './looks.js';

const J = o => o;
export const POSES = {
  stand: J({ ftL: [-0.10, 0.03], ftR: [0.10, 0.03], knL: [-0.10, 0.47], knR: [0.10, 0.47], hip: [0, 0.88], chest: [0, 1.22], neck: [0, 1.37], head: [0, 1.50],
    shL: [-0.18, 1.33], elL: [-0.225, 1.06], haL: [-0.215, 0.80], shR: [0.18, 1.33], elR: [0.225, 1.06], haR: [0.215, 0.80], legsFront: 0, down: 0.35, up: 0 }),
  wave: J({ ftL: [-0.10, 0.03], ftR: [0.10, 0.03], knL: [-0.10, 0.47], knR: [0.10, 0.47], hip: [0, 0.88], chest: [0, 1.22], neck: [0, 1.37], head: [-0.01, 1.50],
    shL: [-0.18, 1.34], elL: [-0.36, 1.33], haL: [-0.42, 1.62], shR: [0.18, 1.33], elR: [0.225, 1.06], haR: [0.215, 0.80], legsFront: 0, down: 0.3, up: 0 }),
  // kneeling at the very edge, leaning over, one arm straight down to the water
  kneel: J({ ftL: [-0.11, 0.045], knL: [-0.15, 0.065], knR: [0.15, 0.065], ftR: [0.13, 0.045], hip: [0.02, 0.27], chest: [-0.20, 0.50], neck: [-0.30, 0.59], head: [-0.385, 0.69],
    shL: [-0.40, 0.49], elL: [-0.43, 0.17], haL: [-0.41, -0.144], shR: [-0.10, 0.60], elR: [0.06, 0.40], haR: [-0.04, 0.24], legsFront: 0, down: 1, up: 0 }),
  sit: J({ ftL: [-0.13, 0.03], ftR: [0.13, 0.03], knL: [-0.14, 0.50], knR: [0.14, 0.50], hip: [0, 0.10], chest: [0, 0.50], neck: [0, 0.66], head: [0, 0.80],
    shL: [-0.18, 0.62], elL: [-0.27, 0.40], haL: [-0.04, 0.38], shR: [0.18, 0.62], elR: [0.27, 0.40], haR: [0.05, 0.36], legsFront: 1, down: 0.2, up: 0 }),
  sitUp: J({ ftL: [-0.14, 0.03], ftR: [0.14, 0.03], knL: [-0.15, 0.46], knR: [0.15, 0.46], hip: [0, 0.10], chest: [0, 0.49], neck: [0, 0.65], head: [0, 0.785],
    shL: [-0.18, 0.61], elL: [-0.31, 0.38], haL: [-0.37, 0.12], shR: [0.18, 0.61], elR: [0.31, 0.38], haR: [0.37, 0.12], legsFront: 1, down: 0, up: 1 }),
};
export function mixPose(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)] : lerp(a[k], b[k], t);
  return o;
}
// two-bone IK: elbow for shoulder s, hand h, lengths l1, l2; bend = +1 / -1
export function elbow(s, h, l1, l2, bend) {
  const dx = h[0] - s[0], dy = h[1] - s[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 1e-4);
  const a = Math.atan2(dy, dx), k = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  return [s[0] + Math.cos(a + bend * k) * l1, s[1] + Math.sin(a + bend * k) * l1];
}

const capsule = (ctx, a, b, ra, rb) => {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.beginPath();
  ctx.arc(a[0], a[1], ra, ang + Math.PI / 2, ang - Math.PI / 2);
  ctx.arc(b[0], b[1], rb, ang - Math.PI / 2, ang + Math.PI / 2);
  ctx.closePath();
};
// cel: rim band towards the light, shadow band away from it (see claude.js for the same idea)
function cel(ctx, path, base, shade, rim, lx, rimW, shW, rimA) {
  ctx.save();
  path(0, 0); ctx.fillStyle = css(rim, rimA); ctx.fill();
  path(0, 0); ctx.fillStyle = css(base, 1 - rimA); ctx.fill();
  path(0, 0); ctx.clip();
  path(-lx * rimW, -rimW * 0.5); ctx.fillStyle = css(shade); ctx.fill();
  path(-lx * rimW, -rimW * 0.5); ctx.clip();
  path(lx * shW, shW * 0.4); ctx.fillStyle = css(base); ctx.fill();
  ctx.restore();
}

// pal = look.p ; pose = joints ; o = { px, eyes }
export function drawHuman(ctx, pal, pose, o = {}) {
  const px = o.px || 0.003;
  const s = pal.side, lx = -s;                           // lx: +1 light from the right
  const rimA = 0.25 + 0.75 * pal.rimAmt;
  const rimW = Math.max(0.012, 1.5 * px);
  const skin = pal.skin, cloth = pal.cloth, dark = pal.dark;
  const sh = c => mixc(mulc(c, [0.66, 0.64, 0.74]), dark, 0.12);
  const hair = mixc(dark, [0, 0, 0], 0.25);
  const p = pose;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const limb = (a, b, ra, rb, c) => cel(ctx, (ox, oy) => capsule(ctx, [a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], ra, rb), c, sh(c), pal.rim, lx, rimW, ra * 0.55, rimA);
  const hipL = [p.hip[0] - 0.085, p.hip[1]], hipR = [p.hip[0] + 0.085, p.hip[1]];
  const legs = () => {
    for (const [h, k, f] of [[hipL, p.knL, p.ftL], [hipR, p.knR, p.ftR]]) {
      limb(h, k, 0.082, 0.062, dark);
      limb(k, f, 0.060, 0.045, dark);
      const dir = Math.sign(f[0] - k[0]) || 1;
      cel(ctx, (ox, oy) => { ctx.beginPath(); ctx.ellipse(f[0] + ox + dir * 0.012, f[1] + oy, 0.072, 0.040, 0, 0, TAU); }, mixc(cloth, [1, 1, 1], 0.15), sh(cloth), pal.rim, lx, rimW, 0.03, rimA);
    }
  };
  const torso = () => {
    const d = sub(p.chest, p.hip), len = Math.hypot(d[0], d[1]) || 1, nx = -d[1] / len, ny = d[0] / len;   // across the body
    const hw = 0.135, sw = 0.03;
    cel(ctx, (ox, oy) => {
      ctx.beginPath();
      ctx.moveTo(p.shL[0] + ox - 0.02, p.shL[1] + oy + sw);
      ctx.quadraticCurveTo(p.neck[0] + ox, p.neck[1] + oy + 0.035, p.shR[0] + ox + 0.02, p.shR[1] + oy + sw);
      ctx.quadraticCurveTo(p.shR[0] + ox + 0.05, p.shR[1] + oy - 0.06, p.hip[0] + ox - nx * (hw + 0.01), p.hip[1] + oy - ny * (hw + 0.01) - 0.02);
      ctx.quadraticCurveTo(p.hip[0] + ox, p.hip[1] + oy - 0.07, p.hip[0] + ox + nx * (hw + 0.01), p.hip[1] + oy + ny * (hw + 0.01) - 0.02);
      ctx.quadraticCurveTo(p.shL[0] + ox - 0.05, p.shL[1] + oy - 0.06, p.shL[0] + ox - 0.02, p.shL[1] + oy + sw);
      ctx.closePath();
    }, cloth, sh(cloth), pal.rim, lx, rimW, 0.05, rimA);
  };
  const armsDraw = () => {
    for (const [S, E, Hd] of [[p.shL, p.elL, p.haL], [p.shR, p.elR, p.haR]]) {
      limb(S, E, 0.058, 0.048, cloth);
      limb(E, Hd, 0.047, 0.040, cloth);
      cel(ctx, (ox, oy) => { ctx.beginPath(); ctx.arc(Hd[0] + ox, Hd[1] + oy, 0.043, 0, TAU); }, skin, sh(skin), pal.rim, lx, rimW, 0.02, rimA);
    }
  };
  const headDraw = () => {
    const d = sub(p.head, p.neck), ang = Math.atan2(d[0], d[1]);      // lean of the head
    limb(p.neck, [lerp(p.neck[0], p.head[0], 0.5), lerp(p.neck[1], p.head[1], 0.5)], 0.045, 0.045, skin);
    ctx.save();
    ctx.translate(p.head[0], p.head[1]); ctx.rotate(-ang);
    const rx = 0.102, ry = 0.122;
    const down = p.down, up = p.up;
    if (o.back) {
      ctx.beginPath(); ctx.ellipse(0, 0.006, rx * 1.14, ry * 1.12, 0, 0, TAU); ctx.fillStyle = css(hair); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-rx * 1.1, 0.02); ctx.quadraticCurveTo(-rx * 1.2, -ry * 1.1, -rx * 0.55, -ry * 1.3); ctx.lineTo(rx * 0.55, -ry * 1.3); ctx.quadraticCurveTo(rx * 1.2, -ry * 1.1, rx * 1.1, 0.02); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0.006, rx * 1.11, ry * 1.09, 0, lx > 0 ? -1.2 : Math.PI - 0.3, lx > 0 ? 0.3 : Math.PI + 1.2);
      ctx.lineWidth = rimW * 1.2; ctx.strokeStyle = css(pal.rim, rimA * 0.9); ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore(); return;
    }
    // hair behind
    ctx.beginPath(); ctx.ellipse(0, 0.012, rx * 1.16, ry * 1.12, 0, 0, TAU); ctx.fillStyle = css(hair); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-rx * 1.15, 0.02); ctx.quadraticCurveTo(-rx * 1.25, -ry * 0.8, -rx * 0.82, -ry * 1.12); ctx.lineTo(-rx * 0.5, -ry * 0.5);
    ctx.lineTo(rx * 0.5, -ry * 0.5); ctx.lineTo(rx * 0.82, -ry * 1.12); ctx.quadraticCurveTo(rx * 1.25, -ry * 0.8, rx * 1.15, 0.02); ctx.closePath(); ctx.fill();
    // face
    cel(ctx, (ox, oy) => { ctx.beginPath(); ctx.ellipse(ox, oy - 0.006 + up * 0.03, rx * 0.92, ry * 0.96, 0, 0, TAU); }, skin, sh(skin), pal.rim, lx, rimW, 0.035, rimA);
    // fringe: lower when looking down, almost gone when looking up
    const fy = lerp(0.028, -0.030, down) + up * 0.085;
    ctx.beginPath();
    ctx.moveTo(-rx * 1.08, -0.01 + up * 0.05);
    ctx.quadraticCurveTo(-rx * 1.1, ry * 1.15, 0, ry * 1.17);
    ctx.quadraticCurveTo(rx * 1.1, ry * 1.15, rx * 1.08, -0.01 + up * 0.05);
    ctx.lineTo(rx * 0.72, fy - 0.012); ctx.lineTo(rx * 0.52, fy + 0.02); ctx.lineTo(rx * 0.28, fy - 0.016); ctx.lineTo(rx * 0.05, fy + 0.018);
    ctx.lineTo(-rx * 0.2, fy - 0.014); ctx.lineTo(-rx * 0.45, fy + 0.02); ctx.lineTo(-rx * 0.7, fy - 0.012);
    ctx.closePath();
    ctx.fillStyle = css(hair); ctx.fill();
    // rim on the hair towards the light
    ctx.beginPath(); ctx.ellipse(0, 0.012, rx * 1.13, ry * 1.10, 0, lx > 0 ? -1.2 : Math.PI - 0.3, lx > 0 ? 0.3 : Math.PI + 1.2);
    ctx.lineWidth = rimW * 1.2; ctx.strokeStyle = css(pal.rim, rimA * 0.9); ctx.lineCap = 'round'; ctx.stroke();
    if (o.eyes && down < 0.6 && up < 0.5) {
      ctx.fillStyle = css(hair);
      ctx.beginPath(); ctx.ellipse(-rx * 0.40, fy - 0.035, 0.013, 0.017, 0, 0, TAU); ctx.ellipse(rx * 0.40, fy - 0.035, 0.013, 0.017, 0, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };
  if (!p.legsFront || p.legsFront < 0.5) { legs(); torso(); armsDraw(); headDraw(); }
  else { torso(); headDraw(); legs(); armsDraw(); }
}

// Close-up: a forearm and hand reaching down to the water. Origin = fingertip touching the surface, y up.
// ang = direction the arm comes from (radians from +x, e.g. 1.0 = from the upper right).
export function drawHand(ctx, pal, ang, curl = 0.2, px = 0.001) {
  const s = pal.side, lx = -s, rimA = 0.25 + 0.75 * pal.rimAmt, rimW = Math.max(0.006, 1.6 * px);
  const skin = pal.skin, cloth = pal.cloth, dark = pal.dark;
  const sh = c => mixc(mulc(c, [0.66, 0.64, 0.74]), dark, 0.12);
  ctx.save();
  ctx.rotate(ang - Math.PI / 2);                         // local +y = along the arm, away from the fingertip
  const fin = (x0, y0, x1, y1, r) => cel(ctx, (ox, oy) => capsule(ctx, [x0 + ox, y0 + oy], [x1 + ox, y1 + oy], r, r * 0.86), skin, sh(skin), pal.rim, lx, rimW, r * 0.6, rimA);
  // curled fingers behind the index
  fin(0.030, 0.105, 0.036 - curl * 0.02, 0.040 + curl * 0.02, 0.0095);
  fin(0.046, 0.108, 0.056 - curl * 0.03, 0.050 + curl * 0.02, 0.009);
  fin(0.060, 0.112, 0.072 - curl * 0.03, 0.064 + curl * 0.02, 0.008);
  // palm
  cel(ctx, (ox, oy) => { ctx.beginPath(); ctx.ellipse(0.030 + ox, 0.135 + oy, 0.046, 0.050, 0.15, 0, TAU); }, skin, sh(skin), pal.rim, lx, rimW, 0.022, rimA);
  // thumb
  fin(-0.012, 0.125, -0.030, 0.078, 0.010);
  // index finger down to the water
  fin(0.008, 0.105, 0.003, 0.050, 0.0105);
  fin(0.003, 0.050, 0.0, 0.006, 0.0095);
  // wrist and sleeve
  cel(ctx, (ox, oy) => capsule(ctx, [0.030 + ox, 0.165 + oy], [0.040 + ox, 0.25 + oy], 0.034, 0.038), skin, sh(skin), pal.rim, lx, rimW, 0.016, rimA);
  cel(ctx, (ox, oy) => capsule(ctx, [0.040 + ox, 0.24 + oy], [0.075 + ox, 0.80 + oy], 0.052, 0.07), cloth, sh(cloth), pal.rim, lx, rimW, 0.03, rimA);
  ctx.restore();
}

// POV portrait (screen space, 1920x1080): the human leaning over the water, seen from below at night.
// Lit from underneath by the glow of the surface, rimmed by the sky behind. Eyes lowered under the fringe.
// o = { glow (0..1), dip (0..1 head sinking), bob (px), rim, rim2 (sky colours left / right), glowC }
export function drawBust(ctx, pal, o = {}) {
  const glow = o.glow ?? 0.5, dip = o.dip ?? 0, bob = o.bob ?? 0;
  const rim = o.rim || [0.45, 1, 0.85], rim2 = o.rim2 || [1, 0.6, 0.8], glowC = o.glowC || [0.74, 0.92, 1.0];
  const hairC = [0.045, 0.055, 0.13], hairHi = [0.16, 0.2, 0.4];
  const hood = [0.17, 0.21, 0.40], hoodSh = [0.09, 0.115, 0.25];
  const skinSh = [0.36, 0.34, 0.52], skinLit = [0.98, 0.9, 0.88];
  const G = (x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [p, c, a] of stops) g.addColorStop(p, css(c, a)); return g; };
  ctx.save();
  ctx.translate(960, 0 + bob + dip * 30);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ---- hood behind the head
  const hoodPath = () => {
    ctx.beginPath();
    ctx.moveTo(-330, 760);
    ctx.bezierCurveTo(-400, 520, -330, 190, 0, 172);
    ctx.bezierCurveTo(330, 190, 400, 520, 330, 760);
    ctx.closePath();
  };
  hoodPath(); ctx.fillStyle = css(hoodSh); ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = css(rim, 0.85); ctx.beginPath(); ctx.moveTo(-336, 730); ctx.bezierCurveTo(-398, 520, -328, 192, 0, 174); ctx.stroke();
  ctx.strokeStyle = css(rim2, 0.75); ctx.beginPath(); ctx.moveTo(0, 174); ctx.bezierCurveTo(328, 192, 398, 520, 336, 730); ctx.stroke();

  // ---- shoulders and chest, arms running down out of frame
  const body = () => {
    ctx.beginPath();
    ctx.moveTo(-250, 700);
    ctx.bezierCurveTo(-420, 730, -600, 800, -700, 1100);
    ctx.lineTo(700, 1100);
    ctx.bezierCurveTo(600, 800, 420, 730, 250, 700);
    ctx.bezierCurveTo(150, 690, 110, 650, 100, 610);
    ctx.lineTo(-100, 610);
    ctx.bezierCurveTo(-110, 650, -150, 690, -250, 700);
    ctx.closePath();
  };
  body(); ctx.fillStyle = css(hood); ctx.fill();
  ctx.save(); body(); ctx.clip();
  // form shadow under the chin, then the light from the water coming up the chest
  ctx.fillStyle = G(0, 600, 0, 860, [[0, hoodSh, 0.95], [1, hoodSh, 0]]); ctx.fillRect(-720, 600, 1440, 300);
  ctx.fillStyle = G(0, 1090, 0, 700, [[0, mixc(hood, glowC, 0.75), 0.25 + 0.7 * glow], [0.5, mixc(hood, glowC, 0.6), 0.32 * glow], [1, hood, 0]]);
  ctx.fillRect(-720, 680, 1440, 420);
  // folds and the zip
  ctx.strokeStyle = css(hoodSh, 0.8); ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-250, 760); ctx.bezierCurveTo(-180, 840, -150, 940, -150, 1090); ctx.moveTo(250, 760); ctx.bezierCurveTo(180, 840, 150, 940, 150, 1090); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 720); ctx.lineTo(0, 1090); ctx.stroke();
  ctx.restore();
  // collar
  ctx.beginPath(); ctx.moveTo(-140, 640); ctx.bezierCurveTo(-90, 740, 90, 740, 140, 640); ctx.bezierCurveTo(100, 700, -100, 700, -140, 640); ctx.closePath();
  ctx.fillStyle = css(mixc(hood, glowC, 0.25 * glow)); ctx.fill();
  // drawstrings hanging towards the water
  ctx.strokeStyle = css(mixc([0.6, 0.66, 0.85], glowC, 0.5 * glow), 0.9); ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-70, 706); ctx.quadraticCurveTo(-78, 800, -66 + bob * 0.6, 900); ctx.moveTo(70, 706); ctx.quadraticCurveTo(78, 790, 66 + bob * 0.6, 872); ctx.stroke();
  // rim on the shoulders
  ctx.lineWidth = 6;
  ctx.strokeStyle = css(rim, 0.8); ctx.beginPath(); ctx.moveTo(-250, 700); ctx.bezierCurveTo(-420, 730, -598, 800, -694, 1080); ctx.stroke();
  ctx.strokeStyle = css(rim2, 0.7); ctx.beginPath(); ctx.moveTo(250, 700); ctx.bezierCurveTo(420, 730, 598, 800, 694, 1080); ctx.stroke();

  // ---- neck (we look up under the chin)
  ctx.beginPath(); ctx.moveTo(-96, 660); ctx.lineTo(-84, 520); ctx.lineTo(84, 520); ctx.lineTo(96, 660); ctx.quadraticCurveTo(0, 700, -96, 660); ctx.closePath();
  ctx.fillStyle = css(skinSh); ctx.fill();
  ctx.fillStyle = G(0, 690, 0, 540, [[0, mixc(skinSh, skinLit, 0.75), 0.2 + 0.75 * glow], [1, skinSh, 0]]); ctx.fill();

  // ---- head
  ctx.translate(0, 410 + dip * 18);
  // hair mass behind the face
  ctx.beginPath();
  ctx.moveTo(-196, 40);
  ctx.bezierCurveTo(-236, -90, -196, -236, 0, -246);
  ctx.bezierCurveTo(196, -236, 236, -90, 196, 40);
  ctx.bezierCurveTo(200, 110, 186, 170, 160, 205);
  ctx.lineTo(118, 80); ctx.lineTo(-118, 80); ctx.lineTo(-160, 205);
  ctx.bezierCurveTo(-186, 170, -200, 110, -196, 40);
  ctx.closePath();
  ctx.fillStyle = css(hairC); ctx.fill();
  // face: broad jaw towards us
  const face = () => {
    ctx.beginPath();
    ctx.moveTo(-146, -60);
    ctx.bezierCurveTo(-156, 50, -122, 140, -46, 176);
    ctx.bezierCurveTo(-16, 188, 16, 188, 46, 176);
    ctx.bezierCurveTo(122, 140, 156, 50, 146, -60);
    ctx.bezierCurveTo(138, -160, -138, -160, -146, -60);
    ctx.closePath();
  };
  face(); ctx.fillStyle = css(skinSh); ctx.fill();
  ctx.save(); face(); ctx.clip();
  // underlight: chin, jaw, cheeks
  let g = ctx.createRadialGradient(0, 250, 20, 0, 170, 290);
  g.addColorStop(0, css(mixc(skinSh, skinLit, 0.95), 0.25 + 0.75 * glow)); g.addColorStop(0.45, css(mixc(skinSh, skinLit, 0.7), 0.12 + 0.5 * glow)); g.addColorStop(1, css(skinSh, 0));
  ctx.fillStyle = g; ctx.fillRect(-200, -200, 400, 420);
  // nose from below, mouth
  ctx.fillStyle = css(skinSh, 0.55); ctx.beginPath(); ctx.moveTo(-17, 62); ctx.quadraticCurveTo(0, 36, 17, 62); ctx.quadraticCurveTo(0, 74, -17, 62); ctx.fill();
  ctx.fillStyle = css(hairC, 0.5); ctx.beginPath(); ctx.ellipse(-8, 64, 4, 2.6, 0, 0, TAU); ctx.ellipse(8, 64, 4, 2.6, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = css([0.28, 0.2, 0.34], 0.85); ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(-28, 112); ctx.quadraticCurveTo(0, 106 + (o.mouth ?? 0) * 8, 28, 112); ctx.stroke();
  // shadow of the fringe across the upper face, lowered eyes inside it
  ctx.fillStyle = G(0, -70, 0, 40, [[0, hairC, 0.95], [0.6, hairC, 0.6], [1, hairC, 0]]); ctx.fillRect(-200, -200, 400, 250);
  ctx.strokeStyle = css(hairC, 0.95); ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-98, 10); ctx.quadraticCurveTo(-68, 26, -38, 12); ctx.moveTo(38, 12); ctx.quadraticCurveTo(68, 26, 98, 10); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = css(skinLit, 0.28 * glow);
  ctx.beginPath(); ctx.moveTo(-94, 18); ctx.quadraticCurveTo(-68, 32, -42, 20); ctx.moveTo(42, 20); ctx.quadraticCurveTo(68, 32, 94, 18); ctx.stroke();
  ctx.restore();
  // fringe: locks hanging down over the forehead (towards the water)
  const lock = (x0, x1, y1, xm) => { ctx.lineTo(xm ?? (x0 + x1) / 2, y1); ctx.lineTo(x1, -30); };
  ctx.beginPath();
  ctx.moveTo(-186, -110);
  ctx.bezierCurveTo(-150, -226, 150, -226, 186, -110);
  ctx.lineTo(178, -10);
  lock(178, 132, 34, 160); lock(132, 78, 6, 108); lock(78, 26, 44, 50); lock(26, -30, 2, -4); lock(-30, -84, 46, -56); lock(-84, -136, 8, -112); lock(-136, -178, 36, -160);
  ctx.lineTo(-186, -110);
  ctx.closePath();
  ctx.fillStyle = css(hairC); ctx.fill();
  // side locks falling past the jaw
  for (const sd of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sd * 190, -50);
    ctx.bezierCurveTo(sd * 212, 70, sd * 198, 170, sd * 166 + bob * 0.3, 236);
    ctx.bezierCurveTo(sd * 168, 150, sd * 150, 60, sd * 146, -40);
    ctx.closePath(); ctx.fill();
  }
  // sheen on the hair, rim from the sky
  ctx.strokeStyle = css(hairHi, 0.9); ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(-120, -150); ctx.bezierCurveTo(-50, -186, 50, -186, 120, -150); ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = css(rim, 0.9); ctx.beginPath(); ctx.moveTo(-195, 36); ctx.bezierCurveTo(-233, -90, -194, -232, 0, -243); ctx.stroke();
  ctx.strokeStyle = css(rim2, 0.8); ctx.beginPath(); ctx.moveTo(0, -243); ctx.bezierCurveTo(194, -232, 233, -90, 195, 36); ctx.stroke();
  // the glow catching the tips of the fringe
  ctx.strokeStyle = css(glowC, 0.12 + 0.4 * glow); ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(150, 22); ctx.lineTo(160, 34); ctx.lineTo(168, 20);
  ctx.moveTo(40, 30); ctx.lineTo(50, 44); ctx.lineTo(60, 28);
  ctx.moveTo(-66, 32); ctx.lineTo(-56, 46); ctx.lineTo(-46, 30);
  ctx.moveTo(-170, 22); ctx.lineTo(-160, 36); ctx.lineTo(-152, 22);
  ctx.stroke();
  ctx.restore();
}
