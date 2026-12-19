// The mannequin: loads body.bin (made by tools/export.py), skins it and colours it. Posing happens in figure.js.
import * as T from './vendor/three.module.min.js';

// Metres, measured from the model. The figure is 1.78 tall. The left side is +x, the front +z.
export const SIZE = {
  UPPER: 0.259, FORE: 0.264, THIGH: 0.414, SHIN: 0.393,
  // The shoulder from where the chest bends, the hip from the middle of the hips.
  SHOULDER: [0.192, 0.367, -0.018], HIP: [0.098, 0, 0],
  // Height of the ankle above the floor, and of the wrist above a surface the palm lies on.
  ANKLE: 0.098, PALM: 0.041,
  // Where a held handle sits in the hand: toward the palm, and down from the wrist.
  GRIP: [0.036, -0.092],
};

const rotation = new T.Matrix4();
// The turn that points a part's -y along dir, with its +z toward front.
export function aimed(dir, front, out = new T.Quaternion()) {
  const y = dir.clone().normalize().negate();
  const z = front.clone().addScaledVector(y, -front.dot(y)).normalize();
  return out.setFromRotationMatrix(rotation.makeBasis(y.clone().cross(z), y, z));
}

/* ---------- file ---------- */

export function parse(buffer) {
  const size = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))), n = head.vertices;
  let at = 4 + size;
  const take = (Type, count) => { const a = new Type(buffer, at, count); at += a.byteLength; return a; };
  const floats = (a, k) => Float32Array.from(a, (v) => v * k);
  return {
    ...head,
    position: floats(take(Int16Array, n * 3), head.scale / 32767), normal: floats(take(Int16Array, n * 3), 1 / 32767), arm: take(Int16Array, n),
    index: take(Uint16Array, head.indices), bone: take(Uint8Array, n * 4), weight: take(Uint8Array, n * 4),
  };
}

async function load() {
  const r = await fetch('body.bin', { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`body.bin: ${r.status}`);
  return parse(await r.arrayBuffer());
}

/* ---------- material ---------- */

// Shared by the body's materials. Pain spreads from the front of the left shoulder, measured in world space.
export const tint = { uPain: { value: 0 }, uPainAt: { value: new T.Vector3() } };

// Each bone is a turn and a move packed as a dual quaternion, so joints keep their volume when they bend or twist.
const skinning = (bones) => `#include <common>
attribute vec4 aBone; attribute vec4 aWeight;
uniform vec4 uBones[${bones * 2}]; uniform float uBreath; uniform vec2 uRaised;
vec4 turnOf, moveOf;
void blend() {
  turnOf = moveOf = vec4(0.0);
  vec4 first = uBones[int(aBone.x) * 2];
  for (int i = 0; i < 4; i++) {
    int b = int(aBone[i]) * 2;
    float w = dot(uBones[b], first) < 0.0 ? -aWeight[i] : aWeight[i];
    turnOf += uBones[b] * w;
    moveOf += uBones[b + 1] * w;
  }
  float size = length(turnOf);
  turnOf /= size; moveOf /= size;
}
// The ribs (bone 1) swell a little.
float breathing() { return uBreath * max(0.0, normal.z) * dot(aWeight, vec4(equal(aBone, vec4(1.0)))); }
// A raised arm would bulge at the armpit, so the skin there is drawn up toward the joint. uRaised: left, right, 0 to 1.
vec3 armpit(vec3 v) {
  vec3 d = vec3(abs(v.x), v.yz) - vec3(0.19, 1.365, -0.085);
  return v + vec3(0.0, 0.03, 0.0) * (v.x > 0.0 ? uRaised.x : uRaised.y) * exp(-dot(d, d) / 0.0012);
}
vec3 turned(vec3 v) { return v + 2.0 * cross(turnOf.xyz, cross(turnOf.xyz, v) + turnOf.w * v); }
vec3 moved(vec3 v) { return turned(v) + 2.0 * (turnOf.w * moveOf.xyz - moveOf.w * turnOf.xyz + cross(turnOf.xyz, moveOf.xyz)); }
`;
const PLACE = '#include <begin_vertex>\nblend();\ntransformed = moved(armpit(transformed + normal * breathing()));';

function surface(uniforms, bones, color, isSkin) {
  const m = new T.MeshStandardMaterial({ color, roughness: isSkin ? 0.62 : 0.85 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, tint, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `${skinning(bones)}${isSkin ? 'attribute float aArm; varying float vArm; varying vec3 vAt;' : ''}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nblend();\nobjectNormal = turned(objectNormal);')
      .replace('#include <begin_vertex>', isSkin ? `${PLACE}\nvArm = aArm;\nvAt = transformed;` : PLACE);
    if (!isSkin) return;
    // The left arm is yellow up to a clean line around the shoulder: where aArm crosses zero, found per pixel.
    // Part of the yellow ignores the light, so it stays yellow in shadow.
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vArm; varying vec3 vAt; uniform vec3 uPainAt; uniform float uPain;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float soft = max(fwidth(vArm), 1e-5), arm = smoothstep(-soft, soft, vArm);
        float sore = min(1.0, uPain * 1.5) * mix(0.45, 1.0, arm) * (1.0 - smoothstep(0.03, 0.10 + 0.10 * uPain, distance(vAt, uPainAt)));
        vec3 bright = mix(vec3(0.76, 0.87, 0.07), vec3(0.80, 0.045, 0.06), sore);
        diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(0.80, 0.045, 0.06), sore), bright * 0.72, arm);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += mix(vec3(0.22, 0.01, 0.015) * sore, bright * 0.36, arm);`);
  };
  m.customProgramCacheKey = () => (isSkin ? 'skin' : 'cloth');
  return m;
}

/* ---------- body ---------- */

const X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1), DOWN = new T.Vector3(0, -1, 0);
const vec = (a) => new T.Vector3(...a);

