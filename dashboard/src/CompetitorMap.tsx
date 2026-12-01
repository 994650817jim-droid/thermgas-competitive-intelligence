import { useMemo, useState } from 'react';
import usmap from './data/usmap.json';
import { evidence, stateByCode, shortName, type Evidence } from './data';
import { Card, Src, Badge } from './ui';

const RAMP = ['#A9C6F2', '#6F9EE3', '#3A75CF', '#17489A'];
const KIND: Record<string, string> = { hq: 'Head office', office: 'Office', distributor: 'Dealer', service: 'Service center' };
const LOCAL = Object.keys(KIND);
/** Every public trace of a competitor in a state: head office, office, dealer or service center. */
const rows: Evidence[] = evidence.filter(e => e.company !== 'thermgas' && LOCAL.includes(e.metric) && e.status !== 'Unknown');
const companies = [...new Set(rows.map(e => e.company))].sort((a, b) => rows.filter(e => e.company === b).length - rows.filter(e => e.company === a).length);
const HOME = Object.values(stateByCode).find(s => s.thermgas_hq)?.code;

/** U.S. map of where competitors have people on the ground, in the same style as the Market map. */
export default function CompetitorMap({ compact = false }: { compact?: boolean }) {
  const [who, setWho] = useState<string>('all');
  const [sel, setSel] = useState<string | null>(null);
  const [plants, setPlants] = useState(true);
  const [hover, setHover] = useState<{ code: string; x: number; y: number } | null>(null);
  const shown = useMemo(() => rows.filter(e => who === 'all' || e.company === who), [who]);
  const inState = (code: string) => shown.filter(e => e.state === code);
  const names = (code: string) => [...new Set(inState(code).map(e => shortName(e.company)))];
  const fill = (code: string) => { const n = names(code).length; return n ? RAMP[Math.min(RAMP.length - 1, who === 'all' ? n - 1 : 2)] : null; };
  const list = sel ? inState(sel) : [];
  const perCompany = (who === 'all' ? companies : [who]).map(c => ({ c, st: [...new Set(rows.filter(e => e.company === c).map(e => e.state))] }));

  const mapEl = () => (
          <div className="map-wrap" onMouseLeave={() => setHover(null)}>
            <svg className="map-svg" viewBox={`0 0 ${usmap.width} ${usmap.height}`} role="img" aria-label="U.S. map of competitor offices and dealers">
              <defs>
                <pattern id="hatch-c" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="6" height="6" fill="#F4F6F9" /><line x1="0" y1="0" x2="0" y2="6" stroke="#DADFE7" strokeWidth="2" />
                </pattern>
              </defs>
              {usmap.states.map(s => (
                <path key={s.code} d={s.d} className={`st ${sel === s.code ? 'cm-sel' : ''}`} fill={fill(s.code) ?? 'url(#hatch-c)'}
                  onMouseMove={e => { const r = (e.currentTarget.ownerSVGElement!.parentElement as HTMLElement).getBoundingClientRect(); setHover({ code: s.code, x: e.clientX - r.left, y: e.clientY - r.top }); }}
                  onClick={() => setSel(sel === s.code ? null : s.code)} tabIndex={0} onKeyDown={e => e.key === 'Enter' && setSel(s.code)} aria-label={`${stateByCode[s.code].name}: ${names(s.code).join(', ') || 'no public evidence'}`} />
              ))}
              {usmap.states.filter(s => s.area > 900).map(s => {
                const f = fill(s.code);
                return <text key={s.code} x={s.cx} y={s.cy} textAnchor="middle" dominantBaseline="middle" className={f && f !== RAMP[0] ? 'inv' : ''}>{s.code}</text>;
              })}
              {plants && usmap.states.map(s => {
                const n = stateByCode[s.code].battery_cell_plants;
                return n ? (
                  <g key={'p' + s.code} className="cm-plant" transform={`translate(${s.cx + 15},${s.cy - 11})`}>
                    <circle r="9" /><text textAnchor="middle" dominantBaseline="central">{n}</text>
                  </g>
                ) : null;
              })}
              {HOME && usmap.states.filter(s => s.code === HOME).map(s => (
                <text key="home" x={s.cx - 16} y={s.cy - 10} className="cm-home" textAnchor="middle" dominantBaseline="central">★</text>
              ))}
            </svg>
            {hover && (
              <div className="tooltip" style={{ left: Math.min(hover.x + 14, 640), top: hover.y + 14 }}>
                <b>{stateByCode[hover.code].name}</b>
                <div>{names(hover.code).join(', ') || <span className="nodata">No public evidence found</span>}</div>
                {plants && stateByCode[hover.code].battery_cell_plants > 0 && <div className="small">{stateByCode[hover.code].battery_cell_plants} battery plant(s)</div>}
                <div className="muted small">Click for detail</div>
              </div>
            )}
            <div className="map-legend">
              <span><span className="sw" style={{ background: 'repeating-linear-gradient(45deg,#F4F6F9 0 3px,#DADFE7 3px 5px)' }} />No public evidence</span>
              {who === 'all'
                ? [1, 2, 3].map(n => <span key={n}><span className="sw" style={{ background: RAMP[n - 1] }} />{n === 3 ? '3+' : n} rival{n > 1 ? 's' : ''}</span>)
                : <span><span className="sw" style={{ background: RAMP[2] }} />{shortName(who)} present</span>}
              {plants && <span><span className="sw cm-plant-sw" />Battery plants (number)</span>}
              <span><span className="cm-home-sw">★</span>ThermGAS home</span>
            </div>
          </div>
  );
  if (compact) return <div className="cm-compact">{mapEl()}</div>;
  return (
    <div className="stack">
      <div className="layer-bar" role="group" aria-label="Competitor">
        <button className={who === 'all' ? 'on' : ''} onClick={() => setWho('all')}>All rivals</button>
        {companies.map(c => <button key={c} className={who === c ? 'on' : ''} onClick={() => setWho(c)}>{shortName(c)}</button>)}
        <button className={`fchip ${plants ? 'on' : ''}`} onClick={() => setPlants(!plants)} aria-pressed={plants}>Battery plants {plants ? 'on' : 'off'}</button>
      </div>
      <div className="grid g-main">
        <Card>
          {mapEl()}
        </Card>

        {sel ? (
          <Card title={stateByCode[sel].name} sub={list.length ? 'Rivals with people or dealers here' : undefined} right={<button className="btn" onClick={() => setSel(null)}>Back</button>}>
            {list.length === 0 ? <p className="nodata">No public evidence of a rival office or dealer. That does not mean no competition.</p> : (
              <ul className="cm-list">
                {list.map((e, i) => (
                  <li key={i}>
                    <b>{shortName(e.company)}</b> <span className="cm-kind">{KIND[e.metric]}</span>
                    <div className="cm-val">{e.value}</div>
                    <div className="cm-meta">{e.status !== 'Verified' && <Badge status={e.status} />}<Src ids={[e.source]} /></div>
                  </li>
                ))}
              </ul>
            )}
            {stateByCode[sel].battery_cell_plants > 0 && <p className="small" style={{ marginBottom: 0 }}><b>{stateByCode[sel].battery_cell_plants} battery plant(s)</b> in this state. <a href={`#/market?v=state&s=${sel}&layer=plants`}>See them →</a></p>}
          </Card>
        ) : (
          <Card title="Where each rival is" sub="Click a state on the map for names and sources.">
            <ul className="cm-list">
              {perCompany.map(({ c, st }) => (
                <li key={c}>
                  <b>{shortName(c)}</b> <span className="cm-kind">{st.length} state{st.length > 1 ? 's' : ''}</span>
                  <div className="cm-val">{st.map(code => <button key={code} className="cm-st" onClick={() => setSel(code)}>{code}</button>)}</div>
                </li>
              ))}
            </ul>
            <div className="callout" style={{ marginTop: 12 }}><b>Read this carefully:</b> a blank state means we found no public evidence, not that no rival sells there.</div>
          </Card>
        )}
      </div>
    </div>
  );
}
