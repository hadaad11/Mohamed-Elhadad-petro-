'use strict';
const val = (f, n) => f.elements[n].value.trim();
const numv = (f, n) => { const v = parseFloat(f.elements[n].value); return isFinite(v) ? v : 0 };
const delBtn = (show, label) => show ? `<button type="button" class="btn danger" data-del>${label}</button>` : '';
const head = t => `<h3>${t}<button type="button" class="icon-btn" style="background:var(--card2);color:var(--ink)" onclick="closeSheet()" aria-label="اقفل"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></h3>`;

function bindForm(root, onSubmit, onDelete) {
  const f = root.querySelector('form');
  f.onsubmit = e => { e.preventDefault(); if (onSubmit(f) !== false) { closeSheet(); render() } };
  const d = root.querySelector('[data-del]');
  if (d) d.onclick = () => { if (confirm('متأكد؟ مش هتقدر ترجّعها.')) { onDelete(); save(); closeSheet(); render(); toast('اتمسحت') } };
  return f;
}

/* ---------- fill-up ---------- */
function fillForm(id) {
  const c = car(), f0 = fills.find(x => x.id === id);
  const last = mine(fills).sort((a, b) => b.odo - a.odo)[0];
  const d = f0 || { date: today(), odo: '', price: c.price || '', money: '', full: true };
  let mode = 'money';
  openSheet(`${head(f0 ? 'تعديل التفويلة' : 'تفويلة جديدة')}
  <form class="f">
    <div class="two"><label>التاريخ<input type="date" name="date" value="${d.date}" required></label>
      <label>العداد (كم)<input type="number" inputmode="numeric" name="odo" value="${d.odo}" placeholder="${last ? last.odo : ''}" required></label></div>
    <label>سعر اللتر (جنيه)<input type="number" inputmode="decimal" step="0.01" name="price" value="${d.price}" required></label>
    <div class="seg" id="mode"><button type="button" data-m="money" class="on">بالمبلغ</button><button type="button" data-m="lit">باللترات</button></div>
    <label><span id="vLbl">المبلغ (جنيه)</span><input type="number" inputmode="decimal" step="0.01" name="v" value="${d.money}" required></label>
    <div class="calc" id="calc"></div>
    <label class="sw">فوّلت فُل تانك<input type="checkbox" name="full" ${d.full ? 'checked' : ''}></label>
    <button class="btn pri">سجّل</button>
    ${delBtn(f0, 'امسح التفويلة')}
  </form>`, root => {
    const f = bindForm(root, f => {
      const price = numv(f, 'price'), v = numv(f, 'v'), odo = numv(f, 'odo');
      if (price <= 0 || v <= 0 || odo <= 0) { toast('كمّل البيانات'); return false }
      const rec = { car: current, date: val(f, 'date'), odo, price, money: r2(mode === 'money' ? v : v * price), full: f.elements.full.checked, u: Date.now() };
      if (f0) Object.assign(f0, rec); else fills.push({ ...rec, id: uid('f') });
      const latest = mine(fills).sort((a, b) => b.date.localeCompare(a.date))[0];
      if (latest && latest.price !== c.price) { c.price = latest.price; c.u = Date.now() }
      save();
      const sg = fillStats().seg.get(f0 ? f0.id : fills[fills.length - 1].id);
      toast(sg ? `الاستهلاك ${nf(sg.per100, 1)} لتر/100 كم` : 'اتسجّلت');
    }, () => { fills = fills.filter(x => x !== f0); markDel(f0.id) });
    const upd = () => {
      const p = numv(f, 'price'), v = numv(f, 'v'), odo = numv(f, 'odo');
      const l = mode === 'money' ? (p ? v / p : 0) : v, m = mode === 'money' ? v : v * p;
      const prev = mine(fills).filter(x => x !== f0 && x.odo < odo).sort((a, b) => b.odo - a.odo)[0];
      $('#calc', root).innerHTML = `<span>${mode === 'money' ? `<b class="num">${nf(l, 2)}</b> لتر` : `<b class="num">${money(m)}</b> جنيه`}</span>
        <span class="mute">${prev && odo ? `<span class="num">${nf(odo - prev.odo)}</span> كم من آخر تفويلة` : ''}</span>`;
    };
    $('#mode', root).onclick = e => {
      const b = e.target.closest('[data-m]'); if (!b || b.dataset.m === mode) return;
      const p = numv(f, 'price'), v = numv(f, 'v');
      mode = b.dataset.m;
      root.querySelectorAll('#mode button').forEach(x => x.classList.toggle('on', x === b));
      $('#vLbl', root).textContent = mode === 'money' ? 'المبلغ (جنيه)' : 'اللترات';
      if (v && p) f.elements.v.value = mode === 'money' ? r2(v * p) : r2(v / p);
      upd();
    };
    f.oninput = upd; upd();
    if (!f0) f.elements.odo.focus();
  });
}

