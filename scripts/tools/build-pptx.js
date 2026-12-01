// Builds a PowerPoint copy of the presentation: one full-slide picture per slide (captured from the
// live deck, so it looks identical), with both speaker scripts in the notes.
// The pictures are not editable text. The web deck at #/present stays the master.
//
// Usage, from the repo root, with the dev or preview server running:
//   bash scripts/tools/shoot.sh http://localhost:5173/ docs/presentation-preview/hd 1920 1080 "&clean=1"
//   node scripts/tools/build-pptx.js
// The second command works from any folder; the first writes its pictures relative to where it is run.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const pptxgen = require(path.join(root, 'dashboard', 'node_modules', 'pptxgenjs'));
const deck = JSON.parse(fs.readFileSync(path.join(root, 'dashboard', 'src', 'present', 'notes.json'), 'utf8'));
const shots = path.join(root, 'docs', 'presentation-preview', 'hd');
// Optional first argument: another output file, e.g. when the usual one is open in PowerPoint.
const out = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'docs', 'ThermGAS_Presentation_12_slides.pptx');
const clock = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

(async () => {
  const pres = new pptxgen();
  pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in, 16:9
  pres.title = 'ThermGAS U.S. Market Intelligence';
  pres.subject = 'Independent student research, Northeastern University MSBA. Not an official ThermGAS publication.';
  pres.author = 'Student research team';
  pres.company = 'Northeastern University MSBA';

  let section = 0;
  deck.slides.forEach((s, i) => {
    const sp = deck.speakers.find(x => x.n === s.speaker);
    const img = path.join(shots, `slide-${String(i + 1).padStart(2, '0')}.png`);
    if (!fs.existsSync(img)) throw new Error(`missing picture for slide ${i + 1}: ${img}`);
    const sectionTitle = `${sp.label}: ${sp.section}`;
    if (s.speaker !== section) { pres.addSection({ title: sectionTitle }); section = s.speaker; }
    const slide = pres.addSlide({ sectionTitle });
    slide.background = { color: '0B1B3A' };
    slide.addImage({ path: img, x: 0, y: 0, w: 13.333, h: 7.5, altText: `Slide ${i + 1}: ${s.title}. ${s.key}` });
    slide.addNotes([
      `${String(i + 1).padStart(2, '0')}. ${s.title}`,
      `${sp.label} · ${sp.section}`,
      '',
      `EXECUTIVE VERSION (${s.seconds} seconds)`,
      s.say,
      '',
      `EXPRESS VERSION (${s.seconds_express} seconds)`,
      s.express,
      '',
      `IN THE WEB DECK: ${s.cue}`,
      `KEY FACTS: ${s.key}`,
      s.handoff ? `HAND OVER: "${s.handoff}"` : '',
    ].filter((l, k, a) => !(l === '' && a[k - 1] === '')).join('\n').trim());
  });
  await pres.writeFile({ fileName: out });
  console.log(`wrote ${path.relative(root, out)} | ${deck.slides.length} slides | executive ${clock(deck.modes.exec.target_seconds)}, express ${clock(deck.modes.express.target_seconds)}`);
})().catch(e => { console.error(e); process.exit(1); });
