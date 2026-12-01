import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import usmap from '../data/usmap.json';
import { analysis, competitors, market, products, productById, shortName, sourceById, sources, stateByCode, bucketOf } from '../data';
import { threatLevel, type Level } from '../model';
import { Src } from '../ui';
import { RIVALS } from '../rivals';
import deck from './notes.json';
import type { Action } from './nav';
import { LAYERS, PHARMA_SIZES, PHARMA_TOP, PILOT, layerMax, layerTotal, layerValue, rampIndex, topStates, zoomTo, type Layer } from './mapdata';

export const LIVE_URL = 'https://994650817jim-droid.github.io/thermgas-competitive-intelligence/';
export const DISCLAIMER = 'Independent student research · Northeastern University MSBA · not an official ThermGAS publication';
/** The most recent day any source was opened and checked. */
export const CHECKED = sources.map(s => s.access_date).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop()!;

export interface SlideProps { step: number; setStep: (n: number) => void; open: (hash: string) => void; act?: (a: Action) => void; print?: boolean }
export const SLIDES = deck.slides;
export const MAIN = SLIDES.length;
const speakerOf = (n: number) => deck.speakers.find(s => s.n === n)!;
const titleOf = (id: string) => SLIDES.find(s => s.id === id)?.title ?? deck.appendix.title;
const fmt = (n: number) => n.toLocaleString('en-US');
const two = (n: number) => String(n).padStart(2, '0');
/** Billions of dollars: $100B, $162.2B. Rounded to one decimal first so 100.00000001 prints as $100B. */
export const money = (b: number) => { const r = Math.round(b * 10) / 10; return `$${Number.isInteger(r) ? r : r.toFixed(1)}B`; };
const D = (ms: number) => ({ ['--d' as any]: `${ms}ms` });

/* ------------------------------------------------------------------ design system */
/** Surface of a slide. The deck mixes three: navy for the open and close, night for the map, paper for analysis. */
export type Tone = 'navy' | 'night' | 'paper' | 'white';
/** The three directions explored before the mix was chosen (see #/present?lab=1). */
export type Theme = 'A' | 'B' | 'C';
const TONE: Record<string, Tone> = { cover: 'navy', conclusion: 'navy', map: 'night' };
const THEME_TONE: Record<Theme, (id: string) => Tone> = {
  A: id => (id === 'cover' ? 'navy' : 'paper'),
  B: () => 'night',
  C: () => 'white',
};
export const ThemeCtx = createContext<Theme | null>(null);

/** Evidence strength, always as a word plus a mark so it never depends on colour alone. */
export type Evidence = 'Verified' | 'Inferred' | 'Unknown' | 'Vendor claim' | 'Proposed';
const EV_MARK: Record<Evidence, string> = { Verified: '✓', Inferred: '≈', Unknown: '?', 'Vendor claim': '“', Proposed: '→' };
export const Ev = ({ k, children }: { k: Evidence; children?: ReactNode }) => (
  <span className={`ev ev-${k.replace(' ', '').toLowerCase()}`}><i aria-hidden>{EV_MARK[k]}</i>{children ?? k}</span>
);

/** Shared chrome: a running top line, a headline that states the conclusion, and a quiet source line.
 *  In the PDF copy the source line becomes real links, so a reader can open each source from the file. */