/* ---------- service ---------- */
function svcForm(id, preset) {
  const c = car(), s0 = services.find(x => x.id === id);
  const d = s0 || { date: today(), odo: currentOdo() || '', name: '', parts: '', labor: '', notes: '', kind: '', ...(preset || {}) };
  const names = [...new Set([...(c.maint || []).map(m => m.name), ...mine(services).map(s => s.name)].filter(Boolean))];
  const hasRem = n => (c.maint || []).some(m => m.name.trim() === n.trim());
  let kind = d.kind === 'acc' ? 'acc' : '';
  openSheet(`${head(s0 ? 'تعديل الصيانة' : 'صيانة')}
  <form class="f">
    <div class="two"><label>التاريخ<input type="date" name="date" value="${d.date}" required></label>
      <label>العداد (كم)<input type="number" inputmode="numeric" name="odo" value="${d.odo}"></label></div>
    <label>النوع<input name="name" list="svcNames" value="${esc(d.name)}" placeholder="زيت وفلتر" required>
      <datalist id="svcNames">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist></label>
    <div class="two"><label>قطع غيار (جنيه)<input type="number" inputmode="decimal" name="parts" value="${d.parts || ''}" placeholder="0"></label>
      <label>المصنعية (جنيه)<input type="number" inputmode="decimal" name="labor" value="${d.labor || ''}" placeholder="0"></label></div>
    <div class="seg" id="kind"><button type="button" data-k="" class="${kind ? '' : 'on'}">صيانة</button><button type="button" data-k="acc" class="${kind ? 'on' : ''}">كماليات</button></div>
    <label>ملحوظات<textarea name="notes" placeholder="نوع الزيت، اسم الميكانيكي، الضمان…">${esc(d.notes)}</textarea></label>
    <div id="remBox">
      <label class="sw">فكّرني بيها تاني<input type="checkbox" name="rem"></label>
      <div class="two" id="remF" style="margin-top:10px" hidden><label>كل كام كم<input type="number" name="every" placeholder="5000"></label><label>أو كل كام شهر<input type="number" name="months" placeholder="6"></label></div>
      <p class="hint" id="remHint" hidden>عندك تذكير بنفس الاسم، وهيتحدّث لوحده.</p>
    </div>
    <button class="btn pri">احفظ</button>
    ${s0 ? '' : '<button type="button" class="btn" data-more>احفظ وزوّد بند تاني في نفس اليوم</button>'}
    ${delBtn(s0, 'امسح')}
  </form>`, root => {
    let more = false;
    const f = bindForm(root, f => {
      const rec = { car: c.id, date: val(f, 'date'), odo: numv(f, 'odo'), name: val(f, 'name'), parts: r2(numv(f, 'parts')), labor: r2(numv(f, 'labor')),
        notes: val(f, 'notes'), kind, lifeKm: 0, lifeMo: 0, u: Date.now() };
      if (s0) Object.assign(s0, rec); else services.push({ ...rec, id: uid('v') });
      let msg = 'اتسجّلت';
      if (bumpReminder(c, rec.name, rec.odo, rec.date)) msg += ' · التذكير اتحدّث';
      else if (f.elements.rem.checked && (numv(f, 'every') || numv(f, 'months'))) {
        c.maint.push({ id: uid('m'), name: rec.name, every: numv(f, 'every'), months: numv(f, 'months'), last: rec.odo || currentOdo(c), lastDate: rec.date });
        c.u = Date.now(); msg += ' · اتعمل تذكير';
      }
      save(); toast(msg);
      if (more) { setTimeout(() => svcForm(null, { date: rec.date, odo: rec.odo }), 320) }
    }, () => { services = services.filter(x => x !== s0); markDel(s0.id) });
    const m = root.querySelector('[data-more]');
    if (m) m.onclick = () => { more = true; f.requestSubmit() };
    $('#kind', root).onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; kind = b.dataset.k; root.querySelectorAll('#kind button').forEach(x => x.classList.toggle('on', x === b)) };
    const sync = () => {
      const h = hasRem(val(f, 'name'));
      $('#remHint', root).hidden = !h; f.elements.rem.closest('label').hidden = h;
      $('#remF', root).hidden = h || !f.elements.rem.checked;
    };
    f.oninput = sync; f.onchange = sync; sync();
  });
}

