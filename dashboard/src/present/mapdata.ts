import { analysis, market, marketStates, stateByCode, states } from '../data';
import usmap from '../data/usmap.json';

/** Map layers used in the presentation. Every value is read from the research data, never typed in. */
export type Layer = 'dc' | 'pharma' | 'battery' | 'fab';
export const LAYERS: { k: Layer; label: string; unit: string; sources: string[]; note: string }[] = [
  { k: 'dc', label: 'Data centers', unit: 'projects', sources: ['M31'], note: 'Every project in a public tracker (April 2026): announced, planned or under construction. A wider count than the 178 projects that started construction in Jan to Sep 2026.' },
  { k: 'pharma', label: 'Pharma plants', unit: 'plants', sources: ['M02', 'M03'], note: `Census County Business Patterns 2023, two industry codes. States add to ${market.q1.adopted_summary.states_sum.toLocaleString('en-US')} of the ${market.q1.adopted_summary.est.toLocaleString('en-US')} national total: some state cells are not published.` },
  { k: 'battery', label: 'Battery plants', unit: 'plants', sources: ['S130'], note: 'U.S. DOE list of active and planned cell plants. Some are delayed or idle.' },
  { k: 'fab', label: 'Chip fabs', unit: 'projects', sources: ['M14'], note: 'Named CHIPS Act mega-projects tracked in this research.' },
];

const ms = marketStates.states as Record<string, any>;
const semiRows: any[] = market.q2.markets[0].rows;
const semiIn = (code: string) => semiRows.filter(r => String(r.state).split('/').map((x: string) => x.trim()).includes(code)).length;

export function layerValue(layer: Layer, code: string): number {
  if (layer === 'dc') return ms[code]?.data_centers?.projects ?? 0;
  if (layer === 'pharma') return ms[code]?.pharma?.est ?? 0;
  if (layer === 'battery') return stateByCode[code]?.battery_cell_plants ?? 0;
  return semiIn(code);
}
export const layerMax = (layer: Layer) => Math.max(1, ...states.map(s => layerValue(layer, s.code)));
export const layerTotal = (layer: Layer) => states.reduce((a, s) => a + layerValue(layer, s.code), 0);
export const topStates = (layer: Layer, n = 5) =>
  states.map(s => ({ code: s.code, name: s.name, v: layerValue(layer, s.code) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n);

/** Five-step shade, 0 (lightest) to 4, or -1 for "no data". Square-root scale so small states stay visible. */
export const RAMP = ['#DCE8FA', '#A9C6F2', '#6F9EE3', '#3A75CF', '#17489A'];
export const rampIndex = (v: number, max: number) => (v <= 0 ? -1 : Math.min(4, Math.floor(Math.sqrt(v / max) * 4.99)));
export const shade = (v: number, max: number) => { const i = rampIndex(v, max); return i < 0 ? null : RAMP[i]; };

/** Pharma: the five states with the most plants, and the national size mix (Census CBP 2023, codes 325412 + 325414). */
export const PHARMA_TOP: { code: string; n: number }[] = (market.q1.adopted_summary.top_states as any[]).slice(0, 5).map(t => ({ code: t.state, n: t.est }));
const SIZE_ORDER = ['<5', '5-9', '10-19', '20-49', '50-99', '100-249', '250-499', '500-999', '1000+'];
export const PHARMA_SIZES: { label: string; n: number; big: boolean }[] = SIZE_ORDER.map(k => ({
  label: k === '<5' ? 'Under 5' : k === '1000+' ? '1,000 or more' : k.replace('-', ' to '), n: (market.q1.adopted_summary.size as Record<string, number>)[k], big: !['<5', '5-9', '10-19', '20-49'].includes(k),
}));

/** Data center outreach: the three states the research recommends first, in presentation order. */
export const FOCUS = ['TX', 'VA', 'GA'] as const;
export const q3State = (code: string) => (market.q3.states as any[]).find(s => s.state === code);
/** Battery DMC pilot candidates, from the competitive analysis (a different job from data centers). */
export const PILOT: { code: string; why: string; evidence: string[] }[] = (analysis.priority_states as any[]).map(p => ({ code: p.code, why: String(p.why).split(/;| - | \(/)[0].trim(), evidence: p.evidence }));

/** Bounding box of an SVG path made of absolute M/L commands, as [x, y, w, h]. */
export function pathBox(d: string): [number, number, number, number] {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  return [x0, y0, x1 - x0, y1 - y0];
}

/** Transform that centres one state in the map frame and enlarges it (used for the state close-ups). */
export function zoomTo(code: string | null, fill = 0.56): { k: number; x: number; y: number } {
  const st = code ? usmap.states.find(s => s.code === code) : null;
  if (!st) return { k: 1, x: 0, y: 0 };
  const [x, y, w, h] = pathBox(st.d);
  const k = Math.max(1, Math.min(4.5, Math.min((usmap.width * fill) / w, (usmap.height * fill) / h)));
  return { k, x: usmap.width / 2 - k * (x + w / 2), y: usmap.height / 2 - k * (y + h / 2) };
}
