// Development only: fills the app with example data on localhost. ?seed=fresh|day2|week3|readyup|sore|done
import { fresh, dayOf, addDays } from './logic.js';
import { PHASES, MOBILITY } from './content.js';
import { replace } from './store.js';

const D = dayOf(), ago = (n) => addDays(D, -n);
const c = (n, rest, move, reach, after = null) => ({ d: ago(n), rest, move, reach, after });
const s = (n, phase, type = 'strength', weights = {}) => ({
  d: ago(n), t: Date.now() - n * 864e5, phase, type, mins: 11 + n % 4,
  ex: (type === 'mobility' ? MOBILITY : PHASES[phase - 1].strength).map(([id, sets, reps]) => ({ id, sets, of: sets, reps, weight: weights[id] ?? null, pain: 2 })),
});
const base = (started, phase, more) => ({ ...fresh(), profile: { started: ago(started), cue: 'After work', flagsClearedAt: ago(started), flagged: false }, phase, phaseSince: ago(started), ...more });
const lb = (row, sideRotation, slowCurl) => ({ row, sideRotation, slowCurl });

const SEEDS = {
  fresh,
  day2: () => base(1, 1, { checkins: [c(1, 4, 5, 80)], sessions: [s(1, 1)] }),
  week3: () => base(20, 2, {
    phaseSince: ago(11), weights: lb(7, 3, 4),
    checkins: [c(20, 5, 7, 75), c(19, 5, 6, 75), c(18, 4, 6, 80, 'same'), c(16, 4, 6, 85, 'worse'), c(15, 4, 5, 85, 'same'), c(14, 3, 5, 90), c(13, 3, 4, 95, 'same'), c(12, 2, 3, 100, 'same'), c(11, 2, 3, 100, 'same'), c(9, 2, 4, 105, 'worse'), c(8, 2, 3, 110, 'same'), c(6, 2, 3, 115, 'same'), c(5, 1, 3, 120, 'same'), c(3, 1, 2, 125, 'same'), c(2, 1, 2, 130, 'same'), c(0, 1, 2, 135)],
    sessions: [s(19, 1), s(17, 1), s(16, 1), s(14, 1), s(13, 1), s(12, 1), s(11, 2, 'strength', lb(5, 2, 2)), s(9, 2, 'mobility'), s(8, 2, 'strength', lb(6, 2, 3)), s(6, 2, 'strength', lb(7, 2, 4)), s(5, 2, 'mobility'), s(3, 2, 'strength', lb(7, 3, 4))],
  }),
  readyup: () => base(7, 1, { checkins: [c(7, 4, 5, 80), c(5, 3, 4, 85, 'same'), c(3, 2, 3, 90, 'same'), c(1, 2, 3, 95, 'same'), c(0, 1, 2, 100, 'same')], sessions: [s(6, 1), s(4, 1), s(2, 1), s(1, 1)] }),
  sore: () => base(4, 1, { checkins: [c(4, 4, 5, 80), c(2, 5, 6, 80, 'same'), c(0, 7, 8, 60, 'worse')], sessions: [s(3, 1), s(1, 1)] }),
  done: () => base(3, 1, { checkins: [c(3, 4, 5, 80), c(1, 3, 4, 85, 'same'), c(0, 3, 4, 90, 'same')], sessions: [s(2, 1), s(1, 1), s(0, 1)] }),
};

export const seed = (name) => replace((SEEDS[name] || fresh)());
