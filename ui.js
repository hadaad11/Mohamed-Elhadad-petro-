'use strict';
const $ = (s, el = document) => el.querySelector(s);
const CUR = T('ج', 'EGP'), KM = T('كم', 'km'), LIT = T('لتر', 'L'), PER100 = T('لتر / 100 كم', 'L / 100 km');
const ICON = {
  fuel: '<svg viewBox="0 0 24 24"><path d="M3 22V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v17M3 22h12M6 8h6M15 10h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/></svg>',
  svc: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
  odo: '<svg viewBox="0 0 24 24"><path d="M12 14l4-4M3.3 17a10 10 0 1 1 17.4 0"/></svg>',
  todo: '<svg viewBox="0 0 24 24"><path d="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/></svg>',
  bell: '<svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>',
  car: '<svg viewBox="0 0 24 24"><path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11m-14 0h14m-14 0v6m14-6v6M5 17h14M5 17v2m14-2v2"/><circle cx="8" cy="14" r="1"/><circle cx="16" cy="14" r="1"/></svg>',
};
const RATE_T = { good: T('كويس', 'Good'), warn: T('متوسط', 'Average'), bad: T('عالي', 'High') };
const LOGOS = [
  { re: /hyundai|هيوندا/i, svg: '<svg class="logo" viewBox="0 0 60 34" aria-label="Hyundai"><ellipse cx="30" cy="17" rx="27" ry="14.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path fill="currentColor" stroke="none" d="M16.5 25.6L21.2 8.4h3.5l-4.7 17.2zM35.6 25.6l4.7-17.2h3.5l-4.7 17.2zM21.6 18l17.8-3.9-.7 2.7-17.8 3.9z"/></svg>' },
];
const carLogo = c => (c && (LOGOS.find(l => l.re.test(c.name)) || {}).svg) || ICON.car;
const n_ = (v, d) => `<span class="num">${nf(v, d)}</span>`;
const m_ = v => `<span class="num">${money(v)}</span>`;

let tab = localStorage.getItem('tab') || 'home';
let chartSel = null, logFilter = 'all';

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400);
}

/* ---------- sheet ---------- */
function openSheet(html, onMount) {
  $('#sheetBody').innerHTML = html;
  $('#sheet').classList.add('on'); $('#scrim').classList.add('on');
  $('#sheet').scrollTop = 0;
  onMount && onMount($('#sheetBody'));
}
function closeSheet() {
  $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); $('#fab').classList.remove('open');
}
$('#scrim').onclick = closeSheet;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet() });

