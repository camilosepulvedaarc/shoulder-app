// Full-screen exercise player. It drives state.active, which is saved on every step,
// so a reload or a locked phone comes back to the right place. Times are wall-clock stamps.
import { EX } from './content.js';
import { setPosition, repSeconds, nextWeight, REST } from './logic.js';
import { mount, play, idle, setPain, setReach, available } from './figure.js';
import { state, save } from './store.js';
import { icon, digits, plural, howTo, focusHeading } from './ui.js';
import { unlock, beep, say, hush } from './sound.js';

const COUNT = 3;
// A timer that ended longer ago than this means the phone was locked: wait for the user instead of starting.
const AWAY = 3;
// [word, range, pain saved]
const FEEL = [['Fine', '0 to 2', 2], ['Okay', '3 to 4', 4], ['Too much', '5 or more', 5]];
// After the buttons change, ignore taps this long (ms), so a double tap can't hit the new button.
const SETTLE = 400;
const BLOCKS = ['steps', 'end', 'close', 'moves', 'sound', 'stage', 'name', 'how', 'line', 'hint', 'count', 'num', 'a', 'b', 'stepper', 'less', 'lb', 'more', 'reps', 'controls', 'quiet', 'prev', 'skip', 'live'];

export const newActive = (plan, phase, d) => ({ d, type: plan.type, phase, moves: plan.moves, move: 0, set: 1, full: 0, mode: 'preview', at: Date.now(), pausedAt: 0, spent: 0, ex: [] });

