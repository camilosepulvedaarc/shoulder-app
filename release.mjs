// Run before publishing: node release.mjs
// Bumps the version in index.html and sw.js, and checks that sw.js lists every file the app needs.
import fs from 'node:fs';
import { dayOf } from './logic.js';

const at = (f) => new URL(f, import.meta.url);
const DEV = ['seed.js', 'sheet.js', 'sw.js'];
const html = fs.readFileSync(at('index.html'), 'utf8'), sw = fs.readFileSync(at('sw.js'), 'utf8');

const listed = [...sw.match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const needed = fs.readdirSync(at('./')).filter((f) => f.endsWith('.js') && !DEV.includes(f));
const wrong = [...needed.filter((f) => !listed.includes(f)), ...listed.filter((f) => !fs.existsSync(at(f)))];
if (wrong.length) throw new Error(`Fix FILES in sw.js: ${wrong.join(', ')}`);

const tag = /<meta name="app-version" content="(\d+)\|[\d-]+">/, cache = /const VERSION = 'shoulder-v\d+';/;
if (!tag.test(html) || !cache.test(sw)) throw new Error('Version line not found');
const old = Number(html.match(tag)[1]);
fs.writeFileSync(at('index.html'), html.replace(tag, `<meta name="app-version" content="${old + 1}|${dayOf()}">`));
fs.writeFileSync(at('sw.js'), sw.replace(cache, `const VERSION = 'shoulder-v${old + 1}';`));
console.log(`v${old} -> v${old + 1} (${dayOf()})`);
