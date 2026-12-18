// The mannequin's shapes and material. Posing happens in figure.js.
import * as T from './vendor/three.module.min.js';

// Metres. The figure is about 1.78 tall, 7.5 heads.
export const SIZE = {
  UPPER: 0.285, FORE: 0.25, THIGH: 0.425, SHIN: 0.42,
  SHOULDER: [0.182, 0.482, -0.005], HIP: [0.088, 0, 0], WAIST: 0.17,
  // Where a held handle sits in the hand: toward the palm, and down from the wrist.
  GRIP: [0.012, -0.066],
};
const { UPPER, FORE, THIGH, SHIN, WAIST, HIP } = SIZE;

// Rings along y, smoothed and closed with round ends, top first.
// ring: [y, halfWidth, front, back, xOffset, zOffset, squareness]
function outline(rings, { sub = 5, caps = [1, 1] } = {}) {
  const full = rings.map((r) => [r[0], r[1], r[2], r[3], r[4] || 0, r[5] || 0, r[6] || 2]);
  const last = full.length - 1;
  const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  const out = [];
  for (let i = 0; i < last; i++) {
    const a = full[Math.max(0, i - 1)], b = full[i], c = full[i + 1], d = full[Math.min(last, i + 2)];
    for (let k = 0; k < sub; k++) out.push(b.map((_, j) => spline(a[j], b[j], c[j], d[j], k / sub)));
  }
  out.push(full[last]);
  // Rounded ends: shrink the end ring along a quarter circle.
  const cap = (ring, dir, size) => {
    const h = Math.min(ring[1], (ring[2] + ring[3]) / 2) * size;
    return [1, 2, 3, 4, 5, 6, 7].map((k) => {
      const a = k / 7 * Math.PI / 2, s = Math.max(0.002, Math.cos(a));
      return [ring[0] + dir * h * Math.sin(a), ring[1] * s, ring[2] * s, ring[3] * s, ring[4], ring[5], ring[6]];
    });
  };
  const dir = Math.sign(full[last][0] - full[0][0]);
  const all = [...cap(full[0], -dir, caps[0]).reverse(), ...out, ...cap(full[last], dir, caps[1])];
  return dir > 0 ? all.reverse() : all;
}

