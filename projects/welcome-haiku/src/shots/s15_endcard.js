// s15 · bars 36–38 · "Welcome, Haiku 5.5" — a callback to the Claude Code welcome screen.
// Fully covered by the overlay card; the 3D underneath is irrelevant, so keep it cheap and still.
export default {
  id: 's15_endcard',
  update(ctx) {
    ctx.post.dof.enabled = false;
    ctx.post.ao = 0;
    ctx.post.grade.grain = 0;
    ctx.post.grade.vignette = 0;
    ctx.post.grade.aberration = 0;
    ctx.cam({ pos: [0, 30, 0.01], target: [0, 0, 0], fov: 20 });
    ctx.overlay.endCard(ctx.lt);
  },
};
