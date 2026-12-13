// The film: one stage, one scene on it at a time, no cuts.
import { drawStage, CX, CY, ZOOM } from './kit.js';
import { H, SC, HALF, LEAD, DUR } from './timeline.js';
import * as s1 from './scenes1.js';
import * as s2 from './scenes2.js';
import * as s3 from './scenes3.js';

const def = (name, fn, len = 1) => ({ name, i: SC[name], len, fn });
export const SCENES = [
  def('hello', s1.hello), def('send', s1.send), def('spark', s1.sparkIn), def('think', s1.think),
  def('reply', s1.reply), def('artifact', s1.artifact), def('make', s1.make), def('research', s1.research), def('voice', s1.voice), def('mobile', s1.mobile),
  def('prompt', s2.prompt), def('work', s2.work), def('tasks', s2.tasks), def('clawd', s2.clawdIn), def('laptop', s2.laptop), def('hop', s2.hop),
  def('chrome', s2.chrome), def('sheet', s2.sheet), def('deck', s2.deck), def('tag', s2.tag),
  def('api', s3.api), def('connect', s3.connect), def('models', s3.models), def('team', s3.team, 2), def('hero', s3.hero), def('icon', s3.icon), def('spokes', s3.spokes),
  def('line1', s3.line1, 2), def('line2', s3.line2, 2), def('logo', s3.logo, 4),
].filter((s) => s.fn);

export function drawFrame(ctx, t, env) {
  drawStage(ctx, env.makeCanvas);
  let sc = SCENES[0];
  for (const s of SCENES) if (t >= H(s.i)) sc = s;
  ctx.save();
  ctx.translate(CX, CY); ctx.scale(ZOOM, ZOOM); ctx.translate(-CX, -CY);
  sc.fn(ctx, t - H(sc.i), t);
  ctx.restore();
}
export { DUR, LEAD, HALF };