// Smooth solid through rings.
function loft(rings, { seg = 36, ...opts } = {}) {
  const all = outline(rings, opts), pos = [], idx = [];
  // Triangles face outward because the rings run top to bottom.
  for (const [y, w, f, b, ox, oz, e] of all) {
    for (let i = 0; i < seg; i++) {
      const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), n = 2 / e;
      pos.push(ox + w * Math.sign(c) * Math.abs(c) ** n, y, oz + (s > 0 ? f : b) * Math.sign(s) * Math.abs(s) ** n);
    }
  }
  for (let r = 0; r < all.length - 1; r++) {
    for (let i = 0; i < seg; i++) {
      const a = r * seg + i, b = r * seg + (i + 1) % seg;
      idx.push(a, b, a + seg, b, b + seg, a + seg);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const TORSO = [
  [-0.17, 0.012, 0.012, 0.012],
  [-0.13, 0.045, 0.035, 0.045],
  [-0.085, 0.1, 0.064, 0.08],
  [-0.035, 0.146, 0.082, 0.1],
  [0.03, 0.163, 0.09, 0.103],
  [0.1, 0.15, 0.09, 0.082],
  [0.175, 0.13, 0.086, 0.07],
  [0.26, 0.14, 0.098, 0.082],
  [0.35, 0.162, 0.116, 0.1, 0, 0, 2.2],
  [0.42, 0.178, 0.12, 0.106, 0, 0, 2.3],
  [0.475, 0.182, 0.1, 0.1, 0, 0, 2.2],
  [0.513, 0.164, 0.074, 0.088],
  [0.541, 0.118, 0.058, 0.075],
  [0.565, 0.078, 0.051, 0.066],
  [0.592, 0.057, 0.049, 0.058],
];

const neckGeo = () => loft([
  [0.1, 0.05, 0.045, 0.05, 0, 0.012],
  [0.05, 0.051, 0.05, 0.052, 0, 0.008],
  [0.0, 0.054, 0.052, 0.056, 0, 0.003],
  [-0.05, 0.064, 0.056, 0.062],
], { sub: 4 });

// An egg: full at the crown and back, narrowing forward to the chin.
const headGeo = () => {
  const rings = [];
  for (let i = 0; i <= 18; i++) {
    const a = (0.015 + 0.97 * i / 18) * Math.PI, y = Math.cos(a), r = Math.sin(a) ** 0.92 * (1 + 0.16 * y), jaw = Math.max(0, -y);
    rings.push([0.092 + 0.122 * y, 0.077 * r, 0.087 * r, 0.104 * r * (1 - 0.12 * jaw), 0, 0.014 + 0.03 * jaw * jaw]);
  }
  const g = loft(rings, { seg: 112, sub: 3, caps: [0.05, 0.05] }), p = g.attributes.position;
  const bump = (d, w) => Math.exp(-(d * d) / (w * w));
  // A hint of brow, eye hollows and nose, so it is always clear which way the figure faces.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (z < 0.03) continue;
    const nose = T.MathUtils.smoothstep(0.132 - y, 0, 0.066) * T.MathUtils.smoothstep(y, -0.03, 0.08);
    const eyes = bump(Math.abs(x) - 0.032, 0.022) * bump(y - 0.1, 0.02);
    p.setZ(i, z + 0.013 * nose * bump(x, 0.016) - 0.005 * eyes);
  }
  g.computeVertexNormals();
  return g;
};

// s: +1 for the left side, -1 for the right. The front of a limb is +z.
const upperArmGeo = (s) => loft([
  [0.0, 0.053, 0.058, 0.056],
  [-0.045, 0.057, 0.06, 0.057, 0.005 * s],
  [-0.095, 0.052, 0.053, 0.051, 0.005 * s, 0.001],
  [-0.15, 0.043, 0.05, 0.046, 0, 0.004],
  [-0.2, 0.039, 0.045, 0.043, 0, 0.003],
  [-0.245, 0.036, 0.036, 0.037],
  [-UPPER, 0.037, 0.034, 0.036],
]);
const foreArmGeo = () => loft([
  [0.0, 0.036, 0.034, 0.036],
  [-0.045, 0.042, 0.039, 0.037],
  [-0.09, 0.041, 0.037, 0.035],
  [-0.15, 0.033, 0.031, 0.03],
  [-0.21, 0.026, 0.024, 0.024],
  [-FORE, 0.024, 0.023, 0.023],
]);
const thighRings = (s) => [
  [0.0, 0.085, 0.082, 0.09, -0.006 * s],
  [-0.07, 0.088, 0.087, 0.088, -0.007 * s],
  [-0.17, 0.073, 0.081, 0.076, 0.002 * s, 0.003],
  [-0.28, 0.06, 0.066, 0.06, 0, 0.003],
  [-0.37, 0.05, 0.051, 0.05],
  [-THIGH, 0.049, 0.05, 0.047, 0, 0.002],
];

// How far a point is from a ring shape, measured sideways. Negative inside.
function field(rings, cx) {
  const rows = outline(rings);
  return (x, y, z) => {
    let lo = 0, hi = rows.length - 1;
    if (y > rows[0][0] || y < rows[hi][0]) return 0.05 + Math.max(y - rows[0][0], rows[hi][0] - y);
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m][0] >= y) lo = m; else hi = m; }
    const A = rows[lo], B = rows[hi], t = (A[0] - y) / (A[0] - B[0] || 1), at = (i) => A[i] + (B[i] - A[i]) * t;
    const px = x - cx - at(4), pz = z - at(5), e = at(6);
    const rho = (Math.abs(px / at(1)) ** e + Math.abs(pz / at(pz > 0 ? 2 : 3)) ** e) ** (1 / e);
    const len = Math.hypot(px, pz);
    return rho < 1e-6 ? -at(1) : len - len / rho;
  };
}

