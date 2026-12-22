import { ENERGIZERS, DRIFTS, REACTIONS, ENERGY, KEPT, labelOf, DAYS } from './data.js';
import { analyze, weekCount, MIN_DAYS, sorted } from './insights.js';

const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');

// ---------- Almacenamiento (solo en el dispositivo) ----------
const K = { e: 'rumbo.entries', s: 'rumbo.settings' };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
// Acepta solo registros bien formados (protege contra archivos viejos, editados a mano o corruptos)
function clean(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const arr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
  for (const [k, e] of Object.entries(raw)) {
    if (!e || typeof e !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(k) || !Number.isInteger(e.energy) || e.energy < 1 || e.energy > 5) continue;
    out[k] = { date: k, energy: e.energy, gave: arr(e.gave), drifted: arr(e.drifted), reaction: typeof e.reaction === 'string' ? e.reaction : '', adjust: typeof e.adjust === 'string' ? e.adjust.slice(0, 140) : '', kept: typeof e.kept === 'string' ? e.kept : null };
  }
  return out;
}
let entries = clean(load(K.e, {}));
let settings = load(K.s, { time: '21:30' });
if (!settings || !/^\d{2}:\d{2}$/.test(settings.time)) settings = { time: '21:30' };
const list = () => sorted(Object.values(entries));

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return ymd(new Date(y, m - 1, d + n)); };
const nice = (s) => { const [y, m, d] = s.split('-').map(Number); const dt = new Date(y, m - 1, d); return `${DAYS[dt.getDay()]} ${d}/${m}`; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
}
const mount = (...nodes) => { view.replaceChildren(...nodes.filter(Boolean)); view.firstChild?.classList?.add('fade'); window.scrollTo(0, 0); };

// ---------- Navegación ----------
let tab = 'hoy';
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
function go(t) {
  tab = t;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  ({ hoy: viewHoy, patrones: viewPatrones, historial: viewHistorial, ajustes: viewAjustes })[t]();
}

// ---------- Utilidades de UI ----------
function chips(options, selected, { multi = true, tone = '', onChange }) {
  const wrap = el('div', { class: 'chips' });
  const paint = () => wrap.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', selected.includes(c.dataset.id)));
  for (const o of options) {
    const t = typeof tone === 'function' ? tone(o) : tone;
    wrap.append(el('button', { class: `chip ${t}`, 'data-id': o.id, type: 'button', 'aria-pressed': 'false', onclick: () => {
      const i = selected.indexOf(o.id);
      if (multi) { i >= 0 ? selected.splice(i, 1) : selected.push(o.id); }
      else { selected.length = 0; selected.push(o.id); }
      paint(); onChange?.();
    } }, `${o.icon} ${o.label}`));
  }
  paint();
  return wrap;
}
const dots = (i, n) => el('div', { class: 'dots' }, Array.from({ length: n }, (_, k) => el('i', { class: k <= i ? 'on' : '' })));

// ---------- HOY ----------
function viewHoy() {
  const t = today();
  const done = entries[t];
  const hour = new Date().getHours();
  const [rh, rm] = settings.time.split(':').map(Number);
  const late = new Date().getHours() * 60 + new Date().getMinutes() >= rh * 60 + rm;
  if (done) return viewHecho(done);
  const nodes = [];
  if (late) nodes.push(el('div', { class: 'banner' }, '🌙 Ya es hora de tu examen del día. Te toma 2 minutos.'));
  const streak = weekCount(list(), t);
  nodes.push(
    el('h1', {}, hour < 12 ? 'Buenos días 👋' : hour < 19 ? 'Buenas tardes 👋' : 'Buenas noches 🌙'),
    el('p', { class: 'mut' }, 'Repasa tu día y corrige el rumbo con un solo ajuste. Sin culpa, solo claridad.'),
    el('div', { class: 'card' }, el('b', {}, `Esta semana: ${streak} de 7 días`), el('div', { class: 'progress' }, el('i', { style: `width:${(streak / 7) * 100}%` }))),
    el('button', { class: 'btn', onclick: () => wizard(t) }, 'Empezar mi examen de hoy'),
  );
  mount(...nodes);
}

function viewHecho(e) {
  const a = analyze(list());
  mount(
    el('div', { class: 'center' }, el('div', { class: 'big' }, ENERGY[e.energy - 1].icon), el('h1', {}, 'Examen de hoy completo'), el('p', { class: 'mut' }, 'Buen trabajo. Lo importante es la constancia, no la perfección.')),
    e.adjust ? el('div', { class: 'card' }, el('div', { class: 'mut' }, 'Tu ajuste para mañana'), el('h2', { class: 'gold' }, e.adjust)) : null,
    mirror(e, a),
    el('button', { class: 'ghost', style: 'width:100%', onclick: () => wizard(e.date) }, 'Editar mi registro de hoy'),
    el('button', { class: 'link', onclick: () => go('patrones') }, 'Ver mis patrones →'),
  );
}

