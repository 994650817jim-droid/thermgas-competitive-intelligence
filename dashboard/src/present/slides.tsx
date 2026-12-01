import { useMemo, useState, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import usmap from '../data/usmap.json';
import { analysis, competitors, market, products, productById, shortName, sources, stateByCode, bucketOf } from '../data';
import { threatLevel, type Level } from '../model';
import { Badge, Src } from '../ui';
import { RIVALS } from '../rivals';
import deck from './notes.json';
import { FOCUS, LAYERS, layerMax, layerValue, pathBox, q3State, shade, topStates, type Layer } from './mapdata';

export const LIVE_URL = 'https://994650817jim-droid.github.io/thermgas-competitive-intelligence/';
export const DISCLAIMER = 'Independent student research, Northeastern University MSBA. Not an official ThermGAS publication.';

export interface SlideProps { step: number; setStep: (n: number) => void; open: (hash: string) => void; print?: boolean }
export const SLIDES = deck.slides;
export const MAIN = SLIDES.length;
const speakerOf = (n: number) => deck.speakers.find(s => s.n === n)!;
const titleOf = (id: string) => SLIDES.find(s => s.id === id)?.title ?? deck.appendix.title;
const fmt = (n: number) => n.toLocaleString('en-US');
/** Billions of dollars: $100B, $162.2B. Rounded to one decimal first so 100.00000001 prints as $100B. */
export const money = (b: number) => { const r = Math.round(b * 10) / 10; return `$${Number.isInteger(r) ? r : r.toFixed(1)}B`; };

/** Shared slide chrome: who is speaking, a headline that states the conclusion, sources and page number. */
function Frame({ id, dark, children, src, foot }: { id: string; dark?: boolean; children: ReactNode; src?: string[]; foot?: ReactNode }) {
  const i = SLIDES.findIndex(s => s.id === id);
  const sp = i >= 0 ? speakerOf(SLIDES[i].speaker) : null;
  return (
    <div className={`sl ${dark ? 'sl-dark' : ''} sl-${id}`}>
      <div className="sl-kicker">{sp ? <><b>{sp.label}</b> · {sp.section}</> : <b>Questions</b>}</div>
      <h2 className="sl-title">{titleOf(id)}</h2>
      <div className="sl-body">{children}</div>
      <div className="sl-foot">
        <span>{foot ?? DISCLAIMER}</span>
        <span className="sl-foot-r">{src && src.length > 0 && <Src ids={src} />}<b>{i >= 0 ? `${i + 1} / ${MAIN}` : 'Q&A'}</b></span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ 1. Opening */
const direct = competitors.filter(c => bucketOf(c.category) === 'direct');
function Opening() {
  return (
    <Frame id="opening" dark foot={`${DISCLAIMER} Recommendations are research-team proposals, not approved company strategy.`}>
      <div className="op-grid">
        <div className="op-stat sl-in" style={{ ['--d' as any]: '80ms' }}>
          <div className="op-num">{direct.length}</div>
          <div className="op-lbl">direct rivals in battery DMC monitoring</div>
          <div className="op-sub">{direct.map(d => shortName(d.id)).join(', ')} <Src ids={['S22', 'S52']} /></div>
        </div>
        <div className="op-stat sl-in" style={{ ['--d' as any]: '220ms' }}>
          <div className="op-num">0</div>
          <div className="op-lbl">public U.S. battery-plant references found, from any vendor</div>
          <div className="op-sub">Not found after search. That is not proof none exist. <Src ids={['S39']} /></div>
        </div>
        <div className="op-stat sl-in" style={{ ['--d' as any]: '360ms' }}>
          <div className="op-num op-num-s">{FOCUS.join(' · ')}</div>
          <div className="op-lbl">first states for data center outreach</div>
          <div className="op-sub">{FOCUS.map(c => stateByCode[c].name).join(', ')} <Src ids={['M31']} /></div>
        </div>
      </div>
      <div className="op-ask sl-in" style={{ ['--d' as any]: '500ms' }}>
        <span>What we propose</span>{analysis.roadmap.decision.short}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 2. Two different jobs */
function Context() {
  return (
    <Frame id="context" src={['S02', 'S04', 'M19', 'S100']}>
      <div className="cx-grid">
        <section className="cx-card cx-a">
          <div className="cx-tag">New application</div>
          <h3>Battery plants</h3>
          <dl>
            <dt>What is measured</dt><dd>DMC vapor, a flammable solvent in battery electrolyte</dd>
            <dt>ThermGAS today</dt><dd>A DMC application note (2026). We found no public battery-plant customer.</dd>
            <dt>Rivals</dt><dd><b>ION Science</b> and <b>Riken Keiki</b> head-on. <b>Honeywell</b> for the same budget.</dd>
          </dl>
          <p className="cx-cover">Our competitor analysis covers this job.</p>
        </section>
        <div className="cx-ne" aria-hidden>≠</div>
        <section className="cx-card cx-b">
          <div className="cx-tag">Established business</div>
          <h3>Data centers, pharma plants, chip fabs</h3>
          <dl>
            <dt>What is measured</dt><dd>Refrigerant and specialty-gas leaks in cooling plants and process areas</dd>
            <dt>ThermGAS today</dt><dd>Its core product line of refrigerant and specialty-gas monitors</dd>
            <dt>Rivals</dt><dd>A different set, for example <b>MSA</b>, which uses the same sensing principle. Not analysed in depth here.</dd>
          </dl>
          <p className="cx-cover">Our market map covers these sites.</p>
        </section>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 3. Competitive matrix */
const ROWS: Level[] = ['High', 'Medium', 'Low'];
const COLS: Level[] = ['Low', 'Medium', 'High'];
const threats: any[] = analysis.threats;
const isDirect = (t: any) => t.task_overlap === 'High' && t.battery_gtm === 'High';
const rivalFor = (product: string) => RIVALS.find(r => r.product === product);

function Landscape({ step, print }: SlideProps) {
  const [sel, setSel] = useState<string | null>(null);
  const s = print ? 2 : step;
  const lit = (t: any) => (s >= 1 && isDirect(t)) || (s >= 2 && t.product === 'liontamer');
  const picked = sel ? threats.find(t => t.product === sel) : null;
  const panel = () => {
    if (picked) {
      const p = productById[picked.product]; const r = rivalFor(picked.product);
      const lvl = threatLevel(picked.task_overlap, picked.battery_gtm);
      return (
        <div className="lx-detail">
          <div className="lx-detail-top"><h3>{shortName(p.company)}</h3><span className={`threat threat-${lvl}`}>{lvl} threat</span></div>
          <p className="lx-model">{p.model.replace(/\s*\(.*\)$/, '')}</p>
          {r ? <>
            <p><b>Strength.</b> {r.strong.t} <Src ids={r.strong.s} /></p>
            <p><b>Limit.</b> {r.weak.t} {r.weak.st && <Badge status={r.weak.st} />} <Src ids={r.weak.s} /></p>
          </> : <p>{picked.why} <Src ids={picked.sources} /></p>}
          <button className="lx-clear" onClick={() => setSel(null)}>Close</button>
        </div>
      );
    }
    if (s === 0) return (
      <div className="lx-detail">
        <h3>How to read this</h3>
        <p><b>Up:</b> does the product do the same job as ThermGAS?</p>
        <p><b>Right:</b> is it already sold to U.S. battery plants?</p>
        <p className="lx-count">{threats.length} products from {competitors.length - 1} companies, placed by written rules.</p>
      </div>
    );
    const show = s === 1 ? RIVALS.filter(r => r.tag === 'Direct rival') : RIVALS.filter(r => r.product === 'liontamer');
    return (
      <div className="lx-detail">
        <h3>{s === 1 ? 'The two direct rivals' : 'Same budget, different job'}</h3>
        {show.map(r => (
          <div key={r.id} className="lx-rival">
            <b>{r.name}</b>
            <span>+ {r.short.plus}</span>
            <span>– {r.short.minus}</span>
          </div>
        ))}
        <p className="lx-hint">Click a name on the chart for its evidence.</p>
      </div>
    );
  };
  return (
    <Frame id="landscape" src={['S22', 'S52', 'S37']} foot="Vendors use different units and test conditions, so performance is not ranked. Placement follows written rules.">
      <div className="lx-grid">
        <div className="lx-chart">
          <div className="lx-y">Does the same job →</div>
          <div className="lx-tm">
            {ROWS.map(r => COLS.map(c => {
              const items = threats.filter(t => t.task_overlap === r && t.battery_gtm === c);
              const hot = r === 'High' && c === 'High';
              return (
                <div key={r + c} className={`lx-cell ${hot && s >= 1 ? 'hot' : ''}`}>
                  {items.map(t => (
                    <button key={t.product} data-product={t.product}
                      className={`lx-chip ${lit(t) ? 'lit' : ''} ${s >= 1 && !lit(t) ? 'dim' : ''} ${sel === t.product ? 'sel' : ''}`}
                      onClick={() => setSel(sel === t.product ? null : t.product)}>
                      {shortName(productById[t.product].company)}
                    </button>
                  ))}
                </div>
              );
            }))}
          </div>
          <div className="lx-x">Already sold to U.S. battery plants →</div>
        </div>
        {panel()}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 4. U.S. map */
const LABEL: Record<string, [number, number]> = { TX: [0, 58], VA: [96, -6], GA: [104, 34] };
const ORDER = ['TX', 'GA', 'VA'];

function UsMap({ step, setStep, print }: SlideProps) {
  const [layer, setLayer] = useState<Layer>('dc');
  const s = print ? 2 : step;
  const L = LAYERS.find(l => l.k === layer)!;
  const max = layerMax(layer);
  const focus = layer === 'dc' ? ORDER.slice(0, s === 0 ? 0 : s === 1 ? 1 : 3) : [];
  const top = topStates(layer, 5);
  return (
    <Frame id="map" src={L.sources} foot="Grey hatching means no data was found. It does not mean no activity.">
      <div className="mp-grid">
        <div className="mp-map">
          <svg viewBox={`0 0 ${usmap.width} ${usmap.height}`} role="img" aria-label={`U.S. map: ${L.label}`}>
            <defs>
              <pattern id="hatch-p" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#F1F4F8" /><line x1="0" y1="0" x2="0" y2="6" stroke="#DADFE7" strokeWidth="2" />
              </pattern>
            </defs>
            {usmap.states.map(st => (
              <path key={st.code} d={st.d} className={`mp-st ${focus.length && !focus.includes(st.code) ? 'dim' : ''} ${focus.includes(st.code) ? 'on' : ''}`}
                fill={shade(layerValue(layer, st.code), max) ?? 'url(#hatch-p)'} />
            ))}
            {usmap.states.filter(st => st.area > 900 && !focus.includes(st.code)).map(st => (
              <text key={st.code} x={st.cx} y={st.cy} className={`mp-code ${focus.length ? 'dim' : ''}`} textAnchor="middle" dominantBaseline="middle">{st.code}</text>
            ))}
            {focus.map(code => {
              const st = usmap.states.find(x => x.code === code)!; const [dx, dy] = LABEL[code];
              return (
                <g key={code} className="mp-call">
                  <line x1={st.cx} y1={st.cy} x2={st.cx + dx} y2={st.cy + dy} />
                  <circle cx={st.cx} cy={st.cy} r="5" />
                  <rect x={st.cx + dx - 62} y={st.cy + dy - 21} width="124" height="42" rx="8" />
                  <text x={st.cx + dx} y={st.cy + dy + 1} textAnchor="middle" dominantBaseline="middle">{stateByCode[code].name} {layerValue('dc', code)}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <div className="mp-side">
          <div className="mp-layers" role="group" aria-label="Map layer">
            {LAYERS.map(l => <button key={l.k} data-layer={l.k} className={layer === l.k ? 'on' : ''} onClick={() => setLayer(l.k)}>{l.label}</button>)}
          </div>
          <div className="mp-top">
            <h3>Top states by {L.unit}</h3>
            {top.map(t => (
              <div key={t.code} className="mp-row">
                <span className="mp-name">{t.name}</span>
                <span className="mp-bar"><i style={{ width: `${(t.v / top[0].v) * 100}%` }} /></span>
                <span className="mp-val">{fmt(t.v)}</span>
              </div>
            ))}
          </div>
          <p className="mp-note">{L.note}</p>
          {s > 0 && layer === 'dc' && !print && <button className="mp-back" onClick={() => setStep(0)}>← National view</button>}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 5. Three states */
const ROLE: Record<string, (q: any) => string> = {
  TX: q => `Building now: ${q.under_construction} projects under construction, the most of the six states studied.`,
  VA: q => `Largest announced total of the six states studied. ${money(q.announced_b - q.ex_largest_b)} of it is one planned campus.`,
  GA: () => 'ThermGAS home state, so sales and service travel is shortest.',
};
function States({ step, setStep, open, print }: SlideProps) {
  const code = FOCUS[Math.min(step, FOCUS.length - 1)];
  const q = q3State(code);
  const maxUc = Math.max(...FOCUS.map(c => q3State(c).under_construction));
  return (
    <Frame id="states" src={q.sources} foot="Announced values are developer announcements, not completed spending. Six states were studied in detail.">
      <div className="st-grid">
        <div className="st-tabs">
          {FOCUS.map((c, i) => {
            const st = usmap.states.find(x => x.code === c)!; const [x, y, w, h] = pathBox(st.d); const qq = q3State(c);
            return (
              <button key={c} data-state={c} className={`st-tab ${c === code ? 'on' : ''}`} onClick={() => setStep(i)}>
                <svg viewBox={`${x - 4} ${y - 4} ${w + 8} ${h + 8}`} aria-hidden><path d={st.d} /></svg>
                <span><b>{i + 1}. {qq.name}</b><em>{qq.under_construction} under construction</em>
                  <i className="st-bar"><u style={{ width: `${(qq.under_construction / maxUc) * 100}%` }} /></i></span>
              </button>
            );
          })}
        </div>
        <div className="st-detail" key={code}>
          <p className="st-role">{ROLE[code](q)}</p>
          <div className="st-nums">
            <div><b>{q.projects}</b><span>projects tracked</span></div>
            <div><b>{q.under_construction}</b><span>under construction, {money(q.uc_b)}</span></div>
            <div><b>{money(q.announced_b)}</b><span>announced in total</span></div>
          </div>
          <div className="st-facts">
            <div><h4>Largest projects</h4><p>{String(q.flagship).split(';').slice(0, 2).join(';')}</p></div>
            <div><h4>Tax position</h4><p>{q.incentive_short} <Badge status={q.incentive_status} /> <Src ids={q.incentive_sources} /></p></div>
          </div>
          {!print && <button className="st-open" onClick={() => open(`#/market?v=state&s=${code}&layer=dc`)}>Open the {q.name} county map in the dashboard ↗</button>}
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 6. Activity is not a forecast */
const nat = /\$([\d.]+)B across (\d+) projects/.exec(market.q3.national.text);
const q1 = market.q1.adopted_summary;
function Qualify() {
  return (
    <Frame id="qualify" src={['M30', 'M02', 'M03', 'M35']} foot="None of these figures is a ThermGAS market size, revenue estimate or sales forecast.">
      <div className="qf-grid">
        <div className="qf-funnel">
          <div className="qf-step qf-1 sl-in" style={{ ['--d' as any]: '60ms' }}>
            <div className="qf-k">What we can measure</div>
            <div className="qf-v">${nat?.[1]}B</div>
            <div className="qf-t">data center construction started, Jan to Sep 2026, in {nat?.[2]} projects <Badge status="Verified" /></div>
          </div>
          <div className="qf-step qf-2 sl-in" style={{ ['--d' as any]: '220ms' }}>
            <div className="qf-k">What we can count</div>
            <div className="qf-v">{fmt(q1.est_50plus)}</div>
            <div className="qf-t">pharma plants with 50+ staff, of {fmt(q1.est)}. Our proxy for sites with chiller plants <Badge status="Inferred" /></div>
          </div>
          <div className="qf-step qf-3 sl-in" style={{ ['--d' as any]: '380ms' }}>
            <div className="qf-k">What a sale needs</div>
            <div className="qf-v">Unknown</div>
            <div className="qf-t">how many sites actually buy leak detection. No public data found <Badge status="Unknown" /></div>
          </div>
        </div>
        <div className="qf-why">
          <h3>Why these three states first</h3>
          <ol>
            {FOCUS.map(c => { const q = q3State(c); return (
              <li key={c}><b>{q.name}</b>{c === 'TX' ? `Most projects under construction (${q.under_construction})` : c === 'VA' ? `Largest announced total of the six studied (${money(q.announced_b)})` : 'Home state: shortest sales and service travel'}</li>
            ); })}
          </ol>
          <p className="qf-watch"><b>Watch:</b> Ohio has {q3State('OH').under_construction} projects under construction but has paused new tax exemptions.</p>
        </div>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 7. Edge and evidence gaps */
function Gaps() {
  const gaps: { h: string; t: string; st: string; s: string[] }[] = [
    { h: 'One DMC detection figure', t: 'ThermGAS pages show both 0.5 ppm and 1 ppm.', st: 'Verified', s: ['S01', 'S02'] },
    { h: 'Flammable-area approval', t: 'None found on ThermGAS product pages. Both direct rivals publish one.', st: 'Not found', s: ['S03', 'S04', 'S22', 'S52'] },
    { h: 'A first customer reference', t: 'No public U.S. battery-plant reference found, for any vendor.', st: 'Not found', s: ['S39'] },
    { h: 'Whether these sites buy', t: 'No data on how many sites purchase leak detection.', st: 'Unknown', s: [] },
  ];
  return (
    <Frame id="gaps" foot="Product statements are vendor claims. No side-by-side test exists.">
      <div className="gp-grid">
        <section className="gp-edge">
          <h3>What ThermGAS can claim</h3>
          <ul>
            <li><b>Targets DMC itself</b>, not every solvent in the room <Badge status="Inferred" /> <Src ids={['S02', 'S22']} /></li>
            <li><b>No lamp to replace.</b> ION Science states a lamp life of up to 4 months <Badge status="Verified" /> <Src ids={['S09', 'S22', 'S25']} /></li>
            <li><b>Up to 24 sample points</b> from one analyzer <Badge status="Verified" /> <Src ids={['S04']} /></li>
          </ul>
        </section>
        <section className="gp-gaps">
          <h3>What still needs proof</h3>
          {gaps.map((g, i) => (
            <div key={g.h} className="gp-row sl-in" style={{ ['--d' as any]: `${100 + i * 120}ms` }}>
              <span className="gp-n">{i + 1}</span>
              <div><b>{g.h}</b><p>{g.t}</p></div>
              <span className="gp-meta"><Badge status={g.st} full />{g.s.length > 0 && <Src ids={g.s} />}</span>
            </div>
          ))}
        </section>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 8. Roadmap */
const phases: any[] = analysis.roadmap.phases;
function Roadmap({ step, setStep, print }: SlideProps) {
  const s = print ? phases.length - 1 : step;
  return (
    <Frame id="roadmap" foot={analysis.roadmap.status_note}>
      <div className="rm-grid">
        {phases.map((p, i) => (
          <section key={p.id} data-phase={p.id} className={`rm-col ${i <= s ? 'on' : 'off'} ${i === s ? 'cur' : ''}`} onClick={e => { if (i > s) { e.stopPropagation(); setStep(i); } }}>
            <div className="rm-days">{p.days}</div>
            <h3>{p.name}</h3>
            <div className="rm-more">
              <h4>Deliver</h4>
              <ul>{p.items.slice(0, 3).map((it: any) => <li key={it.deliverable}>{it.deliverable}<em>{it.owner_role}</em></li>)}</ul>
              <h4>Success looks like</h4>
              <p>{p.success.slice(0, 2).join('. ')}.</p>
              <div className="rm-gate"><b>{p.gate.name.replace(/ \(.*\)$/, '')}</b>{p.gate.go}</div>
            </div>
          </section>
        ))}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ 9. Close */
function Qr({ text }: { text: string }) {
  const { n, cells } = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); const cells: [number, number][] = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) cells.push([c, r]);
    return { n, cells };
  }, [text]);
  return (
    <svg className="qr" viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label={`QR code for ${text}`} shapeRendering="crispEdges">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="#0F1E3D" />)}
    </svg>
  );
}
function Close() {
  const d = analysis.roadmap.decision;
  return (
    <Frame id="close" dark foot={`${DISCLAIMER} Recommendations are research-team proposals, not approved company strategy.`}>
      <div className="cl-grid">
        <div className="cl-left">
          <ul className="cl-recap">
            <li><b>Competition.</b> Two direct rivals in battery DMC monitoring. Performance is not ranked.</li>
            <li><b>Market.</b> {FOCUS.map(c => stateByCode[c].name).join(', ')} first for data centers.</li>
            <li><b>Unknown.</b> How many sites actually buy leak detection.</li>
          </ul>
          <div className="cl-ask"><span>Why this step</span>{d.upside}</div>
        </div>
        <div className="cl-qr">
          <Qr text={LIVE_URL} />
          <p>Live dashboard</p>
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
  { l: 'All recommendations', d: 'Strengths, weaknesses and six actions', h: '#/competitive?v=strategy' },
  { l: 'Texas county map', d: 'Where the data center projects are', h: '#/market?v=state&s=TX&layer=dc' },
  { l: 'Data centers, six states', d: 'Projects, value and tax position', h: '#/market?v=dc' },
  { l: 'Pharma plants', d: 'Industry codes and counts by state', h: '#/market?v=pharma' },
  { l: 'Sources and method', d: `${sources.length} sources, exports, data gaps`, h: '#/sources' },
];
function Appendix({ open, print }: SlideProps) {
  return (
    <Frame id="appendix">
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
  opening: Opening, context: Context, landscape: Landscape, map: UsMap, states: States,
  qualify: Qualify, gaps: Gaps, roadmap: Roadmap, close: Close, appendix: Appendix,
};
/** Slide ids in order, with the Q&A appendix last. `STEPS[i]` is the number of extra clicks on slide i. */
export const IDS = [...SLIDES.map(s => s.id), deck.appendix.id];
export const STEPS = [...SLIDES.map(s => s.steps), 0];