/* ---------- reminder ---------- */
function remForm(id) {
  const c = car(), m0 = (c.maint || []).find(x => x.id === id);
  const d = m0 || { name: '', every: '', months: '', last: currentOdo() || '', lastDate: today() };
  openSheet(`${head('تذكير صيانة')}
  <form class="f">
    <label>النوع<input name="name" value="${esc(d.name)}" placeholder="زيت وفلتر" required></label>
    <div class="two"><label>كل كام كم<input type="number" name="every" value="${d.every || ''}" placeholder="5000"></label>
      <label>أو كل كام شهر<input type="number" name="months" value="${d.months || ''}" placeholder="6"></label></div>
    <div class="two"><label>آخر مرة على عداد<input type="number" name="last" value="${d.last || ''}"></label>
      <label>آخر مرة يوم<input type="date" name="lastDate" value="${d.lastDate || ''}"></label></div>
    <p class="hint">التطبيق بينبّهك قبل الميعاد بـ 500 كم أو بشهر، واللي ييجي الأول. ولما تسجّل صيانة بنفس الاسم التذكير بيتحدّث لوحده.</p>
    <button class="btn pri">احفظ</button>
    ${m0 ? '<button type="button" class="btn" data-done>اتعملت النهارده</button>' : ''}
    ${delBtn(m0, 'امسح التذكير')}
  </form>`, root => {
    bindForm(root, f => {
      const rec = { name: val(f, 'name'), every: numv(f, 'every'), months: numv(f, 'months'), last: numv(f, 'last'), lastDate: val(f, 'lastDate') };
      if (!rec.every && !rec.months) { toast('اكتب كل كام كم أو كل كام شهر'); return false }
      if (m0) Object.assign(m0, rec); else c.maint.push({ id: uid('m'), ...rec });
      c.u = Date.now(); save(); toast('اتحفظ');
    }, () => { c.maint = c.maint.filter(x => x !== m0); c.u = Date.now() });
    const dn = root.querySelector('[data-done]');
    if (dn) dn.onclick = () => { closeSheet(); setTimeout(() => svcForm(null, { name: m0.name }), 320) };
  });
}

/* ---------- odometer ---------- */
function odoForm() {
  const c = car();
  openSheet(`${head('قراءة عداد')}
  <form class="f">
    <div class="two"><label>العداد (كم)<input type="number" inputmode="numeric" name="odo" value="${currentOdo() || ''}" required></label>
      <label>التاريخ<input type="date" name="date" value="${today()}"></label></div>
    <p class="hint">القراءة بتحدّث مواعيد الصيانة بس، وملهاش دعوة بالاستهلاك أو المصاريف.</p>
    <button class="btn pri">احفظ</button>
    ${delBtn(c.odoR, 'امسح القراءة')}
  </form>`, root => bindForm(root, f => {
    c.odoR = { odo: numv(f, 'odo'), date: val(f, 'date') }; c.u = Date.now(); save(); toast('العداد اتحدّث');
  }, () => { c.odoR = null; c.u = Date.now() }));
}

