// Every exercise as pose(t): t 0 = start of the rep, 1 = end of the rep.
// Convention: metres, floor at y 0. The figure faces +z, its LEFT is +x.
// Limbs are world directions (up = upper arm or thigh, fore = forearm or shin),
// or a target for the wrist or ankle (to = world point, off = offset from the shoulder).
// pole: where the elbow or knee points. thumb: where the thumb points, which sets palm direction.
// shift: shoulder blade movement [out, toward the head, forward].
import * as P from './props.js';
import { SIZE } from './body.js';

const { ANKLE, PALM, GRIP } = SIZE;

const rad = Math.PI / 180;
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
// Direction in the side plane: 0 = straight down, 90 = forward, 180 = up.
const swing = (deg, x = 0) => [x, -Math.cos(deg * rad), Math.sin(deg * rad)];
// s: +1 = left side, -1 = right side.
const both = (f) => ({ armL: f(1), armR: f(-1) });

const restArm = (s) => ({ up: [0.13 * s, -1, -0.02], fore: [0.05 * s, -1, 0.2], pole: [0.3 * s, 0, -1], thumb: [-0.35 * s, 0, 1], curl: 22 });
const standLeg = (s) => ({ to: [0.1 * s, ANKLE, -0.02], pole: [0.15 * s, 0, 1], toe: [0.16 * s, 0, 1] });
const stand = () => ({
  root: { p: [0, 0.895, 0], r: [0, 0, 0] }, spine: [0, 0, 0], head: [0, 0, 0],
  ...both(restArm), legL: standLeg(1), legR: standLeg(-1),
});

const SEAT = 0.46;
const seated = (lean) => {
  const leg = (s) => ({ to: [0.15 * s, ANKLE, 0.42], pole: [0.1 * s, 0.5, 1], toe: [0.14 * s, 0, 1] });
  return {
    root: { p: [0, SEAT + 0.107, 0], r: [lean, 0, 0] }, spine: [0, 0, 0], head: [0, 0, 0],
    legL: leg(1), legR: leg(-1),
    armR: { to: [-0.15, SEAT + 0.2, 0.2], pole: [-0.7, -0.2, -0.8], dir: [0.06, -0.1, 1], thumb: [1, 0.1, 0], curl: 12 },
  };
};

// Face down on a surface at height h.
const prone = (h, lift) => {
  const leg = (s) => ({ up: [0.07 * s, -0.05, -1], fore: [0.03 * s, 0, -1], pole: [0, -1, 0], toe: [0.05 * s, -0.3, -1] });
  return { root: { p: [0, h + 0.138, -0.1], r: [90, 0, 0] }, spine: [-lift, 0, 0], head: [-8, 0, 0], legL: leg(1), legR: leg(-1) };
};

// Straight body pivoting over the ankles. lean = degrees from vertical.
const LEG = 0.8;
const plank = (lean, ankleY, toe) => {
  const leg = (s) => ({ to: [0.09 * s, ankleY, 0], pole: [0, -0.3, 1], toe });
  return {
    root: { p: [0, ankleY + LEG * Math.cos(lean * rad), LEG * Math.sin(lean * rad)], r: [lean, 0, 0] },
    spine: [0, 0, 0], head: [-6, 0, 0], legL: leg(1), legR: leg(-1),
  };
};

export const IDLE = {
  cam: [28, 6],
  pose: (t, reach) => {
    const p = stand();
    if (reach > 0) {
      const a = Math.max(4, reach);
      p.armL = { up: swing(a, 0.13), fore: swing(a + 6, 0.06), pole: mix([0.3, 0, -1], [0.5, -1, -0.2], Math.min(1, a / 80)), thumb: swing(a + 90), curl: 14 };
      p.spine = [-Math.max(0, reach - 130) * 0.08, 0, 0];
    }
    return p;
  },
};

