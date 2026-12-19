// Stage props. Each function returns a three.js object standing on the floor.
import * as T from './vendor/three.module.min.js';

const propMat = new T.MeshStandardMaterial({ color: 0x465159, roughness: 0.9 });
const softMat = new T.MeshStandardMaterial({ color: 0x56636c, roughness: 0.95 });
const wallMat = new T.MeshStandardMaterial({ color: 0x4d5962, roughness: 1 });
const metalMat = new T.MeshStandardMaterial({ color: 0x8b979f, roughness: 0.45, metalness: 0.3 });

const mesh = (geo, mat, p) => {
  const m = new T.Mesh(geo, mat);
  m.position.set(...p);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const group = (...kids) => { const g = new T.Group(); g.add(...kids); return g; };

// Box centred on the origin with rounded corners (seen from above) and softened edges.
function slab(w, h, d, r = 0.03, bevel = 0.012) {
  const x = w / 2 - bevel, z = d / 2 - bevel;
  r = Math.min(r, x, z);
  const s = new T.Shape();
  s.moveTo(-x + r, -z);
  s.lineTo(x - r, -z); s.absarc(x - r, -z + r, r, -Math.PI / 2, 0);
  s.lineTo(x, z - r); s.absarc(x - r, z - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, z); s.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -z + r); s.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5);
  const g = new T.ExtrudeGeometry(s, { depth: h - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: bevel > 0.03 ? 12 : 4, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -h / 2 + bevel, 0);
  return g;
}

export function bench(h, len, [x, z], axis) {
  const pad = 0.075, w = 0.3;
  const legH = h - pad - 0.03;
  const g = group(
    mesh(slab(w, pad, len, 0.05, 0.022), softMat, [0, h - pad / 2, 0]),
    mesh(slab(0.08, 0.035, len - 0.16, 0.01, 0.006), propMat, [0, h - pad - 0.016, 0]),
  );
  for (const s of [-1, 1]) {
    g.add(mesh(slab(0.06, legH, 0.06, 0.015, 0.006), propMat, [0, legH / 2, s * (len / 2 - 0.16)]));
    g.add(mesh(slab(w + 0.08, 0.035, 0.07, 0.02, 0.008), propMat, [0, 0.018, s * (len / 2 - 0.16)]));
  }
  if (axis === 'x') g.rotation.y = Math.PI / 2;
  g.position.set(x, 0, z);
  return g;
}

export function bed(h, w, len, [x, z]) {
  const g = group(
    mesh(slab(w, 0.18, len, 0.07, 0.04), softMat, [0, h - 0.09, 0]),
    mesh(slab(w - 0.04, 0.1, len - 0.04, 0.05, 0.01), propMat, [0, h - 0.23, 0]),
  );
  const leg = h - 0.28;
  for (const i of [-1, 1]) for (const j of [-1, 1]) g.add(mesh(slab(0.05, leg, 0.05, 0.02, 0.005), propMat, [i * (w / 2 - 0.09), leg / 2, j * (len / 2 - 0.1)]));
  g.position.set(x, 0, z);
  return g;
}

export const counter = ([x, h, z], [w, d]) => group(
  mesh(slab(w, 0.045, d, 0.02, 0.01), softMat, [x, h - 0.022, z]),
  mesh(slab(w - 0.06, h - 0.045, d - 0.08, 0.015, 0.006), propMat, [x, (h - 0.045) / 2, z + 0.02]),
);

export const wallSide = (x) => mesh(slab(0.07, 1.95, 1.35, 0.02, 0.01), wallMat, [x + 0.035, 0.975, 0.12]);
export const wallFront = (z) => mesh(slab(1.15, 1.95, 0.07, 0.02, 0.01), wallMat, [0, 0.975, z + 0.035]);
export const mat = ([x, z], [w, d]) => mesh(slab(w, 0.025, d, 0.06, 0.008), propMat, [x, 0.0125, z]);
export const pillow = ([x, z], [w, h, d]) => mesh(slab(w, h, d, 0.08, 0.06), softMat, [x, h / 2 + 0.02, z]);

