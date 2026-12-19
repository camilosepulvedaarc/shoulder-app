// Development page: every pose in one screenshot.
// ?sheet=1 [&t=0..1] [&only=id,id] [&view=front|angled|side|right|back|behind|top] [&pain=0..10] [&reach=0..180] [&size=px] [&check=1]
// &raise=1 shows the left arm raised to the front and to the side instead, at 0, 90, 120, 150 and 180 degrees.
import { EX } from './content.js';
import { snapshot, measure, available, ready } from './figure.js';
import { IDLE, POSES } from './poses.js';

const VIEWS = { front: [0, 4], angled: [24, 4], behind: [204, 4], side: [90, 4], right: [-90, 4], back: [180, 4], top: [0, 88] };

const RAISES = [['front', (a) => [0.05, -Math.cos(a), Math.sin(a)]], ['side', (a) => [Math.sin(a), -Math.cos(a), 0.03]]];
const raises = () => RAISES.flatMap(([name, dir]) => [0, 90, 120, 150, 180].map((deg) => {
  const a = Math.max(deg, 6) * Math.PI / 180, up = dir(a), id = `${name} ${deg}`;
  POSES[id] = { cam: [0, 4], close: true, pose: () => ({ ...IDLE.pose(0, 0), armL: { up, fore: up, pole: deg < 45 ? [0.3, 0, -1] : [0.5, -1, -0.2], thumb: name === 'front' ? [0, Math.sin(a), Math.cos(a)] : [0, 0, 1], curl: 14 } }) };
  return id;
}));

export async function openSheet(app, q) {
  app.className = 'sheet';
  if (!available()) { app.textContent = 'No WebGL here.'; return; }
  await ready;
  const num = (k) => (q.has(k) ? Number(q.get(k)) : undefined);
  const ids = q.has('raise') ? raises().filter((id) => !q.has('only') || q.get('only').split(',').includes(id)) : q.has('only') ? q.get('only').split(',') : Object.keys(EX);
  const size = num('size') || 360;
  if (q.has('raise') && !q.has('only')) app.style.gridTemplateColumns = 'repeat(5, 1fr)';
  if (ids.length < 4) app.style.gridTemplateColumns = `repeat(${ids.length}, 1fr)`;
  for (const id of ids) {
    const fig = document.createElement('figure'), img = new Image(), cap = document.createElement('figcaption');
    img.alt = '';
    img.src = snapshot(id, { t: num('t'), w: size, h: size, view: VIEWS[q.get('view')], pain: num('pain'), reach: num('reach') });
    cap.textContent = EX[id]?.name || id;
    fig.append(img, cap);
    app.append(fig);
  }
  if (q.has('check')) {
    const pre = document.createElement('pre');
    pre.textContent = ids.filter((id) => EX[id]).flatMap((id) => [0, 0.5, 1].map((t) => `${id} t=${t} ${JSON.stringify(measure(id, t))}`)).join('\n');
    app.append(pre);
  }
}
