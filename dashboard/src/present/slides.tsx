import { Drivers, Detection, Opportunity, georgiaAudit, tsmcInvestment } from './GrowthMarkets';
import './growth.css';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import usmap from '../data/usmap.json';
import { analysis, competitors, market, products, productById, shortName, sourceById, sources, states, presence, bucketOf } from '../data';
import { threatLevel, type Level } from '../model';
import { Src } from '../ui';
import { RIVALS } from '../rivals';
import deck from './notes.json';
import type { Action } from './nav';
import { layerMax, layerTotal, layerValue, rampIndex, topStates, zoomTo } from './mapdata';

export const LIVE_URL = 'https://994650817jim-droid.github.io/thermgas-competitive-intelligence/';
export const DISCLAIMER = 'Independent student research · Northeastern University MSBA · not an official ThermGAS publication';
/** The most recent day any source was opened and checked. */
export const CHECKED = sources.map(s => s.access_date).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().pop()!;

export interface SlideProps { step: number; setStep: (n: number) => void; open: (hash: string) => void; act?: (a: Action) => void; print?: boolean }
export const SLIDES = deck.slides;
export const MAIN = SLIDES.length;
const speakerOf = (n: number) => deck.speakers.find(s => s.n === n)!;
const titleOf = (id: string) => SLIDES.find(s => s.id === id)?.title ?? deck.appendix.title;
const two = (n: number) => String(n).padStart(2, '0');
/** Billions of dollars: $100B, $162.2B. Rounded to one decimal first so 100.00000001 prints as $100B. */
export const money = (b: number) => { const r = Math.round(b * 10) / 10; return `$${Number.isInteger(r) ? r : r.toFixed(1)}B`; };
const D = (ms: number) => ({ ['--d' as any]: `${ms}ms` });

/* ------------------------------------------------------------------ design system */
/** Surface of a slide. The deck mixes three: navy for the open and close, night for the map, paper for analysis. */
export type Tone = 'navy' | 'night' | 'paper' | 'white';
/** The three directions explored before the mix was chosen (see #/present?lab=1). */
export type Theme = 'A' | 'B' | 'C';
const TONE: Record<string, Tone> = { cover: 'navy', decision: 'navy', dcmap: 'night', batterymap: 'night', aidrivers: 'night', plantdetection: 'night', opportunity: 'night' };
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
          <p className="cv-sub sl-in" style={D(260)}>Data centers · Battery plants · Semiconductor fabs · Competitors</p>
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

/* ------------------------------------------------------------------ 02. Main findings */
const direct = competitors.filter(c => bucketOf(c.category) === 'direct');
function Takeaway({ print }: SlideProps) {
  const rows: { n: string; h: string; t: string; ev: Evidence }[] = [
    { n: '58', h: 'data center projects in Texas', t: 'A public tracker includes planned, announced and under-construction sites.', ev: 'Verified' },
    { n: String(layerTotal('battery')), h: 'battery cell plant projects tracked', t: 'Historical federal list with updates; not all are operating.', ev: 'Verified' },
    { n: String(direct.length), h: 'close rivals for battery DMC monitoring', t: 'ION Science and Riken Keiki; different monitoring jobs have different rivals.', ev: 'Verified' },
  ];
  return (
    <Frame id="takeaway" print={print} src={['M31', 'S130', 'S22', 'S52']}>
      <div className="tk-grid">
        <ol className="tk-list">
          {rows.map((r, i) => (
            <li key={r.h} className="sl-in" style={D(80 + i * 140)}>
              <b>{r.n}</b><div><h3>{r.h}</h3><p>{r.t}</p></div><Ev k={r.ev} />
            </li>
          ))}
        </ol>
        <aside className="tk-first sl-in" style={D(520)}>
          <span>Four research areas</span>
          <p>Projects, factory status, process gases and competition.</p>
          <em>Published plans are not completed installations or confirmed customers.</em>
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
        {row(2, 'What is not confirmed', 'Unknown', undefined, r => ({ ionscience: 'No named U.S. battery-plant installation in reviewed sources.', riken: 'No named U.S. battery-plant installation in reviewed sources.', honeywell: 'A public U.S. energy-storage case is not a battery-manufacturing site.' } as Record<string, string>)[r.id], 'rv-win')}
      </div>
    </Frame>
  );
}


