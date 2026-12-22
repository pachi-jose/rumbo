import assert from 'node:assert/strict';
import { analyze } from './insights.js';
import { DRIFTS, ENERGIZERS, REACTIONS } from './data.js';

const mk = (seed) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const clamp = (n) => Math.max(1, Math.min(5, Math.round(n)));
const pick = (rnd, arr, p) => arr.filter(() => rnd() < p).map((x) => x.id);
const start = Date.UTC(2026, 10, 2); // lunes
const dateOf = (i) => new Date(start + i * 864e5).toISOString().slice(0, 10);

// Datos puramente aleatorios: la energía no depende de nada
function noise(seed, days) {
  const rnd = mk(seed);
  return Array.from({ length: days }, (_, i) => ({
    date: dateOf(i),
    energy: clamp(3 + (rnd() + rnd() + rnd() - 1.5) * 1.6),
    gave: pick(rnd, ENERGIZERS, 0.2),
    drifted: pick(rnd, DRIFTS, 0.2),
    reaction: REACTIONS[Math.floor(rnd() * REACTIONS.length)].id,
    kept: (rnd() < 0.6 ? 'si' : 'no'),
  }));
}

// (a) ruido: pocas o ninguna conclusión falsa
let fp = 0, total = 0, runs = 0;
for (let seed = 1; seed <= 20; seed++) {
  const r = analyze(noise(seed * 97 + 3, 30));
  if (process.env.DBG) console.log(r.insights.map(i=>i.title)); runs++; total += r.insights.length; if (r.insights.length) fp++;
}
console.log(`ruido: ${fp}/${runs} corridas con falsos positivos, ${total} insights en total (${(total / runs).toFixed(2)} por corrida)`);
assert.ok(total / runs <= 1, 'demasiados falsos positivos');
assert.ok(fp / runs <= 0.4, 'falsos positivos en demasiadas corridas');

// (b) efectos plantados
function planted(seed, days = 56) {
  const rnd = mk(seed);
  const es = [];
  let prevCel = false;
  for (let i = 0; i < days; i++) {
    const wd = new Date(start + i * 864e5).getUTCDay();
    const ej = rnd() < 0.4, cel = rnd() < 0.4, mar = wd === 2;
    const noiseV = (rnd() - 0.5) * 0.8;
    const en = clamp(3 + (ej ? 1.2 : 0) - (mar ? 1.5 : 0) - (prevCel ? 1.5 : 0) + noiseV);
    es.push({
      date: dateOf(i), energy: en,
      gave: ej ? ['ejercicio'] : [], drifted: cel ? ['celular'] : [],
      reaction: 'nada-dificil', kept: 'si',
    });
    prevCel = cel;
  }
  return es;
}
const titles = (r) => r.insights.map((i) => i.title).join(' | ');
let hitEx = 0, hitDay = 0, hitLag = 0;
const N = 10;
for (let k = 1; k <= N; k++) {
  const t = titles(analyze(planted(k * 31 + 5)));
  if (/ejercicio.*sube/i.test(t)) hitEx++;
  if (/martes/i.test(t)) hitDay++;
  if (/celular.*siguiente/i.test(t)) hitLag++;
}
console.log(`plantados (de ${N}): ejercicio ${hitEx}, martes ${hitDay}, celular dia siguiente ${hitLag}`);
assert.ok(hitEx >= 7, 'no detecta ejercicio');
assert.ok(hitDay >= 6, 'no detecta martes');
assert.ok(hitLag >= 8, 'no detecta efecto en cadena');

// (c) menos de 7 días: sin conclusiones
for (let n = 0; n < 7; n++) {
  const r = analyze(planted(11).slice(0, n));
  assert.equal(r.insights.length, 0, `n=${n} no debe dar insights`);
  assert.equal(r.ready, false);
}
assert.equal(analyze(planted(11).slice(0, 7)).ready, true);
console.log('ok');
