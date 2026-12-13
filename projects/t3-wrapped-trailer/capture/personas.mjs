// Saves every persona badge (the site's own drawing, personality-chapter inks) as a 160 px PNG.
import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { chromium } from "./lib.mjs";
const ROOT = resolve(import.meta.dirname, "../dist-personas");
const OUT = resolve(import.meta.dirname, "../frames3/personas");
await mkdir(OUT, { recursive: true });
const server = createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/") path = "/index.html";
  try {
    const file = join(ROOT, path);
    await stat(file);
    res.writeHead(200, { "content-type": { ".js": "text/javascript", ".html": "text/html", ".css": "text/css" }[extname(file)] ?? "application/octet-stream" });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((d) => server.listen(0, "127.0.0.1", d));
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
await page.waitForFunction(() => window.__personas, null, { timeout: 20000 });
const all = await page.evaluate(() => window.__personas);
for (const [kind, url] of Object.entries(all)) await writeFile(`${OUT}/${kind}.png`, Buffer.from(url.split(",")[1], "base64"));
console.log(Object.keys(all), errors);
await browser.close();
server.close();
