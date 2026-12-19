// Starts the app and moves between screens.
import { PHASES } from './content.js';
import { dayOf, today } from './logic.js';
import { state, load, update, onSaveError } from './store.js';
import { icon, toast } from './ui.js';
import { firstRun, flags, stopScreen, checkin } from './start.js';
import { showToday, showFinish } from './today.js';
import { showPlan } from './plan.js';
import { showProgress } from './progress.js';
import { showCare } from './care.js';
import { openPlayer, newActive } from './player.js';

const app = document.getElementById('app'), bar = document.getElementById('tabs');
const q = new URLSearchParams(location.search), local = ['localhost', '127.0.0.1'].includes(location.hostname);
// The day the current tab was drawn for, or null on screens without tabs.
let shownDay = null;
// A new version has taken over in the background. The page reloads once, at the next quiet moment.
let updated = false;

const TABS = [['today', 'Today'], ['plan', 'Plan'], ['progress', 'Progress'], ['care', 'Care']];
bar.innerHTML = TABS.map(([id, name]) => `<button data-tab="${id}">${icon(id)}<span>${name}</span></button>`).join('');
bar.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); };

const home = () => go('today');
const nav = { start, resume, tab: go, checkin: () => full(() => checkin(app, { onDone: home, onClose: home })) };
const careNav = { restart: route, flags: () => full(() => flags(app, { onClear: () => go('care'), onBack: () => go('care') })) };

function full(draw) {
  bar.hidden = true;
  shownDay = null;
  scrollTo(0, 0);
  draw();
}

function go(tab, detail) {
  if (updated && !state.active) return location.reload();
  bar.hidden = false;
  shownDay = dayOf();
  for (const b of bar.children) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
  scrollTo(0, 0);
  if (tab === 'today') showToday(app, nav);
  if (tab === 'plan') showPlan(app);
  if (tab === 'progress') showProgress(app);
  if (tab === 'care') showCare(app, careNav, detail);
}

function start() {
  const d = dayOf(), plan = today(state, d);
  // Past midnight the screen still shows yesterday's plan, so ask for a new check-in.
  if (!plan) return route();
  update((s) => { s.active = newActive(plan, s.phase, d); });
  resume();
}
function resume() { full(() => openPlayer(app, { onFinish: finish, onClose: home })); }

// Turns the running session into a saved one. Returns it, or null if no set was finished.
// Stopping a move because it hurt also counts, so the pain answer is kept.
function bank() {
  const a = state.active;
  const session = a.ex.some((e) => e.sets > 0 || e.pain >= 5) ? { d: a.d, t: Date.now(), phase: a.phase, type: a.type, of: a.moves.length, ex: a.ex, mins: Math.max(1, Math.round(a.spent / 60000)) } : null;
  update((s) => { if (session) s.sessions.push(session); s.active = null; });
  return session;
}
function finish() {
  const session = bank();
  if (session) full(() => showFinish(app, session, home)); else home();
}

function route() {
  // A session left open on another day is kept as far as it got.
  if (state.active && state.active.d !== dayOf()) bank();
  const ready = () => (state.profile.started ? home() : full(() => firstRun(app, home)));
  if (state.profile.flagged) full(() => stopScreen(app, { onClear: ready, onBack: ready }));
  else if (state.profile.started && state.active) resume();
  else ready();
}

document.addEventListener('visibilitychange', () => { if (!document.hidden && shownDay && shownDay !== dayOf()) route(); });
onSaveError(() => toast('Couldn’t save. This phone’s storage may be full or blocked.'));

// Opens on the newest version: the saved copy waits for an update instead of showing itself first.
let booting = true, touched = false;
addEventListener('pointerdown', () => { touched = true; }, { once: true });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function newest() {
  const sw = navigator.serviceWorker;
  let had = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    // The very first install also lands here, and then there is nothing new to load.
    if (!had) { had = true; return; }
    if (updated) return;
    updated = true;
    // Never pulls the page from under a workout or half-answered questions. home() reloads later instead.
    if (booting || (!state.active && (shownDay || !touched))) location.reload();
  });
  const check = sw.register('sw.js', { updateViaCache: 'none' }).then(async (reg) => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    await reg.update();
    return reg;
  }).catch(() => null);
  if (!had || !navigator.onLine) return;
  const reg = await Promise.race([check, wait(2000)]);
  const next = reg && (reg.installing || reg.waiting);
  // The reload above ends this wait. A failed or slow download opens the saved copy.
  if (next) await Promise.race([wait(12000), new Promise((done) => next.addEventListener('statechange', () => { if (next.state === 'redundant') done(); }))]);
}
if ('serviceWorker' in navigator && (!local || q.has('sw'))) await newest();
booting = false;
document.documentElement.classList.remove('boot');

if (local && q.has('sheet')) {
  const { openSheet } = await import('./sheet.js');
  openSheet(app, q);
} else {
  load();
  if (local && q.has('seed')) {
    (await import('./seed.js')).seed(q.get('seed'));
    // Seed once, so a reload keeps what was done since.
    q.delete('seed');
    history.replaceState(null, '', `?${q}`);
  }
  // Development: ?player=<exercise id> plays one move without a check-in.
  const one = local && PHASES.flatMap((p) => p.strength).find((m) => m[0] === q.get('player'));
  if (one) {
    update((s) => { s.active = newActive({ type: 'strength', moves: [one] }, s.phase, dayOf()); });
    resume();
  } else route();
  if (local && q.has('tab')) go(q.get('tab'));
}
