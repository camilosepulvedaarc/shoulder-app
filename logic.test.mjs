// node logic.test.mjs
import assert from 'node:assert/strict';
import * as L from './logic.js';

const c = (d, rest, move, reach = 100, after = null) => ({ d, rest, move, reach, after });
const did = (n) => ['pendulum', 'row', 'press', 'bladeSet', 'slowCurl'].slice(0, n).map((id) => ({ id, sets: 1, of: 1, reps: 8, weight: null, pain: 2 }));
const s = (d, phase = 1, type = 'strength', ex = did(5)) => ({ d, t: 0, phase, type, of: 5, ex, mins: 10 });
const state = (x) => ({ ...L.fresh(), phaseSince: '2026-01-01', ...x });

// Dates, across both US clock changes and a leap day
assert.equal(L.addDays('2026-03-07', 2), '2026-03-09');
assert.equal(L.addDays('2026-11-01', 1), '2026-11-02');
assert.equal(L.daysBetween('2026-03-07', '2026-03-09'), 2);
assert.equal(L.addDays('2028-02-28', 1), '2028-02-29');

// Pacing
assert.deepEqual([L.setPosition([2, 1, 3], 3, 6.5).rep, L.setPosition([2, 1, 3], 3, 2.5).stage, L.setPosition([2, 1, 3], 3, 18).done], [2, 'hold', true]);

// Starting phase
assert.equal(L.placePhase(c('', 3, 0)), 1);
assert.equal(L.placePhase(c('', 2, 5)), 1);
assert.equal(L.placePhase(c('', 2, 4, 85)), 1);
assert.equal(L.placePhase(c('', 0, 0, 180)), 2);

// Day level
assert.equal(L.dayLevel(c('', 6, 0)), 'ease');
assert.equal(L.dayLevel(c('', 0, 7)), 'ease');
assert.equal(L.dayLevel(c('', 4, 0)), 'light');
assert.equal(L.dayLevel(c('', 1, 1, 90, 'worse')), 'light');
assert.equal(L.dayLevel(c('', 3, 4)), 'full');

// Today
const D = '2026-05-10', Y = '2026-05-09';
assert.equal(L.today(state({}), D), null);
assert.equal(L.today(state({ checkins: [c(D, 1, 1)], sessions: [s(Y)] }), D).type, 'strength');
assert.equal(L.today(state({ phase: 2, checkins: [c(D, 1, 1)], sessions: [s(Y, 2)] }), D).type, 'mobility');
assert.equal(L.today(state({ phase: 2, checkins: [c(D, 1, 1)], sessions: [s('2026-05-08', 2)] }), D).type, 'strength');
assert.equal(L.today(state({ phase: 2, checkins: [c(D, 8, 1)], sessions: [s(Y, 2)] }), D).type, 'ease');
const light = L.today(state({ phase: 2, checkins: [c(D, 4, 1)] }), D);
assert.deepEqual(light.moves, [['pendulum', 1, 10], ['row', 2, 8], ['sideRotation', 1, 10], ['bladeSet', 1, 10]]);

// The morning-after question
assert.equal(L.askAfter(state({ checkins: [c(Y, 1, 1)], sessions: [s(Y)] }), D), true);
assert.equal(L.askAfter(state({ checkins: [c(Y, 1, 1)], sessions: [s('2026-05-08')] }), D), false);
assert.equal(L.askAfter(state({}), D), false);
assert.equal(L.askAfter(state({ checkins: [c('2026-05-06', 1, 1)], sessions: [s('2026-05-07')] }), D), false);

// A long break
const away = (phase, rest = 1, gap = 14) => state({ phase, checkins: [c(D, rest, 1)], sessions: [s(L.addDays(D, -gap), phase)] });
assert.deepEqual([L.today(away(3), D).day, L.today(away(3), D).rested, L.today(away(3, 7), D).day, L.today(away(3, 1, 13), D).day], ['light', true, 'ease', 'full']);
assert.deepEqual([2, 3].map((p) => L.notices(away(p), D).afterBreak), [false, true]);

// Notices
const ease = ['2026-05-08', Y, D].map((d) => c(d, 7, 7));
assert.deepEqual(L.notices(state({ phase: 2, checkins: ease }), D), { doctor: true, afterBreak: false, stepDown: true });
assert.deepEqual(L.notices(state({ phase: 2, phaseSince: D, checkins: ease }), D), { doctor: true, afterBreak: false, stepDown: false });
assert.equal(L.notices(state({ phase: 1, checkins: ease }), D).stepDown, false);
assert.equal(L.notices(state({ phase: 2, checkins: [c(Y, 1, 1, 90, 'worse'), c(D, 1, 1, 90, 'worse')] }), D).stepDown, true);
assert.deepEqual(L.notices(state({ phase: 2, checkins: ease }), '2026-05-16'), { doctor: false, afterBreak: false, stepDown: false });

