// The 3D mannequin's stage: solver, camera, light, and the API every screen uses.
import * as T from './vendor/three.module.min.js';
import { EX } from './content.js';
import { repPosition, repSeconds } from './logic.js';
import { POSES, IDLE } from './poses.js';
import { HELD, showArrow, dial } from './props.js';
import { buildBody, aimed, tint, SIZE } from './body.js';

const { UPPER, FORE, THIGH, SHIN, SHOULDER, HIP, GRIP } = SIZE;
const RAD = Math.PI / 180;
const UP = new T.Vector3(0, 1, 0);
const v3 = (a) => new T.Vector3(a[0], a[1], a[2]);
const { clamp, smoothstep, lerp: mix } = T.MathUtils;
const AHEAD = new T.Vector3(0, 0, 1);
const between = (a, b) => new T.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());

/* ---------- solver ---------- */

// Point a part's -y along dir, with its +z toward front. Returns the hinge (x) axis.
function orient(obj, dir, front) {
  aimed(dir, front, obj.quaternion);
  return new T.Vector3(1, 0, 0).applyQuaternion(obj.quaternion);
}

// Elbow or knee position for a limb that must reach `to`.
function bend(from, to, a, b, pole) {
  const d = to.clone().sub(from), len = Math.min(d.length(), (a + b) * 0.9995);
  d.normalize();
  const along = (a * a - b * b + len * len) / (2 * len), out = Math.sqrt(Math.max(0, a * a - along * along));
  const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  return { mid: from.clone().addScaledVector(d, along).addScaledVector(side, out), end: from.clone().addScaledVector(d, len) };
}

// Arms bend toward their front, legs toward their back.
function limb(part, from, spec, a, b, anchor, isLeg) {
  const pole = v3(spec.pole).normalize();
  let mid, end, miss = 0;
  if (spec.to || spec.off) {
    const to = spec.to ? v3(spec.to) : anchor.clone().add(v3(spec.off));
    ({ mid, end } = bend(from, to, a, b, pole));
    miss = end.distanceTo(to);
  } else {
    mid = from.clone().addScaledVector(v3(spec.up).normalize(), a);
    end = mid.clone().addScaledVector(v3(spec.fore).normalize(), b);
  }
  const d1 = mid.clone().sub(from).normalize(), d2 = end.clone().sub(mid).normalize();
  // The hinge follows the real bend, and the pole takes over as the limb straightens.
  const bent = d2.clone().addScaledVector(d1, -d2.dot(d1));
  const k = smoothstep(bent.length(), 0.1, 0.4);
  const front = pole.clone().multiplyScalar(isLeg ? 1 : -1);
  if (k > 0) front.lerp(bent.normalize().multiplyScalar(isLeg ? -1 : 1), k);
  part.upper.position.copy(from);
  part.fore.position.copy(mid);
  const hinge = orient(part.upper, d1, front);
  orient(part.fore, d2, hinge.clone().cross(d2.clone().negate()));
  return { from, mid, end, d1, d2, miss };
}