// Degrees at the knuckle and middle joint, per finger from index to little, and how the thumb lies.
// Thumb directions are in the left hand's frame: fingers along -y, thumb side +z, palm facing -x.
const GRIP_HAND = { a: [66, 60, 50, 38], b: [74, 70, 68, 66], spread: 0.25, thumb: [[-0.85, -0.45, 0.05], [-0.3, -0.7, -0.6]] };
const openHand = (curl) => ({
  a: [0, 1, 2, 3].map((i) => 10 + curl * (0.6 + 0.12 * i)), b: [0, 1, 2, 3].map((i) => 4 + curl * (1.3 + 0.1 * i)), spread: 1,
  // A flat hand lifts its thumb level with the palm.
  thumb: [[-0.12, -0.62, 0.78], [-0.08, -0.86, 0.5]].map((v) => [v[0] - Math.min(0.5, curl * 0.018), v[1], v[2]]),
});

// onReady runs once, with false if the body could not be loaded.
export function buildBody(onReady, data = null) {
  const body = new T.Group(), part = () => { const o = new T.Object3D(); body.add(o); return o; };
  // The trunk is a chain. Limb parts are placed in the world by the solver.
  const pelvis = part(), chest = new T.Object3D(), neck = new T.Object3D(), head = new T.Object3D();
  pelvis.add(chest);
  chest.add(neck);
  neck.add(head);
  const arm = (s) => ({ s, clav: part(), swing: part(), upper: part(), fore: part(), turn: part(), hand: part(), fingers: [] });
  const leg = (s) => ({ s, upper: part(), fore: part(), foot: part() });
  const B = { body, pelvis, chest, neck, head, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1), ready: false, breath: { value: 0 }, raised: { value: new T.Vector2() } };
  let posed = [], uniforms = null;

  function dress(d) {
    const rest = Object.fromEntries(d.bones.map((b) => [b.name, b]));
    const objects = { pelvis, chest, neck, head };
    const turn = new Map();
    for (const b of d.bones) turn.set(b.name, ['pelvis', 'chest', 'neck', 'head'].includes(b.name) ? new T.Quaternion() : aimed(vec(b.dir), vec(b.front)));
    chest.position.copy(vec(rest.chest.at).sub(vec(rest.pelvis.at)));
    neck.position.copy(vec(rest.neck.at).sub(vec(rest.chest.at)));
    head.position.copy(vec(rest.head.at).sub(vec(rest.neck.at)));
    for (const [side, A, L] of [['L', B.armL, B.legL], ['R', B.armR, B.legR]]) {
      for (const k of ['clav', 'swing', 'upper', 'fore', 'turn', 'hand']) objects[k + side] = A[k];
      objects[`thigh${side}`] = L.upper;
      objects[`shin${side}`] = L.fore;
      objects[`foot${side}`] = L.foot;
      // Rest directions, as seen from the chest.
      A.restUpper = vec(rest[`swing${side}`].dir);
      A.restTurn = turn.get(`swing${side}`);
      A.clavAt = vec(rest[`clav${side}`].at).sub(vec(rest.chest.at));
      A.clavLine = vec(rest[`swing${side}`].at).sub(vec(rest[`clav${side}`].at));
      A.clavTurn = turn.get(`clav${side}`);
      const inHand = turn.get(`hand${side}`).clone().invert(), wrist = vec(rest[`hand${side}`].at);
      A.fingers = ['f0', 'f1', 'f2', 'f3', 't'].map((f) => {
        const [a, b] = ['a', 'b'].map((k) => rest[f + k + side]), dirs = [a, b].map((x) => vec(x.dir).applyQuaternion(inHand));
        const F = { thumb: f === 't', a: part(), b: part(), dirs, base: vec(a.at).sub(wrist).applyQuaternion(inHand), length: vec(a.at).distanceTo(vec(b.at)) };
        objects[`${f}a${side}`] = F.a;
        objects[`${f}b${side}`] = F.b;
        if (F.thumb) F.turns = ['a', 'b'].map((k) => inHand.clone().multiply(turn.get(`t${k}${side}`)));
        else {
          // The finger's spread stays, its bend is set by the pose.
          F.spread = Math.atan2(-dirs[0].z, -dirs[0].y);
          [a, b].forEach((x, i) => {
            const flat = dirs[i].clone().applyAxisAngle(X, -F.spread), bend = Math.atan2(-A.s * flat.x, -flat.y);
            turn.set(x.name, turn.get(`hand${side}`).clone().multiply(new T.Quaternion().setFromAxisAngle(X, F.spread)).multiply(new T.Quaternion().setFromAxisAngle(Z, -A.s * bend)));
          });
        }
        return F;
      });
    }
    posed = d.bones.map((b) => ({ o: objects[b.name], at: vec(b.at), back: turn.get(b.name).clone().invert() }));
    uniforms = { uBones: { value: posed.flatMap(() => [new T.Vector4(), new T.Vector4()]) }, uBreath: B.breath, uRaised: B.raised };

    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(d.position, 3));
    g.setAttribute('normal', new T.BufferAttribute(d.normal, 3));
    g.setAttribute('aBone', new T.BufferAttribute(d.bone, 4));
    g.setAttribute('aWeight', new T.BufferAttribute(d.weight, 4, true));
    g.setAttribute('aArm', new T.BufferAttribute(d.arm, 1, true));
    g.setIndex(new T.BufferAttribute(d.index, 1));
    g.addGroup(0, d.skin, 0);
    g.addGroup(d.skin, d.indices - d.skin, 1);
    const n = posed.length, linear = (...c) => new T.Color().setRGB(...c, T.LinearSRGBColorSpace);
    const mesh = new T.Mesh(g, [surface(uniforms, n, linear(0.50, 0.54, 0.56), true), surface(uniforms, n, linear(0.066, 0.082, 0.096), false)]);
    mesh.customDepthMaterial = new T.MeshDepthMaterial();
    mesh.customDepthMaterial.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', skinning(n)).replace('#include <begin_vertex>', PLACE);
    };
    mesh.castShadow = mesh.receiveShadow = true;
    // The skin moves without its bounds being updated, so never cull it.
    mesh.frustumCulled = false;
    body.add(mesh);
    B.data = d;
    B.ready = true;
  }

  // Place the fingers on the hand. grip: closed around a handle. curl: degrees, 0 = flat.
  B.poseHand = (A, grip, curl) => {
    const H = grip ? GRIP_HAND : openHand(curl), q = A.hand.quaternion;
    A.fingers.forEach((F, i) => {
      F.a.position.copy(F.base).applyQuaternion(q).add(A.hand.position);
      if (F.thumb) {
        [F.a, F.b].forEach((o, k) => o.quaternion.copy(q).multiply(new T.Quaternion().setFromUnitVectors(F.dirs[k], vec(H.thumb[k]).setX(H.thumb[k][0] * A.s).normalize())).multiply(F.turns[k]));
        F.b.position.copy(vec(H.thumb[0]).setX(H.thumb[0][0] * A.s).normalize().multiplyScalar(F.length)).applyQuaternion(q).add(F.a.position);
        return;
      }
      const side = new T.Quaternion().copy(q).multiply(new T.Quaternion().setFromAxisAngle(X, F.spread * H.spread));
      const bend = (o, deg) => o.quaternion.copy(side).multiply(new T.Quaternion().setFromAxisAngle(Z, -A.s * deg * Math.PI / 180));
      bend(F.a, H.a[i]);
      bend(F.b, H.a[i] + H.b[i]);
      F.b.position.copy(DOWN).applyQuaternion(F.a.quaternion).multiplyScalar(F.length).add(F.a.position);
    });
  };

  // Send the pose to the skin.
  const q = new T.Quaternion(), p = new T.Vector3(), r = new T.Vector3(), one = new T.Vector3();
  B.update = () => {
    if (!B.ready) return;
    body.updateMatrixWorld(true);
    posed.forEach(({ o, at, back }, i) => {
      o.matrixWorld.decompose(p, q, one);
      q.multiply(back);
      p.sub(r.copy(at).applyQuaternion(q));
      uniforms.uBones.value[i * 2].copy(q);
      uniforms.uBones.value[i * 2 + 1].set(
        0.5 * (p.x * q.w + p.y * q.z - p.z * q.y), 0.5 * (-p.x * q.z + p.y * q.w + p.z * q.x),
        0.5 * (p.x * q.y - p.y * q.x + p.z * q.w), -0.5 * (p.x * q.x + p.y * q.y + p.z * q.z));
    });
  };

  // Where one point of the skin is now. Same sum as the shader, without breath and armpit, for the checks on the contact sheet.
  B.vertex = (i, out = new T.Vector3()) => {
    const { bone, weight, position } = B.data, U = uniforms.uBones.value, t = new T.Vector4(0, 0, 0, 0), m = t.clone(), first = U[bone[i * 4] * 2];
    for (let k = 0; k < 4; k++) {
      const b = bone[i * 4 + k] * 2, w = weight[i * 4 + k] / 255 * (U[b].dot(first) < 0 ? -1 : 1);
      t.addScaledVector(U[b], w);
      m.addScaledVector(U[b + 1], w);
    }
    const size = t.length(), tv = new T.Vector3(t.x, t.y, t.z).divideScalar(size), mv = new T.Vector3(m.x, m.y, m.z).divideScalar(size), tw = t.w / size, mw = m.w / size;
    out.fromArray(position, i * 3).applyQuaternion(q.set(tv.x, tv.y, tv.z, tw));
    return out.addScaledVector(mv, 2 * tw).addScaledVector(tv, -2 * mw).addScaledVector(tv.clone().cross(mv), 2);
  };

  if (data) dress(data);
  else load().then((d) => { dress(d); onReady(true); }).catch((e) => { console.warn(e); onReady(false); });
  return B;
}