// Gates
const four = ['2026-05-04', '2026-05-05', '2026-05-06', '2026-05-08'].map((d) => s(d));
const calm = ['2026-05-05', '2026-05-06'].map((d) => c(d, 2, 3));
assert.equal(L.gateMet(state({ sessions: four, checkins: [...calm, c(Y, 1, 2, 90, 'same')] })), true);
assert.equal(L.gateMet(state({ sessions: four, checkins: [...calm, c(Y, 1, 2, 85, 'same')] })), false);
assert.equal(L.gateMet(state({ sessions: four, checkins: [...calm, c(Y, 1, 2, 90, 'worse')] })), false);
assert.equal(L.gateMet(state({ sessions: four, checkins: [c('2026-05-06', 3, 3), c(Y, 1, 2, 90, 'same')] })), false);
// Never asked, or asked too late, is not an answer
assert.equal(L.gateMet(state({ sessions: four, checkins: [...calm, c(Y, 1, 2, 90)] })), false);
assert.equal(L.gateMet(state({ sessions: four, checkins: [...calm, c('2026-05-11', 1, 2, 90, 'same')] })), false);
// Half the moves make a session count
const partly = (n) => state({ sessions: [...four.slice(0, 3), s('2026-05-08', 1, 'strength', did(n))], checkins: [...calm, c(Y, 1, 2, 90, 'same')] });
assert.deepEqual([L.gateMet(partly(3)), L.gateMet(partly(2))], [true, false]);
const two = state({ phase: 2, sessions: Array.from({ length: 6 }, (_, i) => s(L.addDays('2026-04-01', i * 2), 2)), checkins: ease.map((x) => c(x.d, 1, 2)) });
assert.equal(L.gateMet(two), false);
assert.equal(L.gateMet({ ...two, even: { 2: true } }), true);
assert.deepEqual(L.gate(state({ phase: 4 })), []);
const moved = L.changePhase({ ...two, even: { 2: true } }, 3, D);
assert.deepEqual([moved.phase, moved.even, L.gate(moved)[0].have], [3, {}, 0]);

// Weight suggestions
const row = (pain, weight = 5, sets = 3) => [{ id: 'row', sets, of: 3, reps: 8, weight, pain }];
const pair = (a, b, w = 5, checkins = [], d = '2026-05-05') => L.nextWeight(state({ weights: { row: w }, checkins, sessions: [s('2026-05-01', 2, 'strength', a), s('2026-05-03', 2, 'strength', b)] }), 'row', d);
assert.equal(pair(row(2), row(2)), 6);
assert.equal(pair(row(2), row(4)), null);
assert.equal(pair(row(2), row(2, 5, 2)), null);
assert.equal(pair(row(2), row(2, 6), 6), null);
assert.equal(pair(row(2), row(2), 5, [c('2026-05-04', 1, 1, 90, 'worse')]), null);
const curl = [{ id: 'sideRotation', sets: 2, of: 2, reps: 10, weight: 10, pain: 0 }];
assert.equal(L.nextWeight(state({ weights: { sideRotation: 10 }, sessions: [s('2026-05-01', 2, 'strength', curl), s('2026-05-03', 2, 'strength', curl)] }), 'sideRotation', '2026-05-05'), null);
assert.equal(pair(row(2), row(2), 5, [], '2026-05-15'), 6);
assert.equal(pair(row(2), row(2), 5, [], '2026-05-16'), null);
assert.equal(pair(row(2), row(2), 5, [], '2026-05-17'), null);

// Broken data
assert.deepEqual(L.clean(null), L.fresh());
assert.deepEqual(L.clean({ checkins: 'x', sessions: [null, { d: 'nope' }], phase: '9', weights: { row: '<b>' }, active: { d: D, moves: [['nope', 1, 1]] } }), L.fresh());
assert.equal(L.clean({ profile: { cue: '<img>' } }).profile.cue, null);
assert.deepEqual(L.clean(JSON.parse(JSON.stringify(two))), two.profile.started ? two : { ...two });

// Week runs Monday to Sunday (2026-05-10 is a Sunday)
const w = L.week(state({ sessions: [s('2026-05-04'), s('2026-05-04'), s(D), s('2026-05-03')] }), D);
assert.deepEqual([w.days[0].d, w.days[6].d, w.count, w.goal], ['2026-05-04', D, 2, 5]);

console.log('logic ok');
