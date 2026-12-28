'use strict';
/* Tripie v2 trip log: completed trips as full-screen, Stories-style activities, plus passcode-protected expenses.
   Expenses live only in data/expenses.enc.json (PBKDF2-SHA256 + AES-GCM, same scheme and passcode as Tripie's private details).
   Taxi rides are left out of the log; trains, flights and other significant journeys are stories of their own. */
(() => {
const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const EV = { confirmed: ['✓', 'Confirmed'], inferred: ['≈', 'From transactions'], uncertain: ['?', 'Maybe'] };
const PASS = 'trips.pass.v1', OPEN = 'tv2.expenses.open';
let LOG = null, PHOTOS = {}, EXP = null, cur = null;

const photoSrc = p => !p ? '' : (PHOTOS[p] ? PHOTOS[p].src : 'images/korea-dec-2026/' + p + '.webp');
const fmtD = d => { const x = new Date(d + 'T12:00:00Z'); return x.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }) };
const fmtRange = t => { const a = new Date(t.start + 'T12:00:00Z'), b = new Date(t.end + 'T12:00:00Z');
  return a.toLocaleDateString('en-GB', { day: 'numeric', timeZone: 'UTC' }) + '–' + b.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) };
const money = n => (n < 0 ? '−' : '') + 'S$' + Math.abs(n).toLocaleString('en-SG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function loadLog() {
  if (LOG) return LOG;
  const [l, p] = await Promise.all([fetch('data/log.json', { cache: 'no-cache' }).then(r => r.json()), fetch('data/photos.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({}))]);
  LOG = l; PHOTOS = p; return LOG;
}

/* ---------- overlay ---------- */
let root = null;
function open(html, cls) {
  close();
  root = document.createElement('div'); root.className = 'lg' + (cls ? ' ' + cls : ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.innerHTML = html;
  document.body.appendChild(root); document.body.classList.add('lg-open');
}
function close() { if (root) root.remove(); root = null; document.body.classList.remove('lg-open'); S = null; }

function listHTML() {
  const trips = [...(LOG.trips || [])].sort((a, b) => String(b.start).localeCompare(String(a.start)));
  return '<div class="lg-in"><header class="lg-h"><div><div class="lg-k">Tripie log</div><h2>Our trips ✈️</h2></div><button type="button" class="lg-x" data-lg-close aria-label="Close trip log">✕</button></header>'
    + '<p class="lg-sub">Completed trips, kept as a log of what we actually did.</p>'
    + '<div class="lg-list">' + trips.map(t => '<button type="button" class="lg-trip" data-lg-trip="' + E(t.id) + '">'
      + '<span class="lg-emoji">' + E(t.emoji || '🧳') + '</span><span class="lg-tt"><b>' + E(t.title) + '</b><span>' + E(fmtRange(t)) + ' · ' + E(t.destination || '') + '</span></span>'
      + '<span class="lg-badge">' + E(t.status === 'completed' ? 'Logged' : t.status || '') + '</span><span class="lg-go">›</span></button>').join('') + '</div></div>';
}

/* ---------- stories ---------- */
let S = null; // { t, slides, i, p }
const shownItems = d => (d.items || []).filter(it => !(it.kind === 'commute' && it.mode === 'taxi'));
const fromAlbum = it => photosOf(it).some(p => String(p).startsWith('fam-'));
function buildSlides(t) {
  const slides = [{ type: 'cover' }];
  (t.days || []).forEach((d, di) => {
    const acts = [];
    shownItems(d).forEach(it => {
      const s = { type: 'act', d, di, it };
      slides.push(s); acts.push(s);
    });
    slides.push({ type: 'day', d, di, acts });
  });
  slides.push({ type: 'money' });
  if ((t.plannedNotSeen || []).length) slides.push({ type: 'plan' });
  // position within day, for progress bars
  const byDay = {};
  slides.forEach(s => { if (s.type === 'act') (byDay[s.di] ||= []).push(s) });
  Object.values(byDay).forEach(list => list.forEach((s, k) => { s.k = k; s.n = list.length }));
  return slides;
}
const photosOf = it => (it.photos && it.photos.length ? it.photos : (it.photo ? [it.photo] : []));

function storyHTML() {
  const t = S.t, s = S.slides[S.i];
  const days = t.days || [];
  let bars = '', head = '', body = '';
  if (s.type === 'cover') {
    const cover = photoSrc(((days[1] || days[0] || {}).items || []).map(x => x.photo).find(p => p && String(p).startsWith('fam-'))) || '';
    body = '<div class="st-bg" style="background-image:url(\'' + E(cover) + '\')"></div><img class="st-img cover" src="' + E(cover) + '" alt="">'
      + '<div class="st-shade"></div>'
      + '<div class="st-cover"><div class="lg-k">' + E(fmtRange(t)) + ' · ' + E(t.destination || '') + '</div><h2>' + E(t.emoji || '') + ' ' + E(t.title) + '</h2>'
      + (t.summary ? '<p>' + E(t.summary) + '</p>' : '')
      + '<div class="st-days">' + days.map((d, i) => '<button type="button" data-st-day="' + i + '">' + E(fmtD(d.date).replace(/^\w+ /, '')) + '</button>').join('') + '</div>'
      + '<div class="st-hint">Swipe each day. Expenses close the story.</div></div>';
  } else if (s.type === 'day') {
    const items = shownItems(s.d);
    const album = items.filter(fromAlbum).length;
    const rows = items.map(it => {
      const j = S.slides.findIndex(x => x.it === it);
      return '<button type="button" class="st-row" data-st-go="' + j + '"><span>' + E(it.time || '') + '</span><b>' + E(it.title) + '</b></button>';
    }).join('');
    const stops = items.length === 1 ? '1 stop' : items.length + ' stops';
    head = '<div class="st-day"><b>' + E(fmtD(s.d.date)) + '</b><span>Day recap · ' + E(s.d.place || '') + '</span></div>';
    body = '<div class="st-shade full"></div><div class="st-cover st-recap"><div class="lg-k">' + stops
      + (album ? ' · ' + album + ' from our photos' : ' · from the plan') + '</div><h2>' + E(s.d.place || fmtD(s.d.date)) + '</h2>'
      + '<div class="st-rows">' + rows + '</div></div>';
  } else if (s.type === 'money') {
    head = '<div class="st-day"><b>End of trip</b><span>Expenses</span></div>';
    body = '<div class="st-shade full"></div><div class="st-cover st-money"><div class="lg-k">Family summary</div><h2>What it cost</h2>'
      + '<p>Same passcode as Tripie private details. Amounts stay on this phone once you unlock.</p>'
      + '<div class="lg-exp" id="lg-exp">' + expLockedHTML(t) + '</div></div>';
  } else if (s.type === 'plan') {
    body = '<div class="st-shade full"></div><div class="st-cover"><div class="lg-k">Planned, no record found</div><h2>Maybe?</h2><p>These were in the plan, but nothing found shows whether we did them.</p><ul class="st-plan">' + t.plannedNotSeen.map(x => '<li>' + E(x) + '</li>').join('') + '</ul></div>';
  } else {
    const it = s.it, pics = photosOf(it), src = photoSrc(pics[S.p]);
    const ev = EV[it.evidence] || EV.inferred;
    bars = '<div class="st-bars" aria-hidden="true">' + Array.from({ length: s.n }, (_, k) => {
      let w = k < s.k ? 100 : 0;
      if (k === s.k) w = ((S.p + 1) / Math.max(1, pics.length)) * 100;
      return '<span><i style="width:' + w + '%"></i></span>';
    }).join('') + '</div>';
    head = '<div class="st-day"><b>' + E(fmtD(s.d.date)) + '</b><span>' + E(s.d.place || '') + '</span></div>';
    body = (src ? '<div class="st-bg" style="background-image:url(\'' + E(src) + '\')"></div><img class="st-img" src="' + E(src) + '" alt="">' : '<div class="st-bg none"></div>')
      + '<div class="st-shade"></div>'
      + (pics.length > 1 ? '<div class="st-dots" aria-label="Photo ' + (S.p + 1) + ' of ' + pics.length + '">' + pics.map((_, k) => '<i class="' + (k === S.p ? 'on' : '') + '"></i>').join('') + '</div>' : '')
      + '<div class="st-cap">'
      + '<div class="st-time">' + E(it.time || '') + '</div><h3>' + E(it.title) + '</h3>'
      + (it.note ? '<p>' + E(it.note) + '</p>' : '')
      + (it.evidence && it.evidence !== 'confirmed' ? '<span class="lg-ev">' + ev[0] + ' ' + E(ev[1]) + '</span>' : '') + '</div>';
  }
  const edge = (s.type === 'day' || s.type === 'money' || s.type === 'plan') ? ' edge' : '';
  const top = '<div class="st-top">' + bars + '<div class="st-hd">' + (s.type === 'cover' ? '<span></span>' : '<button type="button" class="st-btn" data-st-cover aria-label="Trip overview">‹</button>')
    + head + '<button type="button" class="st-btn" data-lg-close aria-label="Close trip log">✕</button></div></div>';
  return top + '<div class="st-stage">' + body + '</div><button type="button" class="st-tap prev' + edge + '" data-st-prev aria-label="Previous"></button><button type="button" class="st-tap next' + edge + '" data-st-next aria-label="Next"></button>';
}
function render() {
  if (!root || !S) return;
  root.innerHTML = storyHTML();
  // preload neighbours
  [S.i + 1, S.i - 1].forEach(j => { const s = S.slides[j]; if (s && s.type === 'act') photosOf(s.it).forEach(p => { const im = new Image(); im.src = photoSrc(p) }) });
  const box = root.querySelector('#lg-exp');
  if (box && (EXP || wantOpen())) showExpenses(savedPass() || '');
}
function savedPass() { try { return localStorage.getItem(PASS) || '' } catch (_) { return '' } }
function wantOpen() { try { return localStorage.getItem(OPEN) === '1' } catch (_) { return false } }
function next() {
  if (!S) return;
  const s = S.slides[S.i];
  if (s.type === 'act' && S.p < photosOf(s.it).length - 1) { S.p++; return render() }
  if (S.i < S.slides.length - 1) { S.i++; S.p = 0; render() }
}
function prev() {
  if (!S) return;
  if (S.p > 0) { S.p--; return render() }
  if (S.i > 0) { S.i--; const s = S.slides[S.i]; S.p = s.type === 'act' ? Math.max(0, photosOf(s.it).length - 1) : 0; render() }
}
function goDay(di) { const j = S.slides.findIndex(s => s.type === 'act' && s.di === di); if (j >= 0) { S.i = j; S.p = 0; render() } }

/* ---------- expenses (encrypted) ---------- */
function expLockedHTML(t) {
  return '<button type="button" class="lg-lock" data-lg-unlock><span class="lg-locki">🔒</span><span><b>Expenses</b><small>Private · enter the family passcode to view</small></span><span class="lg-go">›</span></button>';
}
function expHTML(x) {
  const row = ([k, v], cls) => '<div class="lg-r ' + (cls || '') + '"><span>' + E(k) + '</span><b>' + money(v) + '</b></div>';
  return '<div class="lg-expc"><div class="lg-exph"><span>💰 Expenses</span><button type="button" class="lg-hide" data-lg-hide>Hide</button></div>'
    + (x.headline ? '<div class="lg-big"><span>' + E(x.headline.label) + '</span><b>' + money(x.headline.amount) + '</b></div>' : '')
    + (x.sections || []).map(s => '<div class="lg-sec">' + row([s.label, s.amount], 'top') + (s.lines || []).map(l => row(l, 'sub')).join('') + '</div>').join('')
    + (x.shared ? '<div class="lg-sec lg-shared"><div class="lg-st">' + E(x.shared.title) + '</div>' + (x.shared.lines || []).map(l => row(l, 'sub')).join('') + (x.shared.result ? row(x.shared.result, 'top res') : '') + (x.shared.note ? '<p class="lg-note">' + E(x.shared.note) + '</p>' : '') + '</div>' : '')
    + ((x.notes || []).length ? '<ul class="lg-notes">' + x.notes.map(n => '<li>' + E(n) + '</li>').join('') + '</ul>' : '')
    + '</div>';
}
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function decryptExpenses(pass) {
  const e = await (await fetch('data/expenses.enc.json', { cache: 'no-store' })).json();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(e.salt), iterations: e.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(e.iv) }, key, b64(e.ct))));
}
async function showExpenses(pass) {
  try { EXP = EXP || await decryptExpenses(pass); } catch (e) { return false }
  const x = cur && EXP.trips && EXP.trips[cur.id], box = root && root.querySelector('#lg-exp');
  if (!box) return true;
  box.innerHTML = x ? expHTML(x) : '<p class="lg-sub">No expenses logged for this trip yet.</p>';
  return true;
}
function askPass() {
  const el = document.createElement('div'); el.className = 'lg-ask';
  el.innerHTML = '<form><b>🔒 Expenses</b><p>Enter the family passcode (same as Tripie private details).</p><input name="pw" type="password" autocomplete="current-password" required aria-label="Passcode"><div class="lg-askb"><button type="button" data-cancel>Cancel</button><button class="pri">Unlock</button></div><p class="lg-err" hidden>Wrong passcode</p></form>';
  document.body.appendChild(el);
  const inp = el.querySelector('input'); setTimeout(() => inp.focus(), 50);
  el.querySelector('[data-cancel]').onclick = () => el.remove();
  el.onclick = e => { if (e.target === el) el.remove() };
  el.querySelector('form').onsubmit = async e => { e.preventDefault(); const pw = inp.value;
    if (await showExpenses(pw)) { try { localStorage.setItem(PASS, pw); localStorage.setItem(OPEN, '1') } catch (_) {} el.remove() }
    else { el.querySelector('.lg-err').hidden = false; inp.select() } };
}

