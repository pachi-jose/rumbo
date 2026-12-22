import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FALLA ') + m); if (!c) fails++; };

const m = JSON.parse(readFileSync(join(root, 'manifest.webmanifest'), 'utf8'));
for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'background_color', 'theme_color', 'icons'])
  ok(m[k] !== undefined && m[k] !== '', `manifest.${k}`);
ok(m.display === 'standalone', 'display standalone');

function pngSize(p) {
  const b = readFileSync(p);
  return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null;
}
const sizes = new Set();
for (const i of m.icons || []) {
  const p = join(root, i.src);
  if (!existsSync(p)) { ok(false, `icono existe: ${i.src}`); continue; }
  if (i.type === 'image/png') {
    const s = pngSize(p);
    ok(s && `${s[0]}x${s[1]}` === i.sizes, `icono ${i.src} declara ${i.sizes}, real ${s && s.join('x')}`);
  } else ok(true, `icono existe: ${i.src}`);
  sizes.add(i.sizes + ':' + (i.purpose || 'any'));
}
ok(sizes.has('192x192:any') && sizes.has('512x512:any'), 'iconos 192 y 512 any');
ok(sizes.has('512x512:maskable'), 'icono maskable 512');

const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const mm = sw.match(/FILES\s*=\s*\[([\s\S]*?)\]/);
ok(!!mm, 'sw.js FILES encontrado');
if (mm) {
  const files = [...mm[1].matchAll(/['"]([^'"]+)['"]/g)].map((x) => x[1]);
  for (const f of files) ok(existsSync(join(root, f === './' ? 'index.html' : f)), `sw FILES: ${f}`);
}
ok(/CACHE\s*=\s*['"][^'"]+['"]/.test(sw), 'sw.js CACHE definido');

console.log(fails ? `\n${fails} fallo(s)` : '\nTodo en orden');
process.exit(fails ? 1 : 0);