/* ---------- shell ---------- */
function setTab(t) { tab = t; ls('tab', t); chartSel = null; render(); window.scrollTo(0, 0) }
$('#tabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab) };
const TAB_T = { home: T('الرئيسية', 'Home'), log: T('السجل', 'Log'), reports: T('التقارير', 'Reports'), maint: T('الصيانة', 'Service'), todos: T('المهام', 'To-do') };
document.querySelectorAll('#tabs [data-tab]').forEach(b => { b.querySelector('span').textContent = TAB_T[b.dataset.tab] });
$('#openSettings').setAttribute('aria-label', T('الإعدادات', 'Settings'));
$('#fab').setAttribute('aria-label', T('إضافة', 'Add'));

function render() {
  const c = car();
  document.querySelectorAll('#tabs [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  $('#carName').textContent = c ? c.name : T('دفتر البنزين', 'Fuel Log');
  $('#carIco').innerHTML = carLogo(c);
  const d = new Date(), day = EN ? `${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}` : `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  $('#carOdo').innerHTML = c ? `${n_(currentOdo(c))} ${KM} · ${day}` : day;
  const due = reminders().filter(r => r.st !== 'good').length;
  const bd = $('#maintBadge'); bd.hidden = !due; bd.textContent = due;
  $('#tabs').style.display = $('#fab').style.display = c ? '' : 'none';
  const app = $('#app');
  if (!c) { app.innerHTML = viewWelcome(); return }
  app.innerHTML = ({ home: viewHome, log: viewLog, reports: viewReports, maint: viewMaint, todos: viewTodos }[tab] || viewHome)();
}

function periodBar() {
  return `<div class="seg periods" data-act="period">${PERIODS.map(p => `<button data-p="${p.k}" class="${p.k === period ? 'on' : ''}">${p.t}</button>`).join('')}</div>`;
}

/* ---------- welcome ---------- */
function viewWelcome() {
  return `<div class="card welcome">
    <div class="logo">${ICON.fuel}</div>
    <h1>${T('أهلاً بيك في دفتر البنزين', 'Welcome to Fuel Log')}</h1>
    <p>${T('ضيف عربيتك وسجّل كل تفويلة، والتطبيق هيحسبلك الاستهلاك وتكلفة الكيلو ومواعيد الصيانة. بياناتك بتتخزن على موبايلك بس.',
      'Add your car and log every fill-up. The app works out fuel economy, cost per km and service dates. Your data stays on this phone only.')}</p>
    <button class="btn pri" data-act="newCar">${T('+ ضيف عربيتك', '+ Add your car')}</button>
    <label class="btn">${T('عندي نسخة احتياطية، رجّعها', 'Restore from a backup')}<input type="file" accept=".json,application/json" hidden data-act="import"></label>
    <button class="btn" data-act="sync">${T('بياناتي على GitHub، اربطها', 'My data is on GitHub, connect it')}</button>
  </div>`;
}

/* ---------- home ---------- */
function viewHome() {
  const c = car(), s = summary(), rem = reminders().filter(r => r.st !== 'good');
  const recent = [...mine(fills).map(f => ({ ...f, t: 'f' })), ...mine(services).map(x => ({ ...x, t: 's' }))]
    .sort((a, b) => b.date.localeCompare(a.date) || (b.odo - a.odo)).slice(0, 4);
  const { seg } = fillStats();
  return `
  ${rem.slice(0, 2).map(r => `<button class="alert ${r.st}" data-act="tab" data-t="maint">${ICON.bell}<span><b>${esc(r.name)}</b> ${remText(r)}</span></button>`).join('')}
  ${periodBar()}
  <div class="card hero">
    <div class="lbl">${T('متوسط الاستهلاك', 'Average consumption')}</div>
    ${gauge(s.per100, c)}
    <div style="text-align:center;min-height:26px">${s.per100 == null
      ? `<span class="small" style="opacity:.8">${T('محتاج تفويلتين فُل تانك على الأقل في الفترة دي.', 'Needs at least two full-tank fill-ups in this period.')}</span>`
      : `<span class="pill ${s.rating}-h">${RATE_T[s.rating]} · ${n_(s.kmpl, 1)} ${T('كم لكل لتر', 'km per litre')}</span>`}</div>
    <div class="row">
      <div>${T('تكلفة الكيلو', 'Cost per km')}<b><span class="num">${s.perKm == null ? '—' : nf(s.perKm, 2)}</span> ${CUR}</b></div>
      <div>${T('سعر اللتر', 'Fuel price')}<b>${m_(c.price)} ${CUR}</b></div>
      <div>${T('اتصرف', 'Spent')}<b>${m_(s.total)} ${CUR}</b></div>
    </div>
  </div>
  <div class="card">
    <h2>${T('أرقام الفترة', 'Period summary')}</h2>
    <div class="stats">
      <div class="stat"><div class="k">${T('إجمالي المصروف', 'Total spent')}</div><div class="v">${m_(s.total)}<small>${CUR}</small></div>
        <div class="split"><span><i class="dot" style="background:var(--fuel)"></i>${m_(s.fuel)}</span><span><i class="dot" style="background:var(--svc)"></i>${m_(s.svc)}</span></div></div>
      <div class="stat"><div class="k">${T('المسافة', 'Distance')}</div><div class="v">${n_(s.dist)}<small>${KM}</small></div>
        <div class="split">${s.days ? `${n_(s.dist / s.days)} ${T('كم في اليوم', 'km a day')}` : ''}</div></div>
      <div class="stat"><div class="k">${T('متوسط الشهر', 'Monthly average')}</div><div class="v">${m_(s.perMonth)}<small>${CUR}</small></div>
        <div class="split">${T('بنزين', 'Fuel')} ${m_(s.fuelMonth)}</div></div>
      <div class="stat"><div class="k">${T('اللترات', 'Litres')}</div><div class="v">${n_(s.lit, 1)}<small>${LIT}</small></div>
        <div class="split">${n_(s.count)} ${T('تفويلة', 'fill-ups')}</div></div>
    </div>
  </div>
  <div class="card">
    <h2>${T('آخر حاجات', 'Recent')} <button class="link sub" data-act="tab" data-t="log">${T('السجل كله', 'Full log')}</button></h2>
    ${recent.length ? `<div class="list">${recent.map(x => x.t === 'f' ? fillRow(x, seg.get(x.id)) : svcRow(x)).join('')}</div>`
      : `<div class="empty">${T('لسه مفيش حاجة متسجلة. دوس على <b>+</b> وسجّل أول تفويلة.', 'Nothing logged yet. Tap <b>+</b> to log your first fill-up.')}</div>`}
  </div>`;
}

// Speedometer: 240° sweep from bottom-left (low) to bottom-right (high); zones follow the car's own good/bad limits.
function gauge(v, c) {
  const cx = 120, cy = 112, R = 92, A0 = 150, SW = 240;
  const max = Math.ceil(Math.max(c.bad * 1.5, (v || 0) * 1.1) / 2) * 2;
  const ang = x => A0 + Math.min(1, Math.max(0, x / max)) * SW;
  const pt = (a, r) => [cx + r * Math.cos(a * Math.PI / 180), cy + r * Math.sin(a * Math.PI / 180)];
  const arc = (a1, a2, r) => { const [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}` };
  const zones = [[0, c.good, 'var(--good)'], [c.good, c.bad, 'var(--warn)'], [c.bad, max, 'var(--bad)']];
  let ticks = '';
  for (let i = 0; i <= max; i++) {
    const a = ang(i), major = i % 2 === 0, [x1, y1] = pt(a, R - 14), [x2, y2] = pt(a, R - (major ? 24 : 19));
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(255,255,255,${major ? .75 : .35})" stroke-width="${major ? 2 : 1.2}"/>`;
    if (major) { const [tx, ty] = pt(a, R - 35); ticks += `<text x="${tx.toFixed(1)}" y="${(ty + 4).toFixed(1)}" text-anchor="middle">${i}</text>` }
  }
  const target = v == null ? A0 : ang(v);
  requestAnimationFrame(() => requestAnimationFrame(() => { const n = document.getElementById('needle'); if (n) n.style.transform = `rotate(${target}deg)` }));
  return `<svg class="gauge" viewBox="0 0 240 200" role="img" aria-label="${v == null ? T('مفيش بيانات', 'No data') : nf(v, 1) + ' ' + PER100}">
    <path d="${arc(A0, A0 + SW, R)}" stroke="rgba(255,255,255,.1)" stroke-width="12" fill="none"/>
    ${zones.map(([a, b, col]) => `<path d="${arc(ang(a) + .6, ang(b) - .6, R)}" stroke="${col}" stroke-width="12" fill="none" stroke-linecap="butt"/>`).join('')}
    ${ticks}
    <g id="needle" style="transform:rotate(${A0}deg)">
      <path d="M${cx - 12} ${cy - 3.5}L${cx + R - 22} ${cy - .8}L${cx + R - 22} ${cy + .8}L${cx - 12} ${cy + 3.5}Z" fill="${v == null ? 'rgba(255,255,255,.35)' : 'var(--acc)'}"/>
    </g>
    <circle cx="${cx}" cy="${cy}" r="10" fill="#fff"/><circle cx="${cx}" cy="${cy}" r="4" fill="var(--brand)"/>
    <text class="g-val" x="${cx}" y="${cy + 50}" text-anchor="middle">${v == null ? '—' : nf(v, 1)}</text>
    <text class="g-unit" x="${cx}" y="${cy + 70}" text-anchor="middle">${PER100}</text>
  </svg>`;
}

function remText(r) {
  const parts = [];
  if (r.kmLeft != null) parts.push(r.kmLeft <= 0 ? T(`فات ميعادها بـ ${n_(-r.kmLeft)} كم`, `${n_(-r.kmLeft)} km overdue`) : T(`باقي ${n_(r.kmLeft)} كم`, `${n_(r.kmLeft)} km left`));
  if (r.moLeft != null) {
    const d = Math.round(r.moLeft * 30.44);
    parts.push(d <= 0 ? T(`متأخرة ${n_(-d)} يوم`, `${n_(-d)} days late`) : d < 60 ? T(`باقي ${n_(d)} يوم`, `${n_(d)} days left`) : T(`باقي ${n_(r.moLeft)} شهر`, `${n_(r.moLeft)} months left`));
  }
  return parts.join(' · ') || T('من غير ميعاد', 'No due date');
}

function fillRow(f, sg) {
  const st = sg ? rate(sg.per100) : null;
  return `<button class="item" data-act="editFill" data-id="${f.id}">
    <span class="ic fuel">${ICON.fuel}</span>
    <span class="body"><span class="t">${fmtDate(f.date)} · ${n_(liters(f), 1)} ${LIT}${f.full ? '' : ` <span class="mute small">(${T('جزئي', 'partial')})</span>`}</span>
      <span class="s">${n_(f.odo)} ${KM}${sg ? ` · ${n_(sg.km)} ${T('كم من آخر فُل', 'km since last full')}` : ''}</span></span>
    <span class="end"><b>${m_(f.money)} ${CUR}</b>${sg ? `<span class="pill ${st}">${n_(sg.per100, 1)}</span>` : ''}</span>
  </button>`;
}

function svcRow(s) {
  return `<button class="item" data-act="editSvc" data-id="${s.id}">
    <span class="ic svc">${ICON.svc}</span>
    <span class="body"><span class="t">${esc(s.name || T('صيانة', 'Service'))}${s.kind === 'acc' ? ` <span class="mute small">(${T('كماليات', 'extras')})</span>` : ''}</span>
      <span class="s">${fmtDate(s.date)} · ${n_(s.odo)} ${KM}${s.notes ? ' · ' + esc(s.notes) : ''}</span></span>
    <span class="end"><b>${m_((s.parts || 0) + (s.labor || 0))} ${CUR}</b>${s.labor ? `<span class="s">${T('مصنعية', 'labour')} ${m_(s.labor)}</span>` : ''}</span>
  </button>`;
}

/* ---------- log ---------- */
function viewLog() {
  const { seg } = fillStats();
  let rows = [];
  if (logFilter !== 'svc') rows.push(...mine(fills).map(f => ({ ...f, t: 'f' })));
  if (logFilter !== 'fuel') rows.push(...mine(services).map(s => ({ ...s, t: 's' })));
  rows.sort((a, b) => b.date.localeCompare(a.date) || b.odo - a.odo);
  const groups = new Map();
  rows.forEach(r => { const k = r.date.slice(0, 7); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r) });
  return `
  <div class="seg periods" data-act="logFilter">
    ${[['all', T('الكل', 'All')], ['fuel', T('البنزين', 'Fuel')], ['svc', T('الصيانة', 'Service')]].map(([k, t]) => `<button data-p="${k}" class="${logFilter === k ? 'on' : ''}">${t}</button>`).join('')}
  </div>
  <div class="card">
    ${rows.length ? [...groups].map(([k, list]) => {
      const sum = list.reduce((a, r) => a + (r.t === 'f' ? r.money : (r.parts || 0) + (r.labor || 0)), 0);
      return `<div class="month-h"><span>${fmtMonth(k)}</span><span>${m_(sum)} ${CUR}</span></div>
        <div class="list">${list.map(r => r.t === 'f' ? fillRow(r, seg.get(r.id)) : svcRow(r)).join('')}</div>`;
    }).join('') : `<div class="empty">${T('دوس على <b>+</b> تحت عشان تسجّل أول تفويلة.', 'Tap <b>+</b> below to log your first fill-up.')}</div>`}
  </div>
  <p class="hint" style="padding:0 4px">${T('الاستهلاك بيتحسب من فُل تانك لفُل تانك. لو فوّلت جزء من التانك شيل علامة «فُل تانك»، واللترات بتاعتها هتتحسب مع الفُل اللي بعدها.',
    'Consumption is measured from one full tank to the next. For a partial fill, untick “Full tank” and its litres count toward the next full one.')}</p>`;
}