/* ---------- navigation ---------- */
async function showList() { await loadLog(); cur = null; S = null; open(listHTML()) }
async function showTrip(id, opt) {
  await loadLog(); cur = (LOG.trips || []).find(t => t.id === id); if (!cur) return showList();
  open('', 'st');
  const slides = buildSlides(cur);
  let i = 0;
  if (opt && opt.day) {
    const di = (cur.days || []).findIndex(d => d.date === opt.day);
    const j = slides.findIndex(s => s.type === 'act' && s.di === di);
    if (j >= 0) i = j;
  }
  S = { t: cur, slides, i, p: 0 };
  render();
}
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#logbtn')) {
    e.preventDefault();
    const app = window.TripieApp;
    if (app && app.over()) return showTrip(app.trip(), { day: app.day() });
    return showList();
  }
  if (!root) return;
  if (t.closest('[data-lg-close]')) return close();
  if (t.closest('[data-lg-list]')) return showList();
  const tr = t.closest('[data-lg-trip]'); if (tr) return showTrip(tr.dataset.lgTrip);
  if (t.closest('[data-lg-unlock]')) return askPass();
  if (t.closest('[data-lg-hide]')) { EXP = null; try { localStorage.removeItem(OPEN) } catch (_) {} const box = root.querySelector('#lg-exp'); if (box && cur) box.innerHTML = expLockedHTML(cur); return }
  if (!S || swiped) return;
  if (t.closest('[data-st-cover]')) { S.i = 0; S.p = 0; return render() }
  const dd = t.closest('[data-st-day]'); if (dd) return goDay(+dd.dataset.stDay);
  const jump = t.closest('[data-st-go]'); if (jump) { S.i = +jump.dataset.stGo; S.p = 0; return render() }
  if (t.closest('[data-st-prev]')) return prev();
  if (t.closest('[data-st-next]')) return next();
  if (t.closest('.lg-lock, .lg-expc, button, a')) return;
});
addEventListener('keydown', e => {
  if (!root) return;
  if (e.key === 'Escape' && !document.querySelector('.lg-ask')) { e.stopImmediatePropagation(); close(); return }
  if (!S || document.querySelector('.lg-ask')) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next() }
  if (e.key === 'ArrowLeft') { e.preventDefault(); prev() }
}, true);

/* swipe */
let sx = 0, sy = 0, swiped = false, tracking = false;
document.addEventListener('pointerdown', e => { if (!S || !root || !root.contains(e.target) || e.target.closest('.lg-exp, .st-days, .st-rows, button, a, input')) return; sx = e.clientX; sy = e.clientY; tracking = true; swiped = false }, true);
document.addEventListener('pointerup', e => {
  if (!tracking || !S) return; tracking = false;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) { swiped = true; dx < 0 ? next() : prev(); setTimeout(() => { swiped = false }, 350) }
  else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.5) { swiped = true; close(); setTimeout(() => { swiped = false }, 350) }
}, true);
document.addEventListener('pointercancel', () => { tracking = false }, true);

function addButton() {
  if (document.getElementById('logbtn')) return;
  const b = document.createElement('button'); b.id = 'logbtn'; b.type = 'button'; b.setAttribute('aria-label', 'Trip log'); b.innerHTML = '<span aria-hidden="true">📖</span>';
  document.body.appendChild(b);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
window.TripieLog = { showList, showTrip };
})();
