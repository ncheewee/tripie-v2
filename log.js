'use strict';
/* Tripie v2 trip log: completed trips as a day-by-day record, plus passcode-protected expenses.
   Expenses live only in data/expenses.enc.json (PBKDF2-SHA256 + AES-GCM, same scheme and passcode as Tripie's private details). */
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
function open(html) {
  close();
  root = document.createElement('div'); root.className = 'lg'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
  root.innerHTML = '<div class="lg-in">' + html + '</div>';
  document.body.appendChild(root); document.body.classList.add('lg-open');
  root.querySelector('.lg-in').scrollTop = 0;
}
function close() { if (root) root.remove(); root = null; document.body.classList.remove('lg-open'); }

function listHTML() {
  const trips = [...(LOG.trips || [])].sort((a, b) => String(b.start).localeCompare(String(a.start)));
  return '<header class="lg-h"><div><div class="lg-k">Tripie log</div><h2>Our trips ✈️</h2></div><button type="button" class="lg-x" data-lg-close aria-label="Close trip log">✕</button></header>'
    + '<p class="lg-sub">Completed trips, kept as a log of what we actually did.</p>'
    + '<div class="lg-list">' + trips.map(t => '<button type="button" class="lg-trip" data-lg-trip="' + E(t.id) + '">'
      + '<span class="lg-emoji">' + E(t.emoji || '🧳') + '</span><span class="lg-tt"><b>' + E(t.title) + '</b><span>' + E(fmtRange(t)) + ' · ' + E(t.destination || '') + '</span></span>'
      + '<span class="lg-badge">' + E(t.status === 'completed' ? 'Logged' : t.status || '') + '</span><span class="lg-go">›</span></button>').join('') + '</div>';
}

function tripHTML(t) {
  const days = t.days || [];
  return '<header class="lg-h"><button type="button" class="lg-back" data-lg-list aria-label="All trips">‹ Trips</button><button type="button" class="lg-x" data-lg-close aria-label="Close trip log">✕</button></header>'
    + '<div class="lg-hero"><div class="lg-k">' + E(fmtRange(t)) + ' · ' + E(t.destination || '') + '</div><h2>' + E(t.emoji || '') + ' ' + E(t.title) + '</h2>'
    + (t.summary ? '<p class="lg-sub">' + E(t.summary) + '</p>' : '') + '</div>'
    + '<div class="lg-exp" id="lg-exp">' + expLockedHTML(t) + '</div>'
    + '<nav class="lg-days" aria-label="Days">' + days.map((d, i) => '<a href="#lgd-' + i + '">' + E(fmtD(d.date).replace(/^\w+ /, '')) + '</a>').join('') + '</nav>'
    + days.map((d, i) => '<section class="lg-day" id="lgd-' + i + '"><h3><span>' + E(fmtD(d.date)) + '</span><em>' + E(d.place || '') + '</em></h3>'
      + '<ol>' + (d.items || []).map(it => { const ev = EV[it.evidence] || EV.inferred; const src = photoSrc(it.photo);
        return '<li class="lg-it ev-' + E(it.evidence || 'inferred') + '">' + (src ? '<img src="' + E(src) + '" alt="" loading="lazy">' : '<span class="lg-ph"></span>')
          + '<div class="lg-tx"><div class="lg-time">' + E(it.time || '') + '</div><b>' + E(it.title) + '</b>' + (it.note ? '<p>' + E(it.note) + '</p>' : '')
          + (it.evidence !== 'confirmed' ? '<span class="lg-ev" title="' + E(ev[1]) + '">' + ev[0] + ' ' + E(ev[1]) + '</span>' : '') + '</div></li>' }).join('')
      + '</ol></section>').join('')
    + ((t.plannedNotSeen || []).length ? '<section class="lg-day lg-plan"><h3><span>Planned, no record found</span></h3><p class="lg-sub">These were in the plan, but nothing found shows whether we did them.</p><ul>' + t.plannedNotSeen.map(x => '<li>' + E(x) + '</li>').join('') + '</ul></section>' : '')
    + '<p class="lg-legend"><span>✓ Confirmed</span><span>≈ From transactions</span><span>? Maybe</span></p>';
}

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
async function showList() { await loadLog(); cur = null; open(listHTML()) }
async function showTrip(id) {
  await loadLog(); cur = (LOG.trips || []).find(t => t.id === id); if (!cur) return showList();
  open(tripHTML(cur));
  let pw = null, want = false; try { pw = localStorage.getItem(PASS); want = localStorage.getItem(OPEN) === '1' } catch (_) {}
  if (pw && want) showExpenses(pw);
}
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#logbtn')) { e.preventDefault(); showList(); return }
  if (!root) return;
  if (t.closest('[data-lg-close]')) return close();
  if (t.closest('[data-lg-list]')) return showList();
  const tr = t.closest('[data-lg-trip]'); if (tr) return showTrip(tr.dataset.lgTrip);
  if (t.closest('[data-lg-unlock]')) return askPass();
  if (t.closest('[data-lg-hide]')) { EXP = null; try { localStorage.removeItem(OPEN) } catch (_) {} const box = root.querySelector('#lg-exp'); if (box && cur) box.innerHTML = expLockedHTML(cur); return }
  const a = t.closest('.lg-days a'); if (a) { e.preventDefault(); const s = root.querySelector(a.getAttribute('href')); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && root && !document.querySelector('.lg-ask')) { e.stopImmediatePropagation(); close() } }, true);

function addButton() {
  if (document.getElementById('logbtn')) return;
  const b = document.createElement('button'); b.id = 'logbtn'; b.type = 'button'; b.setAttribute('aria-label', 'Trip log'); b.innerHTML = '<span aria-hidden="true">📖</span>';
  document.body.appendChild(b);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton); else addButton();
window.TripieLog = { showList, showTrip };
})();