function mirror(e, a) {
  if (!a.stats || a.n < 3) return el('div', { class: 'card mut' }, `Llevas ${a.n} ${a.n === 1 ? 'día' : 'días'}. Con ${MIN_DAYS} días empiezo a mostrarte patrones reales.`);
  const diff = e.energy - a.stats.avgAll;
  const txt = diff >= 0.8 ? 'Hoy estuviste por encima de tu promedio. Fíjate qué lo hizo posible.' : diff <= -0.8 ? 'Hoy estuviste por debajo de tu promedio. Eso es información, no un fracaso.' : 'Un día dentro de tu rango normal.';
  return el('div', { class: 'card' }, el('b', {}, 'Espejo de hoy'), el('p', {}, txt));
}

// ---------- Asistente (5 pasos) ----------
function wizard(date) {
  const prev = entries[addDays(date, -1)];
  const old = entries[date];
  const d = old ? JSON.parse(JSON.stringify(old)) : { date, energy: 0, gave: [], drifted: [], reaction: '', adjust: '', kept: prev?.adjust ? '' : null };
  if (prev?.adjust && !d.kept) d.kept = '';
  const steps = [];
  if (prev?.adjust) steps.push('kept');
  steps.push('energy', 'gave', 'drifted', 'reaction', 'adjust');
  let i = 0;

  const render = () => {
    const s = steps[i];
    const total = steps.length;
    const next = el('button', { class: 'btn', type: 'button' });
    const back = i > 0 ? el('button', { class: 'link', type: 'button', onclick: () => { i--; render(); } }, '← Atrás') : el('button', { class: 'link', type: 'button', onclick: () => go('hoy') }, 'Cancelar');
    const refresh = () => { next.disabled = !valid(s, d); };
    next.textContent = i === total - 1 ? 'Guardar y terminar' : 'Siguiente';
    next.onclick = () => { if (i === total - 1) { finish(d); } else { i++; render(); } };
    const body = stepBody(s, d, prev, refresh);
    mount(dots(i, total), body, next, back);
    refresh();
  };
  render();
}

const valid = (s, d) => ({ kept: !!d.kept, energy: d.energy > 0, gave: true, drifted: true, reaction: !!d.reaction, adjust: true })[s];

function stepBody(s, d, prev, refresh) {
  if (s === 'kept') {
    const sel = d.kept ? [d.kept] : [];
    return el('div', {}, el('h1', {}, 'Primero, lo de ayer'), el('p', { class: 'mut' }, 'Ayer te propusiste:'), el('div', { class: 'card' }, el('h2', { class: 'gold' }, prev.adjust)), el('p', {}, '¿Cómo te fue con eso?'),
      chips(KEPT, sel, { multi: false, tone: (o) => (o.id === 'si' ? 'good' : o.id === 'no' ? 'bad' : ''), onChange: () => { d.kept = sel[0] || ''; refresh(); } }));
  }
  if (s === 'energy') {
    const wrap = el('div', { class: 'energy' });
    const paint = () => wrap.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v === d.energy));
    for (const e of ENERGY) wrap.append(el('button', { 'data-v': e.v, type: 'button', 'aria-label': e.label, onclick: () => { d.energy = e.v; paint(); refresh(); } }, e.icon, el('small', {}, e.label)));
    paint();
    return el('div', {}, el('h1', {}, '¿Cómo estuvo tu energía hoy?'), el('p', { class: 'mut' }, 'En general, de la mañana a la noche.'), wrap);
  }
  if (s === 'gave') return el('div', {}, el('h1', {}, '¿Qué te dio energía hoy?'), el('p', { class: 'mut' }, 'Marca lo que aplique. Puedes dejarlo vacío.'), chips(ENERGIZERS, d.gave, { tone: 'good' }));
  if (s === 'drifted') return el('div', {}, el('h1', {}, '¿Qué te sacó de rumbo?'), el('p', { class: 'mut' }, 'Lo que te quitó tiempo o energía. Sin juzgarte.'), chips(DRIFTS, d.drifted, { tone: 'bad' }));
  if (s === 'reaction') {
    const sel = d.reaction ? [d.reaction] : [];
    return el('div', {}, el('h1', {}, 'Cuando algo se puso difícil, ¿cómo reaccionaste?'), el('p', { class: 'mut' }, 'Elige la que más se acerque.'),
      chips(REACTIONS, sel, { multi: false, tone: (o) => (o.positive === true ? 'good' : o.positive === false ? 'bad' : ''), onChange: () => { d.reaction = sel[0] || ''; refresh(); } }));
  }
  // adjust
  const a = analyze(list());
  const sugg = [];
  const fromToday = d.drifted.map((id) => DRIFTS.find((x) => x.id === id)).filter(Boolean);
  if (fromToday[0]) sugg.push(fromToday[0].tip);
  if (a.topDrift?.tip && a.topDrift.count >= 3 && !sugg.includes(a.topDrift.tip)) sugg.push(a.topDrift.tip);
  const ta = el('textarea', { rows: '3', maxlength: '140', placeholder: 'Ej: dejar el celular en otro cuarto al empezar a trabajar' });
  ta.value = d.adjust || '';
  ta.addEventListener('input', () => { d.adjust = ta.value.trim(); });
  const box = el('div', {}, el('h1', {}, 'Un solo ajuste para mañana'), el('p', { class: 'mut' }, 'Un grado del timón: algo pequeño, concreto y que puedas hacer en menos de 5 minutos.'), ta);
  if (a.topDrift && a.topDrift.count >= 3) box.append(el('p', { class: 'mut' }, `Ojo: "${labelOf(a.topDrift.id)}" apareció ${a.topDrift.count} de tus últimos ${a.topDrift.of} días.`));
  if (sugg.length) {
    box.append(el('p', { class: 'mut' }, 'Ideas según tu día:'));
    box.append(el('div', { class: 'chips' }, sugg.map((t) => el('button', { class: 'chip', type: 'button', onclick: () => { ta.value = t; d.adjust = t; } }, t))));
  }
  return box;
}

