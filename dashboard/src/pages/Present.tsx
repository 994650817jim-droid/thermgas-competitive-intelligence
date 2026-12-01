import { useEffect, useState, type ReactNode } from 'react';
import { analysis } from '../data';
import ThreatMatrix from '../ThreatMatrix';
import CompetitorMap from '../CompetitorMap';
import { RIVALS, ACTIONS, rivalThreat } from '../rivals';
import { go } from '../App';

const US = RIVALS[0];
const THEM = RIVALS.filter(r => r.product);

/** Presentation mode for the Competitive story: one idea per slide, plain language. */
const SLIDES: { title: string; say: string; body: () => ReactNode }[] = [
  { title: 'Title', say: "This briefing answers one question: who competes with ThermGAS for battery-plant vapor monitoring in the United States. It is independent student research built from public sources.", body: () => (
    <div className="s-title">
      <div className="kicker">Competitive briefing · evidence as of {analysis.meta.as_of}</div>
      <h1>Who competes with ThermGAS?</h1>
      <p>Monitoring battery-solvent vapor (DMC) in U.S. battery plants</p>
      <p className="s-disc"><b>Independent Student Research</b> · Northeastern University MSBA · not an official ThermGAS publication. Recommendations are proposals, not approved strategy.</p>
    </div>) },
  { title: 'Short answer', say: "The short answer: two companies sell the same kind of monitor, and Honeywell competes for the same safety budget with a different product. Nobody has a public U.S. customer story yet, so that spot is still open.", body: () => (<>
    <div className="kicker">The short answer</div>
    <h2 className="s-big">Two companies compete head-on. A third competes for the same budget.</h2>
    <p className="s-next">No one, including ThermGAS, has a public U.S. battery-plant customer yet. The first to show one has the advantage.</p>
  </>) },
  { title: 'The rivals', say: "ION Science is cheap and safety-approved, but its sensor cannot tell DMC from other solvents. Riken Keiki has the most battery experience but publishes no DMC number. Honeywell has the brand, but its system only sounds an alarm.", body: () => (<>
    <div className="kicker">The three rivals</div>
    <div className="s-cols">
      {THEM.map(c => { const l = rivalThreat(c.product); return (
        <div key={c.id} className="s-card">
          <h3>{c.name}</h3>
          <p className="s-tag">{c.tag} {l && <span className={`threat threat-${l}`}>{l} threat</span>}</p>
          <p><b>Strong.</b> {c.short.plus}</p>
          <p><b>Weak.</b> {c.short.minus}</p>
          <p className="s-win"><b>How we win.</b> {c.short.win}</p>
        </div>); })}
    </div>
  </>) },
  { title: 'ThermGAS', say: "ThermGAS measures the solvent itself and has no lamp to replace. Its gaps are things buyers will ask about: a safety rating, a price, and a named U.S. battery customer.", body: () => (<>
    <div className="kicker">Where ThermGAS stands</div>
    <h2 className="s-mid">ThermGAS measures the one vapor that matters. It still has gaps to close.</h2>
    <div className="s-cols s2">
      <div className="s-card s-good"><h3>What ThermGAS has</h3><p>{US.how.t}</p><p>{US.strong.t}</p></div>
      <div className="s-card"><h3>What ThermGAS lacks</h3><p>{US.weak.t}</p></div>
    </div>
  </>) },
  { title: 'Threat map', say: "We rank threats with two questions: does the rival do the same job, and is it already selling to U.S. battery plants? Only ION Science and Riken Keiki answer yes to both.", body: () => (<>
    <div className="kicker">Who is the biggest threat</div>
    <h2 className="s-mid">A rival is dangerous only when it does the same job and already sells to battery plants</h2>
    <div className="s-matrix"><ThreatMatrix compact plain /></div>
  </>) },
  { title: 'Map', say: "This map shows where rivals have offices or dealers. ION Science is the most spread out, with ten states. The orange circles are battery plants. Georgia, the ThermGAS home state, has three plants and only one rival dealer on record.", body: () => (<>
    <div className="kicker">Where the rivals are</div>
    <h2 className="s-mid">Rivals have offices or dealers in 14 states. Half of the 12 battery-plant states show none on record.</h2>
    <div className="s-map"><CompetitorMap compact /></div>
  </>) },
  { title: 'Actions', say: "Three moves close the gaps. Publish one tested number, give a clear answer on the safety rating, and win one pilot customer. These are our proposals, not approved company strategy.", body: () => (<>
    <div className="kicker">What ThermGAS should do · research-team proposal</div>
    <div className="s-cols">
      {ACTIONS.map((a, i) => (<div key={a.id} className="s-card"><div className="s-num">{i + 1}</div><h3>{a.title}</h3><p>{a.why}</p></div>))}
    </div>
  </>) },
  { title: 'Limits', say: "To be clear about limits: there are no public market shares, two companies do not publish their size, and every product claim comes from the vendor's own documents.", body: () => (<>
    <div className="kicker">What we do not know</div>
    <ul className="s-list">
      <li>No market shares: none are public for this market.</li>
      <li>ThermGAS and ION Science publish no staff or sales figures we could confirm.</li>
      <li>Product claims come from each vendor's own documents. Nothing was tested side by side.</li>
    </ul>
    <p className="s-disc"><b>Independent Student Research</b> · not an official ThermGAS publication. Every statement links to a dated source in the dashboard.</p>
  </>) },
];

export default function Present({ params }: { params: URLSearchParams }) {
  const [notes, setNotes] = useState(false);
  const [i, setI] = useState(Math.min(SLIDES.length - 1, Math.max(0, (+(params.get('n') ?? 1) || 1) - 1)));
  const next = () => setI(x => Math.min(SLIDES.length - 1, x + 1));
  const prev = () => setI(x => Math.max(0, x - 1));
  const exit = () => { if (document.fullscreenElement) document.exitFullscreen?.(); go('competitive'); };
  const full = () => { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* ignore */ } };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === 'Escape') exit();
      else if (e.key === 'f' || e.key === 'F') full();
      else if (e.key === 'n' || e.key === 'N') setNotes(x => !x);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <div className="present" role="region" aria-label="Presentation mode">
      <div className="p-bar"><span><b>Therm<span style={{ color: 'var(--brand)' }}>GAS</span></b> · Independent Student Research</span><span>{i + 1} / {SLIDES.length}</span></div>
      <div className="p-slide" key={i}>{SLIDES[i].body()}</div>
      {notes && <div className="p-notes" role="note"><b>What to say</b> {SLIDES[i].say}</div>}
      <div className="p-nav">
        <button className="btn" onClick={prev} disabled={i === 0}>← Back</button>
        <button className="btn" onClick={() => setNotes(!notes)} aria-pressed={notes}>{notes ? 'Hide notes' : 'Speaker notes'} (N)</button>
        <button className="btn" onClick={full}>Full screen (F)</button>
        <button className="btn" onClick={exit}>Exit (Esc)</button>
        <button className="btn primary" onClick={next} disabled={i === SLIDES.length - 1}>Next →</button>
      </div>
    </div>
  );
}
