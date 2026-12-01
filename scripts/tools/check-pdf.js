// Checks the exported PDF copy of the presentation: page count, page size, and that its links are
// real, clickable links to sources in the research database.
// Usage, from the repo root: node scripts/tools/check-pdf.js [pdf]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const root = path.join(__dirname, '..', '..');
const file = process.argv[2] || path.join(root, 'docs', 'ThermGAS_Presentation_12_slides.pdf');
const buf = fs.readFileSync(file);
const raw = buf.toString('latin1');

// Link annotations can sit inside compressed object streams, so inflate every stream and search those too.
let text = raw;
const re = /stream\r?\n/g;
let m;
while ((m = re.exec(raw))) {
  const start = m.index + m[0].length;
  const end = raw.indexOf('endstream', start);
  try { text += zlib.inflateSync(buf.subarray(start, end)).toString('latin1'); } catch { /* not a deflate stream */ }
}
const unescape = s => s.replace(/\\([()\\])/g, '$1');
const pages = (text.match(/\/Type\s*\/Page(?![s])/g) || []).length;
const box = (text.match(/\/MediaBox\s*\[([^\]]+)\]/) || [])[1];
const uris = [...text.matchAll(/\/URI\s*\(((?:[^()\\]|\\.)*)\)/g)].map(x => unescape(x[1]));
const distinct = [...new Set(uris)];
const sources = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sources.json'), 'utf8'));
const urls = new Set(sources.map(s => s.url));
const matched = distinct.filter(u => urls.has(u));
const other = distinct.filter(u => !urls.has(u));

console.log(`file: ${path.relative(root, file)} (${Math.round(buf.length / 1024)} KB)`);
console.log(`pages: ${pages} | page box: ${box}`);
console.log(`link annotations: ${uris.length} | distinct links: ${distinct.length}`);
console.log(`links that are sources in the database: ${matched.length}`);
console.log(`other links: ${other.length ? other.join(', ') : 'none'}`);
// Second argument "sources": the file is the source list, so every source must appear as a link.
const listMode = process.argv[3] === 'sources';
const missing = sources.filter(s => !distinct.includes(s.url)).map(s => s.id);
if (listMode) console.log(`sources with a clickable link: ${sources.length - missing.length} of ${sources.length}${missing.length ? ` | missing: ${missing.join(', ')}` : ''}`);
const ok = listMode
  ? missing.length === 0 && other.length === 0
  : pages === 12 && matched.length > 0 && other.every(u => u.includes('thermgas-competitive-intelligence'));
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
