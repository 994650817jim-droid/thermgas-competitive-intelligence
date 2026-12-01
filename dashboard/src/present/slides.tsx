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
const TONE: Record<string, Tone> = { cover: 'navy', decision: 'navy', map: 'night' };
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
    { n: '0', h: 'public U.S. battery-plant customers found, for any vendor', t: 'Not found after search. That is not proof none exist.', ev: 'Unknown' },
    { n: fmt(q1.est_50plus), h: 'larger pharma plants: a first outreach list', t: `Of ${fmt(q1.est)} U.S. plants. A list to call, not a market size.`, ev: 'Inferred' },
  ];
  return (
    <Frame id="takeaway" print={print} src={['S22', 'S52', 'S39', 'M02', 'M03']}>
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
          <span>Validate first</span>
          <p>One tested DMC detection figure.</p>
          <em>ThermGAS pages show two: 0.5 ppm and 1 ppm. <Src ids={['S01', 'S02']} /></em>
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
        {row(2, 'Where ThermGAS can win', 'Inferred', undefined, r => rivalFor(r.product)?.short.win, 'rv-win')}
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
    <Frame id="jobs" print={print} src={['S02', 'M19', 'M18', 'S100']} foot="The competitor analysis covers the battery job. The market analysis covers the established business.">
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
            <dt>Rivals</dt><dd>A different set, for example <b>MSA</b>. Not analysed in depth here.</dd>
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
          <li className={s >= 1 ? 'on' : 'off'}><b>{fmt(q1.est_50plus)}</b><div><h3>have 50 or more staff</h3><p>Our proxy for a plant with its own chiller plant.</p></div><Ev k="Inferred" /></li>
          <li className={s >= 1 ? 'on gap' : 'off gap'}><b>?</b><div><h3>have refrigerant systems that need monitoring</h3><p>No public data found.</p></div><Ev k="Unknown" /></li>
          <li className={s >= 1 ? 'on gap' : 'off gap'}><b>?</b><div><h3>have a buyer who budgets for it</h3><p>No public data found. Interviews would answer this.</p></div><Ev k="Unknown" /></li>
        </ol>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 08. Four growth markets */
const nat = /\$([\d.]+)B across (\d+) projects/.exec(market.q3.national.text);
const producing = (market.q2.markets[1].rows as any[]).filter(r => /mass production started|official production launch/i.test(r.status));
const Icon = ({ k }: { k: string }) => (
  <svg viewBox="0 0 64 64" className="fm-ico" aria-hidden>
    {k === 'dc' && <>{[0, 1, 2].map(i => <rect key={i} x="10" y={10 + i * 16} width="44" height="12" rx="2" />)}{[0, 1, 2].map(i => <circle key={i} cx="18" cy={16 + i * 16} r="1.6" />)}</>}
    {k === 'pharma' && <><path d="M24,8 h16 v14 l12,26 a6,6 0 0 1 -6,8 h-28 a6,6 0 0 1 -6,-8 l12,-26 z" /><path d="M18,40 h28" /></>}
    {k === 'fab' && <><rect x="16" y="16" width="32" height="32" rx="3" /><rect x="24" y="24" width="16" height="16" />{[0, 1, 2].map(i => <path key={i} d={`M${22 + i * 10},8 v8 M${22 + i * 10},48 v8 M8,${22 + i * 10} h8 M48,${22 + i * 10} h8`} />)}</>}
    {k === 'battery' && <><rect x="8" y="20" width="44" height="26" rx="4" /><path d="M52,28 h5 v10 h-5 M24,26 l-6,8 h10 l-6,8" /></>}
  </svg>
);
function FourMarkets({ print }: SlideProps) {
  const cols: { k: string; name: string; why: string; v: string; unit: string; limit: string }[] = [
    { k: 'pharma', name: 'Pharma plants', why: 'Cold storage and cleanrooms run chiller plants', v: fmt(q1.est), unit: `plants in two Census industry codes. ${fmt(q1.est_50plus)} have 50+ staff.`,
      limit: 'A count of plants, not of plants that need monitoring.' },
    { k: 'dc', name: 'Data centers', why: 'Chillers and precision cooling hold refrigerant', v: `$${nat?.[1]}B`, unit: `of construction started, Jan to Sep 2026, in ${nat?.[2]} projects.`,
      limit: `Not the ${fmt(layerTotal('dc'))} on the map: that is every tracked project, announced, planned or under construction.` },
    { k: 'fab', name: 'Chip fabs', why: 'Process gases and large chiller plants', v: String(market.q2.markets[0].rows.length), unit: 'CHIPS Act mega-projects tracked.',
      limit: 'Several fabs slipped. One plant status is not confirmed.' },
    { k: 'battery', name: 'Battery plants', why: 'DMC solvent vapor in electrolyte rooms', v: String(producing.length), unit: `plants confirmed in production: ${producing.map(r => stateByCode[r.state]?.name ?? r.state).join(' and ')}.`,
      limit: 'Cancellations and delays. Two plant statuses not confirmed.' },
  ];
  return (
    <Frame id="four" print={print} src={['M02', 'M03', 'M30', 'M31', 'M14', 'S143', 'M21']} foot="Four different units. They cannot be added up or read across as market size.">
      <div className="fm-grid">
        <div className="fm-head"><span /><span>Activity signal</span><span>Limit of the data</span></div>
        {cols.map((c, i) => (
          <div key={c.k} className={`fm-row sl-in ${i === 0 ? 'fm-lead' : ''}`} style={D(80 + i * 110)}>
            <div className="fm-name"><Icon k={c.k} /><div><h3>{c.name}</h3><p>{c.why}</p></div></div>
            <div className="fm-sig"><b>{c.v}</b><span>{c.unit}</span></div>
            <div className="fm-lim"><p>{c.limit}</p></div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 09. Advantages vs evidence gaps */
function Gaps({ print }: SlideProps) {
  const claims: { h: string; s: string[] }[] = [
    { h: 'Targets DMC itself, not every solvent in the room', s: ['S02'] },
    { h: 'No lamp or depletable sensor to replace', s: ['S02', 'S09'] },
    { h: 'Up to 24 sample points from one analyzer', s: ['S04'] },
  ];
  const open: { h: string; t: string; ev: Evidence; s: string[] }[] = [
    { h: 'DMC detection limit', t: '0.5 ppm on one page, 1 ppm on another', ev: 'Verified', s: ['S01', 'S02'] },
    { h: 'Flammable-area safety rating', t: 'None found on ThermGAS product pages', ev: 'Unknown', s: ['S03', 'S04'] },
    { h: 'Price', t: 'Not public', ev: 'Unknown', s: [] },
    { h: 'U.S. battery customer case', t: 'None found, for any vendor', ev: 'Unknown', s: ['S39'] },
    { h: 'Independent test', t: 'No side-by-side or lab result found', ev: 'Unknown', s: [] },
  ];
  return (
    <Frame id="gaps" print={print} src={['S01', 'S02', 'S03', 'S04', 'S09', 'S39']} foot="Product statements are the vendor's own. No laboratory testing was performed in this research.">
      <div className="gp">
        <svg className="gp-scale" viewBox="0 0 1440 96" aria-hidden>
          <g className="gp-beam"><path d="M150,40 H1290" /><circle cx="150" cy="40" r="9" /><circle cx="1290" cy="40" r="9" /></g>
          <path d="M720,40 L694,92 H746 Z" className="gp-pivot" /><circle cx="720" cy="40" r="7" className="gp-pin" />
        </svg>
        <section className="gp-side gp-l">
          <header><b>{claims.length}</b><span>product claims</span><Ev k="Vendor claim" /></header>
          <ul>{claims.map((c, i) => <li key={c.h} className="sl-in" style={D(100 + i * 100)}><p>{c.h}</p><Src ids={c.s} /></li>)}</ul>
        </section>
        <section className="gp-side gp-r">
          <header><b>{open.length}</b><span>questions a buyer cannot yet check</span></header>
          <ul>{open.map((o, i) => <li key={o.h} className="sl-in" style={D(200 + i * 100)}><p><b>{o.h}</b>{o.t}</p><Ev k={o.ev}>{o.ev === 'Verified' ? 'Conflict verified' : o.ev === 'Unknown' ? 'Not found' : o.ev}</Ev>{o.s.length > 0 && <Src ids={o.s} />}</li>)}</ul>
        </section>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 10. Where to start, by job */
function Where({ step, setStep, print }: SlideProps) {
  const s = print ? 1 : step;
  const pharma = s >= 1 ? PHARMA_TOP.map(p => p.code) : [];
  const pilot = PILOT.slice(0, 4);
  const ga = layerValue('pharma', 'GA');
  return (
    <Frame id="where" print={print} src={['S130', 'S143', 'M21', 'M02', 'M03']} foot="The choice and order of states is the research team's judgment, built on verified plant counts.">
      <div className="wh-grid">
        <div className="wh-col">
          <section className="wh-job a" onClick={e => { e.stopPropagation(); setStep(0); }}>
            <span className="wh-key"><i className="ring" />Battery DMC pilot<Ev k="Inferred" /></span>
            <ol>{pilot.map(p => <li key={p.code}><b>{stateByCode[p.code].name}</b>{p.why}</li>)}</ol>
          </section>
          <section className={`wh-job b ${s === 0 ? 'wait' : ''}`} onClick={e => { e.stopPropagation(); setStep(1); }}>
            <span className="wh-key"><i className="fill" />Pharma outreach<Ev k="Inferred" /></span>
            <ol>
              {PHARMA_TOP.slice(0, 3).map(p => <li key={p.code}><b>{stateByCode[p.code].name}</b>{fmt(p.n)} plants</li>)}
              <li><b>{PHARMA_TOP.slice(3).map(p => stateByCode[p.code].name).join(', ')}</b>{PHARMA_TOP.slice(3).map(p => fmt(p.n)).join(' and ')} plants</li>
              <li><b>Georgia</b>{ga} plants, in the home state</li>
            </ol>
          </section>
        </div>
        <div className="wh-map">
          <DeckMap id="wh" plain value={c => (pharma.includes(c) ? 3 : 0)} max={3} rings={pilot.map(p => p.code)}
            labels={{ GA: { text: s >= 1 ? `Georgia: home, ${ga} pharma plants` : 'Georgia: home state', dx: s >= 1 ? 60 : 132, dy: s >= 1 ? 78 : 44 } }} />
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 11. 30 / 60 / 90 day plan */
const phases: any[] = analysis.roadmap.phases;
function Roadmap({ step, setStep, print }: SlideProps) {
  const s = print ? phases.length - 1 : step;
  return (
    <Frame id="roadmap" print={print} src={['S01', 'S02', 'S22', 'S52', 'S39']} foot={analysis.roadmap.status_note}>
      <div className="rm">
        <div className="rm-line" aria-hidden><i style={{ width: `${((s + 1) / phases.length) * 100}%` }} /></div>
        <div className="rm-grid">
          {phases.map((p, i) => (
            <section key={p.id} data-phase={p.id} className={`rm-col ${i <= s ? 'on' : 'off'} ${i === s ? 'cur' : ''}`} onClick={e => { if (i > s) { e.stopPropagation(); setStep(i); } }}>
              <div className="rm-days"><b>{p.days.replace('Days ', '')}</b><span>days</span></div>
              <h3>{p.name}</h3>
              <div className="rm-more">
                <ul>{p.items.slice(0, 2).map((it: any) => <li key={it.deliverable}>{it.deliverable}<em>{it.owner_role}</em></li>)}</ul>
                <div className="rm-gate"><span className="rm-dia" aria-hidden /><b>{p.gate.name.replace(/ \(.*\)$/, '')} · day {p.days.split('-')[1]}</b><p><i>Go if</i> {p.gate.go}</p></div>
              </div>
            </section>
          ))}
        </div>
        {!print && s > 0 && <button className="fn-reset" onClick={() => setStep(0)}>Start again (R)</button>}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 12. Management decision */
export function qrMatrix(text: string): boolean[][] {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}
function Qr({ text }: { text: string }) {
  const m = useMemo(() => qrMatrix(text), [text]);
  const n = m.length;
  return (
    <svg className="qr" viewBox={`-4 -4 ${n + 8} ${n + 8}`} role="img" aria-label={`QR code for ${text}`} shapeRendering="crispEdges">
      <rect x="-4" y="-4" width={n + 8} height={n + 8} fill="#fff" />
      {m.flatMap((row, y) => row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0B1B3A" /> : null)))}
    </svg>
  );
}
function Decision({ open, act, print }: SlideProps) {
  const d = analysis.roadmap.decision;
  return (
    <Frame id="decision" bare print={print} src={['S01', 'S02']} foot={`${DISCLAIMER}. Recommendations are proposals, not approved company strategy.`}>
      <div className="dc-grid">
        <div className="dc-left">
          <p className="dc-kick sl-in" style={D(60)}>The decision we ask management to consider</p>
          <h1 className="dc-title sl-in" style={D(140)}>Approve a 30-day evidence sprint, before any pilot or sales spend.</h1>
          <dl className="dc-pro sl-in" style={D(280)}>
            <div><dt>What it buys</dt><dd>{d.upside}</dd></div>
            <div><dt>What it needs</dt><dd>{d.downside}</dd></div>
          </dl>
          {!print && (
            <div className="dc-btns sl-in" style={D(400)}>
              <button onClick={() => act?.('appendix')}>Questions (Q)</button>
              <button onClick={() => open('#/home')}>Open the research dashboard ↗</button>
            </div>
          )}
        </div>
        <div className="dc-qr sl-in" style={D(240)}>
          <a href={LIVE_URL} target="_blank" rel="noreferrer" aria-label="Open the live dashboard"><Qr text={LIVE_URL} /></a>
          <p>Scan for the live dashboard</p>
          <em>{sources.length} dated sources · {competitors.length - 1} competitors · {products.length} products</em>
        </div>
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
  { l: 'Data centers, six states', d: 'Projects, value and tax position', h: '#/market?v=dc' },
  { l: 'All recommendations', d: 'Strengths, weaknesses and six actions', h: '#/competitive?v=strategy' },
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
  pharma: Pharma, four: FourMarkets, gaps: Gaps, where: Where, roadmap: Roadmap, decision: Decision, appendix: Appendix,
};
/** Slide ids in order, with the Q&A appendix last. `STEPS[i]` is the number of extra clicks on slide i. */
export const IDS = [...SLIDES.map(s => s.id), deck.appendix.id];
export const STEPS = [...SLIDES.map(s => s.steps), 0];