export function openPlayer(el, { onFinish, onClose }) {
  const a = state.active;
  el.onclick = null;
  el.innerHTML = `
    <section class="full player">
      <div class="full-top">
        <button class="icon-btn" data-k="close" aria-label="Close">${icon('close')}</button>
        <div class="segs thin" data-k="moves" aria-hidden="true">${'<b></b>'.repeat(a.moves.length)}</div>
        <button class="icon-btn" data-k="sound"></button>
      </div>
      <div class="stage" data-k="stage"><ol class="steps" data-k="steps" hidden></ol><p class="pause-note">Paused. Tap to continue.</p></div>
      <div class="full-body">
        <div class="name-row"><h1 class="title" data-k="name"></h1><button class="text-btn" data-k="how">How to</button></div>
        <p class="soft" data-k="line"></p>
        <button class="hint" data-k="hint"></button>
        <div class="count" data-k="count">
          <span class="num" data-k="num" aria-hidden="true"></span>
          <div class="of"><p data-k="a"></p><p class="soft" data-k="b"></p></div>
          <div class="stepper" data-k="stepper">
            <button data-k="less" aria-label="Less weight">${icon('minus')}</button><output data-k="lb"></output><button data-k="more" aria-label="More weight">${icon('plus')}</button>
          </div>
        </div>
        <div class="segs" data-k="reps" aria-hidden="true"></div>
        <div class="controls" data-k="controls"></div>
        <div class="quiet-row" data-k="quiet"><button class="text-btn" data-k="prev">Back</button><button class="text-btn" data-k="end">End set</button><button class="text-btn" data-k="skip">Skip move</button></div>
        <p class="sr" aria-live="polite" data-k="live"></p>
      </div>
    </section>`;
  const $ = Object.fromEntries(BLOCKS.map((k) => [k, el.querySelector(`[data-k="${k}"]`)]));
  const root = el.firstElementChild;

  const move = () => { const [id, sets, reps] = a.moves[a.move]; return { id, sets, reps, ...EX[id] }; };
  const seconds = () => ((a.pausedAt || Date.now()) - a.at) / 1000;
  const text = (key, value) => { if ($[key].textContent !== value) $[key].textContent = value; };
  const weight = (m) => (m.weight ? state.weights[m.id] ?? m.weight.start : null);
  const phase = () => (a.mode === 'set' ? setPosition(move().tempo, move().reps, seconds()).t : 0);
  const hurt = () => a.ex.filter((e) => e.pain >= 5).length;
  // Last beat played, so each one sounds once.
  let heard = '';
  const once = (key, fn) => { if (heard !== key) { heard = key; fn(); } };
  // Time spent counts at most 3 minutes per step, so a long break doesn't end up in the session.
  const clock = (now) => { a.spent += Math.min(180000, Math.max(0, now - a.at)); };

  function go(mode, at = Date.now()) {
    clock(at);
    Object.assign(a, { mode, at, pausedAt: 0 });
    save();
    draw();
    if (mode === 'preview' || mode === 'feel' || mode === 'calm') focusHeading(el);
  }

  function draw() {
    const m = move(), driven = a.mode === 'count' || a.mode === 'set', asking = a.mode === 'feel' || a.mode === 'calm';
    if (a.mode === 'calm') idle();
    else play(m.id, { phase: driven ? phase : null });
    root.classList.toggle('paused', !!a.pausedAt);
    $.name.textContent = a.mode === 'feel' ? 'How did that feel?' : a.mode === 'calm' ? 'We’ll leave that one' : m.name;
    $.line.textContent = a.mode === 'feel' ? `${m.name}, pain out of 10`
      : a.mode === 'calm' ? (hurt() > 1 ? 'That’s two sore moves today. Stopping here still counts.' : a.move < a.moves.length - 1 ? 'Good call to say so. It’s saved, and the next move may feel fine.' : 'Good call to say so. It’s saved, and that was the last one.') : m.line;
    for (const k of ['how', 'count', 'reps', 'quiet']) $[k].hidden = asking;
    $.reps.innerHTML = '<b></b>'.repeat(m.reps);
    $.reps.classList.toggle('off', a.mode === 'rest');
    const idling = a.mode === 'preview' || a.pausedAt;
    $.prev.classList.toggle('off', !idling || a.move === 0);
    $.skip.classList.toggle('off', !idling);
    $.end.classList.toggle('off', a.mode !== 'set');
    if (!available()) {
      $.steps.hidden = asking;
      $.steps.innerHTML = m.steps.map((x) => `<li>${x}</li>`).join('');
    }
    [...$.moves.children].forEach((b, i) => b.style.setProperty('--on', i < a.move ? 1 : i > a.move ? 0 : Math.min(1, (asking ? m.sets : a.set - 1) / m.sets)));
    drawWeight(m);
    drawSound();
    controls(m);
    tick();
  }

  function drawWeight(m) {
    const choosing = !!m.weight && (a.mode === 'preview' || a.mode === 'rest'), now = weight(m);
    const up = a.mode === 'preview' ? nextWeight(state, m.id, a.d) : null;
    const note = choosing && a.mode === 'preview' && state.weights[m.id] === undefined;
    $.stepper.hidden = !choosing;
    $.count.classList.toggle('tight', choosing);
    $.hint.hidden = !up && !note;
    $.hint.disabled = !up;
    $.hint.textContent = up ? `Two good sessions at ${now} lb. Try ${up} lb` : note ? m.weight.note : '';
    if (!choosing) return;
    $.lb.textContent = now ? `${now} lb` : 'No weight';
    $.less.disabled = now <= 0;
    $.more.disabled = m.weight.max !== null && now >= m.weight.max;
  }
  const setWeight = (n) => { state.weights[move().id] = n; save(); drawWeight(move()); };

  function drawSound() {
    const on = state.settings.sound;
    $.sound.innerHTML = icon(on ? 'soundOn' : 'soundOff');
    $.sound.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
  }

  let swapped = 0;
  const settled = () => Date.now() - swapped > SETTLE;
  function controls() {
    swapped = Date.now();
    const finish = ['Finish here', 'accent', done], more = a.move < a.moves.length - 1;
    const set = {
      preview: [['Start set', 'accent', start]],
      count: [['Cancel', 'quiet', () => go('preview')]],
      set: [a.pausedAt ? ['Continue', 'accent', pause] : ['Pause', 'quiet', pause]],
      rest: [['Skip rest', 'accent', start]],
      feel: FEEL.map(([word, range, pain]) => [`${word}<span class="soft">${range}</span>`, 'choice', () => felt(pain)]),
      calm: !more ? [['Finish', 'accent', done]] : hurt() > 1 ? [['Keep going', 'quiet', advance], finish] : [['Next move', 'accent', advance]],
    }[a.mode];
    $.controls.className = `controls${set.length === 2 ? ' two' : ''}`;
    $.controls.replaceChildren(...set.map(([label, kind, act]) => {
      const b = document.createElement('button');
      b.className = `btn ${kind}`;
      b.innerHTML = label;
      b.onclick = () => { if (settled()) act(); };
      return b;
    }));
  }

  function start() {
    unlock();
    stayAwake();
    const m = move();
    if (a.mode === 'rest') a.set++;
    if (m.weight) state.weights[m.id] = weight(m);
    say(a.set === 1 ? m.name : `Set ${a.set}`);
    go('count');
  }

  function endSet(complete, at) {
    if (complete) a.full++;
    if (a.set < move().sets) { say('Rest'); go('rest', at); } else { say('Done'); go('feel', at); }
  }

  function record(pain) {
    const m = move();
    a.ex = a.ex.filter((e) => e.id !== m.id);
    a.ex.push({ id: m.id, sets: a.full, of: m.sets, reps: m.reps, weight: weight(m), pain });
  }

  function felt(pain) {
    record(pain);
    if (pain < 5) return advance();
    go('calm');
  }

  function jump(to) { Object.assign(a, { move: to, set: 1, full: 0 }); hush(); go('preview'); }
  function advance() { if (a.move < a.moves.length - 1) jump(a.move + 1); else done(); }
  function skip() { if (a.full) record(null); advance(); }
  function back() { a.ex = a.ex.filter((e) => e.id !== a.moves[a.move - 1][0]); jump(a.move - 1); }
  function done() { clock(Date.now()); stop(); onFinish(); }

  function pause() {
    if (a.mode !== 'set') return;
    if (a.pausedAt) { a.at += Date.now() - a.pausedAt; a.pausedAt = 0; } else { a.pausedAt = Date.now(); hush(); }
    save();
    draw();
  }

  function show(num, line1, line2, live) {
    const html = digits(num);
    if ($.num.innerHTML !== html) $.num.innerHTML = html;
    text('a', line1);
    text('b', line2);
    if (live) text('live', live);
  }

  function tick() {
    const m = move(), s = seconds(), holds = m.kind !== 'reps', setOf = `Set ${a.set} of ${m.sets}`;
    if (a.mode === 'preview') {
      show(holds ? m.tempo[1] : m.reps, holds ? (m.reps > 1 ? `seconds, ${plural(m.reps, 'time')}` : 'seconds') : 'slow reps', setOf);
    } else if (a.mode === 'count') {
      if (s >= COUNT + AWAY) return go('preview');
      if (s >= COUNT) return go('set', a.at + COUNT * 1000);
      const n = Math.ceil(COUNT - s);
      once(`c${n}`, () => beep(440));
      show(n, 'Get ready', setOf);
    } else if (a.mode === 'set') {
      const p = setPosition(m.tempo, m.reps, s), len = repSeconds(m.tempo), letGo = p.stage === 'back';
      // A set that ran out while the app was away may not have been done, so it isn't counted.
      if (p.done) return endSet(s < len * m.reps + AWAY, a.at + len * m.reps * 1000);
      if (!a.pausedAt) {
        once(`${a.set}.${p.rep}.${p.stage}`, () => {
          beep(letGo ? 390 : p.stage === 'hold' ? 520 : 620);
          if (holds && p.stage !== 'out') say(letGo ? 'Relax' : 'Hold');
          if (!holds && p.stage === 'out') say(p.rep);
        });
      }
      if (holds) show(p.stage === 'hold' ? Math.ceil(p.left) : letGo ? 0 : m.tempo[1], letGo ? 'Relax' : 'Hold', m.reps > 1 ? `Rep ${p.rep} of ${m.reps}` : setOf, `${letGo ? 'Relax' : 'Hold'}, rep ${p.rep}`);
      else show(p.rep, `of ${m.reps}`, setOf, `${p.rep}`);
      [...$.reps.children].forEach((b, i) => b.style.setProperty('--on', Math.min(1, Math.max(0, s / len - i)).toFixed(3)));
    } else if (a.mode === 'rest') {
      const left = Math.max(0, Math.ceil(REST - s));
      if (!left && s < REST + AWAY) return start();
      if (left && left <= 3) once(`r${left}`, () => beep(440));
      show(left, left ? 'Rest' : 'Ready when you are', `Set ${a.set + 1} next`, 'Rest');
      const b = $.controls.firstElementChild, label = left ? 'Skip rest' : 'Start set';
      if (b.textContent !== label) b.textContent = label;
    }
  }

  // The browser drops the screen lock whenever the app goes to the background, so ask again on return.
  let lock = null, asking = false;
  async function stayAwake() {
    if (asking || document.hidden || (lock && !lock.released)) return;
    asking = true;
    try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; }
    asking = false;
    if (!timer) lock?.release().catch(() => {});
  }
  const onShow = () => { if (!document.hidden) { stayAwake(); tick(); } };
  document.addEventListener('visibilitychange', onShow);

  function stop() {
    clearInterval(timer);
    timer = null;
    document.removeEventListener('visibilitychange', onShow);
    lock?.release().catch(() => {});
    hush();
  }

  $.close.onclick = () => {
    // Leaving mid-set means doing that set again.
    if (a.mode === 'set' || a.mode === 'count') go('preview');
    stop();
    onClose();
  };
  $.sound.onclick = () => { state.settings.sound = !state.settings.sound; save(); unlock(); hush(); drawSound(); };
  $.how.onclick = () => { if (a.mode === 'set' && !a.pausedAt) pause(); howTo(move().id, { figure: false }); };
  $.less.onclick = () => setWeight(Math.max(0, weight(move()) - 1));
  $.more.onclick = () => setWeight(Math.min(move().weight.max ?? 100, weight(move()) + 1));
  $.hint.onclick = () => { const up = nextWeight(state, move().id, a.d); if (up) setWeight(up); };
  $.prev.onclick = () => { if (settled()) back(); };
  $.skip.onclick = () => { if (settled()) skip(); };
  $.end.onclick = () => { if (settled()) endSet(false); };
  // A tap pauses. A drag turns the figure instead.
  let down = null;
  $.stage.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  $.stage.addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) pause(); down = null; });

  let timer = setInterval(tick, 80);
  setPain(0);
  setReach(0);
  mount($.stage, { pad: { top: 64, bottom: 10 } });
  // Back after a reload: hold still until the user taps.
  if (a.mode === 'set' && !a.pausedAt && !setPosition(move().tempo, move().reps, seconds()).done) a.pausedAt = Date.now();
  if (a.mode === 'count') a.mode = 'preview';
  draw();
  focusHeading(el);
}