function applyPose(B, pose) {
  const turn = (o, [x, y, z]) => o.rotation.set(x * RAD, y * RAD, z * RAD, 'YXZ');
  B.pelvis.position.set(...pose.root.p);
  turn(B.pelvis, pose.root.r);
  turn(B.chest, pose.spine);
  turn(B.neck, pose.head.map((x) => x * 0.45));
  turn(B.head, pose.head.map((x) => x * 0.55));
  B.pelvis.updateMatrixWorld(true);
  const J = {}, facing = B.chest.getWorldQuaternion(new T.Quaternion());
  const down = new T.Vector3(0, -1, 0).applyQuaternion(facing);
  const front = new T.Vector3(0, 0, 1).applyQuaternion(facing);

  for (const key of ['armL', 'armR']) {
    const part = B[key], spec = pose[key], sh = spec.shift || [0, 0, 0];
    // The collarbone swings up as the arm rises, and carries the shoulder with it. shift adds to that.
    const line = new T.Vector3();
    const shoulder = (deg) => {
      const reach = part.clavLine.length();
      line.copy(part.clavLine).applyAxisAngle(AHEAD, deg * RAD * part.s).add(new T.Vector3(sh[0] * part.s, sh[1], sh[2])).setLength(reach);
      return B.chest.localToWorld(line.clone().add(part.clavAt));
    };
    const anchor = B.chest.localToWorld(new T.Vector3(SHOULDER[0] * part.s, SHOULDER[1], SHOULDER[2]));
    let r = limb(part, shoulder(0), spec, UPPER, FORE, anchor);
    const raised = Math.acos(clamp(r.d1.dot(down), -1, 1)) / RAD;
    r = limb(part, shoulder(mix(-6, 30, smoothstep(raised, 20, 170))), spec, UPPER, FORE, anchor);
    B.raised.value.setComponent(part.s > 0 ? 0 : 1, smoothstep(raised, 70, 150));
    part.clav.position.copy(part.clavAt);
    B.chest.localToWorld(part.clav.position);
    part.clav.quaternion.copy(facing).multiply(between(part.clavLine, line)).multiply(part.clavTurn);
    // The arm's spin is spread out: half of it at the shoulder, the rest building up toward the elbow.
    part.swing.position.copy(r.from);
    part.swing.quaternion.copy(facing).multiply(between(part.restUpper, r.d1.clone().applyQuaternion(facing.clone().invert()))).multiply(part.restTurn).slerp(part.upper.quaternion, 0.5);
    const dir = spec.dir ? v3(spec.dir).normalize() : r.d2;
    part.hand.position.copy(r.end);
    orient(part.hand, dir, v3(spec.thumb));
    // The wrist end of the forearm rolls with the hand.
    part.turn.position.copy(r.mid);
    orient(part.turn, r.d2, AHEAD.clone().applyQuaternion(part.hand.quaternion));
    B.poseHand(part, !!spec.grip, spec.curl || 0);
    r.tip = r.end.clone().addScaledVector(dir, spec.grip ? 0.1 : 0.18);
    J[key] = r;
  }
  for (const key of ['legL', 'legR']) {
    const part = B[key], spec = pose[key];
    const from = B.pelvis.localToWorld(new T.Vector3(HIP[0] * part.s, HIP[1], HIP[2]));
    const r = limb(part, from, spec, THIGH, SHIN, from, true);
    const toe = v3(spec.toe).normalize();
    // Sole direction: down the shin, squared off against the toes.
    const sole = r.d2.clone().addScaledVector(toe, -r.d2.dot(toe));
    part.foot.position.copy(r.end);
    orient(part.foot, sole, toe);
    r.tip = r.end.clone().addScaledVector(toe, 0.19);
    J[key] = r;
  }
  const spots = (k) => [J[k].from, J[k].mid, J[k].end, J[k].tip];
  J.points = [...spots('armL'), ...spots('armR'), J.legL.mid, J.legR.mid];
  J.feet = [J.legL.end, J.legL.tip, J.legR.end, J.legR.tip];
  for (const [x, y, z] of [[0, 0.22, 0], [0, 0.1, 0.1], [0, 0.1, -0.1]]) J.points.push(B.head.localToWorld(new T.Vector3(x, y, z)));
  J.points.push(B.pelvis.localToWorld(new T.Vector3(0, 0, -0.1)));
  // The sore spot: front of the shoulder, just below the joint.
  tint.uPainAt.value.copy(J.armL.from).addScaledVector(J.armL.d1, 0.03).addScaledVector(front, 0.065);
  B.update();
  return J;
}

/* ---------- stage ---------- */

let S = null, failed = false;
// Stands in for a thumbnail until the body is loaded.
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

function shadowBlob() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(8,11,13,.75)');
  r.addColorStop(0.5, 'rgba(8,11,13,.32)');
  r.addColorStop(1, 'rgba(8,11,13,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const mat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false });
  const m = new T.Mesh(new T.PlaneGeometry(0.3, 0.44).rotateX(-Math.PI / 2), mat);
  m.position.y = 0.004;
  return m;
}

// Resolves once the body is loaded or has failed.
let loaded;
export const ready = new Promise((done) => { loaded = done; });

function arrive(ok) {
  loaded();
  if (ok) {
    S.fit = null;
    settle();
    resize();
    for (const img of document.querySelectorAll(`img[src="${BLANK}"]`)) img.src = renderThumb(img.dataset.thumb);
    return;
  }
  noFigure();
  S.renderer.domElement.remove();
  document.querySelectorAll('img[data-thumb]').forEach((img) => img.remove());
}

function noFigure() {
  failed = true;
  document.documentElement.classList.add('no-figure');
}

