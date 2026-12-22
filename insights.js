// Motor de patrones. Solo reporta algo cuando hay datos suficientes y la diferencia es real.
import { labelOf, DRIFTS, REACTIONS, DAYS } from './data.js';

export const MIN_DAYS = 7;
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const r1 = (n) => Math.round(n * 10) / 10;
const dayNum = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};
const pts = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;
// Welch t: diferencia de medias relativa al ruido de ambos grupos
const sd2 = (a) => { const m = mean(a); return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1); };
const tstat = (a, b) => (mean(a) - mean(b)) / Math.sqrt(sd2(a) / a.length + sd2(b) / b.length + 1e-9);
const T_MIN = 3;
const plural = (d) => (d.endsWith('s') ? d : d + 's');
const weekday = (s) => new Date(dayNum(s) * 86400000).getUTCDay();
const posIds = new Set(REACTIONS.filter((r) => r.positive === true).map((r) => r.id));
const negIds = new Set(REACTIONS.filter((r) => r.positive === false).map((r) => r.id));

export function sorted(entries) {
  return [...entries].sort((a, b) => (a.date < b.date ? -1 : 1));
}

// Etiquetas de una entrada para un campo ('gave' | 'drifted' | 'reaction')
const tagsOf = (e, field) => (field === 'reaction' ? (e.reaction ? [e.reaction] : []) : e[field] || []);

function tagEffects(e, field, label, kind) {
  const out = [];
  const ids = new Set(e.flatMap((x) => tagsOf(x, field)));
  for (const id of ids) {
    const withT = e.filter((x) => tagsOf(x, field).includes(id));
    const without = e.filter((x) => !tagsOf(x, field).includes(id));
    if (withT.length < 3 || without.length < 3) continue;
    const diff = mean(withT.map((x) => x.energy)) - mean(without.map((x) => x.energy));
    if (Math.abs(diff) < 0.7 || Math.abs(tstat(withT.map((x) => x.energy), without.map((x) => x.energy))) < T_MIN) continue;
    out.push({ id, diff, n: withT.length, field, kind, label });
  }
  return out;
}

// Efecto al día siguiente: etiqueta hoy, energía mañana
function lagEffects(e) {
  const out = [];
  const ids = new Set(e.flatMap((x) => x.drifted || []));
  const byDay = new Map(e.map((x) => [dayNum(x.date), x]));
  for (const id of ids) {
    const withT = [];
    const without = [];
    for (const x of e) {
      const next = byDay.get(dayNum(x.date) + 1);
      if (!next) continue;
      ((x.drifted || []).includes(id) ? withT : without).push(next.energy);
    }
    if (withT.length < 3 || without.length < 3) continue;
    const diff = mean(withT) - mean(without);
    if (diff <= -0.7 && tstat(withT, without) <= -T_MIN) out.push({ id, diff, n: withT.length });
  }
  return out;
}