/* ---------- todo ---------- */
function todoForm(id) {
  const t0 = todos.find(x => x.id === id);
  const d = t0 || { name: '', place: '', cost: '', next: false };
  const places = [...new Set(mine(todos).map(t => t.place).filter(Boolean))];
  openSheet(`${head(t0 ? 'تعديل المهمة' : 'مهمة جديدة')}
  <form class="f">
    <label>المهمة<input name="name" value="${esc(d.name)}" placeholder="عاوز تعمل إيه؟" required></label>
    <div class="two"><label>الورشة أو المكان<input name="place" list="places" value="${esc(d.place)}" placeholder="اختياري"><datalist id="places">${places.map(p => `<option value="${esc(p)}">`).join('')}</datalist></label>
      <label>التكلفة التقريبية<input type="number" name="cost" value="${d.cost || ''}" placeholder="اختياري"></label></div>
    <label class="sw">في الزيارة الجاية<input type="checkbox" name="next" ${d.next ? 'checked' : ''}></label>
    <button class="btn pri">احفظ</button>
    ${t0 && !t0.done ? '<button type="button" class="btn" data-svc>اتعملت، سجّلها كصيانة</button>' : ''}
    ${delBtn(t0, 'امسح المهمة')}
  </form>`, root => {
    bindForm(root, f => {
      const rec = { name: val(f, 'name'), place: val(f, 'place'), cost: numv(f, 'cost'), next: f.elements.next.checked, u: Date.now() };
      if (t0) Object.assign(t0, rec);
      else todos.push({ id: uid('t'), car: current, done: false, doneDate: '', ord: Date.now(), ...rec });
      save();
    }, () => { todos = todos.filter(x => x !== t0); markDel(t0.id) });
    const b = root.querySelector('[data-svc]');
    if (b) b.onclick = () => {
      t0.done = true; t0.doneDate = today(); t0.u = Date.now(); save(); closeSheet();
      setTimeout(() => svcForm(null, { name: t0.name, parts: t0.cost || '', notes: t0.place }), 320);
    };
  });
}

/* ---------- car ---------- */
function carForm(id) {
  const c0 = cars.find(x => x.id === id);
  const d = c0 || { name: '', price: '', good: 7, bad: 9 };
  openSheet(`${head(c0 ? 'تعديل العربية' : 'عربية جديدة')}
  <form class="f">
    <label>الاسم<input name="name" value="${esc(d.name)}" placeholder="مثلاً: لانسر 2015" required></label>
    <label>سعر اللتر دلوقتي (جنيه)<input type="number" step="0.01" inputmode="decimal" name="price" value="${d.price || ''}" required></label>
    <div class="two"><label>«كويس» لو أقل من<input type="number" step="0.1" name="good" value="${d.good}"></label>
      <label>«عالي» من<input type="number" step="0.1" name="bad" value="${d.bad}"></label></div>
    <p class="hint">الحدود دي باللتر لكل 100 كم، وهي اللي بتحدد ألوان الاستهلاك. كل عربية ليها طبيعتها.</p>
    <button class="btn pri">احفظ</button>
    ${delBtn(c0, 'امسح العربية وكل بياناتها')}
  </form>`, root => bindForm(root, f => {
    const rec = { name: val(f, 'name'), price: numv(f, 'price'), good: numv(f, 'good') || 7, bad: numv(f, 'bad') || 9, u: Date.now() };
    if (rec.bad <= rec.good) { toast('حد «عالي» لازم يكون أكبر من «كويس»'); return false }
    if (c0) Object.assign(c0, rec);
    else { const nid = uid('c'); cars.push({ id: nid, ...rec, order: Math.max(0, ...cars.map(c => c.order || 0)) + 1, maint: [] }); current = nid; ls('car', nid) }
    save(); toast('اتحفظت');
  }, () => {
    markDel(c0.id);
    [fills, services, todos].forEach(a => a.filter(x => x.car === c0.id).forEach(x => markDel(x.id)));
    cars = cars.filter(x => x !== c0); fills = fills.filter(x => x.car !== c0.id); services = services.filter(x => x.car !== c0.id); todos = todos.filter(x => x.car !== c0.id);
    pickCar();
  }));
}