/* ---------- reports ---------- */
function viewReports() {
  const c = car(), { seg } = fillStats(), from = periodStart();
  const pts = mine(fills).filter(f => f.date >= from && seg.has(f.id)).sort((a, b) => a.odo - b.odo).slice(-24)
    .map(f => ({ f, ...seg.get(f.id) }));
  const months = monthly(12);
  const svcBy = new Map();
  mine(services).filter(s => s.date >= from).forEach(s => {
    const k = (s.name || T('تانية', 'Other')).trim(); svcBy.set(k, (svcBy.get(k) || 0) + (s.parts || 0) + (s.labor || 0));
  });
  const svcList = [...svcBy].sort((a, b) => b[1] - a[1]).slice(0, 8), svcMax = svcList.length ? svcList[0][1] : 0;
  const sel = chartSel != null && pts[chartSel];
  return `
  ${periodBar()}
  <div class="card">
    <h2>${T('استهلاك كل تفويلة', 'Consumption per fill-up')} <span class="sub">${PER100}</span></h2>
    ${pts.length ? barChart(pts.map(p => ({ v: p.per100, c: `var(--${rate(p.per100)})`, l: new Date(p.f.date + 'T00:00').getDate() })), { lines: [c.good, c.bad], sel: chartSel, act: 'pickBar' })
      + (sel ? `<div class="tip">${fmtDate(sel.f.date)}: <b>${n_(sel.per100, 1)}</b> ${PER100} · ${n_(sel.km)} ${KM} · ${n_(sel.l, 1)} ${LIT} · ${n_(sel.perKm, 2)} ${CUR}/${KM}</div>`
        : `<p class="hint" style="margin-top:8px">${T('دوس على أي عمود عشان تشوف تفاصيله. الخطوط المتقطعة هي حد «كويس» و«عالي».', 'Tap a bar for details. Dashed lines mark your “good” and “high” limits.')}</p>`)
      : `<div class="empty">${T('محتاج تفويلتين فُل تانك على الأقل.', 'Needs at least two full-tank fill-ups.')}</div>`}
  </div>
  <div class="card">
    <h2>${T('المصروف الشهري', 'Monthly spending')}</h2>
    ${months.some(m => m.fuel || m.svc) ? stackChart(months) + `<div class="legend"><span><i class="dot" style="background:var(--fuel)"></i>${T('بنزين', 'Fuel')}</span><span><i class="dot" style="background:var(--svc)"></i>${T('صيانة', 'Service')}</span></div>`
      : `<div class="empty">${T('لسه مفيش مصاريف.', 'No spending yet.')}</div>`}
  </div>
  <div class="card">
    <h2>${T('فلوس الصيانة راحت فين', 'Where service money went')}</h2>
    ${svcList.length ? svcList.map(([n, v]) => `<div class="hbar"><span>${esc(n)}</span><span class="bar"><i style="width:${v / svcMax * 100}%"></i></span><b>${m_(v)}</b></div>`).join('')
      : `<div class="empty">${T('مفيش صيانة في الفترة دي.', 'No service in this period.')}</div>`}
  </div>
  ${cars.length > 1 ? compareCard() : ''}`;
}

