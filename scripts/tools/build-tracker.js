// Reconcile county, state and presentation totals from the same project records.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', 'data');
const read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
const tracker = read('data_center_tracker.json');
const byState = new Map(), byCounty = new Map();
function accumulate(map, key, dollars, building) {
  const t = map.get(key) || { n: 0, amount: 0, uc: 0, activeAmount: 0 };
  t.n++; t.amount += dollars;
  if (building) { t.uc++; t.activeAmount += dollars; }
  map.set(key, t);
}
for (const r of tracker.rows) {
  if (r.status === 'Withdrawn') continue;
  if (!r.fips || !r.state || !(r.amount_m === null || Number.isFinite(r.amount_m))) throw new Error('Incomplete tracker record: ' + r.project);
  // Keep currency in whole dollars throughout addition. An undisclosed project
  // still counts as a record and contributes no disclosed investment.
  const dollars = Math.round((r.amount_m ?? 0) * 1e6);
  accumulate(byState, r.state, dollars, r.status === 'Under construction');
  accumulate(byCounty, r.fips, dollars, r.status === 'Under construction');
}
const stateFile = read('market_states.json'), geo = read('market_geo.json'), market = read('market_sizing.json');
const figures = t => ({ projects:t.n, announced_b:t.amount/1e9, under_construction:t.uc, uc_b:t.activeAmount/1e9 });
for (const [code, t] of byState) Object.assign(stateFile.states[code].data_centers, figures(t));
for (const s of market.q3.states) Object.assign(s, figures(byState.get(s.state)));
const seen = new Set();
for (const counties of Object.values(geo.data_centers)) for (const [fips,c] of Object.entries(counties)) {
  const t=byCounty.get(fips);
  if (!t) throw new Error('County missing from tracker: '+fips);
  Object.assign(c,{n:t.n,b:t.amount/1e9,uc:t.uc,ucb:t.activeAmount/1e9});
  seen.add(fips);
}
if (byCounty.size !== seen.size) throw new Error('Tracker contains unmapped county IDs');
for (const [name, obj, indent] of [['market_states.json',stateFile,2],['market_geo.json',geo,0],['market_sizing.json',market,2]]) {
  fs.writeFileSync(path.join(dir,name), JSON.stringify(obj,null,indent));
}
