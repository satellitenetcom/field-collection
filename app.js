(() => {
  'use strict';
  const CFG = window.APP_CONFIG, KEY = 'fieldcol_';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const store = {
    get: (k) => { try { return localStorage.getItem(KEY + k); } catch { return null; } },
    set: (k, v) => { try { v == null ? localStorage.removeItem(KEY + k) : localStorage.setItem(KEY + k, v); } catch { /* private mode */ } },
  };
  const S = { token: store.get('token'), must: false, data: null, tab: '', q: '', chip: '', area: '', found: null, limit: 40, queue: [], team: null, loading: false, err: '' };

  const OUT = {
    paid: ['Paid', 'rupee'], promise: ['Will pay later', 'clock'], door_locked: ['Door locked', 'lock'],
    not_available: ['Not available', 'away'], not_renewing: ['Not renewing', 'stop'],
  };
  const MODES = ['UPI', 'Cash', 'Online', 'Card', 'Cheque'];
  const REASONS = ['Switched to competitor', 'Moved out of service area', 'Service quality issues', 'Price too high', 'No response / unreachable', 'Other'];
  const DEVICE = { collected: 'Device collected', not_collected: 'Device not collected', none: 'No company device' };
  const KIT = ['Router', 'ONU', 'Set-top box', 'Adapter', 'Other'];
  const ROLE = { Executive: 'Executive (field)', Office: 'Office (central renewal team)', Manager: 'Manager' };
  const MAX_PHOTOS = 4;
  const MAX_WAIT = 15; // days a follow-up may be put off; the backend checks the same limit
  const REVISIT = ['promise', 'door_locked', 'not_available']; // results that need a next date

  const ICON = {
    rupee: 'M7 4h10M7 9h10M7 4c8 0 8 9 0 9l8 7', clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    away: 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M3 20c0-4 3-6 7-6M16 15l5 5M21 15l-5 5', stop: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M6 6l12 12',
    call: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1', pin: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
    door: 'M6 21V4h12v17M3 21h18M14 12v1', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', check: 'M4 12l5 5L20 6', people: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c2 1 4 3 4 6',
    box: 'M3 12h18v7H3zM7 15.5h.01M11 15.5h.01M7 12V5M17 12V5', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4 4-6 8-6s8 2 8 6', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
    x: 'M6 6l12 12M18 6L6 18', refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  };
  ICON.calendar = 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4';
  const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

  /* --------------------------------------------------------------- format */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = (s) => { if (!s) return ''; const [y, m, d] = s.slice(0, 10).split('-').map(Number); return `${d} ${MON[m - 1]}${y === +today().slice(0, 4) ? '' : ' ' + y}`; };
  const time = (s) => { const h = +s.slice(11, 13); return `${h % 12 || 12}:${s.slice(14, 16)} ${h < 12 ? 'am' : 'pm'}`; };
  const when = (s) => (s ? `${s.slice(0, 10) === today() ? 'Today' : day(s)}, ${time(s)}` : '');
  const stamp = (t) => { const d = new Date(t); return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const today = () => (S.data ? S.data.today : ymd(new Date()));
  const gap = (s) => Math.round((Date.parse(s) - Date.parse(today())) / 864e5);
  const rs = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
  const days = (n) => `${n} day${n === 1 ? '' : 's'}`;
  const expiry = (s) => { if (!s) return ''; const n = gap(s); return n < 0 ? `<span class="late">Expired ${days(-n)} ago</span>` : n === 0 ? '<span class="late">Expires today</span>' : `Expires in ${days(n)}`; };
  const area = (l) => (l.zone === l.partner ? l.zone : [l.partner, l.zone === 'No zone' ? '' : l.zone].filter(Boolean).join(', '));
  const isExec = () => S.data.me.role === 'Executive';

  let toastTimer;
  function toast(m) { const e = sheet.open && $('.err', sheet); if (e) { e.textContent = m; return; } $('#toast').textContent = m; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 4500); }

  /* ------------------------------------------------------------------ api */
  async function api(action, payload) {
    const sent = S.token; let r;
    try {
      const res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, payload: payload || {}, token: sent }) });
      r = await res.json();
    } catch { throw Object.assign(new Error('No connection to the server. Check your internet and try again.'), { code: 'network' }); }
    if (r.ok) return r.data;
    if (r.code === 'auth' && sent === S.token) signOut();
    if (r.code === 'must_change') { S.must = true; draw(); }
    throw Object.assign(new Error(r.error || 'Something went wrong.'), { code: r.code });
  }
  function signOut() { S.at = 0; run++; S.loading = false; shots.clear(); box('readwrite', (s) => s.clear(), 'home').catch(() => {}); S.token = null; S.data = null; S.team = null; S.found = null; S.must = false; S.tab = ''; S.q = ''; S.chip = ''; S.area = ''; store.set('token', null); closeSheet(); draw(); }
  async function busy(btn, label, fn) {
    if (!btn || btn.disabled) return;
    const html = btn.innerHTML; btn.disabled = true; btn.textContent = label;
    try { await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = html; } }
  }
  let run = 0;
  /** Only the newest load counts, so an older answer never replaces newer data. */
  async function load(fresh, quiet) {
    if (!S.token) return;
    const mine = ++run; S.loading = true; S.err = ''; draw();
    try { const d = await api('home', { fresh: !!fresh }); if (mine === run) await take(d, Date.now()); }
    catch (e) { if (mine === run) { S.err = e.message; if (S.data && S.token && !quiet) toast(e.message); } }
    finally { if (mine === run) { S.loading = false; draw(); } }
  }
  async function take(d, at) {
    S.data = d; S.at = at; if (!S.tab) S.tab = tabs()[0][0];
    box('readwrite', (s) => s.put({ id: 'home', token: S.token, at, data: d }), 'home').catch(() => {});
    await readQueue();
  }
  /** Shows the list this phone had last time, for at most a day, while the new one is on its way. */
  async function recall() {
    try {
      const r = await box('readonly', (s) => s.get('home'), 'home');
      if (!r || r.token !== S.token || Date.now() - r.at > 864e5 || S.data) return;
      r.data.today = ymd(new Date()); S.data = r.data; S.at = r.at; S.tab = tabs()[0][0]; await readQueue(); draw();
    } catch { /* nothing kept: wait for the server */ }
  }

  /* -------------- visits waiting on this phone (kept when signal is lost) */
  const db = new Promise((ok) => {
    try {
      const r = indexedDB.open('field_collection', 2);
      r.onupgradeneeded = () => ['visits', 'home'].forEach((n) => { if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); });
      r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); }; r.onerror = () => ok(null);
    } catch { ok(null); }
  });
  async function box(mode, fn, name = 'visits') {
    const d = await db; if (!d) throw new Error('This phone cannot store visits.');
    return new Promise((ok, no) => { const t = d.transaction(name, mode), r = fn(t.objectStore(name)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
  }
  async function readQueue() {
    try { S.queue = (await box('readonly', (s) => s.getAll())).filter((v) => S.data && v.user === S.data.me.username); } catch { S.queue = []; }
  }
  let sending = false, sendAgain = false;
  async function sendQueue(retry) {
    if (sending) { sendAgain = true; return; }
    if (!S.token || !S.data || !isExec()) return;
    sending = true; let sent = 0;
    try {
      await readQueue();
      for (const v of S.queue) {
        if (v.error && !retry) continue;
        try { await api('visit', v.payload); await box('readwrite', (s) => s.delete(v.id)); sent++; }
        catch (e) {
          if (['network', 'auth', 'busy', 'server', 'must_change'].includes(e.code)) break;
          await box('readwrite', (s) => s.put({ ...v, error: e.message })); toast('A visit was not accepted. See My visits.');
        }
      }
    } catch { /* the phone's storage failed; the visits stay where they are */ }
    finally { sending = false; await readQueue(); }
    if (sendAgain) { sendAgain = false; setTimeout(sendQueue, 0); }
    if (sent) { toast(sent === 1 ? 'Visit sent to the office.' : `${sent} visits sent to the office.`); load(false, true); } else draw();
  }

  /* ---------------------------------------------------------------- views */
  const tabs = () => {
    const r = S.data.me.role;
    if (r === 'Executive') return [['visit', 'To visit', 'door'], ['follow', 'Follow-up', 'calendar'], ['mine', 'My visits', 'list']];
    const t = [['verify', 'To check', 'check'], ['visits', 'Visits', 'list'], ['customers', 'Customers', 'people'], ['devices', 'Devices', 'box']];
    return r === 'Manager' ? [...t, ['team', 'Team', 'user']] : t;
  };

  function draw() {
    const app = $('#app');
    if (!CFG.API_URL) { app.innerHTML = '<div class="empty"><h2>Not connected yet</h2><p>Paste the Apps Script web app URL into config.js.</p></div>'; return; }
    if (!S.token) { app.innerHTML = gate(false); return; }
    if (S.must) { app.innerHTML = gate(true); return; }
    if (!S.data) { app.innerHTML = S.err ? `<div class="empty"><h2>Could not load</h2><p>${esc(S.err)}</p><button class="btn main" data-do="reload">Try again</button><button class="btn" data-do="signout">Sign out</button></div>` : '<div class="empty"><p role="status">Loading customers…</p></div>'; return; }
    const cur = tabs().find((t) => t[0] === S.tab) || tabs()[0], chipX = $('.chips')?.scrollLeft || 0, typingIn = document.activeElement?.id === 'q' ? $('#q').selectionStart : null;
    const badge = (id) => { const n = id === 'verify' ? queueToCheck().length : id === 'mine' ? S.queue.length + sentBack().length : 0; return n ? `<b>${n}</b>` : ''; };
    app.innerHTML = `<main class="page"><header class="bar"><h1>${cur[1]}</h1>
      <button class="icon-btn" data-do="reload" aria-label="Refresh"${S.loading ? ' disabled' : ''}>${icon('refresh')}</button>
      <button class="icon-btn" data-do="account" aria-label="Account">${icon('user')}</button></header>
      <p class="fresh" role="status">${S.loading ? 'Updating…' : S.at ? `${S.err ? 'Could not update. Showing the list from' : 'Updated'} ${when(stamp(S.at))}` : ''}</p>${VIEW[cur[0]]()}</main>
      <nav class="nav">${tabs().map(([id, name, ic]) => `<button data-tab="${id}"${id === cur[0] ? ' aria-current="page"' : ''}>${icon(ic)}${badge(id)}<span>${name}</span></button>`).join('')}</nav>`;
    if ($('.chips')) $('.chips').scrollLeft = chipX;
    if (typingIn != null && $('#q')) { $('#q').focus(); $('#q').setSelectionRange(typingIn, typingIn); }
  }

  const gate = (change) => `<div class="gate"><div class="gate-top"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M19 50V16h26v34" fill="#fff" stroke="#10233f" stroke-width="4" stroke-linejoin="round"/><path d="M12 50h40" stroke="#10233f" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="34" r="3" fill="#10233f"/></svg>
    <h1>${change ? 'Choose your own password' : 'Field Collection'}</h1><p>${change ? 'The one you were given works only once.' : esc(CFG.COMPANY)}</p></div>
    <form class="stack" data-form="${change ? 'password' : 'login'}">
    ${change ? '<label class="field"><span>New password</span><input name="password" type="password" autocomplete="new-password" minlength="8" required><small>At least 8 characters</small></label>'
      : '<label class="field"><span>Username</span><input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></label><label class="field"><span>Password</span><input name="password" type="password" autocomplete="current-password" required></label>'}
    <p class="err" role="alert"></p><button class="btn main wide">${change ? 'Save password' : 'Sign in'}</button></form></div>`;

  const empty = (h, p) => `<div class="empty"><h2>${h}</h2><p>${p}</p></div>`;
  const chips = (list) => `<div class="chips">${list.map(([id, name, n]) => `<button data-chip="${id}" aria-pressed="${id === S.chip}">${esc(name)}${n == null ? '' : ` <span class="num">${n}</span>`}</button>`).join('')}</div>`;
  const search = (ph) => `<input type="search" id="q" value="${esc(S.q)}" placeholder="${ph}" aria-label="${ph}" autocapitalize="none">`;
  const areaPick = (leads) => {
    const all = [...new Set(leads.map(area))].sort(); if (all.length < 2) return '';
    return `<select id="area" aria-label="Area"><option value="">All areas</option>${all.map((a) => `<option${a === S.area ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>`;
  };
  const hit = (o) => { const q = S.q.trim().toLowerCase(); return !q || [o.userId, o.name, o.phone, o.address, o.partner, o.by].join(' ').toLowerCase().includes(q); };
  const paged = (rows, fn, none) => (rows.length ? `<ul class="list">${rows.slice(0, S.limit).map(fn).join('')}</ul>${rows.length > S.limit ? `<button class="btn more" data-do="more">Show more (${rows.length - S.limit} left)</button>` : ''}` : none);

  const waiting = (l) => l.last && l.last.review === 'pending';
  const queued = (l) => S.queue.some((v) => v.payload.leadId === l.id);
  const dueDate = (l) => (l.last && l.last.next) || l.followUp;
  const isDue = (l) => !!dueDate(l) && dueDate(l) <= today();
  /** The date the last visit set, unless the office sent that visit back. */
  const nextVisit = (l) => (l.last && l.last.review !== 'returned' && l.last.next) || '';
  /** Waits in Follow-up until its date, then comes back to To visit. */
  const parked = (l) => nextVisit(l) > today();
  const callBack = (l) => !!nextVisit(l) && !parked(l);
  const queueToCheck = () => (isExec() ? [] : S.data.visits.filter((v) => v.review === 'pending').reverse());
  /** A sent-back visit needs action until a newer visit is recorded for the same lead. */
  const sentBack = () => (isExec() ? S.data.visits.filter((v, i, a) => v.review === 'returned' && !a.slice(0, i).some((x) => x.leadId === v.leadId) && !S.queue.some((q) => q.payload.leadId === v.leadId)) : []);

  const VIEW = {
    visit() {
      const all = S.data.leads.filter((l) => !queued(l) && !parked(l) && (l.devicePending || !waiting(l)));
      const sets = {
        '': all, due: all.filter((l) => callBack(l) || (isDue(l) && !l.devicePending)), fresh: all.filter((l) => !l.visits),
        again: all.filter((l) => l.visits && !l.devicePending), device: all.filter((l) => l.devicePending),
      };
      if (!sets[S.chip]) S.chip = '';
      const back = (l) => l.last && l.last.review === 'returned';
      const rank = (l) => (back(l) ? 0 : callBack(l) ? 1 : l.assigned ? 2 : isDue(l) && l.last ? 3 : 4);
      const rows = sets[S.chip].filter((l) => hit(l) && (!S.area || area(l) === S.area)).sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? nextVisit(a).localeCompare(nextVisit(b)) : 0) || (a.expiry < b.expiry ? 1 : -1));
      return `<div class="tools">${search('Search User ID, phone or address')}
        ${chips([['', 'All', all.length], ['due', 'Due today', sets.due.length], ['fresh', 'Not visited', sets.fresh.length], ['again', 'Visit again', sets.again.length], ['device', 'Device pickup', sets.device.length]])}${areaPick(all)}</div>
        ${paged(rows, leadRow, S.q ? empty('No match in your list', 'Only expired customers in your areas are listed. Check the spelling, or ask the office.') : empty('Nothing to visit here', 'Customers in your areas appear here the day after they expire.'))}`;
    },
    follow() {
      const all = S.data.leads.filter((l) => parked(l) && !queued(l)), soon = (n) => all.filter((l) => gap(nextVisit(l)) <= n);
      const sets = { '': all, tomorrow: soon(1), week: soon(7) };
      if (!sets[S.chip]) S.chip = '';
      const rows = sets[S.chip].filter((l) => hit(l) && (!S.area || area(l) === S.area)).sort((a, b) => nextVisit(a).localeCompare(nextVisit(b)) || (a.expiry < b.expiry ? 1 : -1));
      return `<div class="tools">${search('Search User ID, phone or address')}
        ${chips([['', 'All', all.length], ['tomorrow', 'Tomorrow', sets.tomorrow.length], ['week', 'Next 7 days', sets.week.length]])}${areaPick(all)}</div>
        ${paged(rows, leadRow, S.q ? empty('No match in Follow-up', 'Look in To visit, or check the spelling.') : empty('No follow-ups waiting', 'After a visit, customers with a later date wait here. On that date they move back to To visit.'))}`;
    },
    mine() {
      const v = S.data.visits, t = v.filter((x) => x.at.slice(0, 10) === today());
      const cash = t.filter((x) => x.outcome === 'paid' && x.mode === 'Cash' && x.review !== 'returned').reduce((s, x) => s + x.amount, 0);
      const paid = t.filter((x) => x.outcome === 'paid' && x.review !== 'returned').reduce((s, x) => s + x.amount, 0);
      return `<dl class="today"><div><dt>Visits today</dt><dd class="num">${t.length + S.queue.length}</dd></div><div><dt>Collected today</dt><dd class="num">${rs(paid)}</dd></div><div><dt>Of this, cash</dt><dd class="num">${rs(cash)}</dd></div></dl>
        ${S.queue.length ? `<ul class="list">${S.queue.map(queueRow).join('')}</ul><button class="btn more" data-do="send">Send now</button>` : ''}
        ${paged(v, visitRow, S.queue.length ? '' : empty('No visits yet', 'Visits you record appear here, with the office’s answer.'))}`;
    },
    verify() { return paged(queueToCheck(), visitRow, empty('Everything is checked', 'New payments and disconnections from the field appear here.')); },
    visits() {
      const all = S.data.visits, people = [...new Set(all.map((v) => v.by))].sort(), n = (o) => all.filter((v) => v.outcome === o).length;
      if (S.chip && !OUT[S.chip] && S.chip !== 'today') S.chip = '';
      const rows = all.filter((v) => (!S.chip || v.outcome === S.chip || (S.chip === 'today' && v.at.slice(0, 10) === today())) && (!S.area || v.by === S.area) && hit(v));
      return `<div class="tools">${search('Search User ID, phone or executive')}${chips([['', 'All', all.length], ['today', 'Today', all.filter((v) => v.at.slice(0, 10) === today()).length], ...Object.keys(OUT).map((o) => [o, OUT[o][0], n(o)])])}
        ${people.length > 1 ? `<select id="area" aria-label="Executive"><option value="">All executives</option>${people.map((p) => `<option${p === S.area ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}</div>
        ${paged(rows, visitRow, empty('No visits here', 'Visits show up as soon as an executive records them.'))}`;
    },
    customers() {
      const all = S.data.leads, no = all.filter((l) => !l.address);
      if (S.chip !== 'noaddr') S.chip = '';
      const rows = (S.chip ? no : all).filter((l) => hit(l) && (!S.area || area(l) === S.area)).sort((a, b) => (a.expiry < b.expiry ? 1 : -1));
      return `<div class="tools">${search('Search User ID, name or phone')}${chips([['', 'All to visit', all.length], ['noaddr', 'No address', no.length]])}${areaPick(all)}</div>
        ${paged(rows, customerRow, S.q ? empty('No match', 'Search every lead to find customers who are not due yet.') : empty('No customers here', 'Leads appear 3 days before they expire.'))}
        ${S.q.trim().length >= 4 && !S.found ? '<button class="btn more" data-do="find">Search all leads</button>' : ''}${foundList()}`;
    },
    devices() {
      const pend = S.data.leads.filter((l) => l.devicePending), got = S.data.visits.filter((v) => v.device === 'collected');
      if (S.chip !== 'got') S.chip = '';
      return `<div class="tools">${chips([['', 'Still with customer', pend.length], ['got', 'Collected', got.length]])}</div>
        ${S.chip ? paged(got, visitRow, empty('No devices collected yet', 'Routers and ONUs picked up by the field team appear here.')) : paged(pend, customerRow, empty('No devices pending', 'If a customer leaves and keeps our device, it is listed here until it is collected.'))}`;
    },
    team() {
      if (!S.team) { if (!S.teamErr) loadTeam(); return S.teamErr ? empty('Could not load the team', esc(S.teamErr)) : '<div class="empty"><p role="status">Loading team…</p></div>'; }
      const t = today(), of = (n) => S.data.visits.filter((v) => v.by === n && v.at.slice(0, 10) === t);
      return `<div class="tools"><button class="btn main wide" data-do="user">Add a person</button></div><ul class="list">${S.team.users.map((u) => `<li><div class="row between"><div class="grow"><p class="who">${esc(u.name)}</p><p class="soft">${esc(u.username)}, ${esc(u.role)}${u.active ? '' : ', <span class="late">switched off</span>'}</p></div>
        <button class="btn" data-do="user" data-id="${esc(u.username)}">Edit</button></div>${u.role === 'Executive' ? `<p>${esc(u.areas.join(', '))}</p><p class="soft">Today: ${of(u.name).length} visits, ${rs(of(u.name).filter((v) => v.outcome === 'paid' && v.review !== 'returned').reduce((s, v) => s + v.amount, 0))} collected</p>` : ''}</li>`).join('')}</ul>`;
    },
  };
  async function loadTeam() { try { S.team = await api('team'); S.teamErr = ''; } catch (e) { S.teamErr = e.message; } if (S.tab === 'team') draw(); }
  const foundList = () => (S.found ? (S.found.length ? `<p class="tools strong">From all leads</p><ul class="list">${S.found.map(customerRow).join('')}</ul>` : empty('Not found', 'No lead matches this User ID or phone.')) : '');

  const lastLine = (l) => {
    if (!l.last) return '';
    const v = l.last;
    if (v.review === 'returned') return `<p class="note bad">Office sent this back: ${esc(v.note)}</p>`;
    const late = callBack(l) ? -gap(v.next) : -1, due = late > 0 ? `<span class="tag bad">Follow-up ${days(late)} late</span> ` : late === 0 ? '<span class="tag bad">Follow-up today</span> ' : '';
    return `<p class="soft">${due}${v.outcome === 'promise' ? `<span class="tag wait">Will pay ${esc(day(v.next))}</span>` : `<span class="tag">${OUT[v.outcome]?.[0] || ''}</span>${v.next ? ` <span class="tag wait">Visit again ${esc(day(v.next))}</span>` : ''}`} ${esc(v.by)}, ${esc(when(v.at))}${v.remark ? `<br>${esc(v.remark)}` : ''}</p>`;
  };
  const leadTop = (l) => `<div class="row between"><div class="grow"><p class="who">${esc(l.name || l.userId)}</p>${l.name ? `<p class="soft">${esc(l.userId)}</p>` : ''}</div><div class="num who">${l.amount ? rs(l.amount) : ''}</div></div>
    <p>${l.address ? esc(l.address) + '<br>' : ''}<span class="soft">${esc(area(l))}${l.address ? '' : ', no address yet'}</span></p>
    <p>${l.status === 'renewed' ? '<span class="tag ok">Already renewed</span>' : expiry(l.expiry)} <span class="soft">${esc(l.plan)}</span></p>${l.devicePending ? '<p class="note">Our device is still with this customer</p>' : ''}`;
  const callBtn = (p) => (/\d{8}/.test(p) && p !== '9999999999' ? `<a class="btn sq" href="tel:${esc(p.replace(/[^\d+]/g, ''))}" aria-label="Call ${esc(p)}">${icon('call')}</a>` : '');
  const mapBtn = (l) => (l.address ? `<a class="btn sq" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.address)}" aria-label="Open map">${icon('pin')}</a>` : '');
  const leadRow = (l) => `<li>${l.assigned ? '<p><span class="tag mine">Assigned to you</span></p>' : ''}${leadTop(l)}${lastLine(l)}<div class="acts">${callBtn(l.phone)}${callBtn(l.altPhone)}${mapBtn(l)}<button class="btn main" data-do="record" data-id="${esc(l.id)}">Record visit</button></div></li>`;
  const customerRow = (l) => `<li>${leadTop(l)}${lastLine(l)}<p class="soft">${esc(l.phone)}${l.altPhone ? ', ' + esc(l.altPhone) : ''}. Caller: ${esc(l.caller || 'none')}</p><div class="acts">${callBtn(l.phone)}<button class="btn" data-do="customer" data-id="${esc(l.id)}">${l.address ? 'Edit name and address' : 'Add name and address'}</button></div></li>`;
  const REVIEW = { pending: ['wait', 'Office to check'], approved: ['ok', 'Confirmed'], returned: ['bad', 'Sent back'] };
  const visitRow = (v) => `<li><div class="row between"><p class="who grow">${esc(v.name || v.userId)}</p>${v.outcome === 'paid' ? `<p class="who num">${rs(v.amount)}</p>` : ''}</div>
    <p><span class="strong">${OUT[v.outcome]?.[0] || ''}</span>${v.outcome === 'paid' ? ' by ' + esc(v.mode) : ''}${v.reason ? ', ' + esc(v.reason) : ''}${v.next ? ', ' + esc(day(v.next)) : ''} ${REVIEW[v.review] ? `<span class="tag ${REVIEW[v.review][0]}">${REVIEW[v.review][1]}</span>` : ''}</p>
    ${v.device && v.device !== 'none' ? `<p>${DEVICE[v.device]}${v.deviceType ? ': ' + esc(v.deviceType) : ''}${v.serial ? ', ' + esc(v.serial) : ''}</p>` : ''}
    ${v.review === 'returned' ? `<p class="note bad">${esc(v.note)}</p>` : ''}
    <div class="row between"><p class="soft small grow">${isExec() ? '' : esc(v.by) + ', '}${esc(when(v.at))}<br>${esc(v.userId)}, ${esc(area(v))}</p><button class="btn${v.review === 'pending' && !isExec() ? ' main' : ''}" data-do="open" data-id="${esc(v.id)}">${v.review === 'pending' && !isExec() ? 'Check' : v.photos ? 'See photo' : 'Open'}</button></div></li>`;
  const queueRow = (v) => `<li><div class="row between"><p class="who grow">${esc(v.title)}</p><span class="tag wait">On this phone</span></div><p>${OUT[v.payload.outcome][0]}${v.payload.outcome === 'paid' ? ', ' + rs(v.payload.amount) : ''}</p>
    ${v.error ? `<p class="note bad">Not accepted: ${esc(v.error)}</p><div class="acts"><button class="btn danger" data-do="discard" data-id="${esc(v.id)}">Delete from phone</button></div>` : '<p class="soft">Not sent yet. Keep the app open until this is gone.</p>'}</li>`;

  /* --------------------------------------------------------------- sheets */
  const shots = new Map();
  const sheet = $('#sheet');
  let form = null;
  function openSheet(title, body) {
    sheet.innerHTML = `<div class="sheet-head"><h2>${title}</h2><button class="icon-btn" data-do="close" aria-label="Close">${icon('x')}</button></div>${body}`;
    if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }
  function closeSheet() { if (sheet.open) sheet.close(); }
  sheet.addEventListener('close', () => { sheet.innerHTML = ''; form = null; });
  sheet.addEventListener('cancel', (e) => { if (form && (form.photos.length || form.dirty) && !confirm('Leave this visit without saving it?')) e.preventDefault(); });

  const lead = (id) => [...S.data.leads, ...(S.found || [])].find((l) => l.id === id);
  const radios = (name, list, cls = '') => `<div class="pick ${cls}">${list.map(([v, t, ic]) => `<label><input type="radio" name="${name}" value="${esc(v)}"><span>${ic ? icon(ic) : ''}${esc(t)}</span></label>`).join('')}</div>`;

  function openVisit(id) {
    const l = lead(id); if (!l) return;
    form = { lead: l, id: newId(), photos: [], location: null, dirty: false };
    openSheet(esc(l.name || l.userId), `<form class="sheet-body" data-form="visit" novalidate>
      <p class="soft">${esc(l.userId)}, ${esc(area(l))}<br><span id="gps">Finding your location…</span></p>
      <fieldset class="field"><legend>What happened?</legend>${radios('outcome', Object.entries(OUT).map(([k, v]) => [k, ...v]), 'tiles')}</fieldset>
      <div class="stack" id="more"></div><p class="err" role="alert"></p><button class="btn main wide" id="save" hidden>Save visit</button></form>`);
    locate(form);
  }
  function locate(f) {
    const say = (t) => { if (form === f && $('#gps')) $('#gps').textContent = t; };
    if (!navigator.geolocation) return say('Location is not available on this phone.');
    navigator.geolocation.getCurrentPosition(
      (p) => { f.location = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }; say(`Location added (within ${Math.round(p.coords.accuracy)} m)`); },
      () => say('No location. Turn on location for this app so the office can see where you were.'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 });
  }
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));

  const noteField = (t, need) => `<label class="field"><span>${t}</span><textarea name="remark" maxlength="500"></textarea>${need ? `<small>${need}</small>` : ''}</label>`;
  function photoField(outcome) {
    const gallery = outcome === 'paid', what = { paid: 'Payment screenshot or receipt', door_locked: 'Photo of the locked door', not_available: 'Photo of the door or building', not_renewing: 'Photo of the device', promise: 'Photo (optional)' }[outcome];
    return `<fieldset class="field"><legend>${what}</legend><div class="shots" id="shots"></div><div class="row" id="add">
      <label class="btn file">${icon('camera')}Take photo<input type="file" accept="image/*" capture="environment" data-photo></label>
      ${gallery ? `<label class="btn file">${icon('image')}From gallery<input type="file" accept="image/*" multiple data-photo></label>` : ''}</div><small id="photo-help"></small></fieldset>`;
  }
  /** First and last date allowed. A customer may pay later today, but a second visit is tomorrow at the earliest. */
  function nextRange(o) { const at = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); }; return [at(o === 'promise' ? 0 : 1), at(MAX_WAIT)]; }
  function drawFields() {
    const f = $('[data-form=visit]'), o = f.outcome.value, l = form.lead;
    const dateField = (t) => `<label class="field"><span>${t}</span><input name="next" type="date" min="${nextRange(o)[0]}" max="${nextRange(o)[1]}"><small>Up to ${MAX_WAIT} days from today. The customer waits in Follow-up until then.</small></label>`;
    $('#more').innerHTML = {
      paid: () => `<label class="field"><span>Amount collected (₹)</span><input name="amount" inputmode="decimal" autocomplete="off" value="${l.amount || ''}"></label>
        <fieldset class="field"><legend>Paid by</legend>${radios('mode', MODES.map((m) => [m, m]))}</fieldset>
        <label class="field"><span>Payment reference (optional)</span><input name="ref" autocomplete="off" maxlength="60"><small>UPI or cheque number</small></label>${photoField(o)}${noteField('Note (optional)')}`,
      promise: () => `${dateField('When will they pay?')}${noteField('What did the customer say? (optional)')}${photoField(o)}`,
      door_locked: () => `${photoField(o)}${dateField('Visit again on')}${noteField('Note (optional)')}`,
      not_available: () => `${photoField(o)}${dateField('Visit again on')}${noteField('Who did you speak to? (optional)')}`,
      not_renewing: () => `<label class="field"><span>Reason</span><select name="reason"><option value="">Choose a reason</option>${REASONS.map((r) => `<option>${esc(r)}</option>`).join('')}</select></label>
        <fieldset class="field"><legend>Our router or device</legend>${radios('device', Object.entries(DEVICE))}</fieldset><div class="stack" id="device"></div>${noteField('Note', 'Needed if the device was not collected or the reason is Other')}`,
    }[o]();
    $('#save').hidden = false; $('.err', f).textContent = ''; drawShots(); photoHelp();
  }
  function drawDevice() {
    $('#device').innerHTML = $('[data-form=visit]').device.value === 'collected'
      ? `<fieldset class="field"><legend>What did you collect?</legend><div class="pick">${KIT.map((k) => `<label><input type="checkbox" name="kit" value="${k}"><span>${k}</span></label>`).join('')}</div></fieldset>
        <label class="field"><span>Serial or MAC number (optional)</span><input name="serial" autocomplete="off" autocapitalize="characters" maxlength="80"></label>${photoField('not_renewing')}` : '';
    drawShots(); photoHelp();
  }
  const photoNeeded = (f) => { const o = f.outcome.value; return o === 'door_locked' || o === 'not_available' || (o === 'paid' && !!f.mode.value && f.mode.value !== 'Cash') || (o === 'not_renewing' && f.device.value === 'collected'); };
  function photoHelp() { const h = $('#photo-help'), f = $('[data-form=visit]'); if (h) h.textContent = photoNeeded(f) ? 'Needed. The date, time and User ID are printed on it.' : f.outcome.value === 'paid' ? 'Needed for every payment except cash.' : ''; }
  function drawShots() {
    if (!$('#shots')) return;
    $('#shots').innerHTML = form.photos.map((p, i) => `<figure><img src="data:image/jpeg;base64,${p}" alt="Photo ${i + 1}"><button type="button" data-do="unshot" data-id="${i}" aria-label="Remove photo ${i + 1}">${icon('x')}</button></figure>`).join('');
    $('#add').hidden = form.photos.length >= MAX_PHOTOS;
  }

  /** Shrinks the photo and prints date, time, User ID and executive on a strip below it. */
  async function shrink(file, f) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(320, Math.round(img.naturalWidth * k)), h = Math.round(img.naturalHeight * (w / img.naturalWidth));
      const fs = Math.max(15, Math.round(w / 34)), strip = Math.round(fs * 3.3), c = document.createElement('canvas'); c.width = w; c.height = h + strip;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      x.fillStyle = '#10233f'; x.fillRect(0, h, w, strip); x.fillStyle = '#fff'; x.textBaseline = 'middle';
      const d = new Date(), s = `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      x.font = `600 ${fs}px "Anek Latin", sans-serif`; x.fillText(`Added ${day(s)} ${d.getFullYear()}, ${time(s)}`, fs, h + fs * 1.1, w - fs * 2);
      x.fillText(`${f.lead.userId}, ${S.data.me.name}`, fs, h + fs * 2.4, w - fs * 2);
      return c.toDataURL('image/jpeg', 0.72).split(',')[1];
    } finally { URL.revokeObjectURL(url); }
  }

  async function saveVisit(f, btn) {
    const o = f.outcome.value, val = (n) => (f[n] && f[n].value ? f[n].value.trim() : ''), bad = (m) => { $('.err', f).textContent = m; $('.err', f).scrollIntoView({ block: 'center' }); };
    const p = { id: form.id, leadId: form.lead.id, outcome: o, remark: val('remark'), next: val('next'), location: form.location, recordedAt: new Date().toISOString(), photos: [] };
    if (o === 'paid') {
      p.amount = Number(val('amount').replace(/,/g, '')); p.mode = val('mode'); p.ref = val('ref');
      if (!(p.amount > 0)) return bad('Enter the amount collected.');
      if (!p.mode) return bad('Choose how the customer paid.');
    }
    if (REVISIT.includes(o)) {
      const [from, to] = nextRange(o); p.dateRule = MAX_WAIT;
      if (!p.next) return bad(o === 'promise' ? 'Choose the date the customer will pay.' : 'Choose the date to visit again.');
      if (p.next < from) return bad(o === 'promise' ? 'That date has passed. Choose today or later.' : 'Choose tomorrow or a later date.');
      if (p.next > to) return bad(`Choose a date up to ${day(to)}. Follow-ups can wait ${MAX_WAIT} days at most.`);
    }
    if (o === 'not_renewing') {
      p.reason = val('reason'); p.device = val('device'); p.serial = val('serial'); p.deviceType = [...f.querySelectorAll('[name=kit]:checked')].map((k) => k.value).join(', ');
      if (!p.reason) return bad('Choose the reason.');
      if (!p.device) return bad('Say what happened with the device.');
      if (p.device === 'collected' && !p.deviceType) return bad('Choose which device you collected.');
      if (!p.remark && (p.reason === 'Other' || p.device === 'not_collected')) return bad(p.device === 'not_collected' ? 'Write why the device was not collected.' : 'Write the reason in the note.');
    }
    if (photoNeeded(f) && !form.photos.length) return bad('Add a photo before saving.');
    if ($('#shots')) p.photos = form.photos;
    await busy(btn, 'Saving…', async () => {
      const item = { id: p.id, user: S.data.me.username, title: form.lead.name || form.lead.userId, payload: p };
      let kept = false;
      try { await box('readwrite', (s) => s.put(item)); kept = true; } catch { /* no storage: only a live save is possible */ }
      // Safe on the phone: let the executive move on, and send it in the background.
      if (kept) { await readQueue(); form = null; closeSheet(); draw(); toast(navigator.onLine ? 'Visit saved. Sending it now…' : 'Visit saved on this phone. It will be sent when there is signal.'); sendQueue(); return; }
      try { await api('visit', p); form = null; closeSheet(); toast('Visit saved.'); load(); } catch (e) { bad(e.message); }
    });
  }

  function openRecord(id) {
    const v = S.data.visits.find((x) => x.id === id), check = v.review === 'pending' && !isExec(), fact = (k, t) => (t ? `<dt>${k}</dt><dd>${t}</dd>` : '');
    openSheet(esc(v.name || v.userId), `<div class="sheet-body"><dl class="facts">
      ${fact('Result', OUT[v.outcome]?.[0])}${v.outcome === 'paid' ? fact('Collected', `${rs(v.amount)} by ${esc(v.mode)}`) + fact('Plan price', v.planAmount ? rs(v.planAmount) : 'Not in the sheet') + fact('Reference', esc(v.ref)) : ''}
      ${fact('Reason', esc(v.reason))}${fact('Device', v.device && [DEVICE[v.device], v.deviceType, v.serial].filter(Boolean).map(esc).join(', '))}${fact('Next date', esc(day(v.next)))}${fact('Note', esc(v.remark))}
      ${fact('User ID', esc(v.userId))}${fact('Phone', esc(v.phone))}${fact('Area', esc(area(v)))}${fact('Plan', esc(v.plan))}${fact('Expiry', esc(day(v.expiry)))}
      ${fact('Executive', esc(v.by))}${fact('Received', esc(when(v.at)))}${v.recordedAt && v.recordedAt.slice(0, 16) < v.at.slice(0, 16) ? fact('Recorded', esc(when(v.recordedAt)) + ' (sent later)') : ''}
      ${fact('Location', v.location ? `<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.location)}">Open on map</a> (within ${esc(v.accuracy)} m)` : 'Not shared by the phone')}
      ${v.reviewedBy ? fact(v.review === 'approved' ? 'Confirmed by' : 'Sent back by', `${esc(v.reviewedBy)}, ${esc(when(v.reviewedAt))}${v.note ? '<br>' + esc(v.note) : ''}`) : ''}</dl>
      <div class="proof" id="proof">${v.photos ? '<p class="soft" role="status">Loading photo…</p>' : '<p class="soft">No photo was added.</p>'}</div>
      ${check ? `<form class="stack" data-form="review" data-id="${esc(v.id)}"><p>${v.outcome === 'paid' ? 'Confirming marks this lead <b>renewed</b> in the sheet.' : 'Confirming marks this lead <b>churn</b> in the sheet.'}</p>
        <label class="field"><span>Note</span><textarea name="note" maxlength="300"></textarea><small>Needed if you send it back</small></label><p class="err" role="alert"></p>
        <button class="btn main wide" value="ok">${v.outcome === 'paid' ? 'Confirm payment' : 'Confirm not renewing'}</button><button class="btn wide danger" value="back">Send back to ${esc(v.by)}</button></form>` : ''}</div>`);
    if (v.photos) loadPhotos(v);
  }
  async function loadPhotos(v) {
    const spot = $('#proof');
    spot.innerHTML = [...Array(v.photos)].map(() => '<div><p class="soft" role="status">Loading photo…</p></div>').join('');
    [...spot.children].forEach(async (cell, i) => {
      try { cell.innerHTML = `<img alt="Visit photo ${i + 1}" src="data:image/jpeg;base64,${esc((await photo(v.id, i)).jpeg)}">`; }
      catch (e) { cell.innerHTML = `<p class="note bad">Photo ${i + 1} did not load. ${esc(e.message)}</p>`; }
    });
  }
  /** Keeps the last 30 photos in memory while the app is open. */
  function photo(id, i) {
    const k = `${id}_${i}`;
    if (!shots.has(k)) { const p = api('photo', { visitId: id, index: i }); shots.set(k, p); p.catch(() => shots.delete(k)); if (shots.size > 30) shots.delete(shots.keys().next().value); }
    return shots.get(k);
  }

  function openCustomer(id) {
    const l = lead(id);
    openSheet(esc(l.userId), `<form class="sheet-body" data-form="customer" data-id="${esc(id)}"><p class="soft">${esc(l.phone)}, ${esc(area(l))}</p>
      <label class="field"><span>Customer name</span><input name="name" maxlength="80" value="${esc(l.name)}" autocomplete="off"></label>
      <label class="field"><span>Address</span><textarea name="address" maxlength="400">${esc(l.address)}</textarea><small>Flat, building, road and a landmark</small></label>
      <label class="field"><span>Second phone (optional)</span><input name="altPhone" type="tel" value="${esc(l.altPhone)}" autocomplete="off"></label>
      <p class="err" role="alert"></p><button class="btn main wide">Save customer</button></form>`);
  }

  function openUser(username) {
    const u = username ? S.team.users.find((x) => x.username === username) : { username: '', name: '', role: 'Executive', areas: [], active: true };
    const on = (a) => (u.areas.includes(a) ? ' checked' : '');
    openSheet(username ? esc(u.name) : 'Add a person', `<form class="sheet-body" data-form="user" data-new="${username ? '' : '1'}">
      <label class="field"><span>Full name</span><input name="name" value="${esc(u.name)}" required maxlength="60" autocomplete="off"></label>
      <label class="field"><span>Username</span><input name="username" value="${esc(u.username)}" required autocapitalize="none" autocomplete="off"${username ? ' readonly' : ''}></label>
      <label class="field"><span>Role</span><select name="role">${Object.entries(ROLE).map(([k, t]) => `<option value="${k}"${k === u.role ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <fieldset class="field areas" id="areas"${u.role === 'Executive' ? '' : ' hidden'}><legend>Areas</legend>${S.team.areas.map((z) => `<details${u.areas.some((a) => a === z.zone || a.startsWith(z.zone + ' > ')) ? ' open' : ''}><summary>${esc(z.zone)}</summary><div class="pick">
        ${[[z.zone, 'Whole zone'], ...z.partners.map((p) => [`${z.zone} > ${p}`, p])].map(([v, t]) => `<label><input type="checkbox" name="area" value="${esc(v)}"${on(v)}><span>${esc(t)}</span></label>`).join('')}</div></details>`).join('')}</fieldset>
      ${username ? `<fieldset class="field"><legend>Sign-in</legend><div class="pick"><label><input type="radio" name="active" value="1"${u.active ? ' checked' : ''}><span>Allowed</span></label><label><input type="radio" name="active" value=""${u.active ? '' : ' checked'}><span>Switched off</span></label></div></fieldset>` : ''}
      <p class="err" role="alert"></p><button class="btn main wide">${username ? 'Save changes' : 'Add person'}</button>${username ? `<button type="button" class="btn wide" data-do="reset" data-id="${esc(username)}">Give a new password</button>` : ''}</form>`);
  }
  const showPassword = (r) => openSheet('First password', `<div class="sheet-body"><p>Give this to <b>${esc(r.username)}</b> now. It is shown only once, and they will choose their own when they sign in.</p><p class="pass">${esc(r.password)}</p><button class="btn main wide" data-do="close">Done</button></div>`);

  /* --------------------------------------------------------------- events */
  const FORMS = {
    async login(f) { const r = await api('login', { username: f.username.value, password: f.password.value }); S.token = r.token; S.must = r.mustChange; store.set('token', r.token); if (S.must) draw(); else await start(r.home); },
    async password(f) { const r = await api('change_password', { password: f.password.value }); S.token = r.token; S.must = false; store.set('token', r.token); await start(r.home); },
    async review(f, btn) {
      const approve = btn.value === 'ok', note = f.note.value.trim();
      if (!approve && !note) throw new Error('Write what the executive should fix.');
      const r = await api('review', { visitId: f.dataset.id, approve, note });
      const v = S.data.visits.find((x) => x.id === f.dataset.id);
      if (v) { Object.assign(v, { review: approve ? 'approved' : 'returned', reviewedBy: S.data.me.name, note }); if (approve && v.outcome === 'paid') S.data.leads = S.data.leads.filter((l) => l.id !== v.leadId); }
      closeSheet(); toast(!approve ? 'Sent back.' : r.leadUpdated ? 'Confirmed. The sheet is updated.' : 'Confirmed, but this lead is no longer in the Leads tab, so its status was not changed.'); load();
    },
    async customer(f) {
      const l = lead(f.dataset.id), r = await api('customer', { userId: l.userId, name: f.name.value, address: f.address.value, altPhone: f.altPhone.value });
      [...S.data.leads, ...(S.found || [])].filter((x) => x.userId.toLowerCase() === l.userId.toLowerCase()).forEach((x) => Object.assign(x, r));
      closeSheet(); draw(); toast('Customer saved.');
    },
    async user(f) {
      const isNew = !!f.dataset.new, el = f.elements;
      const r = await api('save_user', { isNew, username: el.username.value, name: el.name.value, role: el.role.value, areas: el.role.value === 'Executive' ? [...f.querySelectorAll('[name=area]:checked')].map((a) => a.value) : [], active: isNew || !!el.active.value });
      loadTeam(); if (r.password) showPassword(r); else { closeSheet(); toast('Changes saved.'); }
    },
  };
  document.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target, btn = e.submitter || $('button.main', f), k = f.dataset.form;
    if (k === 'visit') { saveVisit(f, btn); return; }
    $('.err', f).textContent = '';
    busy(btn, { login: 'Signing in…', review: btn.value === 'back' ? 'Sending back…' : 'Confirming…' }[k] || 'Saving…', async () => { try { await FORMS[k](f, btn); } catch (x) { if (f.isConnected) $('.err', f).textContent = x.message; else toast(x.message); } });
  });

  const DO = {
    reload: () => { S.team = null; S.teamErr = ''; load(true); sendQueue(); }, signout: signOut, close: () => { if (form && (form.photos.length || form.dirty) && !confirm('Leave this visit without saving it?')) return; closeSheet(); },
    more: () => { S.limit += 40; draw(); }, record: openVisit, open: openRecord, customer: openCustomer, user: openUser, send: (id, b) => busy(b, 'Sending…', () => sendQueue(true)),
    account: () => { const m = S.data.me; openSheet(esc(m.name), `<div class="sheet-body"><p>${esc(m.username)}, ${esc(ROLE[m.role])}</p>${m.areas.length ? `<p class="soft">${esc(m.areas.join(', '))}</p>` : ''}${S.queue.length ? `<p class="note">${S.queue.length} visit(s) are still on this phone. They are sent only while you are signed in.</p>` : ''}<button class="btn wide" data-do="newpass">Change password</button><button class="btn wide danger" data-do="signout">Sign out</button></div>`); },
    newpass: () => openSheet('Change password', '<form class="sheet-body" data-form="password"><label class="field"><span>New password</span><input name="password" type="password" autocomplete="new-password" minlength="8" required><small>At least 8 characters</small></label><p class="err" role="alert"></p><button class="btn main wide">Save password</button></form>'),
    unshot: (i) => { form.photos.splice(+i, 1); drawShots(); },
    find: (id, b) => busy(b, 'Searching…', async () => { const q = S.q; try { const r = await api('find', { q }); if (S.q === q) { S.found = r; draw(); } } catch (e) { toast(e.message); } }),
    discard: async (id) => { if (confirm('Delete this visit and its photos from the phone? It has not reached the office.')) { await box('readwrite', (s) => s.delete(id)); await readQueue(); draw(); } },
    reset: (id, b) => busy(b, 'Working…', async () => { if (!confirm(`Give ${id} a new password? They will be signed out.`)) return; try { showPassword(await api('reset_password', { username: id })); } catch (e) { toast(e.message); } }),
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do],[data-tab],[data-chip]'); if (!b) return;
    if (b.dataset.tab) { Object.assign(S, { tab: b.dataset.tab, chip: '', q: '', area: '', limit: 40, found: null }); draw(); scrollTo(0, 0); }
    else if (b.dataset.chip != null) { S.chip = b.dataset.chip; S.limit = 40; draw(); scrollTo(0, 0); }
    else DO[b.dataset.do](b.dataset.id, b);
  });
  let typing;
  document.addEventListener('input', (e) => {
    if (form) form.dirty = true;
    if (e.target.id !== 'q') return;
    S.q = e.target.value; S.found = null; S.limit = 40; clearTimeout(typing);
    typing = setTimeout(draw, 120);
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.id === 'area') { S.area = t.value; S.limit = 40; draw(); }
    if (t.name === 'outcome') drawFields();
    if (t.name === 'device') drawDevice();
    if (t.name === 'mode') photoHelp();
    if (t.name === 'role') $('#areas').hidden = t.value !== 'Executive';
    if (t.dataset.photo != null) {
      const f = form, files = [...t.files].slice(0, MAX_PHOTOS - f.photos.length); t.value = '';
      for (const file of files) { try { f.photos.push(await shrink(file, f)); } catch { toast('That photo could not be opened. Take it again.'); } }
      if (form === f) drawShots();
    }
  });

  async function start(home) {
    closeSheet();
    if (home) { run++; S.loading = false; await take(home, Date.now()); draw(); } else { await recall(); await load(false, !!S.data); }
    if (S.data) sendQueue();
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.addEventListener('online', () => sendQueue());
  setInterval(() => { if (S.queue.length && !sheet.open) sendQueue(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.data && !sheet.open && Date.now() - S.at > 120000) load(false, true); });
  if (S.token && CFG.API_URL) start(); else draw();
})();