function compareCard() {
  const keep = current, rows = cars.map(c => { current = c.id; const s = summary(); return { c, s } });
  current = keep;
  const best = k => { const v = rows.map(r => r.s[k]).filter(x => x != null); return v.length ? Math.min(...v) : null };
  const b1 = best('per100'), b2 = best('perKm');
  return `<div class="card"><h2>${T('مقارنة العربيات', 'Compare cars')} <span class="sub">${T('نفس الفترة', 'same period')}</span></h2>
    <div class="list">${rows.map(({ c, s }) => `<div class="item"><span class="ic odo">${carLogo(c)}</span>
      <span class="body"><span class="t">${esc(c.name)}</span><span class="s">${T('صرف', 'Spent')} ${m_(s.total)} ${CUR} · ${n_(s.dist)} ${KM}</span></span>
      <span class="end"><b style="${s.per100 === b1 ? 'color:var(--good)' : ''}">${n_(s.per100, 1)} ${LIT}</b>
      <span class="s" style="${s.perKm === b2 ? 'color:var(--good)' : ''}"><span class="num">${s.perKm == null ? '—' : nf(s.perKm, 2)}</span> ${CUR}/${KM}</span></span></div>`).join('')}</div></div>`;
}

// Oldest bar sits at the reading start: right in Arabic, left in English.
function barChart(data, { lines = [], sel = null, act = '' }) {
  const W = 320, H = 150, P = 22, max = Math.max(...data.map(d => d.v), ...lines) * 1.1, n = data.length;
  const bw = (W - P) / n, y = v => H - 16 - (v / max) * (H - 26), x0 = EN ? P : 0, lx = EN ? 2 : W - P + 3;
  const bx = i => EN ? P + i * bw + bw * .18 : W - P - (i + 1) * bw + bw * .18;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    ${lines.map(l => `<line class="grid" x1="${x0}" x2="${x0 + W - P}" y1="${y(l)}" y2="${y(l)}" stroke-dasharray="4 4"/><text x="${lx}" y="${y(l) + 3}">${l}</text>`).join('')}
    <line class="grid" x1="${x0}" x2="${x0 + W - P}" y1="${H - 16}" y2="${H - 16}"/>
    ${data.map((d, i) => {
      const x = bx(i), h = H - 16 - y(d.v);
      return `<rect data-act="${act}" data-i="${i}" x="${x}" y="${y(d.v)}" width="${bw * .64}" height="${Math.max(2, h)}" rx="${Math.min(4, bw * .2)}" fill="${d.c}" class="${sel != null && sel !== i ? 'dim' : ''}"/>
        ${n <= 14 ? `<text x="${x + bw * .32}" y="${H - 3}" text-anchor="middle">${d.l}</text>` : ''}`;
    }).join('')}
  </svg>`;
}

function stackChart(months) {
  const W = 320, H = 160, max = Math.max(...months.map(m => m.fuel + m.svc)) * 1.12 || 1, n = months.length, bw = W / n;
  const y = v => (v / max) * (H - 30);
  const sel = chartSel != null && chartSel >= 100 ? chartSel - 100 : null;
  const m = sel != null ? months[sel] : null;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <line class="grid" x1="0" x2="${W}" y1="${H - 16}" y2="${H - 16}"/>
    ${months.map((mo, i) => {
      const x = EN ? i * bw + bw * .2 : W - (i + 1) * bw + bw * .2, w = bw * .6, hf = y(mo.fuel), hs = y(mo.svc), dim = sel != null && sel !== i ? 'dim' : '';
      return `<rect data-act="pickMonth" data-i="${i}" x="${x}" y="${H - 16 - hf}" width="${w}" height="${hf}" fill="var(--fuel)" class="${dim}"/>
        <rect data-act="pickMonth" data-i="${i}" x="${x}" y="${H - 16 - hf - hs}" width="${w}" height="${hs}" fill="var(--svc)" class="${dim}"/>
        <text x="${x + w / 2}" y="${H - 3}" text-anchor="middle" style="font-size:${n > 8 && !EN ? 7.5 : 9}px">${MONTHS[mo.m.getMonth()]}</text>`;
    }).join('')}
  </svg>${m ? `<div class="tip">${fmtMonth(m.key)}: <b>${m_(m.fuel + m.svc)}</b> ${CUR} · ${T('بنزين', 'fuel')} ${m_(m.fuel)} · ${T('صيانة', 'service')} ${m_(m.svc)}</div>` : ''}`;
}

