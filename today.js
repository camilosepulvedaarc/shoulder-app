// Today tab and the finish screen.
import { PHASES, DAY, CARE, PAIN_RULE } from './content.js';
import { dayOf, today, checkinOn, sessionOn, week, notices, gateMet, changePhase, phaseSessions, dayLevel } from './logic.js';
import { mount, idle, play, setPain, setReach } from './figure.js';
import { state, update } from './store.js';
import { view, icon, plural, moveRows, fillThumbs, howTo } from './ui.js';

const titleOf = (plan) => (plan.day !== 'full' ? DAY[plan.day].title : state.phase === 1 ? `${PHASES[0].name} session` : 'Strength day');

const nextUp = (session) => (state.phase === 1 ? 'Tomorrow, the same gentle moves again.'
  : session.type === 'strength' ? 'Tomorrow is a mobility day, so the tendon can adapt.' : 'Next up is a strength day.');

function heroFor({ plan, done, live }) {
  if (done) return { title: 'Done for today', line: `${plural(done.mins, 'minute')}. ${nextUp(done)}` };
  if (live) return { title: 'Pick up where you left off', line: `Move ${live.move + 1} of ${live.moves.length}`, act: 'resume', label: 'Continue' };
  const cue = state.profile.cue;
  if (!plan) return { title: 'How is it today?', cue, act: 'checkin', label: 'Check in' };
  const phase = plan.day === 'full' && plan.type === 'strength' && state.phase > 1 ? `${PHASES[state.phase - 1].name}. ` : '';
  return { title: titleOf(plan), line: `${phase}${plural(plan.moves.length, 'move')}, about ${plan.mins} min`, cue, act: 'start', label: 'Start' };
}

// nav: { start, resume, checkin, tab(name, detail) }
export function showToday(app, nav) {
  const d = dayOf(), c = checkinOn(state, d), plan = today(state, d), done = sessionOn(state, d), live = state.active, w = week(state, d);
  const { doctor, stepDown, afterBreak } = notices(state, d), hero = heroFor({ plan, done, live }), lower = PHASES[state.phase - 2], upper = PHASES[state.phase];
  const tip = CARE.find((x) => x.id === (c && c.rest >= 3 ? 'sleep' : c && dayLevel(c) !== 'full' ? 'ice' : state.phase < 3 ? 'avoid' : 'gym'));

  view(app, `
    <section class="today">
      <div class="stage hero${plan || live ? '' : ' tall'}"><div class="hero-text">
        <h1 class="big">${hero.title}</h1>${hero.line ? `<p>${hero.line}</p>` : ''}${hero.cue ? `<p class="soft">${hero.cue}</p>` : ''}
        ${hero.act ? `<button class="btn accent" data-act="${hero.act}">${hero.label}</button>` : ''}
      </div></div>
      <div class="page under">
        <div><div class="week" aria-hidden="true">${w.days.map((x, i) => `<span class="${x.moved ? 'on' : ''}${x.today ? ' now' : ''}"><b></b>${'MTWTFSS'[i]}</span>`).join('')}</div>
        <p class="soft week-line">${w.count} of ${w.goal} days this week</p></div>
        ${doctor ? `<button class="note" data-act="care" data-id="doctor"><span class="grow">It has been very sore three check-ins in a row. It’s worth having someone look at it.</span>${icon('chevron')}</button>` : ''}
        ${(stepDown || afterBreak) && !done ? `<div class="note"><p>${stepDown ? `The shoulder is asking for less. ${lower.name} is a good place to settle it.` : `After a break, ${lower.name} is a good place to start again.`}</p><button class="btn small-btn" data-act="down">Step back to ${lower.name}</button></div>` : ''}
        ${gateMet(state) ? `<button class="note" data-act="plan"><span class="grow">You’ve met every goal for ${upper.name}. Move up when you like.</span>${icon('chevron')}</button>` : ''}
        ${plan && !done ? `<h2 class="sub">${plan.rested && plan.day === 'light' ? 'It’s been a while, so this is a lighter day to ease back in.' : DAY[plan.day].why}</h2>${moveRows(plan.moves)}${live ? '' : '<button class="text-btn" data-act="checkin">Change today’s check-in</button>'}` : ''}
        <button class="tip" data-act="care" data-id="${tip.id}"><span class="grow"><strong>${tip.title}</strong><span class="soft">${tip.lead}</span></span>${icon('chevron')}</button>
      </div>
    </section>`, {
    start: nav.start, resume: nav.resume, checkin: nav.checkin,
    plan: () => nav.tab('plan'),
    care: (b) => nav.tab('care', b.dataset.id),
    down: () => { update((s) => changePhase(s, s.phase - 1, d)); showToday(app, nav); },
    howto: (b) => howTo(b.dataset.id, { onClose: stage }),
  });

  function stage() {
    const el = app.querySelector('.hero');
    if (!el) return;
    setReach(0);
    setPain(c && !done ? Math.max(c.rest, c.move) : 0);
    mount(el, { pad: { top: 34, bottom: el.querySelector('.hero-text').offsetHeight } });
    const first = live ? live.moves[live.move] : plan?.moves[0];
    if (done || !first) idle(); else play(first[0]);
  }
  stage();
  fillThumbs(app);
}

export function showFinish(app, session, onDone) {
  const returned = state.phase === 4 && phaseSessions(state).length >= 8;
  view(app, `
    <section class="full">
      <div class="stage"></div>
      <div class="full-body">
        <h1 class="big">Done. ${plural(session.mins, 'minute')}.</h1>
        <p class="lead">${returned ? 'You’re back. Keep 2 sessions a week.' : nextUp(session)}</p>
        <p class="small soft">${PAIN_RULE}</p>
        <button class="btn accent" data-act="go">Back to today</button>
      </div>
    </section>`, { go: onDone });
  setPain(0);
  setReach(0);
  mount(app.querySelector('.stage'), { pad: { top: 40, bottom: 8 } });
  idle();
}