/* ------------------------------------------------------------------ 03. U.S. data center map */
const fmtNum = (n: number) => n.toLocaleString('en-US');
const STATE_LABELS: Record<string, { text: string; dx: number; dy: number }> = {
  TX: { text: 'TX 58', dx: 48, dy: 75 }, GA: { text: 'GA 43', dx: 46, dy: 58 }, VA: { text: 'VA 41', dx: -90, dy: -50 },
};
function DataCenterMap({ step, print }: SlideProps) {
  const n = print ? 2 : step;
  const highlight = n === 0 ? [] : n === 1 ? ['TX'] : ['TX', 'GA', 'VA'];
  const labels = Object.fromEntries(highlight.map(k => [k, STATE_LABELS[k]]));
  const leaders = topStates('dc', 5);
  return (
    <Frame id="dcmap" print={print} src={['M31', 'M30']}
      foot="Map: public project tracker, all stages. 178 starts in Jan–Sep 2026 is from a separate report and cannot be added to this total.">
      <div className="mp-grid">
        <div className="mp-map"><DeckMap id="datacenters" value={code => layerValue('dc', code)} max={layerMax('dc')} focus={highlight} labels={labels} /></div>
        <aside className="mp-side">
          <div className="fm-kicker">Public tracker · nationwide</div>
          <div className="mp-total"><b>{fmtNum(layerTotal('dc'))}</b><span>projects at all stages</span></div>
          <div className="mp-top">{leaders.map((r,i)=><div className="mp-row" key={r.code}><i>{two(i+1)}</i><span>{r.name}</span><b>{r.v}</b></div>)}</div>
          <div className="mp-legend"><span>fewer</span>{[0,1,2,3,4].map(i=><i className={'r'+i} key={i}/>)}<span>more projects</span></div>
          <p className="mp-note">Announced or planned does not mean finished. Project tracker and 2026 construction starts use different definitions.</p>
        </aside>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 04. Three-state data center comparison */
const DC_STATES = ['TX','VA','GA'] as const;
function DataCenterStates({ step, print }: SlideProps) {
  const n = print ? 2 : step;
  const arr = DC_STATES.map(code => (market.q3.states as any[]).find(x => x.state === code)!);
  const maxUC = Math.max(...arr.map(x => x.uc_b));
  return (
    <Frame id="dcstates" print={print} src={['M31', 'M32', 'M33', 'M34','M47']}
      foot={<span>Announced values include long-term plans. Figures represent project tracker estimates, not completed spending or ThermGAS sales. {georgiaAudit.text} <Src ids={georgiaAudit.sources} label="M47 · M31"/></span>}>
      <div className="four-dc">
        <div className="four-dc-top">
          {arr.map((s,i)=><article key={s.state} className={'four-dc-card '+(n<i?'four-muted':'')}>
            <span className="four-kicker">{two(i+1)} / {s.name}</span>
            <div className="four-dc-main">{s.projects}<small>projects in tracker</small></div>
            <div className="four-dc-row"><span>Under construction</span><b>{s.under_construction}</b></div>
            <div className="four-bar"><i style={{width:(s.uc_b/maxUC*100)+'%'}} /></div>
            <div className="four-dc-row"><span>Value being built</span><b>{money(s.uc_b)}</b></div>
            <div className="four-dc-row"><span>Announced total</span><b>{money(s.announced_b)}</b></div>
            <Src ids={s.sources} />
          </article>)}
        </div>
        <div className="four-takeaway"><b>Read carefully</b><span>Virginia's announced amount includes a single $100B planned campus. Project totals and construction value answer different questions.</span></div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 05. Battery projects on the U.S. map */
const BATTERY_FOCUS = ['GA','MI','TN'] as const;
function BatteryMap({ step, print }: SlideProps) {
  const n = print ? 2 : step;
  const highlight = n === 0 ? [] : n === 1 ? ['GA'] : [...BATTERY_FOCUS];
  const top = topStates('battery',6);
  return (
    <Frame id="batterymap" print={print} src={['S130','S143','M21']}
      foot="Historical DOE FCAB list plus later 2025–26 changes. A mapped plant can be planned, active, paused or cancelled; status must be checked separately.">
      <div className="mp-grid">
        <div className="mp-map"><DeckMap id="battery" value={c=>layerValue('battery',c)} max={layerMax('battery')} focus={highlight} /></div>
        <aside className="mp-side">
          <div className="fm-kicker">Battery cell plants · recorded projects</div>
          <div className="mp-total"><b>{layerTotal('battery')}</b><span>tracked cell-plant records across 12 states</span></div>
          <div className="mp-top">{top.map((x,i)=><div className="mp-row" key={x.code}><i>{two(i+1)}</i><span>{x.name}</span><b>{x.v}</b></div>)}</div>
          <div className="mp-legend"><span>fewer</span>{[0,1,2,3,4].map(i=><i className={'r'+i} key={i}/>)}<span>more plant records</span></div>
          <p className="mp-note">22 facility records minus one solvent site and one verified cancellation = 20 tracked cell-plant records.</p>
        </aside>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 06. Battery operational status */
const BATTERY_CASES = [
 {name:'Panasonic Energy',place:'De Soto, Kansas',state:'Production documented',status:'Grand opening in July 2025; mass production reported.',ids:['S143']},
 {name:'Toyota Battery',place:'Liberty, North Carolina',state:'Production documented',status:'Shipping began June 2025; official launch in November 2025.',ids:['M21','S144']},
 {name:'HL-GA Battery',place:'Bryan County, Georgia',state:'Production not confirmed',status:'Opening delayed; 2026 press coverage does not verify start of production.',ids:['S147','M22']},
 {name:'LG Energy Solution',place:'Queen Creek, Arizona',state:'Production not confirmed',status:'Company target: start Arizona 46-series production by end-2026. Actual start unconfirmed.',ids:['M41','M24','S148']},
] as const;
function BatteryStatus({ step, print }: SlideProps) {
 const n = print ? 1 : step;
 return (
   <Frame id="batterystatus" print={print} src={['S143','M21','S144','S147','M22','M41','M24','S148','M40']}
     foot="Ohio update: the L-H Battery joint venture in Jeffersonville confirmed mass production of stationary-storage cells in July 2026.">
     <div className="four-cases">
       {BATTERY_CASES.map((x,i)=><article className={'four-case '+(i>1&&n===0?'four-muted':'')} key={x.name}>
         <span className="four-kicker">{i<2?'DOCUMENTED PRODUCTION':'STATUS NEEDS VERIFICATION'}</span>
         <h3>{x.name}</h3><div className="four-place">{x.place}</div>
         <div className="four-status">{x.state}</div>
         <p>{x.status}</p><div className="four-case-src"><Src ids={[...x.ids]}/></div>
       </article>)}
     </div>
   </Frame>
 );
}

/* ------------------------------------------------------------------ 07. Named semiconductor fab project groups */
const FABS = [
 {id:'tsmc',brand:'TSMC',where:'Arizona',amount:tsmcInvestment.text,meaning:'Announced investment in Arizona',state:'First Arizona fab in production; other phases planned.',ids:[...tsmcInvestment.sources,'M14']},
 {id:'ti',brand:'Texas Instruments',where:'Texas and Utah',amount:'>$60B',meaning:'Announced seven-fab U.S. plan',state:'Sherman SM1 reported initial production; later fabs are future phases.',ids:['M10','M14','M17']},
 {id:'micron',brand:'Micron',where:'Idaho and New York',amount:'>$250B',meaning:'Planned across U.S. sites through 2035',state:'Idaho under development; New York schedule moved to 2030.',ids:['M42','M12','M14','M15']},
 {id:'samsung',brand:'Samsung',where:'Taylor, Texas',amount:'>$37B',meaning:'Announced U.S. investment',state:'Timeline changed; current operating status not confirmed.',ids:['M13','M14']},
] as const;
function FabProjects({ step, print }: SlideProps) {
 const n = print ? 1 : step;
 return (
   <Frame id="fabs" print={print} src={['M10',...tsmcInvestment.sources,'M12','M13','M14','M15','M42']}
     foot="Different announcement dates, project scopes and stages. Investment plans are not completed expenditures.">
     <div className="four-fabs">{FABS.map((x,i)=><article key={x.id} className={'four-fab '+(i>1&&n===0?'four-muted':'')}>
        <div className="four-fab-head"><b>{x.brand}</b><span>{x.where}</span></div>
        <div className="four-fab-val">{x.amount}</div><p className="four-fab-sub">{x.meaning}</p>
        <div className="four-fab-status">{x.state}</div><Src ids={[...x.ids]}/>
      </article>)}</div>
   </Frame>
 );
}

/* ------------------------------------------------------------------ 08. Process gases / monitoring task distinction */
const GASES = ['SF₆','NF₃','C₄F₆','CF₄'];
function FabGases({ step, print }: SlideProps) {
 const n = print ? 1 : step;
 return (
  <Frame id="fabgases" print={print} src={['M18','M19','S03','S04']}
    foot="Gas list and application are ThermGAS vendor claims. No customer purchase or measured performance is inferred for the named fab projects.">
    <div className="four-gases">
     <section className="four-gas-main">
       <span className="four-kicker">Semiconductor process gas monitoring</span>
       <h3>Different gases, different monitoring needs.</h3>
       <div className="four-gas-grid">{GASES.map(x=><div className="four-gas-tile" key={x}>{x}</div>)}</div>
       <div className="four-gas-caption">Examples listed by ThermGAS for semiconductor production, including etching and chamber cleaning.</div>
       <div className="four-footmeta"><Ev k="Vendor claim" /><Src ids={['M18']} /></div>
     </section>
     <section className={'four-gas-secondary '+(n===0?'four-muted':'')}>
       <span className="four-kicker">Cooling and mechanical rooms</span>
       <h3>Refrigerant monitoring is a separate job.</h3>
       <p>Process-gas detection and building refrigeration are not the same product application.</p>
       <div className="four-gas-caution">A product application page does not establish an installation at TSMC, TI, Micron or Samsung.</div>
       <Src ids={['S03','M18']} />
     </section>
    </div>
  </Frame>
 );
}

/* ------------------------------------------------------------------ 11. Verified offices and service channel evidence */
function CompetitorPresence({ step, print }: SlideProps) {
 const n = print ? 1 : step;
 const localCount = (code:string) => new Set(presence(code,false).map(x=>x.company)).size;
 const covered=states.filter(x=>localCount(x.code)>0);
 const ranked=covered.map(x=>({code:x.code,name:x.name,v:localCount(x.code)})).sort((a,b)=>b.v-a.v).slice(0,5);
 return (
   <Frame id="presence" print={print} src={['S23','S51','S53','S54','S39']}
     foot="Publicly documented HQ, offices, distributors and service locations only; blank does not mean no national sales or competition.">
     <div className="mp-grid">
       <div className="mp-map"><DeckMap id="competitorpres" value={localCount} max={Math.max(1,...covered.map(x=>localCount(x.code)))} focus={n>=1?['TX','CA']:[]} /></div>
       <aside className="mp-side">
          <div className="fm-kicker">Publicly verified competitor channels</div>
          <div className="mp-total"><b>{covered.length}</b><span>states with at least one recorded office, service site or distributor</span></div>
          <div className="mp-top">{ranked.map((x,i)=><div className="mp-row" key={x.code}><i>{two(i+1)}</i><span>{x.name}</span><b>{x.v}</b></div>)}</div>
          <p className="mp-note"><b>Examples:</b> ION Science's U.S. office in Texas; RKI Instruments in California.</p>
          <div className="four-presence-note">No public local record ≠ no competitor sales in that state.</div>
       </aside>
     </div>
   </Frame>
 );
}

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
  return (
    <Frame id="decision" bare print={print} src={['M31','S130','M14','S22','S52']}
      foot={DISCLAIMER+'. These findings do not imply verified customer demand or company strategy.'}>
      <div className="four-finale">
        <div className="four-finale-left">
          <span className="four-kicker">Four evidence-based findings</span>
          <h1>Different sectors. Different stages. Different monitoring tasks.</h1>
          <ol>
            <li><b>Data centers</b><span>Activity clusters in TX, GA and VA.</span></li>
            <li><b>Battery plants</b><span>Production, delays and plans coexist.</span></li>
            <li><b>Semiconductors</b><span>Four major project groups have different timelines.</span></li>
            <li><b>Competition</b><span>Product overlap depends on the gas and task.</span></li>
          </ol>
          {!print && <div className="four-finale-actions">
            <button onClick={()=>act?.('appendix')}>Questions (Q)</button>
            <button onClick={()=>open('#/home')}>Explore evidence ↗</button>
          </div>}
        </div>
        <div className="four-finale-right">
          <a href={LIVE_URL} target="_blank" rel="noreferrer" aria-label="Open live research dashboard"><Qr text={LIVE_URL}/></a>
          <b>Full evidence online</b><span>{sources.length} source entries · {competitors.length-1} competitors · {products.length} products</span>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ Appendix (Q&A) */
const LINKS: { l: string; d: string; h: string }[] = [
  { l: 'Data center map', d: 'Nationwide projects and county details', h: '#/market?v=map&layer=dc' },
  { l: 'Data center state comparison', d: 'Six states with public project information', h: '#/market?v=dc' },
  { l: 'Battery plant map', d: 'Locations and source-linked project records', h: '#/market?v=map&layer=battery' },
  { l: 'Fabs & batteries', d: 'Named projects and reported status', h: '#/market?v=growth' },
  { l: 'Battery competition matrix', d: 'Task overlap and U.S. marketing presence', h: '#/competitive?v=who' },
  { l: 'Compare rival products', d: 'Product specifications and evidence', h: '#/competitive?v=compare' },
  { l: 'Competitor U.S. locations', d: 'Documented offices, distributors and service', h: '#/competitive?v=map' },
  { l: 'Sources and method', d: String(sources.length)+' sources, exports and research limitations', h: '#/sources' },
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
  cover: Cover, takeaway: Takeaway,
  aidrivers: ({print}) => <Frame id="aidrivers" print={print} src={SLIDES.find(s=>s.id==='aidrivers')?.sources} foot="September spending is a private construction annual rate. Rack comparison: NVIDIA GB200 NVL72 and Uptime’s 2024 survey. Project examples and the DOE count have different coverage."><Drivers/></Frame>,
  plantdetection: ({print}) => <Frame id="plantdetection" print={print} src={SLIDES.find(s=>s.id==='plantdetection')?.sources} foot="ASHRAE 15 applies to qualifying machinery rooms. A2L mitigation depends on equipment and charge. Detector counts are Riken Keiki’s industry observation."><Detection/></Frame>,
  opportunity: ({print}) => <Frame id="opportunity" print={print} src={SLIDES.find(s=>s.id==='opportunity')?.sources} foot={<span>{market.ai_growth.ranks.text} <Src ids={market.ai_growth.ranks.sources} label="M46 · M48"/></span>}><Opportunity/></Frame>,
  dcmap: DataCenterMap, dcstates: DataCenterStates, batterymap: BatteryMap,
  batterystatus: BatteryStatus, fabs: FabProjects, fabgases: FabGases,
  landscape: Landscape, rivals: Rivals, presence: CompetitorPresence,
  decision: Decision, appendix: Appendix,
};
/** Slide ids in order, with the Q&A appendix last. `STEPS[i]` is the number of extra clicks on slide i. */
export const IDS = [...SLIDES.map(s => s.id), deck.appendix.id];
export const STEPS = [...SLIDES.map(s => s.steps), 0];
