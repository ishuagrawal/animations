// One glyph per role, drawn as a filled silhouette in a unit box (0..1, y down). Used big and
// faint on the back wall of each card and as the beat-by-beat roll call in the intro.
import * as THREE from 'three';

const P = {
  // a terminal window with a prompt cut out of it
  code(g) {
    g.beginPath();
    g.roundRect(0.08, 0.16, 0.84, 0.68, 0.09);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(0.17, 0.25, 0.028, 0, 7);
    g.arc(0.26, 0.25, 0.028, 0, 7);
    g.arc(0.35, 0.25, 0.028, 0, 7);
    g.fill();
    g.lineWidth = 0.075;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0.24, 0.42);
    g.lineTo(0.4, 0.55);
    g.lineTo(0.24, 0.68);
    g.stroke();
    g.beginPath();
    g.moveTo(0.5, 0.69);
    g.lineTo(0.74, 0.69);
    g.stroke();
    g.globalCompositeOperation = 'source-over';
  },
  // a quill: curved feather, split vanes, nib
  write(g) {
    g.save();
    g.translate(0.5, 0.5);
    g.rotate(0.72);
    g.beginPath();
    g.moveTo(0, -0.46);
    g.bezierCurveTo(0.2, -0.36, 0.2, 0.02, 0.05, 0.2);
    g.lineTo(0.03, 0.44);
    g.lineTo(0, 0.5);
    g.lineTo(-0.03, 0.44);
    g.lineTo(-0.05, 0.2);
    g.bezierCurveTo(-0.2, 0.02, -0.2, -0.36, 0, -0.46);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 0.022;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -0.34);
    g.lineTo(0, 0.3);
    g.stroke();
    for (const [y, s] of [[-0.16, 1], [-0.02, -1], [0.08, 1]]) {
      g.beginPath();
      g.moveTo(0.18 * s, y - 0.06);
      g.lineTo(0.05 * s, y + 0.03);
      g.stroke();
    }
    g.restore();
    g.globalCompositeOperation = 'source-over';
  },
  // an open book
  research(g) {
    g.beginPath();
    g.moveTo(0.5, 0.3);
    g.bezierCurveTo(0.4, 0.2, 0.2, 0.2, 0.07, 0.25);
    g.lineTo(0.07, 0.74);
    g.bezierCurveTo(0.2, 0.69, 0.4, 0.69, 0.5, 0.8);
    g.bezierCurveTo(0.6, 0.69, 0.8, 0.69, 0.93, 0.74);
    g.lineTo(0.93, 0.25);
    g.bezierCurveTo(0.8, 0.2, 0.6, 0.2, 0.5, 0.3);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 0.03;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0.5, 0.33);
    g.lineTo(0.5, 0.76);
    g.stroke();
    g.lineWidth = 0.024;
    for (const s of [-1, 1]) for (const y of [0.37, 0.46, 0.55]) {
      g.beginPath();
      g.moveTo(0.5 + s * 0.09, y + 0.005);
      g.quadraticCurveTo(0.5 + s * 0.22, y - 0.035, 0.5 + s * 0.35, y - 0.02);
      g.stroke();
    }
    g.globalCompositeOperation = 'source-over';
  },
  // a beetle
  debug(g) {
    g.lineCap = 'round';
    g.lineWidth = 0.045;
    for (const s of [-1, 1]) {
      for (const [y0, y1, x1] of [[0.4, 0.3, 0.36], [0.54, 0.54, 0.4], [0.68, 0.8, 0.36]]) {
        g.beginPath();
        g.moveTo(0.5 + s * 0.18, y0);
        g.lineTo(0.5 + s * x1, y1);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(0.5 + s * 0.06, 0.2);
      g.quadraticCurveTo(0.5 + s * 0.1, 0.08, 0.5 + s * 0.2, 0.07);
      g.stroke();
    }
    g.beginPath();
    g.ellipse(0.5, 0.24, 0.12, 0.09, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(0.5, 0.57, 0.22, 0.3, 0, 0, 7);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 0.026;
    g.beginPath();
    g.moveTo(0.5, 0.3);
    g.lineTo(0.5, 0.86);
    g.stroke();
    g.beginPath();
    g.moveTo(0.3, 0.4);
    g.quadraticCurveTo(0.5, 0.33, 0.7, 0.4);
    g.stroke();
    for (const [x, y, r] of [[0.39, 0.55, 0.04], [0.61, 0.55, 0.04], [0.42, 0.72, 0.03], [0.58, 0.72, 0.03]]) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  },
  // rising bars with a trend arrow
  analyze(g) {
    const bars = [[0.12, 0.3], [0.33, 0.44], [0.54, 0.38], [0.75, 0.62]];
    for (const [x, h] of bars) {
      g.beginPath();
      g.roundRect(x, 0.88 - h, 0.14, h, 0.03);
      g.fill();
    }
    g.lineWidth = 0.05;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0.12, 0.42);
    g.lineTo(0.38, 0.28);
    g.lineTo(0.58, 0.34);
    g.lineTo(0.84, 0.12);
    g.stroke();
    g.beginPath();
    g.moveTo(0.68, 0.1);
    g.lineTo(0.86, 0.1);
    g.lineTo(0.86, 0.28);
    g.stroke();
  },
  // a brush laying down a stroke
  design(g) {
    g.save();
    g.translate(0.5, 0.5);
    g.rotate(-0.78);
    g.beginPath();
    g.roundRect(-0.045, -0.5, 0.09, 0.42, 0.04);
    g.fill();
    g.beginPath();
    g.roundRect(-0.075, -0.07, 0.15, 0.13, 0.02);
    g.fill();
    g.beginPath();
    g.moveTo(-0.075, 0.08);
    g.lineTo(0.075, 0.08);
    g.bezierCurveTo(0.1, 0.22, 0.04, 0.3, 0, 0.4);
    g.bezierCurveTo(-0.04, 0.3, -0.1, 0.22, -0.075, 0.08);
    g.fill();
    g.restore();
    g.lineWidth = 0.07;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0.1, 0.84);
    g.bezierCurveTo(0.3, 0.74, 0.4, 0.96, 0.62, 0.86);
    g.stroke();
  },
  // the Clawd silhouette, pixel-true
  clawd(g) {
    const u = 1 / 14;
    const R = (x, y, w, h) => g.fillRect((x + 1) * u, (y + 3) * u, w * u, h * u);
    R(2, 0, 8, 6);
    R(0, 2, 2, 2);
    R(10, 2, 2, 2);
    for (const x of [2, 4, 7, 9]) R(x, 6, 1, 2);
    g.globalCompositeOperation = 'destination-out';
    R(3, 1, 1, 1);
    R(8, 1, 1, 1);
    g.globalCompositeOperation = 'source-over';
  },
};

