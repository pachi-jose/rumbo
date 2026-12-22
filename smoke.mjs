import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/pachi/AppData/Roaming/npm/node_modules/');
const { chromium } = require('playwright');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(process.cwd(), p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(4174);

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));

// Sembrar 21 días de historial para ver Patrones
await pg.addInitScript(() => {
  if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
  const e = {}; const now = new Date();
  for (let i = 1; i <= 21; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const ej = i % 3 === 0, cel = i % 2 === 0;
    e[k] = { date: k, energy: Math.max(1, Math.min(5, 3 + (ej ? 1 : 0) - (cel ? 1 : 0) + (i % 5 === 0 ? 1 : 0))), gave: ej ? ['ejercicio'] : ['descanso'], drifted: cel ? ['celular'] : [], reaction: cel ? 'evite' : 'calma', adjust: i === 1 ? 'Celular lejos al trabajar' : '', kept: i % 4 ? 'si' : 'no' };
  }
  localStorage.setItem('rumbo.entries', JSON.stringify(e));
});
await pg.goto('http://localhost:4174/');
await pg.screenshot({ path: 'shot-hoy.png' });
await pg.click('text=Empezar mi examen');
await pg.click('button[data-id=si]'); await pg.click('text=Siguiente');
await pg.click('button[data-v="4"]'); await pg.screenshot({ path: 'shot-energia.png' }); await pg.click('text=Siguiente');
await pg.click('button[data-id=ejercicio]'); await pg.click('text=Siguiente');
await pg.click('button[data-id=celular]'); await pg.screenshot({ path: 'shot-desvio.png' }); await pg.click('text=Siguiente');
await pg.click('button[data-id=evite]'); await pg.click('text=Siguiente');
await pg.screenshot({ path: 'shot-ajuste.png' });
await pg.click('.chips .chip'); await pg.click('text=Guardar y terminar');
await pg.screenshot({ path: 'shot-hecho.png' });
await pg.click('button[data-tab=patrones]'); await pg.screenshot({ path: 'shot-patrones.png', fullPage: true });
await pg.click('button[data-tab=historial]'); await pg.click('button[data-tab=ajustes]'); await pg.screenshot({ path: 'shot-ajustes.png' });
const sw = await pg.evaluate(async () => (await navigator.serviceWorker.getRegistration()) ? 'sw-ok' : 'sw-none');
const man = await pg.evaluate(() => fetch('manifest.webmanifest').then((r) => r.status));
console.log('errors:', errs, sw, 'manifest', man);
await b.close(); srv.close();
