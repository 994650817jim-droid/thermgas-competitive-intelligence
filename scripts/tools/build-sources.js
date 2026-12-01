// Writes the source list as a document that can be attached to a report or email:
// docs/Data_Sources.md and docs/Data_Sources.html (print the HTML to PDF for a fixed copy).
// Usage, from the repo root: node scripts/tools/build-sources.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const J = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
const sources = J('sources.json');
const market = J('market_sizing.json');
const last = sources.map(s => s.access_date).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop();

/** Group by who published it, so a reader can judge each source's weight. */
const GROUPS = [
  { k: 'gov', h: 'Government, regulators and standards bodies', test: s => /government|regulation|standard|census|epa|doe|\bcrs\b|nist/i.test(`${s.type} ${s.publisher}`) },
  { k: 'thermgas', h: 'ThermGAS (the subject company)', test: s => /^thermgas/i.test(s.publisher) },
  { k: 'vendor', h: 'Competitor and vendor documents (vendor claims)', test: s => /company|product|vendor|distributor|reseller|catalog|datasheet|data sheet|press release|customer|channel/i.test(s.type) },
  { k: 'press', h: 'News, trade press, trackers and other secondary sources', test: () => true },
];
const groupOf = s => GROUPS.find(g => g.test(s)).k;
const order = s => (s.id[0] === 'S' ? 0 : 1000) + Number(s.id.slice(1));
const byGroup = GROUPS.map(g => ({ ...g, rows: sources.filter(s => groupOf(s) === g.k).sort((a, b) => order(a) - order(b)) }));

const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const md = [];
md.push('# ThermGAS U.S. Market Intelligence: Data Sources', '');
md.push(`*Independent student research, Northeastern University MSBA. Not an official ThermGAS publication.*`, '');
md.push(`${sources.length} sources. Sources last checked on ${last}. Market data as of ${market.meta.as_of}. Generated from \`data/sources.json\` by \`scripts/tools/build-sources.js\`.`, '');
md.push('**How to read this list.** Each source has an ID (S = competitive and company research, M = market data). Every number in the dashboard, the presentation and the Excel workbook cites one of these IDs. *Source date* is the date of the document; *accessed* is when the team read it. Vendor documents are the vendor\'s own claims; no laboratory testing was done.', '');
md.push('| Group | Sources |', '|---|---|');
byGroup.forEach(g => md.push(`| ${g.h} | ${g.rows.length} |`));
md.push('');
byGroup.forEach(g => {
  md.push(`## ${g.h} (${g.rows.length})`, '');
  md.push('| ID | Publisher | Title | Source date | Accessed | Link |', '|---|---|---|---|---|---|');
  g.rows.forEach(s => md.push(`| ${s.id} | ${s.publisher.replace(/\|/g, '/')} | ${s.title.replace(/\|/g, '/')} | ${s.source_date} | ${s.access_date} | [link](${s.url}) |`));
  md.push('');
});
fs.writeFileSync(path.join(root, 'docs', 'Data_Sources.md'), md.join('\n'));

const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>ThermGAS U.S. Market Intelligence: Data Sources</title>
<style>
@page { size: A4 landscape; margin: 12mm; }
body { font: 10.5px/1.4 "Segoe UI", Arial, sans-serif; color: #1f2733; margin: 24px; }
h1 { font-size: 20px; color: #0B1B3A; margin: 0 0 4px; } h2 { font-size: 14px; color: #1F60C4; margin: 18px 0 6px; break-after: avoid; }
p { margin: 4px 0; max-width: 1100px; } .muted { color: #5F6672; }
table { border-collapse: collapse; width: 100%; table-layout: fixed; }
col.c1 { width: 4%; } col.c2 { width: 15%; } col.c3 { width: 39%; } col.c4 { width: 9%; } col.c5 { width: 8%; } col.c6 { width: 25%; } th, td { border-bottom: 1px solid #D8E0EC; padding: 4px 6px; text-align: left; vertical-align: top; }
th { background: #EEF3FA; font-weight: 600; } tr { break-inside: avoid; }
td.id { font-weight: 600; white-space: nowrap; } td.d { } td.u { word-break: break-all; width: 26%; } a { color: #1F60C4; }
table.sum { width: auto; table-layout: auto; margin: 8px 0; } table.sum td { padding: 2px 14px 2px 0; }
</style>
<h1>ThermGAS U.S. Market Intelligence: Data Sources</h1>
<p class="muted">Independent student research, Northeastern University MSBA. Not an official ThermGAS publication.</p>
<p>${sources.length} sources. Sources last checked on ${last}. Market data as of ${esc(market.meta.as_of)}.</p>
<p><b>How to read this list.</b> Each source has an ID (S = competitive and company research, M = market data). Every number in the dashboard, the presentation and the Excel workbook cites one of these IDs. Source date is the date of the document; accessed is when the team read it. Vendor documents are the vendor's own claims; no laboratory testing was done.</p>
<table class="sum">${byGroup.map(g => `<tr><td>${esc(g.h)}</td><td><b>${g.rows.length}</b></td></tr>`).join('')}</table>
${byGroup.map(g => `<h2>${esc(g.h)} (${g.rows.length})</h2>
<table><colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"><col class="c5"><col class="c6"></colgroup><thead><tr><th>ID</th><th>Publisher</th><th>Title</th><th>Source date</th><th>Accessed</th><th>Link</th></tr></thead><tbody>
${g.rows.map(s => `<tr><td class="id">${esc(s.id)}</td><td>${esc(s.publisher)}</td><td>${esc(s.title)}</td><td class="d">${esc(s.source_date)}</td><td class="d">${esc(s.access_date)}</td><td class="u"><a href="${esc(s.url)}">${esc(s.url)}</a></td></tr>`).join('\n')}
</tbody></table>`).join('\n')}
</html>`;
fs.writeFileSync(path.join(root, 'docs', 'Data_Sources.html'), html);
console.log(`wrote docs/Data_Sources.md and docs/Data_Sources.html | ${sources.length} sources | ${byGroup.map(g => `${g.k} ${g.rows.length}`).join(', ')}`);