// draw a glyph into a 2-D context at (x, y) centre with a given size and fill
export function drawIcon(g, name, x, y, size, fill, rot = 0) {
  const c = iconCanvas(name);
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  if (fill && fill !== '#ffffff') {
    // tint via an offscreen pass
    const t = tintCanvas(name, fill);
    g.drawImage(t, -size / 2, -size / 2, size, size);
  } else g.drawImage(c, -size / 2, -size / 2, size, size);
  g.restore();
}
const canv = new Map(), tints = new Map(), texs = new Map();
export function iconCanvas(name) {
  let c = canv.get(name);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.scale(1024, 1024);
    g.fillStyle = g.strokeStyle = '#ffffff';
    P[name](g);
    canv.set(name, c);
  }
  return c;
}
function tintCanvas(name, fill) {
  const key = name + fill;
  let c = tints.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.drawImage(iconCanvas(name), 0, 0, 512, 512);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = fill;
    g.fillRect(0, 0, 512, 512);
    tints.set(key, c);
  }
  return c;
}
export function iconTex(name) {
  let t = texs.get(name);
  if (!t) {
    t = new THREE.CanvasTexture(iconCanvas(name));
    t.anisotropy = 8;
    t.generateMipmaps = true;
    texs.set(name, t);
  }
  return t;
}
