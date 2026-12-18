// Pure functions only: no DOM, no storage, no three.js.
import { EX, PHASES, MOBILITY, EASE } from './content.js';

/* ---------- dates: local calendar days as YYYY-MM-DD ---------- */

const pad = (n) => String(n).padStart(2, '0');
export const dayOf = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parts = (d) => d.split('-').map(Number);
export const addDays = (d, n) => { const [y, m, day] = parts(d); return dayOf(new Date(y, m - 1, day + n, 12)); };
// UTC here only counts calendar days, so a clock change can't make one 23 hours long.
const serial = (d) => { const [y, m, day] = parts(d); return Date.UTC(y, m - 1, day) / 864e5; };
export const daysBetween = (a, b) => serial(b) - serial(a);

/* ---------- pacing ---------- */

const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));

export const repSeconds = (tempo) => tempo[0] + tempo[1] + tempo[2];

// Where a rep is after `s` seconds. t: 0 = start pose, 1 = end pose.
// stage: 'out' | 'hold' | 'back'. left: seconds left in that stage.
export function repPosition(tempo, s) {
  const [out, hold, back] = tempo;
  if (s < out) return { t: ease(s / out), stage: 'out', left: out - s };
  if (s < out + hold) return { t: 1, stage: 'hold', left: out + hold - s };
  return { t: 1 - ease((s - out - hold) / back), stage: 'back', left: Math.max(0, out + hold + back - s) };
}

// Where a whole set is. rep is 1-based and stays on the last rep once done.
export function setPosition(tempo, reps, s) {
  const len = repSeconds(tempo);
  const done = s >= len * reps;
  const i = Math.min(reps - 1, Math.max(0, Math.floor(s / len)));
  return { rep: i + 1, done, ...repPosition(tempo, done ? len : Math.max(0, s - i * len)) };
}

export const REST = 60;
export const estMinutes = (moves) => Math.max(1, Math.round(moves.reduce((sum, [id, sets, reps]) =>
  sum + repSeconds(EX[id].tempo) * reps * sets + REST * (sets - 1) + 20, 0) / 60));

/* ---------- state ---------- */

export const CUES = ['After I wake up', 'After work', 'Before bed'];

export const fresh = () => ({
  profile: { started: null, cue: null, flagsClearedAt: null, flagged: false },
  phase: 1, phaseSince: null, checkins: [], sessions: [], weights: {},
  // Phases where the user ticked "my left arm goes up as high as my right".
  even: {},
  active: null, settings: { voice: true, sound: true },
});

