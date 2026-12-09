import { useId } from 'react';
import { market } from '../data';
import { Src } from '../ui';

interface Claim { text: string; sources: string[] }
interface Point extends Claim { area: string; refrigerant: boolean }
interface Plant { name: string; points: Point[] }

const research = market.ai_growth;
export const tsmcInvestment: Claim = research.tsmc;
export const georgiaAudit: Claim = research.audit;
const plants: Plant[] = research.plants;
const marketNames = ['Data centers', 'Battery plants', 'Semiconductor fabs'];
const drivers = [
  { name: 'Data center training and inference', text: 'Bigger models need bigger data centers.', to: [0, 2] },
  { name: 'Embodied AI', text: 'Robots need chips and batteries.', to: [0, 1, 2] },
  { name: 'Autonomous driving', text: 'Vehicles need chips, batteries and training compute.', to: [0, 1, 2] },
  { name: 'Compute chip demand', text: 'GPUs and memory drive new U.S. fabs.', to: [2] },
];

function Cite({ ids }: { ids: string[] }) {
  return <Src ids={ids} label={ids.join(' · ')} />;
}

function Fact({ fact, lead }: { fact: Claim; lead?: string }) {
  return <p>{lead && fact.text.startsWith(lead) ? <><strong>{lead}</strong>{fact.text.slice(lead.length)}</> : fact.text} <Cite ids={fact.sources} /></p>;
}

function DriverIcon({ index }: { index: number }) {
  const shapes = [
    <><rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="14" width="18" height="8" rx="2"/><path d="M6 7h2m3 0h6M6 18h2m3 0h6"/></>,
    <><rect x="5" y="6" width="14" height="12" rx="3"/><path d="M12 2v4M2 10v5m20-5v5M8 22v-4m8 4v-4m-7-8v2m6-2v2m-5 3h4"/></>,
    <><path d="M2 14l3-1 3-6h8l4 6 2 1v4h-2m-13 0h8M6 13h13"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/></>,
    <><rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M8 1v4m4-4v4m4-4v4M8 19v4m4-4v4m4-4v4M1 8h4m-4 4h4m-4 4h4m14-8h4m-4 4h4m-4 4h4"/></>,
  ];
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{shapes[index]}</svg>;
}

export function Drivers() {
  const marker = useId().replace(/:/g, '');
  return <div className="growth-content">
    <p className="growth-sub">Every AI use case needs chips, power and compute capacity, and each of those becomes a plant that needs gas detection.</p>
    <div className="growth-map">
      <div className="growth-lane"><h3>Where AI is going</h3>
        <div className="growth-driver-list">{drivers.map((d, i) => <article className="growth-driver" key={d.name}>
          <DriverIcon index={i}/><div><h4>{d.name}</h4><p>{d.text}</p>
          <span className="growth-mobile-links">→ {d.to.map(n => marketNames[n]).join(' · ')}</span></div>
        </article>)}</div>
      </div>
      <div className="growth-wires"><svg viewBox="0 0 110 120" preserveAspectRatio="none" role="img" aria-label="Training connects to data centers and fabs. Robots and vehicles connect to all three markets. Chip demand connects to fabs.">
        <defs><marker id={marker} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L8 4L0 8Z" fill="currentColor"/></marker></defs>
        {drivers.flatMap((d, i) => d.to.map((n, j) => {
          const from = 15 + i * 30, to = 20 + n * 40 + (i - 1.5) * 2.1;
          return <path key={i + '-' + j} d={`M0 ${from} C45 ${from} 60 ${to} 106 ${to}`} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" markerEnd={`url(#${marker})`}/>;
        }))}
      </svg></div>
      <div className="growth-lane"><h3>Markets</h3><div className="growth-market-list">
        <article><h4>Data centers</h4><strong className="market-kpi">$96.5B</strong>
          <p>U.S. data center construction, annual rate, Sept 2026, up 90% in a year <Cite ids={research.construction.sources}/></p>
          <p>7,481 MW under construction in CBRE’s 8 primary markets (H1 2026) <Cite ids={research.capacity.sources}/></p>
          <p>NVIDIA GB200 NVL72 rack: about 120 kW vs about 8 kW typical <Cite ids={research.rack.sources}/></p></article>
        <article><h4>Battery plants</h4><strong className="market-kpi">20</strong>
          <p>lithium-ion cell-plant projects across 12 states <Cite ids={research.cells.sources}/></p>
          <p>AI data centers need lithium-ion backup power; robots and EVs need cells.</p></article>
        <article><h4>Semiconductor fabs</h4><strong className="market-kpi">{tsmcInvestment.text}</strong>
          <p>announced TSMC investment in Arizona <Cite ids={tsmcInvestment.sources}/></p>
          <p>{research.epa.text} <Cite ids={research.epa.sources}/></p></article>
      </div></div>
    </div>
    <div className="growth-ribbon capex-banner"><strong>$720B–$740B</strong><span>2026 capital spending guidance from four major cloud companies <Cite ids={research.capex.sources}/></span></div>
  </div>;
}