function init() {
  if (S || failed) return !failed;
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    noFigure();
    return false;
  }
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 0.1, 30), rig = new T.Group();
  const key = new T.DirectionalLight(0xfff6ec, 3.1), fill = new T.DirectionalLight(0xcfe0ee, 0.8), rim = new T.DirectionalLight(0xdcecff, 2.6);
  key.position.set(-1.6, 3.6, 2.4);
  fill.position.set(2.6, 1.2, 2.2);
  rim.position.set(1.4, 2.4, -3);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5, near: 0.5, far: 9 });
  key.shadow.normalBias = 0.012;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 4;
  rig.add(key, key.target, fill, fill.target, rim, rim.target);

  const floor = new T.Mesh(new T.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.42, color: 0x05080a }));
  floor.receiveShadow = true;
  const blobs = [shadowBlob(), shadowBlob()], props = new T.Group(), held = new T.Group(), B = buildBody(arrive);
  const arc = dial([0.2, 1.42, -0.036], 0.75);
  arc.visible = false;
  scene.add(rig, new T.HemisphereLight(0xdfe9f0, 0x38434a, 1.6), floor, ...blobs, props, held, arc, B.body);

  S = {
    renderer, scene, camera, rig, blobs, props, held, arc, B,
    view: 'full', eye: null, snap: true,
    id: null, ex: IDLE, J: null, fit: null, pad: {}, w: 1, h: 1,
    start: 0, tempo: [1, 0, 1], control: null,
    pain: 0, painTo: 0, reach: 0, reachTo: 0,
    az: 0, elev: 0, drag: 0, dragging: false, noDrag: false, raf: 0, seen: true, last: 0,
  };
  const c = renderer.domElement;
  c.className = 'figure';
  c.setAttribute('aria-hidden', 'true');
  bindDrag(c);
  new ResizeObserver(resize).observe(c);
  new IntersectionObserver((list) => { S.seen = list[list.length - 1].isIntersecting; wake(); }).observe(c);
  document.addEventListener('visibilitychange', wake);
  return true;
}

function empty(group) {
  group.traverse((o) => o.geometry && o.geometry.dispose());
  group.clear();
}

// Put an exercise's props on stage. Does not touch playback.
function dress(id) {
  if (S.id === id) return;
  S.id = id;
  S.ex = POSES[id] || IDLE;
  empty(S.props);
  empty(S.held);
  for (const part of [S.ex.props, S.ex.arrow]) if (part) S.props.add(...[part()].flat());
  fade();
  if (S.ex.hold) S.held.add(HELD[S.ex.hold]());
  S.fit = null;
}

// Idle views: full = head to toe, bust = close on the shoulder, reach = side view with the arc.
const VIEW = { full: [28, 6], bust: [34, 8], reach: [66, 5] };
const isClose = () => (S.ex === IDLE ? S.view !== 'full' : !!S.ex.close);
const fade = () => S.renderer.domElement.classList.toggle('close', isClose());

function setPose(t) {
  const J = S.J = applyPose(S.B, S.ex.pose(t, S.reach));
  const hand = S.B.armL.hand;
  S.held.position.set(-GRIP[0], GRIP[1], 0).applyQuaternion(hand.quaternion).add(hand.position);
  S.held.quaternion.copy(hand.quaternion);
  [J.legL, J.legR].forEach((l, i) => {
    const b = S.blobs[i];
    b.visible = Math.min(l.end.y, l.tip.y) < 0.14;
    b.position.x = (l.end.x + l.tip.x) / 2;
    b.position.z = (l.end.z + l.tip.z) / 2;
  });
  return J;
}

// Every point the figure passes through during the move, so the framing never shifts mid-rep.
function framing() {
  if (S.fit) return S.fit;
  const reach = S.reach, add = (J) => S.fit.push(...J.points, ...(isClose() ? [] : J.feet));
  S.fit = [];
  if (S.ex === IDLE) {
    S.reach = 0;
    const J = setPose(0);
    if (S.view === 'bust') S.fit.push(J.armL.from, J.armR.from, J.armL.mid, J.armR.mid, ...J.points.slice(-4, -1));
    else add(J);
    if (S.view === 'reach') for (const p of [[0.2, 2.17, 0], [0.2, 1.42, 0.73]]) S.fit.push(v3(p));
    S.reach = reach;
  } else for (const t of [0, 0.25, 0.5, 0.75, 1]) add(setPose(t));
  return S.fit;
}