// Anything read from storage or a backup file goes through here, so bad data can't break a screen.
export function clean(raw) {
  const s = fresh(), obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), list = (x) => (Array.isArray(x) ? x : []);
  const isDay = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && addDays(d, 0) === d;
  const num = (x, lo, hi, other) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : other);
  const r = obj(raw), p = obj(r.profile), set = obj(r.settings);
  s.profile = { started: isDay(p.started) ? p.started : null, cue: CUES.includes(p.cue) ? p.cue : null, flagsClearedAt: isDay(p.flagsClearedAt) ? p.flagsClearedAt : null, flagged: p.flagged === true };
  s.phase = Math.round(num(r.phase, 1, 4, 1));
  s.phaseSince = isDay(r.phaseSince) ? r.phaseSince : s.profile.started;
  const byDay = new Map();
  for (const c of list(r.checkins).map(obj)) {
    if (isDay(c.d)) byDay.set(c.d, { d: c.d, rest: num(c.rest, 0, 10, 0), move: num(c.move, 0, 10, 0), reach: num(c.reach, 0, 180, 90), after: ['same', 'worse'].includes(c.after) ? c.after : null });
  }
  s.checkins = [...byDay.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
  const exRow = (x) => ({ id: x.id, sets: num(x.sets, 0, 20, 0), of: num(x.of, 0, 20, num(x.sets, 0, 20, 0)), reps: num(x.reps, 0, 100, 0), weight: num(x.weight, 0, 100, null), pain: num(x.pain, 0, 10, null) });
  const exRows = (x) => list(x).map(obj).filter((e) => Object.hasOwn(EX, e.id)).map(exRow);
  const type = (t) => (['strength', 'mobility', 'ease'].includes(t) ? t : 'strength');
  s.sessions = list(r.sessions).map(obj).filter((x) => isDay(x.d))
    .map((x) => ({ d: x.d, t: num(x.t, 0, 1e15, 0), phase: Math.round(num(x.phase, 1, 4, 1)), type: type(x.type), of: num(x.of, 1, 30, Math.max(1, exRows(x.ex).length)), ex: exRows(x.ex), mins: num(x.mins, 0, 600, 0) }))
    .sort((a, b) => (a.d === b.d ? a.t - b.t : a.d < b.d ? -1 : 1));
  for (const id of Object.keys(EX)) {
    const w = obj(r.weights)[id];
    if (EX[id].weight && Number.isFinite(w)) s.weights[id] = num(w, 0, EX[id].weight.max ?? 100, 0);
  }
  for (const n of [2, 3]) if (obj(r.even)[n] === true) s.even[n] = true;
  const a = obj(r.active), moves = list(a.moves).filter((m) => Array.isArray(m) && Object.hasOwn(EX, m[0]) && m[1] >= 1 && m[1] <= 20 && m[2] >= 1 && m[2] <= 100);
  if (isDay(a.d) && moves.length && a.move >= 0 && a.move < moves.length) {
    s.active = {
      d: a.d, type: type(a.type), phase: Math.round(num(a.phase, 1, 4, s.phase)), moves, move: Math.floor(a.move), set: Math.round(num(a.set, 1, 20, 1)), full: num(a.full, 0, 20, 0),
      mode: ['preview', 'count', 'set', 'rest', 'feel', 'calm'].includes(a.mode) ? a.mode : 'preview',
      at: num(a.at, 0, 1e15, 0), pausedAt: num(a.pausedAt, 0, 1e15, 0), spent: num(a.spent, 0, 1e9, 0), ex: exRows(a.ex),
    };
  }
  s.settings = { voice: set.voice !== false, sound: set.sound !== false };
  return s;
}

/* ---------- daily plan ---------- */

const last = (list, n = 1) => list.slice(-n);
export const checkinOn = (s, d) => s.checkins.find((c) => c.d === d) || null;
export const sessionOn = (s, d) => last(s.sessions.filter((x) => x.d === d))[0] || null;

export const placePhase = (c) => (c.rest >= 3 || c.move > 4 || c.reach < 90 ? 1 : 2);

export function dayLevel(c) {
  if (c.rest >= 6 || c.move >= 7) return 'ease';
  if (c.rest >= 4 || c.move >= 5 || c.after === 'worse') return 'light';
  return 'full';
}

// Two weeks or more since the last session.
export const longBreak = (s, d) => { const x = last(s.sessions.filter((y) => y.d <= d))[0]; return !!x && daysBetween(x.d, d) >= 14; };

// What to do on day d, or null before the check-in.
export function today(s, d) {
  const c = checkinOn(s, d);
  if (!c) return null;
  const rested = longBreak(s, d), level = rested && dayLevel(c) === 'full' ? 'light' : dayLevel(c);
  const lastStrength = last(s.sessions.filter((x) => x.type === 'strength'))[0];
  const tooSoon = s.phase > 1 && lastStrength && daysBetween(lastStrength.d, d) <= 1;
  let type = 'strength', moves = PHASES[s.phase - 1].strength;
  if (level === 'ease') [type, moves] = ['ease', EASE];
  else if (tooSoon) [type, moves] = ['mobility', MOBILITY];
  else if (level === 'light') moves = moves.filter(([id]) => !EX[id].biceps).map(([id, sets, reps]) => [id, Math.max(1, sets - 1), reps]);
  return { type, level, day: type === 'strength' ? level : type, rested: rested && type === 'strength', moves, mins: estMinutes(moves) };
}

// The morning after is only worth asking about for a session in the last two days, not covered by a check-in yet.
export function askAfter(s, d) {
  const before = last(s.checkins.filter((c) => c.d < d))[0];
  return s.sessions.some((x) => x.d < d && daysBetween(x.d, d) <= 2 && (!before || x.d >= before.d));
}

// The answer given within two days of a session, or null.
export const morningAfter = (s, session) => s.checkins.find((c) => c.d > session.d && daysBetween(session.d, c.d) <= 2 && c.after)?.after || null;