function carPicker() {
  openSheet(`${head('اختار العربية')}
  <div class="list">${cars.map(c => `<div class="item"><button class="ic odo" data-pick="${c.id}" style="${c.id === current ? 'background:var(--acc);color:#fff' : ''}">${carLogo(c)}</button>
    <button class="body" data-pick="${c.id}" style="text-align:start"><div class="t">${esc(c.name)}</div><div class="s"><span class="num">${nf(currentOdo(c))}</span> كم</div></button>
    <button class="link" data-edit="${c.id}">تعديل</button></div>`).join('')}</div>
  <button class="btn" style="margin-top:12px" data-new>+ عربية جديدة</button>`, root => {
    root.onclick = e => {
      const p = e.target.closest('[data-pick]'), ed = e.target.closest('[data-edit]');
      if (p) { current = p.dataset.pick; ls('car', current); closeSheet(); render() }
      else if (ed) carForm(ed.dataset.edit);
      else if (e.target.closest('[data-new]')) carForm();
    };
  });
}

/* ---------- add menu ---------- */
function addMenu() {
  $('#fab').classList.add('open');
  openSheet(`${head('إضافة')}
  <div class="quick">
    <button data-q="fill"><span class="ic fuel">${ICON.fuel}</span>تفويلة</button>
    <button data-q="svc"><span class="ic svc">${ICON.svc}</span>صيانة</button>
    <button data-q="todo"><span class="ic odo">${ICON.todo}</span>مهمة</button>
    <button data-q="odo"><span class="ic odo">${ICON.odo}</span>العداد</button>
  </div>`, root => root.onclick = e => {
    const q = e.target.closest('[data-q]'); if (!q) return;
    ({ fill: fillForm, svc: svcForm, todo: todoForm, odo: odoForm })[q.dataset.q]();
    $('#fab').classList.remove('open');
  });
}

