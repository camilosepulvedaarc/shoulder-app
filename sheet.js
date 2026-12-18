// Development page: every pose in one screenshot.
// ?sheet=1 [&t=0..1] [&only=id,id] [&view=front|side|right|back|top] [&pain=0..10] [&reach=0..180] [&size=px] [&check=1]
import { EX } from './content.js';
import { snapshot, measure, available } from './figure.js';

const VIEWS = { front: [0, 4], side: [90, 4], right: [-90, 4], back: [180, 4], top: [0, 88] };

export function openSheet(app, q) {
  app.className = 'sheet';
  if (!available()) { app.textContent = 'No WebGL here.'; return; }
  const num = (k) => (q.has(k) ? Number(q.get(k)) : undefined);
  const ids = q.has('only') ? q.get('only').split(',') : Object.keys(EX);
  const size = num('size') || 360;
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