// cam: [degrees around toward the figure's left, degrees above]. show: t of the most telling pose.
// close: frame from the knees up. arrow: shows the push direction during a hold (props.js arrow).
export const POSES = {
  pendulum: {
    cam: [58, 7], show: 1,
    props: () => P.counter([-0.36, 0.82, 0.78], [0.62, 0.5]),
    pose: (t) => {
      const a = mix(-25, 25, t);
      const leg = (s) => ({ to: [0.12 * s, ANKLE, -0.02], pole: [0.1 * s, 0, 1], toe: [0.14 * s, 0, 1] });
      return {
        root: { p: [0, 0.88, -0.12 + 0.02 * t], r: [56, 0, 0] }, spine: [14, 0, 0], head: [-12, 0, 0],
        legL: leg(1), legR: leg(-1),
        armL: { up: swing(a, 0.03), fore: swing(a + 4), pole: [0.3, 0, -1], thumb: swing(a + 90, -0.3), curl: 18 },
        armR: { to: [-0.24, 0.82 + PALM, 0.68], pole: [-0.8, -0.3, -0.5], dir: [0.15, 0, 1], thumb: [1, 0, 0], curl: 4 },
      };
    },
  },
  assistedRaise: {
    cam: [52, 5], show: 1, close: true,
    pose: (t) => {
      const a = mix(22, 150, t), r = mix(0.46, 0.497, t);
      const arm = (s) => ({
        off: [-0.142 * s, -Math.cos(a * rad) * r, Math.sin(a * rad) * r],
        pole: mix([0.4 * s, -0.2, -1], [0.5 * s, -1, -0.2], t), dir: swing(a + 4, -0.12 * s), thumb: swing(a + 90), grip: true,
      });
      return { ...stand(), ...both(arm), spine: [-3 * t, 0, 0], head: [-8 * t, 0, 0] };
    },
  },
  isoAbduction: {
    cam: [-30, 12], show: 1, close: true,
    props: () => P.wallSide(0.292),
    arrow: () => P.arrow({ at: [0.17, 1.31, 0.3] }),
    pose: (t) => ({
      ...stand(),
      armL: { up: [0.21 + 0.012 * t, -1, 0.02], fore: [0.075, 0.02, 1], pole: [0.3, -0.2, -1], dir: [0.02, 0.02, 1], thumb: [0, 1, 0], curl: 10 },
    }),
  },
  isoRotation: {
    cam: [-32, 36], show: 1, close: true,
    props: () => P.wallSide(0.261),
    arrow: () => P.arrow({ at: [0.196, 1.41, 0], around: 0.3 }),
    pose: (t) => ({
      ...stand(),
      armL: { up: [0.04, -1, 0.02], fore: [0.11 + 0.015 * t, 0.02, 1], pole: [0, -0.2, -1], dir: [0.02, 0.02, 1], thumb: [0, 1, 0], curl: 8 },
    }),
  },
  bladeSet: {
    cam: [38, 42], show: 1, close: true,
    props: () => P.bed(0.42, 0.74, 2.0, [0, -0.22]),
    arrow: () => [1, -1].map((s) => P.arrow({ at: [0.12 * s, 0.8, 0.3], flat: s > 0 ? 205 : -25, size: 0.95 })),
    pose: (t) => ({
      ...prone(0.42, 1 + 5 * t),
      head: [-8 - 4 * t, 0, 0],
      ...both((s) => ({
        up: [0.22 * s, -0.06 - 0.12 * t, -1], fore: [0.02 * s, -0.2 - 0.06 * t, -1], pole: [0.5 * s, 1, 0], thumb: [-0.3 * s, -1, 0], curl: 14,
        shift: [-0.03 * t, 0.004 * t, -0.055 * t],
      })),
    }),
  },
  crossStretch: {
    cam: [12, 8], show: 1, close: true,
    pose: (t) => ({
      ...stand(),
      armL: { to: mix([-0.17, 1.35, 0.33], [-0.24, 1.39, 0.22], t), pole: [0.7, -0.5, 1], thumb: [0, 1, 0.2], curl: 14, shift: [-0.02 * t, 0, 0.03] },
      armR: { to: mix([-0.06, 1.3, 0.33], [-0.09, 1.33, 0.25], t), pole: [-0.6, -1, 0.1], dir: [0.75, 0.75, -0.12], thumb: [-0.6, 0.7, 0], curl: 40 },
      spine: [0, -4 * t, 0],
    }),
  },
  row: {
    cam: [66, 10], show: 1, hold: 'dumbbell',
    props: () => P.bench(0.415, 1.25, [-0.14, -0.06], 'z'),
    pose: (t) => ({
      root: { p: [0, 0.885, -0.3], r: [82, 0, 0] }, spine: [5, 0, 0], head: [-10, 0, 0],
      legL: { to: [0.17, ANKLE, -0.34], pole: [0.12, 0, 1], toe: [0.14, 0, 1] },
      legR: { up: [-0.06, -1, 0.04], fore: [0, -0.02, -1], pole: [0, 0, 1], toe: [0, -0.25, -1] },
      armR: { to: [-0.16, 0.415 + PALM, 0.26], pole: [-0.5, 0, -1], dir: [0, 0, 1], thumb: [1, 0, 0], curl: 4 },
      armL: { up: swing(mix(4, -64, t), 0.1), fore: swing(4, 0.02), pole: mix([0.2, 0, -1], [0.2, 1, -0.2], t), thumb: [0, 0, 1], grip: true, shift: [0, 0, 0.012 - 0.032 * t] },
    }),
  },
  sideRotation: {
    cam: [-36, 22], show: 1, hold: 'dumbbell',
    props: () => [P.mat([-0.02, 0.1], [2.0, 0.8]), P.pillow([-0.73, 0.02], [0.28, 0.18, 0.38])],
    pose: (t) => {
      const a = mix(-22, 72, t) * rad;
      return {
        root: { p: [0.09, 0.209, 0], r: [0, 0, 82] }, spine: [0, 0, 0], head: [6, 0, 2],
        legL: { up: [0.72, -0.1, 0.66], fore: [0.76, -0.14, -0.62], pole: [0.5, 0, 1], toe: [0.75, -0.1, 0.6] },
        legR: { up: [0.82, -0.02, 0.55], fore: [0.72, -0.01, -0.68], pole: [0.5, 0, 1], toe: [0.75, 0, 0.6] },
        armR: { up: [-0.35, -0.02, 1], fore: [-1, 0, 0.15], pole: [0.4, 0, 1], thumb: [0, 1, 0.3], curl: 16 },
        armL: { up: [1, -0.1, 0.06], fore: [0.04, Math.sin(a), Math.cos(a)], pole: [0.3, 0, -1], thumb: [-1, 0, 0], grip: true },
      };
    },
  },
  slowCurl: {
    cam: [64, 7], show: 0.8, hold: 'dumbbell', close: true,
    pose: (t) => ({
      ...stand(),
      armL: { up: [0.22, -1, 0.03], fore: swing(mix(14, 132, t), mix(0.3, 0.06, t)), pole: [0.1, 0, -1], thumb: [1, 0, 0], grip: true },
    }),
  },
  proneT: {
    cam: [24, 20], show: 1, hold: 'light',
    props: () => P.bench(0.64, 1.35, [0, -0.2], 'z'),
    pose: (t) => {
      const a = mix(4, 92, t) * rad;
      const d = [Math.sin(a), -Math.cos(a), 0.12 * t];
      return {
        ...prone(0.64, 4),
        armL: { up: d, fore: d, pole: [0, 0.1, -1], thumb: [0, 0, 1], grip: true, shift: [-0.012 * t, 0, -0.015 * t] },
        armR: { up: [-0.12, -1, 0.1], fore: [0.1, -1, 0.1], pole: [-0.5, 0, -1], thumb: [0.2, 0, 1], curl: 24 },
      };
    },
  },
  scaption: {
    cam: [16, 22], show: 1, hold: 'light', close: true,
    pose: (t) => {
      const a = mix(10, 90, t) * rad;
      const d = [Math.cos(30 * rad) * Math.sin(a), -Math.cos(a), Math.sin(30 * rad) * Math.sin(a)];
      return { ...stand(), armL: { up: d, fore: d, pole: mix([0.2, 0, -1], [0.3, -1, -0.4], t), thumb: mix([0, 0, 1], [0, 1, 0], t), grip: true } };
    },
  },
  wallPushup: {
    cam: [114, 7], show: 1,
    props: () => P.wallFront(0.8),
    pose: (t) => ({
      ...plank(mix(12, 22, t), ANKLE, [0, 0, 1]),
      ...both((s) => ({
        to: [0.21 * s, 1.29, 0.8 - PALM], pole: [0.75 * s, -1, -0.3], dir: [0, 1, 0.06], thumb: [-s, 0.2, 0], curl: 0,
        shift: [0, 0, 0.025 * (1 - t)],
      })),
    }),
  },
  palmTurn: {
    cam: [34, 20], show: 0.75, hold: 'hammer',
    props: () => P.bench(SEAT, 1.15, [0, -0.06], 'x'),
    pose: (t) => {
      const a = Math.PI * mix(0.02, 0.98, t);
      return {
        ...seated(44), spine: [18, 0, 0], head: [0, 0, 0],
        armL: { to: [0.16, 0.575, 0.54], pole: [0.25, -0.6, -1], thumb: [-Math.cos(a), Math.sin(a), 0], grip: true },
      };
    },
  },
  benchPushup: {
    cam: [66, 9], show: 1,
    props: () => P.bench(SEAT, 1.15, [0, 1.17], 'x'),
    pose: (t) => ({
      ...plank(mix(54, 66, t), 0.212, [0, -1, 0.55]),
      ...both((s) => ({
        to: [0.21 * s, SEAT + PALM, 1.12], pole: [0.7 * s, 0.1, -1], dir: [0, 0, 1], thumb: [-s, 0, 0.2], curl: 0,
        shift: [0, 0, 0.025 * (1 - t)],
      })),
    }),
  },
  press: {
    cam: [34, 5], show: 1, hold: 'dumbbell', close: true,
    props: () => P.bench(SEAT, 1.15, [0, -0.06], 'x'),
    pose: (t) => ({
      ...seated(0),
      armL: { off: mix([0.1, 0, 0.16], [0.03, 0.59, 0.02], t), pole: [0.6, -1, 0.5], dir: [0, 1, 0.02], thumb: [0.15, 0, -1], grip: true },
    }),
  },
  assistedPullup: {
    cam: [34, 3], show: 1,
    props: () => [P.bar(1.97, 0.15), P.bench(SEAT, 1.15, [0, 0.06], 'x')],
    pose: (t) => {
      const leg = (s) => ({ to: [0.1 * s, SEAT + ANKLE, 0], pole: [0.25 * s, 0, 1], toe: [0.14 * s, 0, 1] });
      return {
        root: { p: mix([0, 0.9, -0.16], [0, 1.358, -0.05], t), r: [mix(6, -4, t), 0, 0] }, spine: [-4, 0, 0], head: [mix(-14, -4, t), 0, 0],
        legL: leg(1), legR: leg(-1),
        ...both((s) => ({ to: [0.25 * s, 1.97 + GRIP[1], 0.15 - GRIP[0]], pole: [0.6 * s, -1, 0.15], dir: [0, 1, 0], thumb: [-s, 0, 0], grip: true })),
      };
    },
  },
};