function finish(d) {
  d.adjust = d.adjust || '';
  entries[d.date] = d;
  save(K.e, entries);
  go('hoy');
}

// ---------- PATRONES ----------
function viewPatrones() {
  const l = list();
  const a = analyze(l);
  const nodes = [el('h1', {}, 'Tus patrones'), el('p', { class: 'mut' }, 'Solo te muestro lo que los datos respaldan, no suposiciones.')];
  if (!l.length) { nodes.push(el('div', { class: 'card' }, 'Aún no hay registros. Haz tu primer examen y vuelve aquí.')); return mount(...nodes); }
  if (!a.ready) {
    nodes.push(el('div', { class: 'card' }, el('b', {}, `Llevas ${a.n} de ${MIN_DAYS} días`), el('p', { class: 'mut' }, 'Con una semana de registros empiezo a detectar qué te sube la energía, qué te desvía y en qué días.'), el('div', { class: 'progress' }, el('i', { style: `width:${(a.n / MIN_DAYS) * 100}%` }))));
    if (a.topDrift && a.topDrift.count >= 2) nodes.push(el('div', { class: 'card' }, el('b', {}, 'Primera pista'), el('p', {}, `"${labelOf(a.topDrift.id)}" ya apareció ${a.topDrift.count} veces.`), a.topDrift.tip ? el('div', { class: 'tip' }, a.topDrift.tip) : null));
    return mount(...nodes);
  }
  nodes.push(el('div', { class: 'card' }, el('b', {}, 'Energía de los últimos 14 días'), bars(l), el('p', { class: 'mut', style: 'margin-top:26px' }, `Promedio última semana: ${a.stats.avgEnergy}/5 · Total: ${a.stats.avgAll}/5`)));
  if (!a.insights.length) nodes.push(el('div', { class: 'card' }, 'Todavía no hay patrones claros. Es normal: sigue registrando y aparecerán cuando los datos lo respalden.'));
  for (const i of a.insights) nodes.push(el('div', { class: 'card insight' }, el('div', { class: 'ic' }, i.icon), el('div', {}, el('b', {}, i.title), el('p', { class: 'mut' }, i.text), i.tip ? el('div', { class: 'tip' }, '💡 ' + i.tip) : null)));
  nodes.push(el('p', { class: 'mut' }, 'Estos son patrones de correlación: sugieren dónde mirar, no prueban una causa.'));
  mount(...nodes);
}

function bars(l) {
  const t = today();
  const map = new Map(l.map((x) => [x.date, x]));
  const row = el('div', { class: 'bars' });
  for (let k = 13; k >= 0; k--) {
    const day = addDays(t, -k);
    const e = map.get(day);
    const bar = el('div', { class: e ? '' : 'none', style: `height:${e ? e.energy * 20 : 6}%`, title: `${nice(day)}${e ? ': ' + e.energy + '/5' : ''}` });
    if (k % 2 === 0) bar.append(el('b', {}, String(+day.slice(8))));
    row.append(bar);
  }
  return row;
}