/* ---------- maintenance ---------- */
function viewMaint() {
  const rem = reminders(), sv = mine(services).sort((a, b) => b.date.localeCompare(a.date));
  const total = sv.reduce((a, s) => a + (s.parts || 0) + (s.labor || 0), 0);
  const stT = { bad: T('فات ميعادها', 'Overdue'), warn: T('قرّبت', 'Due soon'), good: T('تمام', 'OK') };
  return `
  <div class="card">
    <h2>${T('مواعيد جاية', 'Coming up')} <button class="link sub" data-act="newRem">${T('+ تذكير', '+ Reminder')}</button></h2>
    ${rem.length ? rem.map(r => `<button class="rem" style="display:block;width:100%;text-align:start" data-act="editRem" data-id="${r.id}">
      <div class="h"><b>${esc(r.name)}</b><span class="pill ${r.st}">${stT[r.st]}</span></div>
      <div class="prog"><i class="${r.st}" style="width:${r.frac * 100}%"></i></div>
      <div class="s small mute">${remText(r)}${r.every ? ` · ${T('كل', 'every')} ${n_(r.every)} ${KM}` : ''}${r.months ? ` · ${T('كل', 'every')} ${n_(r.months)} ${T('شهر', 'mo')}` : ''}</div>
    </button>`).join('') : `<div class="empty">${T('اعمل تذكير للزيت والفلاتر والتيل، والتطبيق هينبّهك قبل ميعادها.', 'Add reminders for oil, filters and brake pads, and the app will warn you before they are due.')}</div>`}
  </div>
  <div class="row-btns" style="margin-bottom:14px">
    <button class="btn pri" data-act="newSvc">${T('+ سجّل صيانة', '+ Log service')}</button>
    <button class="btn" data-act="newOdo">${ICON.odo} ${T('حدّث العداد', 'Update odometer')}</button>
  </div>
  <div class="card">
    <h2>${T('اللي اتعمل', 'Done')} <span class="sub">${T('الإجمالي', 'Total')} ${m_(total)} ${CUR}</span></h2>
    ${sv.length ? `<div class="list">${sv.map(svcRow).join('')}</div>` : `<div class="empty">${T('سجّل الصيانات اللي بتعملها بالمبلغ والمصنعية والملحوظات.', 'Log each service with parts, labour and notes.')}</div>`}
  </div>`;
}

