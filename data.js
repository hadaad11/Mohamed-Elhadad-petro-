'use strict';
const KEY = 'petrol.v1', TKEY = 'petrol.token', SFILE = 'petrol-data.json', DAY = 864e5;
const LANG = localStorage.getItem('lang') === 'en' ? 'en' : 'ar', EN = LANG === 'en';
const T = (ar, en) => EN ? en : ar;
document.documentElement.lang = LANG;
document.documentElement.dir = EN ? 'ltr' : 'rtl';
document.title = T('دفتر البنزين', 'Fuel Log');

let cars = [], fills = [], services = [], todos = [];
let meta = { seeded: [], dels: {}, lastBackup: null, snooze: null, sync: null };
let current = localStorage.getItem('car');

const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const r2 = n => Math.round((+n || 0) * 100) / 100;
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const ls = (k, v) => { try { localStorage.setItem(k, v) } catch (_) {} };

function normalize(d) {
  d = d || {};
  const arr = x => Array.isArray(x) ? x : [];
  return {
    cars: arr(d.cars).map((c, i) => ({ maint: [], order: i + 1, good: 7, bad: 9, price: 0, ...c, maint: arr(c.maint) })),
    fills: arr(d.fills).filter(f => f && f.car),
    services: arr(d.services).filter(s => s && s.car),
    todos: arr(d.todos).filter(t => t && t.car),
  };
}

function load() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY)) } catch (_) {}
  const n = normalize(d);
  ({ cars, fills, services, todos } = n);
  if (d) meta = { seeded: d.seeded || [], dels: d.dels || {}, lastBackup: d.lastBackup || null, snooze: d.snooze || null, sync: d.sync || null };
  pickCar();
}

function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ v: 2, cars, fills, services, todos, ...meta }));
    return true;
  } catch (_) { toast(T('مفيش مساحة كفاية على الموبايل', 'Not enough storage on this device')); return false }
}

function save() {
  if (meta.sync) meta.sync.dirty = true;
  const ok = store();
  queueSync(2500);
  return ok;
}

function pickCar() {
  cars.sort((a, b) => (a.order || 0) - (b.order || 0));
  if (!cars.some(c => c.id === current)) current = cars[0] ? cars[0].id : null;
  if (current) ls('car', current);
}

const car = () => cars.find(c => c.id === current);
const mine = arr => arr.filter(x => x.car === current);
const markDel = id => { meta.dels[id] = Date.now() };

/* ---------- calculations ---------- */
const liters = f => f.price > 0 ? f.money / f.price : 0;

// Consumption is measured full-tank to full-tank; partial fills in between add their liters to the next full one.
function fillStats(carId = current) {
  const fs = fills.filter(f => f.car === carId).sort((a, b) => a.odo - b.odo || a.date.localeCompare(b.date));
  const out = new Map();
  let lastFull = null, accL = 0, accM = 0;
  for (const f of fs) {
    accL += liters(f); accM += f.money;
    if (!f.full) continue;
    if (lastFull && f.odo > lastFull.odo) {
      const km = f.odo - lastFull.odo;
      out.set(f.id, { km, l: accL, money: accM, per100: accL / km * 100, kmpl: km / accL, perKm: accM / km });
    }
    lastFull = f; accL = 0; accM = 0;
  }
  return { sorted: fs, seg: out };
}

function currentOdo(c = car()) {
  if (!c) return 0;
  let m = 0;
  fills.forEach(f => { if (f.car === c.id && f.odo > m) m = f.odo });
  services.forEach(s => { if (s.car === c.id && s.odo > m) m = s.odo });
  if (c.odoR && c.odoR.odo > m) m = c.odoR.odo;
  return m;
}

const PERIODS = [
  { k: 'm1', t: T('الشهر ده', 'This month') }, { k: 'm3', t: T('3 شهور', '3 months') }, { k: 'm6', t: T('6 شهور', '6 months') },
  { k: 'y', t: T('السنة دي', 'This year') }, { k: 'all', t: T('كل الفترة', 'All time') },
];
let period = localStorage.getItem('period') || 'all';
if (!PERIODS.some(p => p.k === period)) period = 'all';

function periodStart(k = period) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (k === 'm1') d.setDate(1);
  else if (k === 'm3') d.setMonth(d.getMonth() - 3);
  else if (k === 'm6') d.setMonth(d.getMonth() - 6);
  else if (k === 'y') { d.setMonth(0); d.setDate(1) }
  else return '0000';
  return d.toISOString().slice(0, 10);
}