/* ---------- theme ---------- */
const ACCENTS = ['#e8871e', '#1f9d6b', '#3a7bd5', '#d64545', '#8b5cf6', '#0ea5a4'];
function applyTheme() {
  const th = localStorage.getItem('theme') || 'auto', acc = localStorage.getItem('accent') || ACCENTS[0];
  if (th === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = th;
  document.documentElement.style.setProperty('--acc', acc);
}

/* ---------- settings ---------- */
function settings() {
  const th = localStorage.getItem('theme') || 'auto', acc = localStorage.getItem('accent') || ACCENTS[0];
  const lb = meta.lastBackup ? Math.floor((Date.now() - meta.lastBackup) / DAY) : null;
  openSheet(`${head('الإعدادات')}
  <div class="set-h">المظهر</div>
  <div class="seg" id="th">${[['auto', 'زي الموبايل'], ['light', 'فاتح'], ['dark', 'داكن']].map(([k, t]) => `<button data-th="${k}" class="${th === k ? 'on' : ''}">${t}</button>`).join('')}</div>
  <div class="set-h">اللون</div>
  <div class="swatches" id="sw">${ACCENTS.map(a => `<button data-c="${a}" class="${a === acc ? 'on' : ''}" style="background:${a}" aria-label="${a}"></button>`).join('')}</div>
  <div class="set-h">العربيات</div>
  <div class="list">${cars.map(c => `<button class="item" data-edit="${c.id}"><span class="ic odo">${carLogo(c)}</span><span class="body"><span class="t">${esc(c.name)}</span></span><span class="link">تعديل</span></button>`).join('')}</div>
  <button class="btn" data-new>+ عربية جديدة</button>
  <div class="set-h">المزامنة مع GitHub</div>
  <div id="syncState"></div>
  <div class="set-h">النسخة الاحتياطية</div>
  <p class="hint" style="margin-bottom:8px">${lb == null ? 'لسه معملتش نسخة احتياطية.' : lb === 0 ? 'آخر نسخة النهارده.' : `آخر نسخة من ${lb} يوم.`}</p>
  <div class="row-btns"><button class="btn" data-backup>احفظ نسخة</button>
    <label class="btn">رجّع من نسخة<input type="file" accept=".json,application/json" hidden data-act="import"></label></div>`, root => {
    renderSyncState();
    root.onclick = e => {
      const t = e.target.closest('[data-th]'), s = e.target.closest('[data-c]'), ed = e.target.closest('[data-edit]');
      if (t) { ls('theme', t.dataset.th); applyTheme(); root.querySelectorAll('[data-th]').forEach(b => b.classList.toggle('on', b === t)) }
      else if (s) { ls('accent', s.dataset.c); applyTheme(); root.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', b === s)) }
      else if (ed) carForm(ed.dataset.edit);
      else if (e.target.closest('[data-new]')) carForm();
      else if (e.target.closest('[data-backup]')) exportBackup();
      else if (e.target.closest('[data-sync-now]')) { if (meta.sync) meta.sync.dirty = true; sync(); toast('بنزامن…') }
      else if (e.target.closest('[data-sync-off]')) { if (confirm('تفصل المزامنة؟ بياناتك هتفضل على الموبايل.')) { meta.sync = null; localStorage.removeItem(TKEY); store(); renderSyncState() } }
      else if (e.target.closest('[data-sync-on]')) syncForm();
    };
  });
}

function renderSyncState() {
  const el = document.getElementById('syncState'); if (!el) return;
  if (!syncOn()) { el.innerHTML = `<p class="hint" style="margin-bottom:8px">زامن بياناتك على ريبو خاص بيك عشان تفتحها من أي موبايل.</p><button class="btn" data-sync-on>اربط بـ GitHub</button>`; return }
  const last = meta.sync.last ? new Date(meta.sync.last).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : 'لسه';
  el.innerHTML = `<p class="hint" style="margin-bottom:8px">مربوط بـ <b class="num">${esc(meta.sync.repo)}</b> · آخر مزامنة: ${last}${syncErr ? ` · <span style="color:var(--bad)">${syncErr}</span>` : ''}${syncBusy ? ' · بنزامن…' : ''}</p>
    <div class="row-btns"><button class="btn" data-sync-now>زامن دلوقتي</button><button class="btn danger" data-sync-off>افصل</button></div>`;
}

function syncForm() {
  openSheet(`${head('المزامنة مع GitHub')}
  <ol class="small mute" style="padding-inline-start:18px;margin-top:0">
    <li>اعمل ريبو جديد على GitHub وخليه <b>Private</b>، مثلاً باسم <b class="num">petrol-data</b>.</li>
    <li>من <b class="num">Settings → Developer settings → Fine-grained tokens</b> اعمل توكن للريبو ده بس بصلاحية <b class="num">Contents: Read and write</b>.</li>
    <li>اكتب اسم الريبو والصق التوكن هنا. على أي موبايل تاني اعمل نفس الخطوة بنفس التوكن.</li>
  </ol>
  <form class="f">
    <label>الريبو<input name="repo" placeholder="username/petrol-data" dir="ltr" required></label>
    <label>التوكن<input name="tok" type="password" placeholder="github_pat_…" dir="ltr" required autocomplete="off"></label>
    <p class="hint">التوكن بيتحفظ على الموبايل ده بس، ومش بيتحط في النسخة الاحتياطية.</p>
    <button class="btn pri">اربط وزامن</button>
  </form>`, root => {
    const f = root.querySelector('form');
    f.onsubmit = async e => {
      e.preventDefault();
      ls(TKEY, val(f, 'tok'));
      meta.sync = { repo: val(f, 'repo'), sha: null, dirty: true, last: null };
      store(); closeSheet(); toast('بنزامن…');
      await sync();
      toast(syncErr || 'اتربطت واتزامنت'); render();
    };
  });
}

/* ---------- wiring ---------- */
const ACTIONS = {
  newCar: () => carForm(), sync: () => syncForm(),
  editFill: id => fillForm(id), editSvc: id => svcForm(id), newSvc: () => svcForm(),
  newRem: () => remForm(), editRem: id => remForm(id), newOdo: () => odoForm(),
  newTodo: () => todoForm(), editTodo: id => todoForm(id),
};
$('#fab').onclick = () => $('#sheet').classList.contains('on') ? closeSheet() : addMenu();
$('#carPick').onclick = () => { if (cars.length) carPicker(); else carForm() };
$('#openSettings').onclick = settings;
window.addEventListener('storage', e => { if (e.key === KEY) { load(); render() } });
window.addEventListener('online', () => queueSync(500));
document.addEventListener('visibilitychange', () => { if (!document.hidden) queueSync(500) });

applyTheme();
const firstRun = !localStorage.getItem(KEY);
load();
render();
queueSync(800);
if (firstRun) fetch('seed.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(d => {
  if (!d || localStorage.getItem(KEY)) return;
  mergeIn(d); save(); render(); toast('رجّعنا بياناتك القديمة');
}).catch(() => {});