// Torso and thighs as one continuous skin: the shapes are melted together, then turned into a mesh (surface nets).
function trunkGeo() {
  const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  const torso = field(TORSO, 0), left = field(thighRings(1), HIP[0]), right = field(thighRings(-1), -HIP[0]);
  const f = (x, y, z) => melt(torso(x, y, z), melt(left(x, y, z), right(x, y, z), 0.012), 0.05);
  const step = 0.0078, lo = [-0.215, -0.49, -0.135], n = [56, 148, 36];
  const at = (i, j, k) => i + n[0] * (j + n[1] * k), value = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) value[at(i, j, k)] = f(lo[0] + i * step, lo[1] + j * step, lo[2] + k * step);

  // One vertex in every cell the surface passes through, at the middle of its edge crossings.
  const cell = new Int32Array(value.length).fill(-1), pos = [], nor = [], idx = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, c >> 2]);
  const edges = corners.flatMap((c, i) => [1, 2, 4].filter((bit) => !(i & bit)).map((bit) => [i, i | bit]));
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const v = corners.map(([a, b, c]) => value[at(i + a, j + b, k + c)]);
    if (v.every((x) => x > 0) || v.every((x) => x <= 0)) continue;
    const p = [0, 0, 0];
    let hits = 0;
    for (const [a, b] of edges) {
      if ((v[a] > 0) === (v[b] > 0)) continue;
      const t = v[a] / (v[a] - v[b]);
      for (let q = 0; q < 3; q++) p[q] += corners[a][q] + (corners[b][q] - corners[a][q]) * t;
      hits++;
    }
    const [x, y, z] = [i, j, k].map((g, q) => lo[q] + (g + p[q] / hits) * step), h = 0.004;
    const g = new T.Vector3(f(x + h, y, z) - f(x - h, y, z), f(x, y + h, z) - f(x, y - h, z), f(x, y, z + h) - f(x, y, z - h)).normalize();
    cell[at(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    nor.push(g.x, g.y, g.z);
  }
  // One square for every grid edge that crosses the surface.
  const size = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = at(i, j, k);
    for (let q = 0; q < 3; q++) {
      const inside = value[a] <= 0;
      if (inside === (value[a + size[q]] <= 0)) continue;
      const u = size[(q + 1) % 3], w = size[(q + 2) % 3], s = [cell[a - u - w], cell[a - w], cell[a], cell[a - u]];
      if (!inside) s.reverse();
      idx.push(s[0], s[1], s[2], s[0], s[2], s[3]);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);

  // Bones: 0 pelvis, 1 chest, 2 left thigh, 3 right thigh.
  const bone = [], weight = [], ramp = T.MathUtils.smoothstep;
  for (let i = 0; i < pos.length; i += 3) {
    const chest = ramp(pos[i + 1], 0.04, 0.3), thigh = 1 - ramp(pos[i + 1], -0.1, 0.06), side = ramp(pos[i], -0.012, 0.012);
    bone.push(0, 1, 2, 3);
    weight.push((1 - chest) * (1 - thigh), chest, thigh * side * (1 - chest), thigh * (1 - side) * (1 - chest));
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(bone, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weight, 4));
  return g;
}
const shinGeo = (s) => loft([
  [0.0, 0.047, 0.048, 0.046, 0, 0.002],
  [-0.05, 0.046, 0.042, 0.048],
  [-0.12, 0.051, 0.039, 0.062, 0.002 * s],
  [-0.19, 0.047, 0.036, 0.057],
  [-0.28, 0.035, 0.03, 0.039],
  [-0.36, 0.028, 0.027, 0.031],
  [-SHIN, 0.03, 0.03, 0.033],
]);
// Lofted heel to toe, then laid along +z with the sole at y -0.07.
const footGeo = (s) => loft([
  [-0.045, 0.026, 0.024, 0.034, 0, 0, 2.5],
  [-0.015, 0.033, 0.025, 0.052, 0, 0, 2.5],
  [0.03, 0.034, 0.025, 0.054, 0, 0, 2.4],
  [0.08, 0.04, 0.025, 0.032, 0.002 * s, 0, 2.5],
  [0.13, 0.045, 0.025, 0.013, 0.001 * s, 0, 2.5],
  [0.17, 0.038, 0.024, 0.004, -0.004 * s, 0, 2.5],
], { caps: [0.9, 0.9] }).rotateX(Math.PI / 2).translate(0, -0.045, 0);

