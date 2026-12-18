// First run, the safety questions, and the daily check-in.
import { FLAGS, PHASES } from './content.js';
import { CUES, dayOf, placePhase, askAfter, checkinOn, painWord, reachWord } from './logic.js';
import { mount, idle, setPain, setReach, reachAt } from './figure.js';
import { state, update } from './store.js';
import { view, icon, digits, focusHeading } from './ui.js';

const steps = (n, at) => `<div class="segs thin" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<b style="--on:${i <= at ? 1 : 0}"></b>`).join('')}</div>`;

// A dark screen with the resting figure, one headline and one button.
function poster(app, title, line, button, act) {
  view(app, `
    <section class="full">
      <div class="stage"></div>
      <div class="full-body"><h1 class="big">${title}</h1><p class="soft lead">${line}</p><button class="btn accent" data-act="go">${button}</button></div>
    </section>`, { go: act });
  setReach(0);
  setPain(0);
  mount(app.querySelector('.stage'), { pad: { top: 40, bottom: 8 } });
  idle();
}

export function firstRun(app, done) {
  function place(c) {
    const phase = placePhase(c);
    view(app, `
      <section class="page first">
        ${steps(3, 2)}
        <h1 class="big">When will you do it?</h1>
        <p class="soft lead">Tie it to something you already do every day.</p>
        <div class="stack push">${CUES.map((x) => `<button class="btn row-btn" data-act="pick" data-cue="${x}">${x}${icon('chevron')}</button>`).join('')}</div>
      </section>`, {
      pick: (b) => {
        const d = dayOf();
        update((s) => { s.phase = phase; s.profile.cue = b.dataset.cue; });
        const why = phase === 2 ? 'Pain is low and you can lift to shoulder height, so you can start building strength.'
          : c.rest >= 3 || c.move > 4 ? 'It hurts enough right now that the first job is settling it down.'
            : 'You can’t lift to shoulder height yet, so the first job is getting it moving.';
        poster(app, `You’re starting in ${PHASES[phase - 1].name}`, why, 'See today', () => {
          update((s) => { s.profile.started = s.phaseSince = d; });
          done();
        });
      },
    });
  }
  poster(app, 'Let’s get your left shoulder back.', 'The yellow arm is your left arm.', 'Start',
    () => flags(app, { first: true, onClear: () => checkin(app, { onDone: place }) }));
}

export function flags(app, { onClear, onBack, first }) {
  view(app, `
    <section class="page first">
      ${first ? steps(3, 0) : `<button class="icon-btn bleed" data-act="back" aria-label="Back">${icon('back')}</button>`}
      <h1 class="big">${first ? FLAGS.title : 'Something felt wrong?'}</h1>
      <p class="soft lead">${FLAGS.intro} Tap any that fit.</p>
      <ul class="plain">${FLAGS.items.map((x) => `<li><button data-act="yes"><span class="grow">${x}</span>${icon('chevron')}</button></li>`).join('')}</ul>
      <div class="stack push"><button class="btn" data-act="none">${FLAGS.none}</button><p class="small soft">${FLAGS.own}</p></div>
    </section>`, {
    back: onBack,
    none: () => { if (first) update((s) => { s.profile.flagsClearedAt = dayOf(); }); onClear(); },
    yes: () => {
      update((s) => { s.profile.flagged = true; });
      stopScreen(app, { onClear, onBack: () => flags(app, { onClear, onBack, first }) });
    },
  });
  scrollTo(0, 0);
}

// Stays up, even after closing the app, until the user clears it.
export function stopScreen(app, { onClear, onBack }) {
  view(app, `
    <section class="page first">
      <h1 class="big">${FLAGS.stopTitle}</h1>
      <p class="lead">${FLAGS.stop}</p>
      <div class="stack push">
        <button class="text-btn wide" data-act="cleared">${FLAGS.cleared}</button>
        <button class="text-btn wide" data-act="back">I tapped that by mistake</button>
      </div>
    </section>`, {
    back: () => { update((s) => { s.profile.flagged = false; }); onBack(); },
    cleared: () => { update((s) => { s.profile.flagged = false; s.profile.flagsClearedAt = dayOf(); }); onClear(); },
  });
  scrollTo(0, 0);
}

const ASK = { rest: 'Pain resting or overnight?', move: 'Pain when you use the arm?', reach: 'How high can you lift it?', after: 'The morning after your last session?' };

// onClose is left out on first run, where there is nothing to go back to.
export function checkin(app, { onDone, onClose }) {
  const d = dayOf(), old = checkinOn(state, d), prev = old || state.checkins.at(-1);
  const c = { d, rest: prev?.rest ?? 0, move: prev?.move ?? 0, reach: prev?.reach ?? 90, after: old?.after ?? null };
  const asks = ['rest', 'move', 'reach', ...(askAfter(state, d) ? ['after'] : [])];
  let at = 0;
  // The first time there is no earlier answer to start from, so the button says what an untouched slider means.
  const touched = { rest: !!prev, move: !!prev, reach: !!prev };

  view(app, `
    <section class="full checkin">
      <div class="full-top"><button class="icon-btn" data-act="back"></button><div data-steps></div><span class="icon-btn"></span></div>
      <div class="stage"></div>
      <div class="full-body" data-body></div>
    </section>`, {
    back: () => { if (at) { at--; draw(); } else onClose(); },
    next,
    same: () => { c.after = 'same'; next(); },
    worse: () => { c.after = 'worse'; next(); },
  });
  const $ = (s) => app.querySelector(s), stage = $('.stage');

  function next() {
    if (at < asks.length - 1) { at++; return draw(); }
    update((s) => { s.checkins = [...s.checkins.filter((x) => x.d !== d), c]; });
    setReach(0);
    onDone(c);
  }

  function draw() {
    const k = asks[at], isReach = k === 'reach', back = $('[data-act="back"]');
    $('[data-steps]').innerHTML = steps(asks.length, at);
    back.classList.toggle('off', !at && !onClose);
    back.innerHTML = icon(at ? 'back' : 'close');
    back.setAttribute('aria-label', at ? 'Back' : 'Close');
    $('[data-body]').innerHTML = k === 'after' ? `
      <h1 class="title">${ASK[k]}</h1>
      <div class="choices"><button class="btn choice" data-act="same">Same or better</button><button class="btn choice" data-act="worse">Worse</button></div>` : `
      <h1 class="title">${ASK[k]}</h1>
      <p class="count"><span class="num" data-num></span><span class="word" data-word></span></p>
      <input class="slider ${isReach ? 'reach' : 'pain'}" type="range" aria-label="${ASK[k]}" ${isReach ? 'min="10" max="180" step="5"' : 'min="0" max="10" step="1"'}>
      <button class="btn accent" data-act="next"></button>`;
    focusHeading(app);
    setReach(0);
    setPain(0);
    // The camera moves in for pain and pulls out to the side for the lift.
    idle(k === 'after' ? 'full' : isReach ? 'reach' : 'bust');
    mount(stage, { drag: !isReach, pad: { top: 64, bottom: 4 } });
    if (k === 'after') return;
    $('.slider').oninput = (e) => { touched[k] = true; set(Number(e.target.value)); };
    set(c[k]);
  }

  function set(n) {
    const k = asks[at], isReach = k === 'reach', r = $('.slider'), word = isReach ? reachWord(n) : painWord(n);
    c[k] = n;
    r.value = n;
    r.style.setProperty('--p', (n - r.min) / (r.max - r.min));
    r.setAttribute('aria-valuetext', `${n}${isReach ? ' degrees' : ''}, ${word}`);
    $('[data-num]').innerHTML = digits(n) + (isReach ? '<sup>°</sup>' : '');
    $('[data-word]').textContent = word;
    $('[data-act="next"]').textContent = !touched[k] ? (isReach ? 'It’s about here' : 'No pain') : at < asks.length - 1 ? 'Next' : 'Done';
    if (isReach) setReach(n); else setPain(n);
  }

  // On the lift question the arm itself can be dragged.
  let held = false;
  const follow = (e) => { if (held) { touched.reach = true; set(Math.max(10, Math.round(reachAt(e.clientX, e.clientY) / 5) * 5)); } };
  stage.addEventListener('pointerdown', (e) => {
    if (asks[at] !== 'reach') return;
    held = true;
    stage.setPointerCapture(e.pointerId);
    follow(e);
  });
  stage.addEventListener('pointermove', follow);
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => { held = false; });
  draw();
}
