// Care tab: advice, safety questions, sources, settings and backup.
import { CARE, SOURCES, SOURCE_NOTE } from './content.js';
import { dayOf, clean } from './logic.js';
import { state, update, replace, reset } from './store.js';
import { view, icon, openSheet, toast, plural } from './ui.js';

const version = () => document.querySelector('meta[name="app-version"]').content.replace('|', ', ');

function confirmSheet(title, body, yes, act) {
  const d = openSheet(`<div class="sheet-text"><h2 class="title">${title}</h2><p>${body}</p><div class="stack"><button class="btn" data-yes>${yes}</button><button class="text-btn wide" data-x>Cancel</button></div></div>`, { label: title });
  d.querySelector('[data-yes]').onclick = () => { d.close(); act(); };
}

async function saveBackup() {
  const file = new File([JSON.stringify(state, null, 1)], `shoulder-${dayOf()}.json`, { type: 'application/json' });
  // The share sheet is the reliable way to save a file from a Home Screen app.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function loadBackup(input, restart) {
  let raw = null;
  try { raw = JSON.parse(await input.files[0].text()); } catch { raw = null; }
  input.value = '';
  const good = clean(raw);
  if (!good.checkins.length && !good.sessions.length) return toast('There’s nothing to load in that file.');
  confirmSheet('Load this backup?', `It has ${plural(good.checkins.length, 'check-in')} and ${plural(good.sessions.length, 'session')}, and replaces what’s on this phone.`, 'Replace my data', () => { replace(good); restart(); });
}

// nav: { flags, restart }. open: id of the item to show opened.
export function showCare(app, nav, open) {
  const fold = (id, title, lead, body) => `<li><details id="care-${id}" ${open === id ? 'open' : ''}><summary><span class="grow"><strong>${title}</strong><span class="soft">${lead}</span></span>${icon('chevron')}</summary><div class="fold">${body}</div></details></li>`;
  const advice = CARE.map((x) => fold(x.id, x.title, x.lead, `<ul class="points">${x.points.map((p) => `<li>${p}</li>`).join('')}</ul>${x.own ? `<p class="small soft">${x.own}</p>` : ''}`)).join('');
  const sources = Object.values(SOURCES).map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${s.name}</a><p class="soft small">${s.what}</p></li>`).join('');
  const row = (act, label) => `<li><button data-act="${act}"><span class="grow">${label}</span>${icon('chevron')}</button></li>`;

  view(app, `
    <section class="page">
      <h1 class="big">Care</h1>
      <button class="dark-card wrong" data-act="flags"><span class="grow"><strong>Something felt wrong?</strong><span class="soft">Check the signs that need a doctor</span></span>${icon('chevron')}</button>
      <ul class="lines">${advice}${fold('sources', 'Where this comes from', 'Guidelines and studies behind the plan', `<ul class="sources">${sources}</ul><p class="small soft">${SOURCE_NOTE}</p>`)}</ul>
      <h2 class="sub">Settings</h2>
      <ul class="plain lines">
        <li><button data-act="voice" role="switch" aria-checked="${state.settings.voice}"><span class="grow">Voice that counts for you</span><i class="switch"></i></button></li>
        ${row('save', 'Save a backup')}${row('load', 'Load a backup')}${row('reset', 'Start over')}
      </ul>
      <p class="small soft">Everything stays on this phone. Version ${version()}</p>
      <p class="small soft">3D figure made with <a href="https://www.tripo3d.ai">Tripo AI</a>, then edited (CC BY 4.0).</p>
      <input type="file" accept="application/json,.json" aria-label="Backup file" hidden>
    </section>`, {
    flags: nav.flags,
    voice: (b) => { update((s) => { s.settings.voice = !s.settings.voice; }); b.setAttribute('aria-checked', state.settings.voice); },
    save: saveBackup,
    load: () => file.click(),
    reset: () => confirmSheet('Start over?', 'This deletes every check-in and session on this phone. Save a backup first if you might want them.', 'Delete everything', () => { reset(); nav.restart(); }),
  });
  const file = app.querySelector('input[type=file]');
  file.onchange = () => loadBackup(file, nav.restart);
  if (open) document.getElementById(`care-${open}`)?.scrollIntoView({ block: 'center' });
}