function summary(k = period) {
  const from = periodStart(k), c = car();
  const { seg } = fillStats();
  const fs = mine(fills).filter(f => f.date >= from);
  const sv = mine(services).filter(s => s.date >= from);
  const segs = fs.map(f => seg.get(f.id)).filter(Boolean);
  const segKm = segs.reduce((a, s) => a + s.km, 0), segL = segs.reduce((a, s) => a + s.l, 0), segM = segs.reduce((a, s) => a + s.money, 0);
  const fuel = fs.reduce((a, f) => a + f.money, 0);
  const svcMoney = sv.reduce((a, s) => a + (s.parts || 0) + (s.labor || 0), 0);
  const lit = fs.reduce((a, f) => a + liters(f), 0);
  const odos = [...fs.map(f => f.odo), ...sv.map(s => s.odo)].filter(n => n > 0);
  const dist = odos.length > 1 ? Math.max(...odos) - Math.min(...odos) : 0;
  const dates = [...fs, ...sv].map(x => x.date).sort();
  const days = dates.length ? Math.max(1, (Date.now() - new Date(k === 'all' ? dates[0] : from)) / DAY) : 0;
  const total = fuel + svcMoney;
  return {
    per100: segKm ? segL / segKm * 100 : null,
    kmpl: segL ? segKm / segL : null,
    fuelPerKm: segKm ? segM / segKm : null,
    perKm: dist ? total / dist : null,
    fuel, svc: svcMoney, total, lit, dist, days, count: fs.length,
    perDay: days ? total / days : 0, perMonth: days ? total / days * 30.44 : 0,
    fuelMonth: days ? fuel / days * 30.44 : 0,
    rating: c && segKm ? rate(segL / segKm * 100, c) : null,
  };
}

const rate = (v, c = car()) => v == null ? null : v < c.good ? 'good' : v >= c.bad ? 'bad' : 'warn';

function monthly(n = 12) {
  const res = [], d = new Date(); d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1), key = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0');
    const fuel = mine(fills).filter(f => f.date.startsWith(key)).reduce((a, f) => a + f.money, 0);
    const svc = mine(services).filter(s => s.date.startsWith(key)).reduce((a, s) => a + (s.parts || 0) + (s.labor || 0), 0);
    res.push({ key, m, fuel, svc });
  }
  while (res.length > 3 && !res[0].fuel && !res[0].svc) res.shift();
  return res;
}

/* ---------- maintenance reminders ---------- */
function reminders(c = car()) {
  if (!c) return [];
  const odo = currentOdo(c), now = Date.now();
  return (c.maint || []).map(m => {
    const kmLeft = m.every ? (m.last || 0) + m.every - odo : null;
    let moLeft = null, dueDate = null;
    if (m.months && m.lastDate) {
      const d = new Date(m.lastDate); d.setMonth(d.getMonth() + m.months); dueDate = d;
      moLeft = (d - now) / (DAY * 30.44);
    }
    const kmFrac = m.every ? 1 - kmLeft / m.every : 0;
    const moFrac = m.months && moLeft != null ? 1 - moLeft / m.months : 0;
    const frac = Math.max(kmFrac, moFrac);
    const st = (kmLeft != null && kmLeft <= 0) || (moLeft != null && moLeft <= 0) ? 'bad'
      : (kmLeft != null && kmLeft <= 500) || (moLeft != null && moLeft <= 1) ? 'warn' : 'good';
    return { ...m, kmLeft, moLeft, dueDate, frac: Math.min(1, Math.max(0, frac)), st };
  }).sort((a, b) => b.frac - a.frac);
}

function bumpReminder(c, name, odo, date) {
  const m = (c.maint || []).find(x => x.name.trim() === name.trim());
  if (m) { m.last = odo || currentOdo(c); m.lastDate = date; c.u = Date.now(); return true }
  return false;
}