// ---------- HISTORIAL ----------
function viewHistorial() {
  const l = list().reverse();
  const nodes = [el('h1', {}, 'Historial')];
  if (!l.length) nodes.push(el('div', { class: 'card' }, 'Aquí aparecerán tus exámenes diarios.'));
  for (const e of l) {
    nodes.push(el('div', { class: 'card' },
      el('div', { class: 'hist' }, el('b', {}, `${ENERGY[e.energy - 1].icon} ${cap(nice(e.date))}`), el('button', { class: 'ghost small', onclick: () => wizard(e.date) }, 'Editar')),
      e.gave.length ? el('p', { class: 'mut' }, '⚡ ' + e.gave.map(labelOf).join(', ')) : null,
      e.drifted.length ? el('p', { class: 'mut' }, '🧭 ' + e.drifted.map(labelOf).join(', ')) : null,
      e.reaction ? el('p', { class: 'mut' }, '↪ ' + labelOf(e.reaction)) : null,
      e.adjust ? el('p', {}, '🎯 ' + e.adjust) : null));
  }
  mount(...nodes);
}

// ---------- AJUSTES ----------
let deferred = null;
// true si ya está instalada y abierta como app (Android, escritorio e iOS)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true;
window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); deferred = ev; if (!isStandalone()) $('#installBtn').hidden = false; });
$('#installBtn').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#installBtn').hidden = true; });
window.addEventListener('appinstalled', () => { $('#installBtn').hidden = true; });

function viewAjustes() {
  const time = el('input', { type: 'time', value: settings.time, 'aria-label': 'Hora del recordatorio' });
  time.addEventListener('change', () => { settings.time = time.value || '21:30'; save(K.s, settings); });
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const file = el('input', { type: 'file', accept: 'application/json', hidden: '' });
  file.addEventListener('change', async () => {
    try {
      const data = JSON.parse(await file.files[0].text());
      if (typeof data !== 'object' || Array.isArray(data)) throw 0;
      const inc = clean(data.entries || data);
      const n = Object.keys(inc).length;
      if (!n) throw 0;
      entries = { ...entries, ...inc }; save(K.e, entries); alert(`Datos importados: ${n} ${n === 1 ? 'registro' : 'registros'}.`); go('historial');
    } catch { alert('El archivo no es válido.'); } finally { file.value = ''; }
  });
  mount(
    el('h1', {}, 'Ajustes'),
    el('div', { class: 'card' }, el('b', {}, '🔔 Recordatorio diario'), el('p', { class: 'mut' }, 'Elige tu hora. Se abre tu app de calendario con el evento diario listo: solo toca Guardar. El calendario sí avisa aunque la app esté cerrada.'), time,
      el('button', { class: 'btn', style: 'margin-top:10px', onclick: addNative }, '📅 Añadir a mi Calendario'),
      el('p', { class: 'mut', style: 'margin:10px 0 0' }, 'Otras opciones:'),
      el('button', { class: 'ghost', style: 'width:100%', onclick: addIcs }, 'Descargar archivo .ics (iPhone, Mac, Outlook)'),
      el('button', { class: 'ghost', style: 'width:100%', onclick: addGoogleCalendar }, 'Abrir en Google Calendar web')),
    isStandalone() ? null : el('div', { class: 'card' }, el('b', {}, '📲 Instalar'), el('p', { class: 'mut' }, isIOS ? 'En iPhone: toca Compartir y luego "Añadir a pantalla de inicio".' : 'Usa el botón "Instalar app" de arriba, o el menú del navegador: "Instalar" o "Añadir a pantalla de inicio".')),
    el('div', { class: 'card' }, el('b', {}, '🔒 Tus datos'), el('p', { class: 'mut' }, 'Todo se guarda solo en este dispositivo. No hay cuenta ni servidor. Haz una copia de vez en cuando, sobre todo si cambias de teléfono.'),
      el('button', { class: 'ghost', style: 'width:100%', onclick: exportData }, 'Exportar copia (JSON)'),
      el('button', { class: 'ghost', style: 'width:100%', onclick: () => file.click() }, 'Importar copia'), file,
      el('button', { class: 'ghost', style: 'width:100%;color:var(--bad)', onclick: () => { if (confirm('¿Borrar todos tus registros? No se puede deshacer.')) { entries = {}; save(K.e, entries); go('hoy'); } } }, 'Borrar todo')),
    el('p', { class: 'mut center' }, 'Rumbo · inspirado en el examen diario de Ignacio de Loyola, adaptado a la vida moderna y sin carácter religioso.'),
  );
}