// Hand frame: fingers along -y, thumb side +z, palm facing -x on the left hand and +x on the right.
const handGeos = (s) => ({
  palm: loft([
    [0.0, 0.021, 0.023, 0.023],
    [-0.03, 0.02, 0.034, 0.032, 0, 0, 2.4],
    [-0.065, 0.017, 0.041, 0.038, 0, 0, 2.6],
    [-0.092, 0.014, 0.04, 0.037, 0, 0, 2.7],
  ], { sub: 4 }),
  fingers: loft([
    [0.0, 0.014, 0.04, 0.037, 0, 0, 2.7],
    [-0.035, 0.013, 0.038, 0.034, -0.003 * s, 0, 2.6],
    [-0.065, 0.011, 0.031, 0.026, -0.008 * s, 0.002, 2.4],
    [-0.082, 0.009, 0.02, 0.016, -0.011 * s, 0.003, 2.2],
  ], { sub: 4 }),
  thumb: loft([[0.01, 0.013, 0.015, 0.015], [-0.03, 0.0125, 0.0135, 0.0135], [-0.055, 0.01, 0.011, 0.011]], { seg: 20, sub: 4 }),
  fist: loft([
    [0.0, 0.021, 0.023, 0.023],
    [-0.028, 0.024, 0.033, 0.033, -0.003 * s, 0, 2.4],
    [-0.056, 0.032, 0.041, 0.041, -0.01 * s, 0, 2.8],
    [-0.082, 0.031, 0.041, 0.04, -0.012 * s, 0, 2.9],
  ], { sub: 4, caps: [1, 0.55] }),
});

// Shared by every part. Pain spreads from the front of the left shoulder, measured in world space
// so it stays smooth across parts.
export const tint = { uPain: { value: 0 }, uPainAt: { value: new T.Vector3() } };

function tinted(color, strength) {
  const m = new T.MeshStandardMaterial({ color, roughness: 0.78 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, tint, { uStrength: { value: strength } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvAt = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 uPainAt; uniform float uPain, uStrength;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float near = uStrength * (1.0 - smoothstep(0.03, 0.10 + 0.10 * uPain, distance(vAt, uPainAt)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.045, 0.06), near * min(1.0, uPain * 1.5));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.22, 0.01, 0.015) * near * min(1.0, uPain * 1.5);`);
  };
  m.customProgramCacheKey = () => 'tinted';
  return m;
}

export function buildBody() {
  const body = new T.Group(), clay = tinted(0xc3cacf, 0.35), yellow = tinted(0xdcec14, 1);
  const prep = (m) => {
    m.castShadow = m.receiveShadow = true;
    // Parts move without their bounds being updated, so never cull them.
    m.frustumCulled = false;
    return m;
  };
  const add = (geo, mat, parent = body) => {
    const m = prep(new T.Mesh(geo, mat));
    parent.add(m);
    return m;
  };

  // One trunk that bends at the waist and hips.
  const pelvis = new T.Bone(), chest = new T.Bone(), thighL = new T.Bone(), thighR = new T.Bone();
  chest.position.y = WAIST;
  thighL.position.x = HIP[0];
  thighR.position.x = -HIP[0];
  pelvis.add(chest);
  body.add(thighL, thighR);
  const torso = prep(new T.SkinnedMesh(trunkGeo(), clay));
  torso.add(pelvis);
  body.add(torso);
  body.updateMatrixWorld(true);
  torso.bind(new T.Skeleton([pelvis, chest, thighL, thighR]));

  const neck = new T.Group(), head = new T.Group();
  neck.position.set(0, 0.59 - WAIST, -0.006);
  head.position.set(0, 0.062, 0.004);
  chest.add(neck);
  neck.add(head);
  add(neckGeo(), clay, neck);
  add(headGeo(), clay, head);

  const arm = (s) => {
    const mat = s > 0 ? yellow : clay, geos = handGeos(s);
    const hand = new T.Group(), open = new T.Group(), fist = new T.Group(), knuckle = new T.Group();
    body.add(hand);
    hand.add(open, fist);
    add(geos.palm, mat, open);
    knuckle.position.y = -0.09;
    open.add(knuckle);
    add(geos.fingers, mat, knuckle);
    const thumb = add(geos.thumb, mat, open);
    thumb.position.set(-0.006 * s, -0.03, 0.026);
    thumb.rotation.set(-0.62, 0, -0.25 * s);
    add(geos.fist, mat, fist);
    const wrapped = add(geos.thumb, mat, fist);
    wrapped.position.set(-0.026 * s, -0.036, 0.036);
    wrapped.rotation.set(0.5, 0, -0.75 * s);
    return { s, upper: add(upperArmGeo(s), mat), fore: add(foreArmGeo(), mat), hand, open, fist, knuckle };
  };
  const leg = (s) => ({ s, upper: s > 0 ? thighL : thighR, fore: add(shinGeo(s), clay), foot: add(footGeo(s), clay) });
  return { body, torso, pelvis, chest, neck, head, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1) };
}