const plantEquipment = [['chiller','rack','battery','grid'],['tank','fill','battery','chiller'],['chamber','etch','cabinet','chiller']];
function Equipment({ kind }: { kind: string }) {
  switch (kind) {
    case 'chiller': return <><rect x="4" y="15" width="54" height="27" rx="2"/>{[18,44].map(x=><g key={x}><circle cx={x} cy="28" r="9"/><path d={`M${x} 19v18m-8-13 16 9m0-9-16 9`}/></g>)}</>;
    case 'rack': case 'cabinet': return <>{[5,33].map(x=><g key={x}><rect x={x} y="3" width="23" height="40" rx="2"/>{[12,21,30].map(y=><path key={y} d={`M${x+4} ${y}h15`}/>)}</g>)}</>;
    case 'battery': return <>{[5,24,43].map(x=><g key={x}><rect x={x} y="13" width="15" height="30" rx="2"/><path d={`M${x+4} 13V9h7v4m-8 13h9`}/></g>)}</>;
    case 'grid': return <><path d="M10 42L23 5h12l15 37M17 25h26M12 14h35M3 9h54M21 42l18-17-16-11 10-9M38 42L19 26"/><path d="M8 9v8m45-8v8"/></>;
    case 'tank': return <>{[4,34].map(x=><g key={x}><rect x={x} y="10" width="23" height="30" rx="7"/><path d={`M${x+11} 10V4h10m-16 36v4m12-4v4`}/></g>)}</>;
    case 'fill': return <><path d="M4 40h53M9 40V5h43v7H20v28M31 12v10m13-10v10"/><rect x="26" y="28" width="9" height="11"/><rect x="41" y="28" width="9" height="11"/></>;
    default: return <><rect x="4" y="22" width="52" height="20" rx="2"/><path d="M12 22V12l8-6h21l8 6v10M12 30h37"/>{kind==='etch'?<path d="M24 8l6 5-5 4h10"/>:<path d="M22 3v7m9-7v7m9-7v7"/>}</>;
  }
}

function Cutaway({ plant, index }: { plant: Plant; index: number }) {
  const roof = ['M5 41V27H78V19H193V27H331V41','M5 41V25L83 9V25L161 9V25L239 9V25H331V41','M5 41V22H70V13H266V22H331V41'][index];
  return <svg className="plant-cutaway" viewBox="0 0 336 112" role="img" aria-label={plant.name + ' cutaway. Numbered bays correspond to the legend below.'}>
    <path d={roof} fill="var(--acc-soft)" stroke="var(--acc)" strokeWidth="1.5"/><rect x="5" y="40" width="326" height="63" fill="var(--bg)" stroke="var(--acc)"/>
    {plant.points.map((p,i)=><g key={p.area} transform={`translate(${8+i*81},41)`}>
      {i>0 && <path d="M-3 0v61" stroke="var(--line)" strokeWidth="2"/>}<g transform="translate(10,12)" fill="none" stroke="var(--mut)" strokeWidth="1.8"><Equipment kind={plantEquipment[index][i]}/></g>
      <circle cx="12" cy="6" r="10" fill={p.refrigerant?'var(--acc)':'var(--hi)'}/><text x="12" y="10" textAnchor="middle" fill="var(--bg)" fontSize="13" fontWeight="700">{i+1}</text>
    </g>)}<path d="M0 104h336" stroke="var(--acc)" strokeWidth="2"/>
  </svg>;
}

export function Detection({ detail = false }: { detail?: boolean }) {
  return <div className="growth-content"><p className="growth-sub">All three plants share one entry point, the chiller plant. Each also has distinct gas-monitoring needs.</p>
    <div className="plant-grid">{plants.map((plant,index)=><article className="plant-card" key={plant.name}><h3>{plant.name}</h3><Cutaway plant={plant} index={index}/>
      <ol>{plant.points.map((p,i)=><li key={p.area}><span className={'plant-pin '+(p.refrigerant?'cool':'process')}>{i+1}</span><div><h4>{p.area}</h4>{detail && <Fact fact={p}/>}</div></li>)}</ol>
    </article>)}</div>
    <div className="plant-key"><span><i className="cool"/> Refrigerant</span><span><i className="process"/> Industry-specific gas</span><span>Illustrative monitoring locations · ≈ Inferred</span></div>
    <div className="growth-ribbon"><p>{research.chillers.text} <Cite ids={research.chillers.sources}/> {research.detectors.text} <Cite ids={research.detectors.sources}/></p></div></div>;
}

