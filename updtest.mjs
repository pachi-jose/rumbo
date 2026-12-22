import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/pachi/AppData/Roaming/npm/node_modules/');
const { chromium } = require('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
let ver = 0;
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(process.cwd(), p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let body = fs.readFileSync(f);
  if (p === '/sw.js' && ver) body = Buffer.from(body.toString() + `\n// v${ver}`);
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); r.end(body);
}).listen(4175);
const b = await chromium.launch();
setTimeout(() => { console.log('TIMEOUT'); process.exit(2); }, 45000);
console.log('launched');
const ctx = await b.newContext();
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
await pg.goto('http://localhost:4175/');
console.log('loaded');
await pg.evaluate(() => navigator.serviceWorker.ready);
await pg.reload(); await pg.waitForTimeout(800);
console.log('reloaded');
const before = await pg.$('#updateBar');
ver = 1; // "desplegamos" una nueva version
await pg.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
await pg.waitForSelector('#updateBar', { timeout: 8000 });
const txt = await pg.textContent('#updateBar');
console.log({ errs, bannerBefore: !!before, bannerAfter: txt });
await b.close(); srv.close();