// Both notes need check-ins from the last 7 days.
export function notices(s, d) {
  const endsWith = (list, n, test) => list.length >= n && last(list, n).every(test);
  const ease3 = (c) => dayLevel(c) === 'ease', week = s.checkins.filter((c) => c.d <= d && daysBetween(c.d, d) < 7), here = week.filter((c) => !s.phaseSince || c.d >= s.phaseSince);
  return {
    doctor: endsWith(week, 3, ease3),
    afterBreak: s.phase > 2 && s.phaseSince !== d && longBreak(s, d),
    stepDown: s.phase > 1 && (endsWith(here, 2, (c) => c.after === 'worse') || endsWith(here, 2, ease3)),
  };
}

/* ---------- moving up ---------- */

const GATES = {
  1: { sessions: 4, rest: 2, move: 3 },
  2: { sessions: 6, rest: 1, move: 2 },
  3: { sessions: 8, rest: 0, move: 1 },
};

// Sessions that count toward moving up: at least half the moves had a finished set.
const counts = (x) => x.ex.filter((e) => e.sets > 0).length * 2 >= x.of;
export const phaseSessions = (s) => s.sessions.filter((x) => counts(x) && x.phase === s.phase && (!s.phaseSince || x.d >= s.phaseSince));

// Checklist for the next phase. check: 'even' marks the one the user ticks.
export function gate(s) {
  const g = GATES[s.phase];
  if (!g) return [];
  const here = phaseSessions(s), count = (s.phase === 1 ? here : here.filter((x) => x.type === 'strength')).length;
  const calm = s.checkins.length - 1 - s.checkins.findLastIndex((c) => c.rest > g.rest || c.move > g.move);
  const row = (label, have, need, more) => ({ label, have: Math.min(have, need), need, done: have >= need, ...more });
  const rows = [
    row(s.phase === 1 ? 'Sessions' : 'Strength sessions', count, g.sessions),
    row('Calm check-ins in a row', calm, 3, { sub: `Resting ${g.rest}${g.rest ? ' or less' : ''}, moving ${g.move} or less` }),
  ];
  if (s.phase === 1) {
    const session = last(here)[0], reach = last(s.checkins)[0]?.reach || 0;
    rows.push(row('Lift to shoulder height', reach >= 90 ? 1 : 0, 1), row('Last session settled by morning', session && morningAfter(s, session) === 'same' ? 1 : 0, 1));
  } else rows.push(row('My left arm goes up as high as my right', s.even[s.phase] ? 1 : 0, 1, { check: 'even', sub: 'Tap when it’s true' }));
  return rows;
}

export const gateMet = (s) => s.phase < 4 && gate(s).every((r) => r.done);
export const changePhase = (s, to, d) => ({ ...s, phase: to, phaseSince: d, even: {} });

/* ---------- weights ---------- */

// The next weight to try, or null. Needs two good sessions in a row, both in the last two weeks, at the weight in use now.
export function nextWeight(s, id, d) {
  const spec = EX[id].weight, now = s.weights[id];
  if (!spec || now === undefined) return null;
  const rows = last(s.sessions.filter((x) => x.ex.some((e) => e.id === id)), 2);
  const good = (x) => {
    const e = x.ex.find((row) => row.id === id);
    return daysBetween(x.d, d) <= 14 && !longBreak(s, d) && e.sets > 0 && e.sets >= e.of && e.pain !== null && e.pain <= 2 && e.weight === now && morningAfter(s, x) !== 'worse';
  };
  return rows.length === 2 && rows.every(good) && (spec.max === null || now < spec.max) ? now + 1 : null;
}

/* ---------- words and summaries ---------- */

export const painWord = (n) => (n === 0 ? 'none' : n <= 3 ? 'mild' : n <= 5 ? 'noticeable' : n <= 7 ? 'strong' : 'severe');
export const reachWord = (deg) => (deg < 40 ? 'hip height' : deg < 75 ? 'chest height' : deg < 110 ? 'shoulder height' : deg < 140 ? 'eye level' : 'overhead');

// Monday to Sunday around d.
export function week(s, d) {
  const [y, m, day] = parts(d), monday = addDays(d, -((new Date(y, m - 1, day, 12).getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((x) => ({ d: x, moved: !!sessionOn(s, x), today: x === d, ahead: x > d }));
  return { days, count: days.filter((x) => x.moved).length, goal: PHASES[s.phase - 1].weekly };
}
