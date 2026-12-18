// Small shared pieces: icons, screen binding, bottom sheet, how-to sheet, move rows.
import { EX, SOURCES } from './content.js';
import { mount, play, renderThumb, available } from './figure.js';

const PATHS = {
  close: 'M18 6 6 18M6 6l12 12',
  back: 'm15 18-6-6 6-6',
  chevron: 'm9 18 6-6-6-6',
  check: 'M20 6 9 17l-5-5',
  minus: 'M5 12h14',
  plus: 'M5 12h14M12 5v14',
  soundOn: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14',
  soundOff: 'M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6',
  today: 'M12 2v2M12 20v2M2 12h2M20 12h2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  plan: 'M6 3a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M18 16a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M8.500 5.500H15a3.250 3.250 0 0 1 0 6.500H9a3.250 3.250 0 0 0 0 6.500h6.500',
  progress: 'm3 17 6-6 4 4 8-8M15 7h6v6',
  care: 'M19 14c1.500-1.500 3-3.200 3-5.500A5.500 5.500 0 0 0 16.500 3c-1.800 0-3 .5-4.500 2-1.500-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
export const digits = (n) => [...String(n)].map((c) => `<i>${c}</i>`).join('');
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const dose = ([id, sets, reps]) => (EX[id].kind === 'stretch' ? `${sets} × ${EX[id].tempo[1]} s` : `${sets} × ${reps}`);

// Screen readers and keyboards start at the heading of a new screen.
export function focusHeading(el) {
  const h = el.querySelector('h1');
  if (!h) return;
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
}

// Draw a screen. Buttons with data-act="name" call acts.name(button).
export function view(el, html, acts = {}) {
  el.innerHTML = html;
  el.onclick = (e) => {
    const b = e.target.closest('[data-act]');
    if (b && el.contains(b)) acts[b.dataset.act]?.(b);
  };
  focusHeading(el);
}

export function toast(text) {
  document.querySelector('.toast')?.remove();
  const t = Object.assign(document.createElement('p'), { className: 'toast', textContent: text, role: 'status' });
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

export function openSheet(html, { label, onClose = () => {} }) {
  const d = document.createElement('dialog');
  d.className = 'sheet-up';
  d.setAttribute('aria-label', label);
  d.innerHTML = `<div class="sheet-in"><button class="icon-btn sheet-x" data-x aria-label="Close">${icon('close')}</button>${html}</div>`;
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-x]')) d.close(); });
  d.addEventListener('close', () => { d.remove(); onClose(); });
  document.body.append(d);
  d.showModal();
  return d;
}

// figure: move the mannequin into the sheet. onClose must then mount it back where it was.
export function howTo(id, { figure = true, onClose } = {}) {
  const m = EX[id], withFigure = figure && available();
  const names = m.src.map((k) => `<a href="${SOURCES[k].url}" target="_blank" rel="noopener">${SOURCES[k].name}</a>`).join(', ');
  const d = openSheet(`
    ${withFigure ? '<div class="stage sheet-stage"></div>' : ''}
    <div class="sheet-text">
      <h2 class="title">${m.name}</h2>
      <p class="soft">${m.gear}${m.weight ? `. ${m.weight.note}${m.weight.max ? `, up to ${m.weight.max} lb` : ''}` : ''}</p>
      <ol class="steps">${m.steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      <dl class="cues"><dt>You should feel</dt><dd>${m.feel}</dd><dt>Avoid</dt><dd>${m.avoid}</dd></dl>
      <p class="small soft">From ${names}.${m.own ? ` ${m.own}` : ''}</p>
    </div>`, { label: `How to: ${m.name}`, onClose });
  if (withFigure) {
    mount(d.querySelector('.stage'), { pad: { top: 20, bottom: 12 } });
    play(id);
  }
}

export const moveRows = (moves) => `<ul class="moves">${moves.map((m) => `
  <li><button data-act="howto" data-id="${m[0]}"><img data-thumb="${m[0]}" alt="" width="72" height="72"><span class="grow">${EX[m[0]].name}</span><span class="soft">${dose(m)}</span></button></li>`).join('')}</ul>`;

// One at a time, because each thumbnail borrows the live canvas for a moment.
export function fillThumbs(el) {
  const next = () => {
    const img = el.isConnected && el.querySelector('img[data-thumb]:not([src])');
    if (!img) return;
    const url = renderThumb(img.dataset.thumb);
    if (!url) { el.querySelectorAll('img[data-thumb]').forEach((i) => i.remove()); return; }
    img.src = url;
    setTimeout(next, 30);
  };
  setTimeout(next, 120);
}