/* ---------- backup ---------- */
function exportBackup() {
  const json = JSON.stringify({ app: 'petrol', v: 2, exported: new Date().toISOString(), cars, fills, services, todos, seeded: meta.seeded }, null, 1);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = `petrol-backup-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  meta.lastBackup = Date.now(); store();
  toast(T('اتحفظت النسخة الاحتياطية', 'Backup saved'));
}

async function importBackup(file) {
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.cars) || !Array.isArray(d.fills)) throw 0;
    if ((cars.length || fills.length) && !confirm(T('النسخة دي هتتدمج مع بياناتك الحالية. تكمل؟', 'This backup will be merged with your current data. Continue?'))) return;
    mergeIn(d); save(); render();
    toast(T('رجّعنا البيانات', 'Data restored'));
  } catch (_) { toast(T('الملف ده مش نسخة احتياطية صالحة', 'This file is not a valid backup')) }
}

function mergeIn(r) {
  const n = normalize(r), dels = { ...(r.dels || {}), ...(meta.dels || {}) };
  const mix = (a, b) => {
    const m = new Map();
    [...b, ...a].forEach(x => { const o = m.get(x.id); if (!o || (x.u || 0) >= (o.u || 0)) m.set(x.id, x) });
    return [...m.values()].filter(x => !dels[x.id]);
  };
  cars = mix(cars, n.cars);
  const has = x => cars.some(c => c.id === x.car);
  fills = mix(fills, n.fills).filter(has);
  services = mix(services, n.services).filter(has);
  todos = mix(todos, n.todos).filter(has);
  meta.dels = dels;
  meta.seeded = [...new Set([...(meta.seeded || []), ...(Array.isArray(r.seeded) ? r.seeded : [])])];
  pickCar();
}

/* ---------- GitHub sync (same file format as the old version) ---------- */
let syncTimer, syncBusy = false, syncErr = '';
const token = () => localStorage.getItem(TKEY);
const syncOn = () => !!(meta.sync && meta.sync.repo && token());
const b64e = s => btoa(unescape(encodeURIComponent(s)));
const b64d = s => decodeURIComponent(escape(atob(s.replace(/\s/g, ''))));
const ghApi = (path, opt = {}) => fetch(`https://api.github.com/repos/${meta.sync.repo}${path}`, {
  ...opt, headers: { Authorization: 'Bearer ' + token(), Accept: 'application/vnd.github+json', ...(opt.headers || {}) }, cache: 'no-store',
});
const syncDoc = () => ({ app: 'petrol', v: 2, cars, fills, services, todos, seeded: meta.seeded, dels: meta.dels });

function queueSync(ms) { if (!syncOn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(sync, ms) }

async function sync() {
  if (!syncOn() || syncBusy) return;
  if (!navigator.onLine) { syncErr = T('مفيش نت', 'Offline'); return }
  syncBusy = true; let retry = 0;
  try {
    const r = await ghApi('/contents/' + SFILE);
    let sha = null, changed = false;
    if (r.status === 200) {
      const j = await r.json(); sha = j.sha;
      if (sha !== meta.sync.sha) { mergeIn(JSON.parse(b64d(j.content))); meta.sync.sha = sha; changed = true }
    } else if (r.status !== 404) throw r.status;
    if (meta.sync.dirty || !sha) {
      const p = await ghApi('/contents/' + SFILE, {
        method: 'PUT',
        body: JSON.stringify({ message: 'Petrol sync', content: b64e(JSON.stringify(syncDoc())), ...(sha ? { sha } : {}) }),
      });
      if (p.status === 409) { meta.sync.sha = null; retry = 1500; throw 'conflict' }
      if (!p.ok) throw p.status;
      meta.sync.sha = (await p.json()).content.sha; meta.sync.dirty = false;
    }
    meta.sync.last = Date.now(); syncErr = ''; store();
    if (changed) render();
  } catch (e) {
    syncErr = e === 401 ? T('التوكن مش شغال', 'Token rejected') : e === 404 ? T('الريبو مش موجود', 'Repo not found') : e === 'conflict' ? '' : T('المزامنة فشلت', 'Sync failed');
    if (!retry) retry = 60000;
  } finally {
    syncBusy = false;
    if (retry) queueSync(retry);
    if (typeof renderSyncState === 'function') renderSyncState();
  }
}

/* ---------- formatting ---------- */
const nf = (n, d = 0) => (n == null || !isFinite(n)) ? '—' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const money = n => nf(n, n != null && Math.abs(n) < 100 && n % 1 ? 2 : 0);
const MONTHS = EN ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  : ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
const fmtDate = s => { const d = new Date(s + 'T00:00'); return `${d.getDate()} ${MONTHS[d.getMonth()]}` };
const fmtMonth = key => { const [y, m] = key.split('-'); return `${MONTHS[m - 1]} ${y}` };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