function exportData() {
  const blob = new Blob([JSON.stringify({ version: 1, entries }, null, 1)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `rumbo-${today()}.json` });
  document.body.append(a); a.click(); a.remove();
}

const buildIcs = () => {
  const [h, m] = settings.time.split(':');
  const d = today().replaceAll('-', '');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rumbo//ES', 'BEGIN:VEVENT', 'UID:rumbo-recordatorio@rumbo', 'DTSTAMP:' + d + 'T000000Z', 'DTSTART:' + d + 'T' + h + m + '00', 'DURATION:PT5M', 'RRULE:FREQ=DAILY', 'SUMMARY:Rumbo: tu examen del día', 'DESCRIPTION:2 minutos para revisar tu día y ajustar el rumbo. https://rumbo.wopulab.com', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Rumbo', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
};
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Android: abre directamente la app de Calendario con el evento diario cargado (intent nativo)
function addAndroidCalendar() {
  const [h, m] = settings.time.split(':').map(Number);
  const start = new Date(); start.setHours(h, m, 0, 0);
  if (start.getTime() < Date.now()) start.setDate(start.getDate() + 1);
  const e = encodeURIComponent;
  const intent = 'intent:#Intent;action=android.intent.action.INSERT;type=vnd.android.cursor.dir/event'
    + ';S.title=' + e('Rumbo: tu examen del día')
    + ';S.description=' + e('2 minutos para revisar tu día y ajustar el rumbo.')
    + ';l.beginTime=' + start.getTime() + ';l.endTime=' + (start.getTime() + 5 * 60000)
    + ';S.rrule=' + e('FREQ=DAILY') + ';B.allDay=false;end';
  let opened = false;
  const onHide = () => { if (document.hidden) opened = true; };
  document.addEventListener('visibilitychange', onHide);
  location.href = intent;
  // Si no se abrió ninguna app (por ejemplo, un navegador que bloquea intents), descargamos el archivo .ics
  setTimeout(() => { document.removeEventListener('visibilitychange', onHide); if (!opened) addIcs(); }, 1800);
}

// Un solo botón que elige lo mejor para cada dispositivo
function addNative() {
  if (/android/i.test(navigator.userAgent)) return addAndroidCalendar();
  if (isIOS()) return addIcs();
  return addGoogleCalendar();
}

// Abre Google Calendar en el navegador con el evento diario ya cargado
function addGoogleCalendar() {
  const [h, m] = settings.time.split(':').map(Number);
  const d = today().replaceAll('-', '');
  const end = new Date(2000, 0, 1, h, m + 5);
  const f = (hh, mm) => pad(hh) + pad(mm) + '00';
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: 'Rumbo: tu examen del día',
    details: '2 minutos para revisar tu día y ajustar el rumbo. https://rumbo.wopulab.com',
    dates: d + 'T' + f(h, m) + '/' + d + 'T' + f(end.getHours(), end.getMinutes()),
    recur: 'RRULE:FREQ=DAILY', ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  window.open('https://calendar.google.com/calendar/render?' + q.toString(), '_blank', 'noopener');
}

// iPhone, Mac y Outlook: abre el archivo .ics para que el sistema ofrezca guardarlo en Calendario
function addIcs() {
  const url = URL.createObjectURL(new Blob([buildIcs()], { type: 'text/calendar;charset=utf-8' }));
  if (isIOS()) { location.href = url; return; }
  const a = el('a', { href: url, download: 'rumbo-recordatorio.ics' });
  document.body.append(a); a.click(); a.remove();
}

// ---------- Arranque ----------
// Actualizaciones: busca versión nueva al abrir, al volver a la app y cada hora. Avisa sin interrumpir lo que estás haciendo.
function showUpdate() {
  if ($('#updateBar')) return;
  const bar = el('div', { id: 'updateBar', role: 'status', class: 'update' },
    el('span', {}, '✨ Hay una versión nueva de Rumbo'),
    el('button', { class: 'btn small', type: 'button', onclick: () => location.reload() }, 'Actualizar'),
    el('button', { class: 'x', type: 'button', 'aria-label': 'Cerrar', onclick: () => bar.remove() }, '×'));
  document.body.append(bar);
}
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 60 * 60 * 1000);
  }).catch(() => {});
  // Se dispara cuando un service worker nuevo toma el control (solo si ya había uno antes: no es la primera instalación)
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) showUpdate(); });
}
go('hoy');
