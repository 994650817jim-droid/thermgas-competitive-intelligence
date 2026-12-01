// Writes docs/Presentation_Script.md from the presentation's own speaker notes,
// so the printed script can never drift from the slides.
// Usage: node scripts/tools/build-script.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const deck = JSON.parse(fs.readFileSync(path.join(root, 'dashboard', 'src', 'present', 'notes.json'), 'utf8'));
const sources = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sources.json'), 'utf8'));
const words = s => s.trim().split(/\s+/).filter(Boolean).length;
const clock = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const VERSIONS = [
  { k: 'exec', text: 'say', secs: 'seconds' },
  { k: 'express', text: 'express', secs: 'seconds_express' },
];

const out = [];
out.push('# Team Presentation: Script');
out.push('');
out.push('*Generated from `dashboard/src/present/notes.json` by `scripts/tools/build-script.js`. Edit the notes there, then run `npm run data`.*');
out.push('');
out.push(`Twelve slides, three speakers, four slides each. Open the slides at \`#/present\`. The research behind them has ${sources.length} dated sources.`);
out.push('');
out.push('| Version | Length | Spoken words | When to use |');
out.push('|---|---|---|---|');
for (const v of VERSIONS) {
  const m = deck.modes[v.k];
  out.push(`| ${m.name} | ${clock(m.target_seconds)} | ${deck.slides.reduce((a, s) => a + words(s[v.text]), 0)} | ${v.k === 'exec' ? 'The full talk, with the map and matrix clicks' : 'A short slot. Press the down arrow to skip a slide\'s clicks'} |`);
}
out.push('');
out.push('| Speaker | Slides | Section | Executive | Express |');
out.push('|---|---|---|---|---|');
for (const sp of deck.speakers) {
  const mine = deck.slides.map((s, i) => ({ ...s, n: i + 1 })).filter(s => s.speaker === sp.n);
  out.push(`| ${sp.label} | ${mine[0].n}-${mine[mine.length - 1].n} | ${sp.section} | ${clock(mine.reduce((a, s) => a + s.seconds, 0))} | ${clock(mine.reduce((a, s) => a + s.seconds_express, 0))} |`);
}
out.push('');
out.push('**Keys.** Right arrow or Space: next click, then next slide. Left arrow: back. Down arrow: skip to the next slide. R: start the current slide again. O: overview. N: notes. Q: questions. F: full screen. Esc: exit. The control bar switches between the two scripts.');
out.push('');

for (const v of VERSIONS) {
  const m = deck.modes[v.k];
  out.push('---');
  out.push('');
  out.push(`# ${m.name} (${clock(m.target_seconds)})`);
  out.push('');
  let at = 0;
  deck.slides.forEach((s, i) => {
    const sp = deck.speakers.find(x => x.n === s.speaker);
    if (i === 0 || deck.slides[i - 1].speaker !== s.speaker) { out.push(`## ${sp.label}: ${sp.section}`); out.push(''); }
    at += s[v.secs];
    out.push(`### ${String(i + 1).padStart(2, '0')}. ${s.title}`);
    out.push('');
    out.push(`*${s[v.secs]} seconds, ends by ${clock(at)}${s.steps ? `, ${s.steps} click${s.steps > 1 ? 's' : ''} on this slide` : ', no clicks'}.*`);
    out.push('');
    out.push(s[v.text]);
    out.push('');
    out.push(`> **Clicks:** ${s.cue}`);
    out.push(`> **Key facts:** ${s.key}`);
    if (s.handoff) out.push(`> **Hand over:** "${s.handoff}"`);
    out.push('');
  });
}
out.push('---');
out.push('');
out.push('## Likely questions');
out.push('');
out.push('Press Q for the questions slide. Its links open the live dashboard, and "Back to presentation" returns to the slide.');
out.push('');
for (const q of deck.appendix.questions) out.push(`- **${q.q}** ${q.a}`);
out.push('');
out.push('*Independent student research, Northeastern University MSBA. Not an official ThermGAS publication. Recommendations are proposals from the research team, not approved company strategy.*');
out.push('');
fs.writeFileSync(path.join(root, 'docs', 'Presentation_Script.md'), out.join('\n'));
console.log(`wrote docs/Presentation_Script.md | ${deck.slides.length} slides | ${VERSIONS.map(v => `${deck.modes[v.k].label}: ${deck.slides.reduce((a, s) => a + words(s[v.text]), 0)} words`).join(' | ')}`);
