// Plan tab: the four phases as one path.
import { PHASES } from './content.js';
import { dayOf, gate, gateMet, changePhase, phaseSessions } from './logic.js';
import { state, update } from './store.js';
import { view, icon, moveRows, fillThumbs, howTo, toast } from './ui.js';

const goalRow = (r) => (r.check
  ? `<li><button class="tick" data-act="even" aria-pressed="${r.done}"><span class="grow">${r.label}<span class="soft small">${r.sub}</span></span><i>${r.done ? icon('check') : ''}</i></button></li>`
  : `<li><p><span class="grow">${r.label}${r.sub ? `<span class="soft small">${r.sub}</span>` : ''}</span><span class="soft">${r.need > 1 ? `${r.have} of ${r.need}` : r.done ? 'Yes' : 'Not yet'}</span></p>
      <div class="segs" aria-hidden="true">${Array.from({ length: r.need }, (_, i) => `<b style="--on:${i < r.have ? 1 : 0}"></b>`).join('')}</div></li>`);

export function showPlan(app) {
  const next = PHASES[state.phase], here = phaseSessions(state).length;
  const card = (p) => `
    <div class="dark-card">
      <h2 class="big">${p.name}</h2><p class="soft">${p.goal}</p>
      ${next ? `<h3 class="goal-title">To reach ${next.name}</h3><ul class="goals">${gate(state).map(goalRow).join('')}</ul>${gateMet(state) ? `<button class="btn accent" data-act="up">Move up to ${next.name}</button>` : ''}`
    : `<p class="goal-title">${here >= 8 ? 'You’re back. Keep 2 sessions a week.' : `${here} of 8 sessions here`}</p>`}
    </div>${moveRows(p.strength)}`;
  const folded = (p) => `<details><summary><span class="grow"><strong>${p.name}</strong><span class="soft">${p.goal}</span></span>${icon('chevron')}</summary>${moveRows(p.strength)}</details>`;

  view(app, `
    <section class="page">
      <h1 class="big">Plan</h1>
      <ol class="path">${PHASES.map((p) => `
        <li class="${p.n === state.phase ? 'now' : p.n < state.phase ? 'past' : ''}"><span class="mark">${p.n < state.phase ? icon('check') : p.n}</span>${p.n === state.phase ? card(p) : folded(p)}</li>`).join('')}</ol>
    </section>`, {
    howto: (b) => howTo(b.dataset.id),
    even: () => {
      const y = scrollY;
      update((s) => { if (s.even[s.phase]) delete s.even[s.phase]; else s.even[s.phase] = true; });
      showPlan(app);
      app.querySelector('.tick').focus({ preventScroll: true });
      scrollTo(0, y);
    },
    up: () => {
      update((s) => changePhase(s, s.phase + 1, dayOf()));
      showPlan(app);
      scrollTo(0, 0);
      toast(`You’re in ${next.name} now.`);
    },
  });
  fillThumbs(app);
}