/* ---------- todos ---------- */
let todoView = localStorage.getItem('tdView') || 'list';
function viewTodos() {
  const ts = mine(todos), open = ts.filter(t => !t.done).sort((a, b) => (b.next - a.next) || (a.ord || 0) - (b.ord || 0)), done = ts.filter(t => t.done);
  const cost = open.reduce((a, t) => a + (t.cost || 0), 0);
  let body;
  if (todoView === 'place') {
    const g = new Map(); open.forEach(t => { const k = t.place || T('من غير مكان', 'No place'); if (!g.has(k)) g.set(k, []); g.get(k).push(t) });
    body = [...g].map(([k, l]) => `<div class="month-h"><span>${esc(k)}</span><span>${m_(l.reduce((a, t) => a + (t.cost || 0), 0))} ${CUR}</span></div>${l.map(todoRow).join('')}`).join('');
  } else body = open.map(todoRow).join('');
  return `
  <div class="seg periods" data-act="todoView">
    <button data-p="list" class="${todoView === 'list' ? 'on' : ''}">${T('القايمة', 'List')}</button>
    <button data-p="place" class="${todoView === 'place' ? 'on' : ''}">${T('حسب الورشة', 'By garage')}</button>
  </div>
  <div class="card">
    <h2>${T('محتاج يتعمل', 'To do')} <span class="sub">${open.length ? `${T('تقريباً', 'about')} ${m_(cost)} ${CUR}` : ''}</span></h2>
    ${open.length ? body : `<div class="empty">${T('اكتب الحاجات اللي محتاج تعملها في العربية عشان متنساهاش.', 'Write down what the car needs so you don’t forget.')}</div>`}
    <button class="btn" style="margin-top:12px" data-act="newTodo">${T('+ مهمة جديدة', '+ New task')}</button>
  </div>
  ${done.length ? `<div class="card"><h2>${T('خلصت', 'Done')} <span class="sub">${n_(done.length)}</span></h2>${done.sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || '')).slice(0, 15).map(todoRow).join('')}</div>` : ''}`;
}

