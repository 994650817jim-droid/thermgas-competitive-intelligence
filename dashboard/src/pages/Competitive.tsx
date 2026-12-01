import { useState } from 'react';
import { analysis, competitors, products, watchouts } from '../data';
import { AlertList, sortAlerts } from '../alerts';
import { Card, Src, Badge, PageHead } from '../ui';
import CompetitorMap from '../CompetitorMap';
import ThreatMatrix from '../ThreatMatrix';
import Competitors from './Competitors';
import Battlecard from './Battlecard';
import Strategy from './Strategy';
import { competitiveView } from '../route';
import { RIVALS, RIVAL_ROWS, ACTIONS, rivalThreat, type Cell } from '../rivals';

type View = 'who' | 'map' | 'compare' | 'list' | 'strategy';
const VIEWS: { k: View; l: string; d: string }[] = [
  { k: 'who', l: 'Who competes', d: 'The short answer' },
  { k: 'map', l: 'Where they are', d: 'Offices and dealers by state' },
  { k: 'compare', l: 'Compare products', d: 'ThermGAS side by side' },
  { k: 'list', l: 'All companies', d: 'Profiles and sources' },
  { k: 'strategy', l: 'What to do', d: 'Strengths, weaknesses, actions' },
];

function Say({ c }: { c: Cell }) {
  return <>{c.t}<span className="ls-src">{c.st && <Badge status={c.st} />}{c.s.length > 0 && <Src ids={c.s} />}</span></>;
}

function Who() {
  const [more, setMore] = useState(false);
  const us = RIVALS[0];
  const them = RIVALS.filter(r => r.product);
  const comp = competitors.filter(c => c.id !== 'thermgas');
  const f = analysis.headline_findings.slice(0, 3);
  return (
    <div className="stack">
      <div className="rv-grid">
        {them.map(c => {
          const lvl = rivalThreat(c.product);
          return (
            <article key={c.id} className="rv-card">
              <div className="rv-top"><h3>{c.name}</h3>{lvl && <span className={`threat threat-${lvl}`}>{lvl} threat</span>}</div>
              <p className="rv-is">{c.short.is}</p>
              <p className="rv-line rv-plus"><i aria-hidden>+</i><span><b>Strong:</b> {c.short.plus}</span></p>
              <p className="rv-line rv-minus"><i aria-hidden>–</i><span><b>Weak:</b> {c.short.minus}</span></p>
              {c.short.win && <p className="rv-line rv-win"><i aria-hidden>→</i><span><b>Where ThermGAS can win:</b> {c.short.win}</span></p>}
              <div className="rv-foot"><a href={`#/competitive?v=compare&p=${c.product}`}>Compare with ThermGAS →</a><Src ids={c.short.s} /></div>
            </article>
          );
        })}
      </div>

      <section className="rv-us" aria-label="ThermGAS position">
        <div className="rv-us-col">
          <div className="rv-us-h">ThermGAS</div>
          <p className="rv-line rv-plus"><i aria-hidden>+</i><span><b>Our edge:</b> {us.short.plus}</span></p>
          <p className="rv-line rv-minus"><i aria-hidden>–</i><span><b>Our gap:</b> {us.short.minus}</span></p>
          <Src ids={us.short.s} />
        </div>
        <div className="rv-us-col">
          <div className="rv-us-h">Do first <span>research-team proposal</span></div>
          <ol className="rv-do">{ACTIONS.map(a => <li key={a.id}>{a.title}</li>)}</ol>
        </div>
      </section>

      <div className="toolbar" style={{ marginBottom: 0 }}>
        <button className="btn" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Hide details' : 'Show details and sources'}</button>
        <a className="btn" href="#/competitive?v=map">See where rivals are on the map →</a>
        <span className="small muted">{comp.length} competitors, {products.length} products researched</span>
      </div>

      {more && (<>
        <section className="card ls-glance" aria-label="Rivals in detail">
          <header className="card-head"><div><h3>Side by side</h3><p className="card-sub">Each statement opens its sources.</p></div></header>
          <div className="table-wrap ls-wrap">
            <table className="t ls-table">
              <thead>
                <tr>
                  <th scope="col" />
                  {RIVALS.map(c => (
                    <th key={c.id} scope="col" className={c.id === 'thermgas' ? 'ls-us' : ''}>
                      <span className="ls-name">{c.name}</span>
                      <span className="ls-tag">{c.tag}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {RIVAL_ROWS.map(r => (
                  <tr key={r.k}>
                    <th scope="row">{r.label}</th>
                    {RIVALS.map(c => <td key={c.id} className={c.id === 'thermgas' ? 'ls-us' : ''}><Say c={c[r.k]} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="grid g2 ls-pair">
          <Card title="Who is the biggest threat?" sub="Top right is the most dangerous. Click a name for detail.">
            <ThreatMatrix compact plain />
          </Card>
          <Card title="Why these three moves" sub="Research-team proposal, not approved ThermGAS strategy">
            <ol className="ls-actions">
              {ACTIONS.map(a => <li key={a.id}><b>{a.title}</b><span>{a.why} <Src ids={a.sources} /></span></li>)}
            </ol>
            <a className="btn" href="#/competitive?v=strategy">All recommendations</a>
          </Card>
        </div>

        <div className="grid g2">
          <Card title="Be careful" sub="Conflicts and openings found in the evidence">
            <AlertList items={sortAlerts(watchouts.filter(w => w.market === 'competitive'))} showScope={false} />
          </Card>
          <Card title="Why this matters">
            {f.map((x: any) => (
              <div key={x.id} className="finding">
                <h4>{x.title}</h4>
                <p className="so">→ {x.so_what}</p>
                <div className="meta"><Badge status={x.status} /><Src ids={x.sources} /></div>
              </div>
            ))}
          </Card>
        </div>
        <p className="small muted">Threat levels follow written rules. No market shares are used, because none are public.</p>
      </>)}
    </div>
  );
}

export default function Competitive({ params }: { params: URLSearchParams }) {
  const { view, unknown } = competitiveView(params.get('v'));
  return (
    <div className="stack">
      <PageHead kicker="1 · Competitive" title="Two companies compete head-on. A third competes for the same budget."
        lead="Two sell the same kind of monitor as ThermGAS. Honeywell sells a fire-warning system the same buyer may choose instead." />
      <div className="subnav" role="tablist" aria-label="Competitive views">
        {VIEWS.map(x => (
          <a key={x.k} role="tab" aria-selected={view === x.k} href={`#/competitive?v=${x.k}`} className={view === x.k ? 'on' : ''}>
            <b>{x.l}</b><span>{x.d}</span>
          </a>
        ))}
      </div>
      {unknown && <div className="callout warn small" role="status">There is no view called “{unknown}”. Showing <b>Who competes</b> instead.</div>}
      {view === 'who' && <Who />}
      {view === 'map' && <CompetitorMap />}
      <div className="subpage">
        {view === 'compare' && <Battlecard params={params} />}
        {view === 'list' && <Competitors params={params} />}
        {view === 'strategy' && <Strategy />}
      </div>
    </div>
  );
}
