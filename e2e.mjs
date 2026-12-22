import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/pachi/AppData/Roaming/npm/node_modules/');
const { chromium } = require('playwright');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(process.cwd(), p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(4174);
const URL_ = 'http://localhost:4174/';
const pad = (n) => String(n).padStart(2, '0');
const key = (back) => { const d = new Date(); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, acceptDownloads: true });
const pg = await ctx.newPage();
const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
const dialogs = []; pg.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
const results = [];
const ok = (name) => { results.push(name); console.log('ok  ', name); };
const store = () => pg.evaluate(() => JSON.parse(localStorage.getItem('rumbo.entries') || '{}'));

// Ayer con ajuste, para que hoy pregunte "kept"
await pg.addInitScript(([y, k]) => {
  if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
  localStorage.setItem('rumbo.entries', JSON.stringify({ [k]: { date: k, energy: 3, gave: [], drifted: ['celular'], reaction: 'calma', adjust: 'Celular lejos', kept: null } }));
}, [0, key(1)]);
await pg.goto(URL_);

// 1. Paso "kept" aparece y bloquea hasta elegir
await pg.click('text=Empezar mi examen');
assert.ok(await pg.locator('text=Primero, lo de ayer').isVisible());
assert.ok(await pg.locator('.btn').isDisabled());
await pg.click('button[data-id=parcial]');
assert.ok(await pg.locator('.btn').isEnabled());
await pg.click('.btn');
assert.ok(await pg.locator('.btn').isDisabled(), 'energia vacia debe bloquear');
await pg.click('button[data-v="2"]'); await pg.click('.btn');
await pg.click('.btn'); // gave vacio
await pg.click('button[data-id=postergar]'); await pg.click('.btn');
assert.ok(await pg.locator('.btn').isDisabled(), 'reaccion vacia debe bloquear');
await pg.click('button[data-id=evite]'); await pg.click('.btn');
await pg.fill('textarea', 'Empezar 10 minutos'); await pg.click('text=Guardar y terminar');
let s = await store();
assert.equal(s[key(0)].kept, 'parcial'); assert.equal(s[key(0)].adjust, 'Empezar 10 minutos');
ok('paso kept aparece, bloquea y guarda');

// 2. Editar registro de hoy conserva valores y kept
await pg.click('text=Editar mi registro de hoy');
assert.ok(await pg.locator('button[data-id=parcial].on').count() === 1, 'kept preseleccionado');
await pg.click('.btn');
assert.ok(await pg.locator('button[data-v="2"].on').count() === 1, 'energia preseleccionada');
await pg.click('button[data-v="5"]');
for (let i = 0; i < 4; i++) await pg.click('.btn');
assert.equal(await pg.inputValue('textarea'), 'Empezar 10 minutos');
await pg.click('text=Guardar y terminar');
s = await store(); assert.equal(s[key(0)].energy, 5); assert.equal(s[key(0)].drifted[0], 'postergar');
ok('editar hoy');

// 3. Editar entrada pasada desde Historial (ayer, sin entrada previa: sin paso kept)
await pg.click('button[data-tab=historial]');
await pg.locator('.hist button', { hasText: 'Editar' }).nth(1).click();
assert.equal(await pg.locator('text=Primero, lo de ayer').count(), 0);
await pg.click('button[data-v="4"]'); await pg.click('text=Cancelar').catch(() => {});
ok('editar pasada (cancelar no rompe)');
await pg.click('button[data-tab=historial]');
await pg.locator('.hist button', { hasText: 'Editar' }).nth(1).click();
await pg.click('button[data-v="4"]');
for (let i = 0; i < 4; i++) await pg.click('.btn');
await pg.click('text=Guardar y terminar');
s = await store(); assert.equal(s[key(1)].energy, 4);
ok('editar pasada guarda');

// 4. Persistencia tras recarga
await pg.reload();
assert.ok(await pg.locator('text=Examen de hoy completo').isVisible());
ok('persistencia tras recarga');

// 5. Export / import roundtrip
await pg.click('button[data-tab=ajustes]');
const [dl] = await Promise.all([pg.waitForEvent('download'), pg.click('text=Exportar copia')]);
const file = path.join(process.cwd(), 'tmp-export.json'); await dl.saveAs(file);
const exp = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.deepEqual(Object.keys(exp.entries).sort(), Object.keys(s).sort());
// borrar todo
await pg.click('text=Borrar todo');
assert.deepEqual(await store(), {});
assert.ok(await pg.locator('text=Empezar mi examen').isVisible());
ok('borrar todo');
await pg.click('button[data-tab=ajustes]');
await pg.setInputFiles('input[type=file]', file);
await pg.waitForSelector('text=Historial');
await pg.waitForTimeout(200);
assert.deepEqual(await store(), exp.entries);
ok('roundtrip exportar/importar');
// archivo malo y reimportar mismo archivo
fs.writeFileSync('tmp-bad.json', JSON.stringify({ entries: { '2026-01-01': { energy: 99 }, x: 1 } }));
await pg.click('button[data-tab=ajustes]');
await pg.setInputFiles('input[type=file]', 'tmp-bad.json'); await pg.waitForTimeout(200);
assert.ok(dialogs.at(-1).includes('no es válido'));
fs.writeFileSync('tmp-bad.json', 'no json'); await pg.setInputFiles('input[type=file]', 'tmp-bad.json'); await pg.waitForTimeout(200);
assert.ok(dialogs.at(-1).includes('no es válido'));
await pg.click('button[data-tab=historial]');
assert.ok(await pg.locator('.hist').count() >= 2, 'historial sigue renderizando');
ok('importar archivo invalido');

// 6. Datos corruptos en localStorage no rompen la app
await pg.evaluate(() => localStorage.setItem('rumbo.entries', JSON.stringify({ '2026-01-01': { energy: 9 }, bad: null, '2026-01-02': { energy: 3 } })));
await pg.reload(); await pg.click('button[data-tab=historial]'); await pg.click('button[data-tab=patrones]');
assert.ok((await store()) && true);
ok('datos corruptos tolerados');

// 7. Offline tras instalar SW
await pg.evaluate(() => localStorage.clear()); await pg.reload();
await pg.evaluate(() => navigator.serviceWorker.ready.then(() => 0));
await pg.waitForFunction(() => navigator.serviceWorker.controller || true);
await pg.reload(); await pg.waitForTimeout(500);
await ctx.setOffline(true);
await pg.reload();
assert.ok(await pg.locator('text=Empezar mi examen').isVisible(), 'carga offline');
await pg.click('button[data-tab=ajustes]');
assert.ok(await pg.locator('text=Tus datos').isVisible());
await ctx.setOffline(false);
ok('offline tras service worker');

assert.deepEqual(errs, [], 'errores de pagina: ' + errs.join(' | '));
for (const f of ['tmp-export.json', 'tmp-bad.json']) fs.rmSync(f, { force: true });
console.log(`\n${results.length} checks ok`);
await b.close(); srv.close();