const positions = [
  {market:'Data centers',gas:'A2L refrigerants',method:'MSA Chillgard 5000 (same photoacoustic technology, BACnet and Modbus built in), plus sensors built into cooling units.',ids:['S246','S249','S247'],weak:'No technology gap with MSA.',basis:'Same sensing principle. Building integration is a separate requirement.',opening:'Coverage per analyzer, local service in Atlanta, and room-level monitoring that unit sensors miss. To fix: building-system integration parity.'},
  {market:'Battery plants',gas:'DMC',method:'ION Science supplies PID detectors. Riken Keiki monitors electrolyte filling with hot-wire and infrared sensors.',ids:['S22','S52'],weak:research.comparison.text,basis:'',opening:'A DMC-specific, lamp-free monitor. No named U.S. battery-plant installation found in the sources reviewed. To fix: one published DMC spec and a hazardous-area answer.'},
  {market:'Semiconductor fabs',gas:'NF3, C4F6',method:'Pyrolyzer plus electrochemical cell (Honeywell Midas, Riken GD-70D).',ids:['S244','S245'],weak:'False alarms from cleaning solvents, sensor wear after large releases, humidity drift.',basis:'Vendor-reported limitations.',opening:'NF3 and fluorocarbon specialist without a pyrolyzer, timed to the 2026 to 2030 tool move-in window. To fix: interference test data and one fab reference.'},
];

function PriorityChart() {
  return <figure className="priority-chart"><div className="chart-y">Market momentum ↑</div><div className="chart-body"><small>Very high</small>
    <div className="chart-plot">{marketNames.map((name,i)=><div key={name} className={'chart-point point-'+i}><i/><span>{name}<b>Priority {i+1}</b></span></div>)}</div>
    <small>Moderate</small><div className="chart-axis"><span>Low</span><b>Ease of entry →</b><span>High</span></div></div>
    <figcaption>Placement is the research team’s qualitative judgment (Inferred).</figcaption></figure>;
}

export function Opportunity() {
  return <div className="growth-content"><p className="growth-sub">In each market, the signature gas is measured today with a method that has a known weakness.</p>
    <div className="opportunity-grid"><div className="opportunity-rows"><div className="opportunity-head"><span>Market / Signature gas</span><span>How it is measured today</span><span>Weakness</span><span>Opening <small>≈ Inferred</small></span></div>
      {positions.map((row,i)=><article key={row.market}><h3>{row.market}<em>{row.gas}</em></h3><div data-label="How it is measured today">{row.method} <Cite ids={row.ids}/></div>
        <div data-label="Weakness">{row.weak} {row.basis && <small>{row.basis}</small>}{i===1 && <Cite ids={research.comparison.sources}/>} {i===2 && <Cite ids={['M18','S244']}/>}</div>
        <div data-label="Opening · Inferred">{row.opening} {i===1 && <Cite ids={['S22','S52']}/>} {i===2 && <Cite ids={research.window.sources}/>}</div></article>)}</div>
      <aside><PriorityChart/><div className="dmc-bridge"><h3>The DMC bridge</h3><p>The same DMC capability serves battery plants and AI data center UPS rooms. One capability, two markets.</p></div></aside>
    </div>
    <div className="growth-ribbon priority-strip"><b>1 Data centers:</b> home market, Atlanta is North America’s top construction market <Cite ids={['M46']}/> → <b>2 Battery plants:</b> strongest technical edge, fix the spec first → <b>3 Semiconductor fabs:</b> long-term specialist niche</div></div>;
}

export const recommendations = [
  { market: 'Data centers', method: 'MSA Chillgard 5000; sensors built into cooling units', action: 'Lead with chiller-plant monitoring in Atlanta; add BACnet and Modbus to match MSA.', closing: 'lead with chiller-plant monitoring in Atlanta.' },
  { market: 'Battery plants', method: 'PID (ION Science); hot-wire and infrared (Riken Keiki)', action: 'Publish one DMC spec and a hazardous-area position, then pilot at one plant to win the first U.S. reference.', closing: 'publish one DMC spec and win the first U.S. reference.' },
  { market: 'Semiconductor fabs', method: 'Pyrolyzer plus electrochemical cell (Honeywell, Riken)', action: 'Publish interference test data and pilot NF3 monitoring at one mid-size fab.', closing: 'pilot NF3 monitoring at one mid-size fab.' },
];

export function OpportunitySummary() {
  return <div className="growth-content">
    <p className="growth-sub">In each market, the signature gas is measured today with a method that has a known weakness.</p>
    <div className="opportunity-summary">
      <div className="opportunity-priority"><PriorityChart/>
        <ol className="priority-list">
          <li><b>Data centers</b>Home market. Atlanta leads CBRE’s eight primary markets by MW under construction. <Cite ids={['M46']}/></li>
          <li><b>Battery plants</b>Strongest technical edge. Fix the spec first.</li>
          <li><b>Semiconductor fabs</b>Long-term specialist niche.</li>
        </ol>
      </div>
      <table className="market-actions"><thead><tr><th>Market</th><th>Measured today</th><th>Recommendation</th></tr></thead>
        <tbody>{recommendations.map((row, i) => <tr key={row.market}>
          <th scope="row">{row.market}<em>{positions[i].gas}</em></th>
          <td>{row.method} <Cite ids={positions[i].ids}/></td><td>{row.action}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>;
}
