// The one saved state. Screens read `state` and change it through `update`.
import { clean, fresh } from './logic.js';

export const KEY = 'shoulder.v1';
export let state = fresh();
let warn = () => {};
export const onSaveError = (fn) => { warn = fn; };

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { warn(); }
  try { state = clean(JSON.parse(raw)); } catch {
    // Unreadable data is set aside, not lost.
    try { localStorage.setItem(`${KEY}.bad`, raw); } catch { warn(); }
    state = fresh();
  }
  return state;
}
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { warn(); return false; }
}
// fn changes the state in place, or returns a new one.
export function update(fn) {
  state = fn(state) || state;
  return save();
}
export const replace = (raw) => update(() => clean(raw));
export const reset = () => update(() => fresh());