function todoRow(t) {
  return `<div class="todo ${t.done ? 'done' : ''}">
    <button class="chk ${t.done ? 'on' : ''}" data-act="toggleTodo" data-id="${t.id}" aria-label="${T('خلصت', 'Done')}">${t.done ? ICON.check : ''}</button>
    <button class="body" data-act="editTodo" data-id="${t.id}"><div class="t">${esc(t.name)}</div>
      <div class="s small mute">${[t.next && !t.done ? `<span class="star">${T('الزيارة الجاية', 'Next visit')}</span>` : '', t.place ? esc(t.place) : '', t.cost ? `${m_(t.cost)} ${CUR}` : '', t.done && t.doneDate ? fmtDate(t.doneDate) : ''].filter(Boolean).join(' · ')}</div></button>
  </div>`;
}

/* ---------- event delegation ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;
  const segBtn = e.target.closest('[data-p]');
  switch (a) {
    case 'period': if (segBtn) { period = segBtn.dataset.p; ls('period', period); chartSel = null; render() } break;
    case 'logFilter': if (segBtn) { logFilter = segBtn.dataset.p; render() } break;
    case 'todoView': if (segBtn) { todoView = segBtn.dataset.p; ls('tdView', todoView); render() } break;
    case 'tab': setTab(el.dataset.t); break;
    case 'pickBar': chartSel = chartSel === +el.dataset.i ? null : +el.dataset.i; render(); break;
    case 'pickMonth': chartSel = chartSel === 100 + +el.dataset.i ? null : 100 + +el.dataset.i; render(); break;
    case 'toggleTodo': {
      const t = todos.find(x => x.id === id); t.done = !t.done; t.doneDate = t.done ? today() : ''; t.u = Date.now(); save(); render();
      if (t.done) toast(T('برافو، خلصت', 'Nice, done')); break;
    }
    default: if (typeof ACTIONS !== 'undefined' && ACTIONS[a]) ACTIONS[a](id, el, e);
  }
});
document.addEventListener('change', e => {
  if (e.target.matches('[data-act="import"]') && e.target.files[0]) { importBackup(e.target.files[0]); e.target.value = ''; closeSheet() }
});