// Finds the closest camera distance that shows every point, clear of the padded areas.
// ease: how far to move toward that framing this frame.
function aim([az, elev], w, h, { top = 0, bottom = 0 } = {}, ease = 1) {
  const pts = framing(), cam = S.camera, a = az * RAD, b = elev * RAD;
  const back = new T.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
  const right = UP.clone().cross(back).normalize(), up = back.clone().cross(right);
  const tanV = Math.tan(cam.fov * RAD / 2), tanH = tanV * w / h, tanIn = tanV * (h - top - bottom) / h;
  const xs = pts.map((p) => p.dot(right)), ys = pts.map((p) => p.dot(up));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  // Body thickness around the joints, then a little air.
  const r = 0.085, air = 0.94;
  let dist = 0;
  pts.forEach((p, i) => {
    const z = p.dot(back);
    dist = Math.max(dist, z + (Math.abs(xs[i] - cx) + r) / (tanH * air), z + (Math.abs(ys[i] - cy) + r) / (tanIn * air));
  });
  // Wide poses leave spare height: let most of it fall above, so the floor sits near the text below.
  const spare = Math.max(0, tanIn * air * (dist - Math.max(...pts.map((p) => p.dot(back)))) - (Math.max(...ys) - Math.min(...ys)) / 2 - r);
  const want = { at: right.clone().multiplyScalar(cx).addScaledVector(up, cy + spare * 0.45), dist };
  if (S.snap || !S.eye) S.eye = want;
  else {
    S.eye.at.lerp(want.at, ease);
    S.eye.dist += (want.dist - S.eye.dist) * ease;
  }
  S.snap = false;
  cam.aspect = w / h;
  cam.position.copy(S.eye.at).addScaledVector(back, S.eye.dist);
  cam.up.copy(up);
  cam.lookAt(cam.position.clone().sub(back));
  cam.setViewOffset(w, h, 0, (bottom - top) / 2, w, h);
}

// Lights keep the same angle to the camera in every exercise, so the figure always reads the same way.
function light(az) {
  const c = new T.Vector3();
  framing().forEach((p) => c.add(p));
  c.divideScalar(S.fit.length);
  S.rig.rotation.y = az * RAD;
  S.rig.position.set(c.x, c.y - 0.85, c.z);
}

function resize() {
  const c = S.renderer.domElement, w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  S.w = w;
  S.h = h;
  S.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  S.renderer.setSize(w, h, false);
  draw(performance.now());
}

const camera = () => (S.ex === IDLE ? VIEW[S.view] : S.ex.cam);

function showArc() {
  S.arc.visible = S.ex === IDLE && S.view === 'reach';
  const fill = S.arc.children[1].geometry;
  fill.setDrawRange(0, Math.round(S.reach / 180 * 120) * 6);
}

function draw(now) {
  if (!S.B.ready) return;
  const dt = clamp((now - S.last) / 1000, 0, 0.1);
  S.last = now;
  const glide = (a, b, speed) => (Math.abs(b - a) < 0.01 ? b : a + (b - a) * (1 - Math.exp(-dt * speed)));
  S.reach = glide(S.reach, S.reachTo, 12);
  S.pain = glide(S.pain, S.painTo, 9);
  if (!S.dragging) S.drag = glide(S.drag, 0, 5);
  let t = 0;
  if (S.control) t = S.control(now);
  else if (S.ex !== IDLE) t = repPosition(S.tempo, (Math.max(0, now - S.start) / 1000) % (repSeconds(S.tempo) + 0.5)).t;
  framing();
  setPose(t);
  // Breathing keeps a still figure alive.
  S.B.breath.value = 0.0025 * Math.sin(now / 1000 * 1.5);
  tint.uPain.value = S.pain / 10;
  showArrow(smoothstep(t, 0.55, 1) * (0.86 + 0.14 * Math.sin(now / 260)));
  showArc();
  const cam = camera();
  S.az = glide(S.az, cam[0], 6);
  S.elev = glide(S.elev, cam[1], 6);
  aim([S.az + S.drag, S.elev], S.w, S.h, S.pad, 1 - Math.exp(-dt * 6));
  light(cam[0]);
  S.renderer.render(S.scene, S.camera);
}

function wake() {
  const running = () => S.seen && !document.hidden && S.renderer.domElement.isConnected;
  if (S.raf || !running()) return;
  const step = (now) => {
    S.raf = 0;
    if (!running()) return;
    draw(now);
    S.raf = requestAnimationFrame(step);
  };
  S.raf = requestAnimationFrame(step);
}

function bindDrag(c) {
  let x0 = 0, from = 0;
  c.addEventListener('pointerdown', (e) => {
    if (S.noDrag) return;
    x0 = e.clientX;
    from = S.drag;
    S.dragging = true;
    c.setPointerCapture(e.pointerId);
  });
  c.addEventListener('pointermove', (e) => { if (S.dragging) S.drag = clamp(from - (e.clientX - x0) * 0.35, -50, 50); });
  for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { S.dragging = false; });
}

function settle() {
  [S.az, S.elev] = camera();
  S.drag = 0;
  S.snap = true;
  if (S.B.ready) S.renderer.domElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
}

/* ---------- API ---------- */

// False when the phone has no WebGL. Everything below then does nothing.
export const available = () => init();

