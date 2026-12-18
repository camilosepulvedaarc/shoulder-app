// Progress tab. Only real check-ins and sessions are drawn.
import { EX } from './content.js';
import { dayOf, addDays, daysBetween, sessionOn } from './logic.js';
import { state } from './store.js';
import { view, digits } from './ui.js';

const short = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Half circle from 0 to 180 degrees. The dot marks the first day.
function gauge(now, first) {
  const R = 116, arc = `M${160 - R} 156A${R} ${R} 0 0 1 ${160 + R} 156`, a = first * Math.PI / 180, at = (r) => [160 - Math.cos(a) * r, 156 - Math.sin(a) * r];
  const [x, y] = at(R), side = first < 80 ? 'end' : first > 100 ? 'start' : 'middle';
  let [tx, ty] = at(R + 22);
  // Low on either side there is only room for a narrow label, so it breaks into two lines.
  const narrow = Math.abs(first - 90) > 38, words = narrow ? `<tspan x="TX">Day 1</tspan><tspan x="TX" dy="16">${first}°</tspan>` : `Day 1, ${first}°`;
  if (narrow) { tx = Math.min(281, Math.max(39, tx)); ty -= 10; }
  return `<svg viewBox="0 0 320 174" class="gauge" aria-hidden="true">
    <path d="${arc}" class="track"/><path d="${arc}" class="fill" pathLength="180" stroke-dasharray="${Math.max(1, now)} 400"/>
    ${first === now ? '' : `<circle cx="${x}" cy="${y}" r="6"/><text x="${tx}" y="${ty}" text-anchor="${side}">${words.replaceAll('TX', tx)}</text>`}</svg>`;
}

function painChart(d) {
  const W = 350, H = 176, L = 22, R = 46, T = 12, B = 30;
  const monthAgo = addDays(d, -29), start = state.checkins[0].d > monthAgo ? state.checkins[0].d : monthAgo;
  const rows = state.checkins.filter((c) => c.d >= start), end = rows.at(-1), span = Math.max(6, daysBetween(start, d));
  if (!rows.length) return '<p class="soft">No check-ins in the last 30 days.</p>';
  const x = (day) => L + daysBetween(start, day) / span * (W - L - R), y = (n) => T + (1 - n / 10) * (H - T - B);
  const line = (k) => rows.map((c, i) => `${i ? 'L' : 'M'}${x(c.d).toFixed(1)} ${y(c[k]).toFixed(1)}`).join('');
  // Keep the two end labels from sitting on each other or on the dates.
  let use = y(end.move), rest = y(end.rest);
  if (Math.abs(use - rest) < 17) {
    const mid = Math.min((use + rest) / 2, H - B - 8), up = end.move >= end.rest ? 1 : -1;
    use = mid - 8.5 * up;
    rest = mid + 8.5 * up;
  }
  const label = (k, n, at, word) => `<circle cx="${x(end.d)}" cy="${y(n)}" r="5" class="${k}"/><text x="${x(end.d) + 12}" y="${at + 5}" class="${k}">${word}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Pain since ${short(start)}. Using the arm went from ${rows[0].move} to ${end.move}, resting from ${rows[0].rest} to ${end.rest}.">
    ${[0, 5, 10].map((n) => `<path d="M${L} ${y(n)}H${W - R}" class="grid"/><text x="0" y="${y(n) + 5}">${n}</text>`).join('')}
    <path d="${line('rest')}" class="rest"/><path d="${line('move')}" class="move"/>
    ${label('rest', end.rest, rest, 'rest')}${label('move', end.move, use, 'use')}
    <text x="${L}" y="${H - 4}">${short(start)}</text>${x(d) > L + 90 ? `<text x="${x(d)}" y="${H - 4}" text-anchor="middle">Today</text>` : ''}</svg>`;
}

function month(d) {
  const [y, m] = d.split('-').map(Number), first = new Date(y, m - 1, 1, 12), lead = (first.getDay() + 6) % 7, count = new Date(y, m, 0).getDate();
  const days = Array.from({ length: count }, (_, i) => addDays(`${d.slice(0, 8)}01`, i));
  return `<p class="soft small">${first.toLocaleDateString('en-US', { month: 'long' })}</p>
    <div class="month" aria-hidden="true">${'<b class="none"></b>'.repeat(lead)}${days.map((x) => `<b class="${sessionOn(state, x) ? 'on' : x > d ? 'ahead' : ''}"></b>`).join('')}</div>`;
}

export function showProgress(app) {
  const d = dayOf(), first = state.checkins[0], now = state.checkins.at(-1), n = state.sessions.length, gain = now ? now.reach - first.reach : 0;
  const lifted = Object.keys(EX).map((id) => [id, state.sessions.flatMap((s) => s.ex.filter((e) => e.id === id && e.weight).map((e) => e.weight))]).filter(([, w]) => w.length);
  view(app, `
    <section class="page">
      <h1 class="big">Progress</h1>
      <div class="dark-card reach-card">
        ${now ? `${gauge(now.reach, first.reach)}<p class="num">${digits(now.reach)}<sup>°</sup></p>
          <p class="lead">${state.checkins.length < 2 ? 'How high you lift it today. Check in again and you’ll see it change.' : gain > 0 ? `${gain}° higher than your first day` : `Your first day was ${first.reach}°`}</p><p class="small soft">Your own estimate</p>`
    : '<p class="lead">How high you can lift shows here after your first check-in.</p>'}
      </div>
      <div class="dark-card"><h2 class="sub">Pain</h2>${state.checkins.length > 1 ? painChart(d) : '<p class="soft">Two lines start here after your second check-in: one for resting, one for using the arm.</p>'}</div>
      <div class="block"><h2 class="sub">Sessions</h2>${n ? `<div class="sessions"><p class="num">${digits(n)}</p><div>${month(d)}</div></div>` : '<p class="soft">Every day you finish a session fills in here.</p>'}</div>
      <div class="block"><h2 class="sub">Weights</h2>${lifted.length ? `<ul class="plain lines">${lifted.map(([id, w]) => `<li><p><span class="grow">${EX[id].name}</span><span>${w[0] === w.at(-1) ? '' : `<span class="soft">${w[0]} to </span>`}${w.at(-1)} lb</span></p></li>`).join('')}</ul>` : '<p class="soft">Weighted moves start in Rebuild. Your numbers show here after the first one.</p>'}</div>
    </section>`);
}