export function analyze(entries) {
  const e = sorted(entries);
  const res = { n: e.length, ready: e.length >= MIN_DAYS, insights: [], topDrift: null, stats: null };
  if (!e.length) return res;

  const overall = mean(e.map((x) => x.energy));
  const last7 = e.slice(-7);
  res.stats = {
    avgEnergy: r1(mean(last7.map((x) => x.energy))),
    avgAll: r1(overall),
    days: e.length,
    last14: e.filter((x) => dayNum(x.date) >= dayNum(e[e.length - 1].date) - 13).length,
  };

  // Desvío más frecuente reciente (sirve ya con pocos datos para sugerir un ajuste)
  const counts = {};
  for (const x of last7) for (const id of x.drifted || []) counts[id] = (counts[id] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (top) res.topDrift = { id: top[0], count: top[1], of: last7.length, tip: (DRIFTS.find((d) => d.id === top[0]) || {}).tip };

  if (!res.ready) return res;
  const ins = [];

  // 1) Qué sube o baja tu energía el mismo día
  for (const t of tagEffects(e, 'gave', 'energizer')) {
    if (t.diff > 0) ins.push({ w: t.diff, icon: '⚡', title: `${labelOf(t.id)} te sube la energía`, text: `Los días que lo marcaste tu energía fue ${pts(r1(t.diff))} más alta (${t.n} días). Vale la pena protegerlo en tu agenda.` });
  }
  for (const t of tagEffects(e, 'drifted', 'drift')) {
    if (t.diff < 0) ins.push({ w: -t.diff, icon: '🧭', title: `${labelOf(t.id)} te saca de rumbo`, text: `Esos días tu energía fue ${pts(r1(-t.diff))} más baja (${t.n} días).`, tip: (DRIFTS.find((d) => d.id === t.id) || {}).tip });
  }
  // 2) Efecto en cadena: lo de hoy pesa mañana
  for (const t of lagEffects(e)) {
    ins.push({ w: -t.diff, icon: '🔗', title: `${labelOf(t.id)} afecta tu día siguiente`, text: `Al día siguiente tu energía baja ${pts(r1(-t.diff))} en promedio (${t.n} veces). Cortar esto hoy cuida tu mañana.` });
  }
  // 3) Días de la semana
  const byWd = {};
  for (const x of e) (byWd[weekday(x.date)] ||= []).push(x);
  for (const [wd, list] of Object.entries(byWd)) {
    if (list.length < 4) continue;
    const rest = e.filter((x) => weekday(x.date) !== Number(wd)).map((x) => x.energy);
    if (rest.length < 3) continue;
    const diff = mean(list.map((x) => x.energy)) - overall;
    if (Math.abs(tstat(list.map((x) => x.energy), rest)) < 3.5) continue;
    if (diff <= -0.6) ins.push({ w: -diff, icon: '📅', title: `Los ${plural(DAYS[wd])} te cuestan más`, text: `Tu energía esos días está ${pts(r1(-diff))} bajo tu promedio (${list.length} registros). Planifica ese día más ligero o con un respiro.` });
    if (diff >= 0.6) ins.push({ w: diff * 0.8, icon: '🌟', title: `Los ${plural(DAYS[wd])} rindes mejor`, text: `Tu energía sube ${pts(r1(diff))} esos días. Aprovéchalos para lo más exigente.` });
    {
      const dc = {};
      for (const x of list) for (const id of x.drifted || []) dc[id] = (dc[id] || 0) + 1;
      for (const [id, c] of Object.entries(dc)) {
        const base = e.filter((x) => (x.drifted || []).includes(id)).length / e.length;
        if (c >= 4 && c / list.length >= 0.75 && c / list.length - base >= 0.4) ins.push({ w: 0.9 + c / 10, icon: '🔁', title: `Los ${plural(DAYS[wd])} suele aparecer: ${labelOf(id).toLowerCase()}`, text: `Pasó ${c} de ${list.length} ${plural(DAYS[wd])}. Prepárate el día anterior.`, tip: (DRIFTS.find((d) => d.id === id) || {}).tip });
      }
    }
  }
  // 4) Cumplir tu propio ajuste
  const withKept = e.filter((x) => x.kept);
  if (withKept.length >= 4) {
    const rate = Math.round((100 * withKept.filter((x) => x.kept === 'si').length) / withKept.length);
    const yes = withKept.filter((x) => x.kept === 'si').map((x) => x.energy);
    const no = withKept.filter((x) => x.kept !== 'si').map((x) => x.energy);
    if (yes.length >= 3 && no.length >= 3 && mean(yes) - mean(no) >= 0.6 && tstat(yes, no) >= T_MIN) {
      ins.push({ w: 1.5, icon: '🎚️', title: 'Cumplir tu ajuste se nota', text: `Cuando cumples lo que te propusiste la noche anterior, tu energía sube ${pts(r1(mean(yes) - mean(no)))}. Cumpliste el ${rate}% de tus ajustes.` });
    } else if (rate < 40) {
      ins.push({ w: 1.2, icon: '🎚️', title: 'Tus ajustes son muy grandes', text: `Cumpliste solo el ${rate}%. Prueba con un ajuste más pequeño, algo que tome menos de 5 minutos.` });
    }
  }
  // 5) Tendencia en cómo reaccionas
  if (e.length >= 10) {
    const rec = e.slice(-7);
    const prev = e.slice(-14, -7);
    const score = (arr) => {
      const rs = arr.map((x) => x.reaction).filter((r) => posIds.has(r) || negIds.has(r));
      return rs.length >= 5 ? (100 * rs.filter((r) => posIds.has(r)).length) / rs.length : null;
    };
    const a = score(rec);
    const b = score(prev);
    if (a !== null && b !== null && Math.abs(a - b) >= 40) {
      ins.push(a > b
        ? { w: 1.6, icon: '📈', title: 'Estás reaccionando mejor', text: 'Esta semana afrontaste lo difícil con más calma y menos evasión que la anterior. Algo estás haciendo bien.' }
        : { w: 1.6, icon: '📉', title: 'Esta semana evitas más', text: 'Reaccionaste con más evasión o enojo que la semana anterior. Mira qué cambió: sueño, carga, ambiente.' });
    }
  }
  // 6) Reacción que acompaña los peores/mejores días
  for (const t of tagEffects(e, 'reaction', 'reaction')) {
    if (t.id === 'nada-dificil') continue;
    if (t.diff > 0 && posIds.has(t.id)) ins.push({ w: t.diff * 0.8, icon: '💡', title: `"${labelOf(t.id)}" te funciona`, text: `Los días que reaccionas así tu energía es ${pts(r1(t.diff))} más alta.` });
    if (t.diff < 0 && negIds.has(t.id)) ins.push({ w: -t.diff * 0.8, icon: '💡', title: `"${labelOf(t.id)}" suele ir con días más bajos`, text: `Esos días terminas con ${pts(r1(-t.diff))} menos de energía. Anota qué lo dispara.` });
  }

  res.insights = ins.sort((a, b) => b.w - a.w).slice(0, 6);
  return res;
}

// Racha suave: días con registro en los últimos 7
export function weekCount(entries, today) {
  const t = dayNum(today);
  return entries.filter((x) => dayNum(x.date) > t - 7 && dayNum(x.date) <= t).length;
}