// Move the one canvas into el. pad: {top, bottom} px covered by text, so the figure stays clear of it.
// drag: false leaves pointer input to the screen (used when the user drags the arm itself).
export function mount(el, { pad = {}, drag = true } = {}) {
  if (!init()) return false;
  S.pad = pad;
  S.noDrag = !drag;
  if (S.renderer.domElement.parentNode !== el) {
    el.prepend(S.renderer.domElement);
    S.snap = true;
  }
  resize();
  wake();
  return true;
}

// Loops the move at its real tempo. Pass phase: (now) => 0..1 to drive it yourself.
export function play(id, { phase = null } = {}) {
  if (!init()) return;
  const changed = S.id !== id;
  dress(id);
  if (changed || (S.control && !phase)) S.start = performance.now();
  S.control = phase;
  // Long holds are shortened while previewing, otherwise it looks like a still image.
  const [out, hold, back] = EX[id].tempo;
  const slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.6 : 1;
  S.tempo = [out * slow, Math.min(hold, 3), back * slow];
  if (changed) settle();
  wake();
}

// view: 'full', 'bust' or 'reach'. The camera glides between them.
export function idle(view = 'full') {
  if (!init()) return;
  const changed = S.id !== 'idle';
  if (S.view !== view) S.fit = null;
  S.view = view;
  dress('idle');
  fade();
  S.control = null;
  if (changed) settle();
  wake();
}

// 0 rests the arm. Anything above raises the left arm forward by that many degrees (idle figure only).
export function setReach(deg) {
  if (!init()) return;
  S.reachTo = clamp(deg || 0, 0, 180);
  wake();
}

export function setPain(n) {
  if (!init()) return;
  S.painTo = clamp(n || 0, 0, 10);
  wake();
}

// Arm angle (0 to 180) that would point at a screen position, for dragging the arm itself.
export function reachAt(x, y) {
  if (!init() || !S.J) return 0;
  const box = S.renderer.domElement.getBoundingClientRect(), p = S.J.armL.from.clone().project(S.camera);
  const sx = box.left + (p.x + 1) / 2 * box.width, sy = box.top + (1 - p.y) / 2 * box.height;
  return clamp(Math.atan2(Math.max(0, sx - x), y - sy) / RAD, 0, 180);
}

// One still frame as a data URL. Leaves the live canvas as it was.
export function snapshot(id, { t, w = 240, h = 240, view, pain = 0, reach = 0, bg = '#252C32' } = {}) {
  if (!init()) return null;
  if (!S.B.ready) return BLANK;
  const was = { id: S.id, reach: S.reach, reachTo: S.reachTo, eye: S.eye, view: S.view };
  S.view = reach ? 'reach' : 'full';
  S.snap = true;
  S.reach = S.reachTo = reach;
  S.id = null;
  dress(id);
  S.renderer.setPixelRatio(1);
  S.renderer.setSize(w, h, false);
  framing();
  const at = t ?? S.ex.show ?? 0;
  setPose(at);
  tint.uPain.value = pain / 10;
  showArrow(at);
  showArc();
  aim(view || camera(), w, h);
  light((view || camera())[0]);
  S.renderer.render(S.scene, S.camera);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const g = out.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.drawImage(S.renderer.domElement, 0, 0);
  S.reach = was.reach;
  S.reachTo = was.reachTo;
  S.view = was.view;
  S.id = null;
  dress(was.id);
  if (S.renderer.domElement.isConnected) {
    S.eye = was.eye;
    resize();
  }
  return out.toDataURL('image/webp', 0.9);
}

const thumbs = new Map();
export function renderThumb(id) {
  if (!thumbs.has(id)) {
    const shot = snapshot(id);
    if (!S?.B.ready) return shot;
    thumbs.set(id, shot);
  }
  return thumbs.get(id);
}

// Numbers for the contact sheet: which side the yellow arm is on, the lowest point,
// and how far hands and feet fall short of what they should touch.
export function measure(id, t) {
  dress(id);
  const J = setPose(t), round = (n) => Math.round(n * 1000) / 1000;
  S.scene.updateMatrixWorld(true);
  let low = Infinity;
  for (let i = 0; i < S.B.data.vertices; i++) low = Math.min(low, S.B.vertex(i).y);
  return {
    leftX: round(S.B.pelvis.worldToLocal(J.armL.from.clone()).x),
    low: round(low),
    miss: round(Math.max(J.armL.miss, J.armR.miss, J.legL.miss, J.legR.miss)),
    shoulder: J.armL.from.toArray().map(round), elbow: J.armL.mid.toArray().map(round), wrist: J.armL.end.toArray().map(round),
  };
}