function Frame({ id, children, src, foot, bare, print }: { id: string; children: ReactNode; src?: string[]; foot?: ReactNode; bare?: boolean; print?: boolean }) {
  const theme = useContext(ThemeCtx);
  const i = SLIDES.findIndex(s => s.id === id);
  const sp = i >= 0 ? speakerOf(SLIDES[i].speaker) : null;
  const tone = theme ? THEME_TONE[theme](id) : TONE[id] ?? 'paper';
  const list = (src ?? []).filter(x => sourceById[x]);
  return (
    <div className={`sl tone-${tone} sl-${id}`} data-theme={theme ?? 'mix'}>
      <div className="sl-rail">
        <span className="sl-brand">Therm<b>GAS</b><em>U.S. Market Intelligence</em></span>
        <span className="sl-sec">{sp ? <><b>{sp.label}</b>{sp.section}</> : <b>Questions</b>}</span>
        <span className="sl-no">{i >= 0 ? <><b>{two(i + 1)}</b> / {MAIN}</> : 'Q&A'}</span>
      </div>
      {!bare && <h2 className="sl-title">{titleOf(id)}</h2>}
      <div className="sl-body">{children}</div>
      <div className="sl-foot">
        <span>{foot ?? DISCLAIMER}</span>
        {list.length > 0 && (print
          ? <span className="sl-links">Sources:{list.map(x => <a key={x} href={sourceById[x].url} title={sourceById[x].title}>{x}</a>)}</span>
          : <span className="sl-foot-r"><Src ids={list} label={`${list.length} source${list.length > 1 ? 's' : ''}`} /></span>)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the U.S. map, shared by two slides */
const W = usmap.width, H = usmap.height;
type Label = { text: string; dx: number; dy: number };
function DeckMap({ id, value, max, focus = [], zoom = null, labels, rings = [], plain }: {
  id: string; value: (code: string) => number; max: number; focus?: string[]; zoom?: string | null;
  labels?: Record<string, Label>; rings?: string[]; plain?: boolean;
}) {
  const z = zoomTo(zoom);
  return (
    <svg className="dm" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Map of the United States">
      <defs>
        <pattern id={`hatch-${id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" className="dm-h0" /><line x1="0" y1="0" x2="0" y2="6" className="dm-h1" strokeWidth="2" />
        </pattern>
      </defs>
      <g className="dm-zoom" style={{ transform: `translate(${z.x}px, ${z.y}px) scale(${z.k})` }}>
        {usmap.states.map(st => {
          const r = rampIndex(value(st.code), max);
          const on = focus.includes(st.code);
          return (
            <path key={st.code} d={st.d} data-state={st.code}
              className={`dm-st ${r >= 0 ? `r${r}` : ''} ${focus.length && !on ? 'dim' : ''} ${on ? 'on' : ''}`}
              fill={r < 0 && !plain ? `url(#hatch-${id})` : undefined} />
          );
        })}
        {usmap.states.filter(st => st.area > 900 && !labels?.[st.code]).map(st => (
          <text key={st.code} x={st.cx} y={st.cy} className={`dm-code ${focus.length && !focus.includes(st.code) ? 'dim' : ''} ${rampIndex(value(st.code), max) >= 3 ? 'inv' : ''}`} textAnchor="middle" dominantBaseline="middle">{st.code}</text>
        ))}
        {rings.map(code => { const st = usmap.states.find(x => x.code === code)!; return <circle key={code} cx={st.cx} cy={st.cy} r="16" className="dm-ring" />; })}
      </g>
      {labels && Object.entries(labels).map(([code, l]) => {
        const st = usmap.states.find(x => x.code === code)!; const w = l.text.length * 9.4 + 30;
        return (
          <g key={code} className="dm-call">
            <line x1={st.cx} y1={st.cy} x2={st.cx + l.dx} y2={st.cy + l.dy} /><circle cx={st.cx} cy={st.cy} r="4.5" />
            <rect x={st.cx + l.dx - w / 2} y={st.cy + l.dy - 20} width={w} height="40" rx="20" />
            <text x={st.cx + l.dx} y={st.cy + l.dy + 1} textAnchor="middle" dominantBaseline="middle">{l.text}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------------------------------------------ 01. Cover */
/** Original schematic of multi-point sampling: many sample points, one analyzer. Not a product picture. */
function Schematic() {
  const pts = Array.from({ length: 24 }, (_, i) => ({ x: 70 + (i % 6) * 62, y: 70 + Math.floor(i / 6) * 96, i }));
  const hub = { x: 560, y: 214 };
  return (
    <svg className="cv-art" viewBox="0 0 700 430" role="img" aria-label="Schematic: twenty-four sample points drawn to one analyzer">
      {pts.map(p => <path key={p.i} d={`M${p.x},${p.y} C${p.x + 120},${p.y} ${hub.x - 150},${hub.y} ${hub.x},${hub.y}`} className={`cv-tube ${[3, 10, 20].includes(p.i) ? 'hot' : ''}`} />)}
      {pts.map(p => <circle key={p.i} cx={p.x} cy={p.y} r={[3, 10, 20].includes(p.i) ? 7 : 4.5} className={`cv-pt ${[3, 10, 20].includes(p.i) ? 'hot' : ''}`} />)}
      <rect x={hub.x - 12} y={hub.y - 62} width="124" height="124" rx="10" className="cv-box" />
      <circle cx={hub.x + 50} cy={hub.y} r="30" className="cv-cell" /><circle cx={hub.x + 50} cy={hub.y} r="15" className="cv-cell" />
      <text x={hub.x + 50} y={hub.y + 92} textAnchor="middle" className="cv-lbl">one analyzer</text>
      <text x={70} y={410} className="cv-lbl">up to 24 sample points</text>
    </svg>
  );
}
function Cover({ print }: SlideProps) {
  return (
    <Frame id="cover" bare print={print} src={['S04']} foot="Schematic of multi-point sampling, drawn for this deck. Not a product photograph.">
      <div className="cv-grid">
        <div className="cv-text">
          <p className="cv-kick sl-in" style={D(60)}>Independent student research · Northeastern University MSBA</p>
          <h1 className="cv-title sl-in" style={D(140)}>U.S. Market<br />Intelligence</h1>
          <p className="cv-sub sl-in" style={D(260)}>Who competes with ThermGAS, and where is the market?</p>
          <dl className="cv-meta sl-in" style={D(380)}>
            <div><dt>Sources last checked</dt><dd>{CHECKED}</dd></div>
            <div><dt>Built from</dt><dd>{sources.length} dated public sources</dd></div>
            <div><dt>Status</dt><dd>Not an official ThermGAS publication</dd></div>
          </dl>
        </div>
        <Schematic />
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 02. Executive takeaway */
const direct = competitors.filter(c => bucketOf(c.category) === 'direct');
const q1 = market.q1.adopted_summary;
function Takeaway({ print }: SlideProps) {
  const rows: { n: string; h: string; t: string; ev: Evidence }[] = [
    { n: String(direct.length), h: 'direct rivals in battery DMC monitoring', t: direct.map(d => shortName(d.id).replace(' / RKI', '')).join(' and '), ev: 'Verified' },
    { n: '0', h: 'named U.S. battery-plant cases in reviewed sources', t: 'Public search result, not proof that no customers exist.', ev: 'Unknown' },
    { n: fmt(q1.est_50plus), h: 'pharma establishments with 50+ employees', t: `Of ${fmt(q1.est)} U.S. establishments. Not verified detector buyers.`, ev: 'Inferred' },
  ];
  return (
    <Frame id="takeaway" print={print} src={['S22', 'S52', 'S39', 'M02', 'M03', 'S223']}>
      <div className="tk-grid">
        <ol className="tk-list">
          {rows.map((r, i) => (
            <li key={r.h} className="sl-in" style={D(80 + i * 140)}>
              <b className={r.n.length > 2 ? 'sm' : ''}>{r.n}</b>
              <div><h3>{r.h}</h3><p>{r.t}</p></div>
              <Ev k={r.ev} />
            </li>
          ))}
        </ol>
        <aside className="tk-first sl-in" style={D(520)}>
          <span>Documented pharma use</span>
          <p>GSK · UK research site</p>
          <em>MSA/Parasense published a refrigerant-monitoring case study (2019). <Src ids={['S223']} /></em>
        </aside>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 03. Competitive landscape */
const ROWS: Level[] = ['High', 'Medium', 'Low'];
const COLS: Level[] = ['Low', 'Medium', 'High'];
const threats: any[] = analysis.threats;
const SEQ = ['falco117', 'riken_fill', 'liontamer'];
const rivalFor = (product: string) => RIVALS.find(r => r.product === product);

function Landscape({ step, print }: SlideProps) {
  const [sel, setSel] = useState<string | null>(null);
  const s = print ? SEQ.length : step;
  const shown = sel ?? (s > 0 ? SEQ[Math.min(s, SEQ.length) - 1] : null);
  const t = shown ? threats.find(x => x.product === shown) : null;
  const lit = (p: string) => SEQ.slice(0, s).includes(p);
  const detail = () => {
    if (!t) return (
      <div className="lx-detail">
        <span className="lx-eyebrow">How to read the chart</span>
        <p className="lx-big"><b>Up:</b> does the product do the same job as ThermGAS?</p>
        <p className="lx-big"><b>Right:</b> does the vendor market it to battery plants, with a U.S. sales channel?</p>
        <p className="lx-count">{threats.length} products from {competitors.length - 1} companies, placed by written rules. The chart shows marketing and presence, not sales.</p>
      </div>
    );
    const p = productById[t.product]; const r = rivalFor(t.product); const lvl = threatLevel(t.task_overlap, t.battery_gtm);
    return (
      <div className="lx-detail" key={t.product}>
        <span className="lx-eyebrow">{r?.tag ?? 'Other player'} · {lvl} threat</span>
        <h3>{shortName(p.company).replace(' / RKI', '')}</h3>
        <p className="lx-model">{p.model.replace(/\s*\(.*\)$/, '')}</p>
        <dl className="lx-basis">
          <dt>Same job</dt><dd>{t.task_overlap}</dd>
          <dt>Marketing + U.S. channel</dt><dd>{t.battery_gtm}</dd>
        </dl>
        <p className="lx-why"><b>Why it sits here.</b> {t.why} <Src ids={t.sources} /></p>
        {r && <p className="lx-pm"><b>Limit.</b> {r.short.minus} <Src ids={r.short.s} /></p>}
        {sel && <button className="lx-clear" onClick={() => setSel(null)}>Close</button>}
      </div>
    );
  };
  return (
    <Frame id="landscape" print={print} src={['S22', 'S52', 'S37', 'S23']} foot="Placement follows written rules. The right-hand axis is marketing and sales presence; it is not evidence of sales.">
      <div className="lx-grid">
        <div className="lx-chart">
          <div className="lx-y">Does the same job →</div>
          <div className="lx-tm">
            {ROWS.map(r => COLS.map(c => {
              const items = threats.filter(x => x.task_overlap === r && x.battery_gtm === c);
              return (
                <div key={r + c} className={`lx-cell ${r === 'High' && c === 'High' && s >= 1 ? 'hot' : ''}`}>
                  {items.map(x => (
                    <button key={x.product} data-product={x.product}
                      className={`lx-chip ${lit(x.product) ? 'lit' : ''} ${s >= 1 && !lit(x.product) ? 'dim' : ''} ${shown === x.product ? 'cur' : ''}`}
                      onClick={() => setSel(sel === x.product ? null : x.product)}>
                      {shortName(productById[x.product].company).replace(' / RKI', '')}
                    </button>
                  ))}
                </div>
              );
            }))}
          </div>
          <div className="lx-x">Marketed to battery plants, with a U.S. sales channel →</div>
        </div>
        {detail()}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 04. What we can verify about each rival */
type Cell = { t: string; s: string[] };
export const RV: { id: string; name: string; product: string; says: Cell; here: Cell; customer: Cell }[] = [
  { id: 'ionscience', name: 'ION Science', product: 'falco117',
    says: { t: 'Lists lithium-ion battery manufacturing as an application.', s: ['S22'] },
    here: { t: 'Texas office. Dealers in 10 states.', s: ['S23'] },
    customer: { t: 'None found.', s: [] } },
  { id: 'riken', name: 'Riken Keiki', product: 'riken_fill',
    says: { t: 'Its battery page names electrolyte filling and DMC.', s: ['S52'] },
    here: { t: 'RKI Instruments in California, with authorized service.', s: ['S51', 'S53'] },
    customer: { t: 'None found. It claims 10,000+ detectors at battery plants worldwide.', s: ['S52'] } },
  { id: 'honeywell', name: 'Honeywell', product: 'liontamer',
    says: { t: 'Sells Li-ion Tamer as a gigafactory fire solution.', s: ['S38'] },
    here: { t: 'Sold through its building-automation business and resellers.', s: ['S34', 'S35'] },
    customer: { t: 'None found. Its one public U.S. site is an energy-storage facility.', s: ['S39'] } },
];
function Rivals({ step, setStep, print }: SlideProps) {
  const s = print ? 2 : step;
  const row = (k: number, label: string, ev: Evidence, evText: string | undefined, cell: (r: typeof RV[number]) => ReactNode, cls = '') => (
    <div className={`rv-row ${cls} ${k <= s ? 'on' : 'off'} ${k === s && k > 0 ? 'cur' : ''}`} onClick={e => { if (k > s) { e.stopPropagation(); setStep(k); } }}>
      <div className="rv-lbl"><b>{label}</b><Ev k={ev}>{evText}</Ev></div>
      {RV.map(r => <div key={r.id} className="rv-cell">{cell(r)}</div>)}
    </div>
  );
  const say = (c: Cell) => <>{c.t}{c.s.length > 0 && <> <Src ids={c.s} /></>}</>;
  return (
    <Frame id="rivals" print={print} src={['S22', 'S23', 'S52', 'S51', 'S38', 'S39']} foot="Vendors use different units and test conditions, so performance is not ranked. “None found” means not found in public sources.">
      <div className="rv">
        <div className="rv-row rv-head on">
          <div className="rv-lbl" />
          {RV.map(r => { const t = threats.find(x => x.product === r.product); const lvl = threatLevel(t.task_overlap, t.battery_gtm); return (
            <div key={r.id} className="rv-cell"><h3>{r.name}</h3><span className={`threat threat-${lvl}`}>{lvl} threat</span></div>
          ); })}
        </div>
        {row(0, 'What the vendor says', 'Vendor claim', undefined, r => say(r.says))}
        {row(0, 'U.S. sales presence', 'Verified', undefined, r => say(r.here))}
        {row(1, 'Named U.S. battery-plant customer', 'Unknown', 'Not found', r => say(r.customer), 'rv-key')}
        {row(2, 'What remains unverified', 'Unknown', undefined, r => ({ ionscience: 'Comparable DMC selectivity and verified site results', riken: 'Comparable DMC limit and named U.S. installation', honeywell: 'Directly comparable DMC concentration readings' } as Record<string, string>)[r.id], 'rv-win')}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 05. Two different jobs */
function SceneBattery() {
  return (
    <svg viewBox="0 0 520 220" className="jb-art" aria-hidden>
      <rect x="20" y="40" width="110" height="140" rx="8" className="ln" /><path d="M20,84 H130" className="ln" /><text x="75" y="120" textAnchor="middle" className="lb">electrolyte</text>
      <path d="M130,70 H250 V104" className="ln" /><rect x="236" y="104" width="28" height="18" className="ln" />
      {[0, 1, 2, 3, 4].map(i => <rect key={i} x={180 + i * 44} y="150" width="32" height="44" rx="4" className={`ln ${i === 1 ? 'fillc' : ''}`} />)}
      <path d="M170,198 H410" className="ln" />
      {[0, 1, 2].map(i => <path key={i} d={`M${300 + i * 34},132 q10,-12 0,-24 q-10,-12 0,-24 q10,-12 0,-24`} className="vap" />)}
      <circle cx="446" cy="62" r="9" className="pt" /><path d="M446,71 V112 H500" className="ln dash" /><text x="446" y="38" textAnchor="middle" className="lb strong">DMC vapor</text>
    </svg>
  );
}
function SceneCooling() {
  return (
    <svg viewBox="0 0 520 220" className="jb-art" aria-hidden>
      {[0, 1, 2].map(i => <g key={i}><rect x={20 + i * 62} y="50" width="50" height="140" rx="5" className="ln" />{[0, 1, 2, 3, 4].map(j => <path key={j} d={`M${28 + i * 62},${72 + j * 24} h34`} className="ln thin" />)}</g>)}
      <rect x="290" y="92" width="150" height="98" rx="8" className="ln" /><path d="M306,124 h24 l8,-12 l12,24 l12,-24 l12,24 l8,-12 h28" className="ln" /><text x="365" y="170" textAnchor="middle" className="lb">chiller</text>
      <path d="M206,70 H365 V92 M206,172 H250 V214 H470 V140 H440" className="ln" />
      {[0, 1].map(i => <path key={i} d={`M${474 + i * 16},86 q8,-10 0,-20 q-8,-10 0,-20`} className="vap" />)}
      <circle cx="470" cy="112" r="9" className="pt" /><text x="430" y="34" textAnchor="middle" className="lb strong">refrigerant leak</text>
    </svg>
  );
}
function Jobs({ step, print }: SlideProps) {
  const s = print ? 1 : step;
  return (
    <Frame id="jobs" print={print} src={['S02', 'M19', 'M18', 'S100']} foot="Slides 3 and 4 cover the battery rivals. Slide 8 covers the rivals in pharma plants.">
      <div className="jb-grid">
        <section className="jb jb-a">
          <div className="jb-tag">New application</div>
          <h3>Battery plants</h3>
          <SceneBattery />
          <dl>
            <dt>Measures</dt><dd>DMC, a flammable solvent vapor in battery electrolyte</dd>
            <dt>ThermGAS today</dt><dd>A DMC application note (2026). No public battery customer found.</dd>
            <dt>Rivals</dt><dd><b>ION Science</b>, <b>Riken Keiki</b>. <b>Honeywell</b> for the same budget.</dd>
          </dl>
        </section>
        <div className="jb-ne" aria-hidden><i />≠<i /></div>
        <section className={`jb jb-b ${s === 0 ? 'wait' : ''}`}>
          <div className="jb-tag">Established business</div>
          <h3>Pharma plants, data centers, chip fabs</h3>
          <SceneCooling />
          <dl>
            <dt>Measures</dt><dd>Refrigerant and specialty-gas leaks in cooling plants and process areas</dd>
            <dt>ThermGAS today</dt><dd>Its core line of refrigerant and specialty-gas monitors</dd>
            <dt>Rivals</dt><dd>A different set: <b>MSA</b>, <b>Honeywell</b>, <b>CTI</b> and others. See slide 8.</dd>
          </dl>
        </section>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 06. Pharma map (other layers on request) */
const CALL: Record<string, [number, number]> = { CA: [104, -66], NY: [-150, -52], MA: [-56, -92], NJ: [2, 92], FL: [-150, 30] };
function UsMap({ step, setStep, print }: SlideProps) {
  const [layer, setLayer] = useState<Layer>('pharma');
  const s = print ? 2 : step;
  const L = LAYERS.find(l => l.k === layer)!;
  const order = PHARMA_TOP.map(p => p.code);
  const focus = layer === 'pharma' ? order.slice(0, s === 0 ? 0 : s === 1 ? 1 : order.length) : [];
  const top = topStates(layer, 5);
  const labels = Object.fromEntries(focus.filter(c => CALL[c]).map(c => [c, { text: `${stateByCode[c].name} ${layerValue('pharma', c)}`, dx: CALL[c][0], dy: CALL[c][1] }]));
  return (
    <Frame id="map" print={print} src={L.sources} foot="Grey hatching means no data was published or found. It does not mean no activity.">
      <div className="mp-grid">
        <div className="mp-map">
          <DeckMap id="us" value={c => layerValue(layer, c)} max={layerMax(layer)} focus={focus} labels={labels} />
          {s > 0 && layer === 'pharma' && !print && <button className="mp-back" onClick={() => setStep(0)}>← National view</button>}
        </div>
        <aside className="mp-side">
          <div className="mp-layers" role="group" aria-label="Map layer">
            {LAYERS.map(l => <button key={l.k} data-layer={l.k} className={layer === l.k ? 'on' : ''} onClick={() => setLayer(l.k)}>{l.label}</button>)}
          </div>
          <div className="mp-total"><b>{fmt(layerTotal(layer))}</b><span>{L.unit} on the map</span></div>
          <div className="mp-top">
            {top.map((x, i) => (
              <div key={x.code} className="mp-row"><i>{two(i + 1)}</i><span>{x.name}</span><b>{fmt(x.v)}</b></div>
            ))}
          </div>
          <div className="mp-legend"><span>fewer</span>{[0, 1, 2, 3, 4].map(i => <i key={i} className={`r${i}`} />)}<span>more {L.unit}</span></div>
          <p className="mp-note">{L.note}</p>
        </aside>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 07. Pharma: from all plants to a first outreach list */
function Pharma({ step, print }: SlideProps) {
  const s = print ? 1 : step;
  const max = Math.max(...PHARMA_SIZES.map(x => x.n));
  const codes = (market.q1.codes as any[]).filter(c => c.adopted);
  return (
    <Frame id="pharma" print={print} src={['M01', 'M02', 'M03']} foot="Census County Business Patterns 2023. A count of plants is an upper limit; it does not say which plants need leak monitoring.">
      <div className="ph-grid">
        <div className={`ph-chart ${s >= 1 ? 'split' : ''}`}>
          <div className="ph-cap">U.S. pharma plants by number of employees</div>
          {PHARMA_SIZES.map(x => (
            <div key={x.label} className={`ph-row ${x.big ? 'big' : 'small'}`}>
              <span>{x.label}</span><i style={{ width: `${(x.n / max) * 100}%` }} /><b>{fmt(x.n)}</b>
            </div>
          ))}
          <div className="ph-brace" aria-hidden><b>{fmt(q1.est_50plus)}</b><span>plants with 50 or more staff</span></div>
        </div>
        <ol className="ph-chain">
          <li className="on"><b>{fmt(q1.est)}</b><div><h3>plants in two Census industry codes</h3><p>{codes.map(c => `${c.title.replace(/ \(.*\)/, '').replace(' Manufacturing', '')}: ${fmt(c.est)}`).join('. ')}.</p></div><Ev k="Verified" /></li>
          <li className={s >= 1 ? 'on' : 'off'}><b>{fmt(q1.est_50plus)}</b><div><h3>have 50 or more staff</h3><p>Employee count does not establish chiller ownership.</p></div><Ev k="Inferred" /></li>
          <li className={s >= 1 ? 'on gap' : 'off gap'}><b>?</b><div><h3>have refrigerant systems that need monitoring</h3><p>No public data found.</p></div><Ev k="Unknown" /></li>
          <li className={s >= 1 ? 'on gap' : 'off gap'}><b>?</b><div><h3>have a buyer who budgets for it</h3><p>No public data found. Interviews would answer this.</p></div><Ev k="Unknown" /></li>
        </ol>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 08. Who competes in pharma */
type Claim = { t: string; status: string; sources: string[] };
type Player = { id: string; name: string; us?: boolean; monitors: string; pharma: Claim; customer: Claim; price: Claim };
export const PHARMA_RIVALS: { checked: string[]; method: string; groups: { id: string; label: string; note: string; note_short: string; players: Player[]; others: Claim }[]; rule: Claim & { short: string; caveat: string; caveat_sources: string[] }; opening: Claim } = market.q1.rivals;
const rowSources = (p: Player) => [...new Set([...p.pharma.sources, ...p.customer.sources, ...p.price.sources])];
const PrCell = ({ c, cls = '' }: { c: Claim; cls?: string }) => (
  <span className={`pr-c ${cls} ${c.status === 'Unknown' ? 'na' : ''}`}>{c.status === 'Vendor claim' && <Ev k="Vendor claim">Claim</Ev>}{c.t}</span>
);
function PharmaRivals({ step, setStep, print }: SlideProps) {
  const s = print ? 1 : step;
  const R = PHARMA_RIVALS;
  const all = [...new Set(R.groups.flatMap(g => g.players.flatMap(rowSources)).concat(R.rule.sources))];
  return (
    <Frame id="privals" print={print} src={all} foot={`${R.checked.length} vendors' own pages, read on ${market.q1.rivals.as_of}. “None found” means not on those pages; it is not proof there are none.`}>
      <div className="pr">
        <div className="pr-row pr-head"><span /><span>Monitors</span><span>Says pharma on its site</span><span>Named pharma customer</span><span>Price</span><span /></div>
        {R.groups.map((g, gi) => (
          <section key={g.id} className={`pr-group ${gi <= s ? 'on' : 'off'}`} onClick={e => { if (gi > s) { e.stopPropagation(); setStep(gi); } }}>
            <div className="pr-glabel"><b>{g.label}</b><span>{g.note_short}</span></div>
            {g.players.map(p => (
              <div key={p.id} className={`pr-row ${p.us ? 'us' : ''}`}>
                <b className="pr-name">{p.name}</b>
                <span className="pr-c mut">{p.monitors}</span>
                <PrCell c={p.pharma} cls={/^Yes/.test(p.pharma.t) ? 'yes' : ''} />
                <PrCell c={p.customer} cls="key" />
                <PrCell c={p.price} />
                <span className="pr-src">{rowSources(p).length > 0 && <Src ids={rowSources(p)} />}</span>
              </div>
            ))}
          </section>
        ))}
        <div className="pr-rule">
          <span className="pr-rule-k">Regulatory scope</span>
          <p>{R.rule.short} <em>Coverage is site by site.</em></p>
          <Ev k="Verified" />
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 09. Publicly documented product specifications */
const REFRIGERANT_SYSTEMS = [
  { id: 'tg', brand: 'ThermGAS', product: 'Haloguard IR', method: 'Photoacoustic infrared', points: 'Up to 24 sample points', note: 'Product-specific gas support and test basis must be checked', ids: ['S04', 'S08'] },
  { id: 'msa', brand: 'MSA Safety', product: 'Chillgard 5000', method: 'Photoacoustic infrared', points: 'Up to 16 points', note: 'Configuration and gas-dependent performance', ids: ['S100'] },
  { id: 'bacharach', brand: 'MSA / Bacharach', product: 'Multi-Zone', method: 'Aspirated NDIR', points: '4–16 zones; expandable to 48 points', note: '1 ppm is a vendor-stated specification', ids: ['S221'] },
  { id: 'copeland', brand: 'Copeland', product: 'RLDS', method: 'Aspirated NDIR', points: '4–16 zones', note: '1 ppm is a vendor-stated specification', ids: ['S228'] },
] as const;

function Compare({ print }: SlideProps) {
  const [active, setActive] = useState<string>('tg');
  const current = REFRIGERANT_SYSTEMS.find(p => p.id === active) ?? REFRIGERANT_SYSTEMS[0];
  return (
    <Frame id="compare" print={print} src={['S04', 'S100', 'S221', 'S228']}
      foot="All figures are vendor claims. Different gases, options, installations and test conditions prevent a valid product ranking.">
      <div className="fc-compare">
        <div className="fc-specs">
          <div className="fc-spec-head"><span>Product</span><span>Measurement method</span><span>Published coverage</span></div>
          {REFRIGERANT_SYSTEMS.map(p => (
            <button key={p.id} type="button" className={'fc-spec-row ' + (p.id === active ? 'selected' : '')}
              aria-pressed={active === p.id} onClick={() => setActive(p.id)}>
              <span><b>{p.brand}</b><small>{p.product}</small></span>
              <span>{p.method}</span>
              <span>{p.points}</span>
            </button>
          ))}
          <p className="fc-spec-hint">Select a row to see its evidence. The numbers are not a standardized performance test.</p>
        </div>
        <aside className="fc-detail" aria-live="polite">
          <span className="fc-eyebrow">Published product specification</span>
          <h3>{current.brand}</h3>
          <p className="fc-product">{current.product}</p>
          <div className="fc-detail-rule" />
          <p className="fc-detail-label">Method</p><p className="fc-detail-data">{current.method}</p>
          <p className="fc-detail-label">Published coverage</p><p className="fc-detail-data">{current.points}</p>
          <p className="fc-detail-note">{current.note}</p>
          <div className="fc-source"><Ev k="Vendor claim" /><Src ids={[...current.ids]} /></div>
        </aside>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 10. Published evidence from a pharmaceutical site */
function PharmaCase({ print }: SlideProps) {
  return (
    <Frame id="case" print={print} src={['S223']} foot="MSA Safety / Parasense, published 2019. The site is in the United Kingdom, not a U.S. or ThermGAS installation.">
      <div className="fc-case">
        <div className="fc-case-left">
          <span className="fc-eyebrow">Published application example · 2019</span>
          <h3>GSK research facility</h3>
          <p className="fc-case-country">UNITED KINGDOM</p>
          <p className="fc-case-desc">MSA described refrigerant monitoring at a pharmaceutical research site, including integration with the site's refrigerant-management practices.</p>
          <div className="fc-source"><Ev k="Verified">Published case</Ev><Src ids={['S223']} /></div>
        </div>
        <div className="fc-case-right">
          <div className="fc-case-stat"><b>2</b><span>Parasense monitoring systems</span></div>
          <div className="fc-case-stat"><b>16</b><span>channels per system</span></div>
          <div className="fc-case-stat"><b>128</b><span>monitoring points reported in the case</span></div>
          <div className="fc-case-take"><b>What this establishes</b><p>Refrigerant monitoring has a documented pharmaceutical use case. It does not establish U.S. adoption or ThermGAS sales.</p></div>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 11. Regulation, coverage and evidence limits */
function EvidenceLimits({ print }: SlideProps) {
  const facts = [
    { tag: 'EPA · 40 CFR 84.108', title: 'Automatic detection for certain covered systems', detail: 'Some existing commercial and industrial process refrigeration systems face a January 1, 2027 deadline.', id: ['S238', 'S239'] },
    { tag: 'SITE-LEVEL TEST', title: 'Not every pharmaceutical facility is covered', detail: 'Applicability depends on system type, refrigerant, charge size and timing. Ordinary comfort cooling is not automatically in scope.', id: ['S238', 'S239'] },
    { tag: 'CENSUS LIMIT', title: 'Establishments are not installed detectors', detail: 'The 1,877 and 665 counts do not identify equipment, procurement budgets or actual product buyers.', id: ['M01', 'M02', 'M03'] },
    { tag: 'PERFORMANCE LIMIT', title: 'Vendor specifications are not independent tests', detail: 'Products use different gases and test setups. Public specifications alone cannot establish which performs best.', id: ['S04', 'S100', 'S221', 'S228'] },
  ];
  return (
    <Frame id="evidence" print={print} src={['S238', 'S239', 'M02', 'S04', 'S100', 'S221', 'S228']}
      foot="2027 is a regulatory date for covered existing refrigeration equipment, not a mandate for all pharmaceutical sites.">
      <div className="fc-limits">
        {facts.map((f, i) => (
          <article className="fc-limit" key={f.tag}>
            <span className="fc-limit-num">0{i + 1}</span><span className="fc-eyebrow">{f.tag}</span>
            <h3>{f.title}</h3><p>{f.detail}</p>
            <div className="fc-limit-src"><Src ids={f.id} /></div>
          </article>
        ))}
      </div>
      <div className="fc-limits-bottom">What the evidence cannot determine: the total number of U.S. pharma sites currently buying leak-monitoring systems.</div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 12. Three findings and questions */
export function qrMatrix(text: string): boolean[][] {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}
function Qr({ text }: { text: string }) {
  const m = useMemo(() => qrMatrix(text), [text]);
  const n = m.length;
  return (
    <svg className="qr" viewBox={'-4 -4 ' + (n + 8) + ' ' + (n + 8)} role="img" aria-label={'QR code for ' + text} shapeRendering="crispEdges">
      <rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" />
      {m.flatMap((row, y) => row.map((on, x) => (on ? <rect key={x + '-' + y} x={x} y={y} width="1" height="1" fill="#0B1B3A" /> : null)))}
    </svg>
  );
}
function Conclusion({ open, act, print }: SlideProps) {
  return (
    <Frame id="conclusion" bare print={print} src={['M02', 'M03', 'S223', 'S04', 'S100']}
      foot={DISCLAIMER + '. Source-based findings, not an approved company analysis or strategy.'}>
      <div className="fc-final">
        <section className="fc-final-left">
          <span className="fc-eyebrow">What our public-source research found</span>
          <h1>Different monitoring jobs. Different rivals. Real pharma use — but unknown U.S. demand.</h1>
          <ol>
            <li><b>Competition</b><span>Battery DMC rivals are not the same as pharma refrigerant rivals.</span></li>
            <li><b>Pharma geography</b><span>1,877 U.S. establishments; 665 with at least 50 employees (Census 2023).</span></li>
            <li><b>Evidence</b><span>A UK GSK case documents use; U.S. adoption cannot be quantified from these sources.</span></li>
          </ol>
          {!print && <div className="fc-final-actions"><button onClick={() => act?.('appendix')}>Open Q&A (Q)</button><button onClick={() => open('#/home')}>Research dashboard ↗</button></div>}
        </section>
        <section className="fc-final-right">
          <a href={LIVE_URL} target="_blank" rel="noreferrer" aria-label="Open the research dashboard"><Qr text={LIVE_URL} /></a>
          <h3>Full evidence online</h3>
          <p>{sources.length} dated source entries · dashboards, maps and methodology</p>
        </section>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Appendix (Q&A) */
const LINKS: { l: string; d: string; h: string }[] = [
  { l: 'Compare products', d: 'ThermGAS next to each rival, attribute by attribute', h: '#/competitive?v=compare' },
  { l: 'Where rivals are', d: 'Offices and dealers by state', h: '#/competitive?v=map' },
  { l: 'All company profiles', d: `${competitors.length - 1} competitors with sources`, h: '#/competitive?v=list' },
  { l: 'Pharma plants', d: 'Industry codes and counts by state', h: '#/market?v=pharma' },
  { l: 'California county map', d: 'Where the pharma plants are', h: '#/market?v=state&s=CA&layer=pharma' },
  { l: 'Data centers, six states', d: 'Additional market context (not used in this talk)', h: '#/market?v=dc' },
  { l: 'Industry comparison', d: 'Public specs of four refrigerant-monitoring products', h: '#/competitive?v=compare' },
  { l: 'Sources and method', d: `${sources.length} sources, exports, data gaps`, h: '#/sources' },
];
function Appendix({ open, print }: SlideProps) {
  return (
    <Frame id="appendix" print={print}>
      <div className="ap-grid">
        <div className="ap-links">
          {LINKS.map(x => print
            ? <div key={x.h} className="ap-link"><b>{x.l}</b><span>{x.d}</span></div>
            : <button key={x.h} className="ap-link" data-href={x.h} onClick={() => open(x.h)}><b>{x.l} ↗</b><span>{x.d}</span></button>)}
        </div>
        <div className="ap-qa">
          {deck.appendix.questions.map(q => <div key={q.q}><b>{q.q}</b><p>{q.a}</p></div>)}
        </div>
      </div>
    </Frame>
  );
}

export const BODY: Record<string, (p: SlideProps) => JSX.Element> = {
  cover: Cover, takeaway: Takeaway, landscape: Landscape, rivals: Rivals, jobs: Jobs, map: UsMap,
  pharma: Pharma, privals: PharmaRivals, compare: Compare, case: PharmaCase, evidence: EvidenceLimits, conclusion: Conclusion, appendix: Appendix,
};
/** Slide ids in order, with the Q&A appendix last. `STEPS[i]` is the number of extra clicks on slide i. */
export const IDS = [...SLIDES.map(s => s.id), deck.appendix.id];
export const STEPS = [...SLIDES.map(s => s.steps), 0];
