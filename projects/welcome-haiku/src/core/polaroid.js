// Shared polaroid geometry (pure). Used by the pipeline (to place the frozen frame inside the
// polaroid) AND by the overlay (to write the hand-lettered names on the chin) so they always agree.
// Virtual canvas is 1920×1080, y down. k = 0 → normal full-screen image, k = 1 → small tilted polaroid.

export function polaroidGeom(k, tilt = -0.045) {
  const s = 1 + (0.6 - 1) * k;               // photo scale
  const w = 1920 * s, h = 1080 * s;          // photo size (virtual px)
  const border = 30 * k;                     // white border on left/right/top
  const chin = 150 * k;                      // thick polaroid chin at the bottom
  const cx = 960, cy = 540 - 55 * k;         // frame centre is nudged up so the chin fits
  const rot = tilt * k;                      // radians, rotation about (cx, cy)
  return {
    s, w, h, border, chin, cx, cy, rot,
    // frame rect in LOCAL (unrotated, centred on cx,cy) coordinates
    frame: { x0: -w / 2 - border, y0: -h / 2 - border, x1: w / 2 + border, y1: h / 2 + chin },
    // photo rect in LOCAL coordinates
    photo: { x0: -w / 2, y0: -h / 2, x1: w / 2, y1: h / 2 },
    // where hand-lettered labels sit (LOCAL y of the text baseline on the chin)
    labelY: h / 2 + chin * 0.62,
    /** local (unrotated) → screen virtual px */
    toScreen(lx, ly) {
      const c = Math.cos(rot), sn = Math.sin(rot);
      return [cx + lx * c - ly * sn, cy + lx * sn + ly * c];
    },
  };
}