export function bar(h, z) {
  const g = group(mesh(new T.CylinderGeometry(0.015, 0.015, 1.3, 20).rotateZ(Math.PI / 2), metalMat, [0, h, z]));
  for (const s of [-1, 1]) {
    g.add(mesh(slab(0.05, h + 0.04, 0.05, 0.02, 0.006), propMat, [s * 0.65, (h + 0.04) / 2, z]));
    g.add(mesh(slab(0.08, 0.03, 0.6, 0.02, 0.008), propMat, [s * 0.65, 0.015, z]));
  }
  return g;
}

// Hand-held weights lie along z, centred on the grip.
const plate = (r, len, z) => {
  const c = 0.008;
  const pts = [[0, 0], [r - c, 0], [r, c], [r, len - c], [r - c, len], [0, len]].map(([x, y]) => new T.Vector2(x, y));
  return mesh(new T.LatheGeometry(pts, 32).rotateX(Math.PI / 2), softMat, [0, 0, z]);
};
const handle = (len, z = 0) => mesh(new T.CylinderGeometry(0.013, 0.013, len, 16).rotateX(Math.PI / 2), metalMat, [0, 0, z]);
export const HELD = {
  dumbbell: () => group(handle(0.15), plate(0.048, 0.055, 0.068), plate(0.048, 0.055, -0.121)),
  light: () => group(handle(0.15), plate(0.034, 0.038, 0.066), plate(0.034, 0.038, -0.104)),
  hammer: () => group(handle(0.22, 0.04), plate(0.046, 0.05, 0.13), plate(0.046, 0.05, -0.114)),
};

// Flat arrow in the accent color. flat: degrees, lies horizontal and points that way (0 = +x).
// around: curves around the point `at` with that radius, in the horizontal plane, turning toward +x.
const arrowMat = new T.MeshBasicMaterial({ color: 0xE4F03C, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false });
const edgeMat = new T.MeshBasicMaterial({ color: 0x1A2025, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false });
export const showArrow = (amount) => { arrowMat.opacity = amount; edgeMat.opacity = amount * 0.8; };
export function arrow({ at, flat = null, around = 0, size = 1 }) {
  const w = 0.02 * size, head = 0.05 * size, L = 0.19 * size;
  // grow: how far the outline sits outside the arrow.
  const shape = (grow) => {
    const s = new T.Shape(), W = w + grow, H = head + grow * 1.6;
    if (around) {
      // Angles run from straight ahead, so the arrow sweeps outward into the wall.
      const from = -0.62 - grow * 3, to = -0.14 - grow, tip = 0.06 + grow * 4;
      const pt = (angle, r) => [Math.sin(angle) * r, Math.cos(angle) * r];
      for (let i = 0; i <= 12; i++) s[i ? 'lineTo' : 'moveTo'](...pt(from + (to - from) * i / 12, around + W));
      s.lineTo(...pt(to, around + H));
      s.lineTo(...pt(tip, around));
      s.lineTo(...pt(to, around - H));
      for (let i = 12; i >= 0; i--) s.lineTo(...pt(from + (to - from) * i / 12, around - W));
      return new T.ShapeGeometry(s).rotateX(Math.PI / 2);
    }
    const x0 = -L / 2 - grow, x1 = L / 2 - head * 1.4 - grow, x2 = L / 2 + grow * 1.8;
    s.moveTo(x0, -W);
    for (const [x, y] of [[x1, -W], [x1, -H], [x2, 0], [x1, H], [x1, W], [x0, W]]) s.lineTo(x, y);
    const g = new T.ShapeGeometry(s);
    return flat === null ? g : g.rotateX(-Math.PI / 2).rotateY(flat * Math.PI / 180);
  };
  // A dark edge keeps yellow readable against the pale body and the yellow arm.
  const g = group(new T.Mesh(shape(0.008), edgeMat), new T.Mesh(shape(0), arrowMat));
  g.children.forEach((m, i) => { m.renderOrder = 2 + i; });
  g.position.set(...at);
  return g;
}

// The half circle the hand travels when the arm is raised forward. dial.children: [track, filled part].
export function dial(center, radius) {
  const ring = (w, mat) => new T.Mesh(new T.RingGeometry(radius - w, radius + w, 120, 1, -Math.PI / 2, Math.PI).rotateY(-Math.PI / 2), mat);
  const g = group(
    ring(0.011, new T.MeshBasicMaterial({ color: 0x465159, side: T.DoubleSide, toneMapped: false })),
    ring(0.017, new T.MeshBasicMaterial({ color: 0xE4F03C, side: T.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })),
  );
  g.position.set(...center);
  return g;
}
