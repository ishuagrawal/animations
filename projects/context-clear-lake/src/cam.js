// Pinhole camera shared by the shaders and the 2D overlays.
// World: X right, Y up (water plane at Y = 0), Z away from the camera. Units are metres.
// cam = { x, y, z, pitch (rad, + looks up), f (focal length in px for a 1080-px-tall frame) }
export const cam = (x, y, z, pitch, f) => ({ x, y, z, pitch, f });

// Mirror the camera through the water plane: world B is drawn from below and sampled flipped.
export const mirror = c => ({ ...c, y: -c.y, pitch: -c.pitch });

// world point -> screen px (1920x1080 space). s = px per metre at that depth.
export function project(c, X, Y, Z) {
  const dx = X - c.x, dy = Y - c.y, dz = Z - c.z;
  const cs = Math.cos(c.pitch), sn = Math.sin(c.pitch);
  const yc = dy * cs - dz * sn, zc = dy * sn + dz * cs;
  return { x: 960 + c.f * dx / zc, y: 540 - c.f * yc / zc, s: c.f / zc, zc };
}
export const horizonY = c => 540 + c.f * Math.tan(c.pitch);
// sky direction (azimuth, elevation) -> screen px
export function skyPoint(c, az, el) {
  const d = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];
  return project({ ...c, x: 0, y: 0, z: 0 }, d[0] * 1e6, d[1] * 1e6, d[2] * 1e6);
}
// run fn(ctx) with the canvas transformed so that 1 unit = 1 metre at world point (X, Y, Z), y up
export function at(ctx, c, X, Y, Z, fn) {
  const p = project(c, X, Y, Z);
  if (p.zc <= 0.05) return p;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.s, -p.s);
  fn(ctx, p);
  ctx.restore();
  return p;
}
