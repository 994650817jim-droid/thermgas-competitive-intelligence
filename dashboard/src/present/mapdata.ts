import { market, marketStates, stateByCode, states } from '../data';

/** Map layers used in the presentation. Every value is read from the research data, never typed in. */
export type Layer = 'dc' | 'pharma' | 'battery' | 'fab';
export const LAYERS: { k: Layer; label: string; unit: string; sources: string[]; note: string }[] = [
  { k: 'dc', label: 'Data centers', unit: 'projects', sources: ['M31'], note: 'Projects in a public tracker, compiled April 2026. Announced, planned and under construction.' },
  { k: 'pharma', label: 'Pharma plants', unit: 'plants', sources: ['M02', 'M03'], note: 'Census County Business Patterns 2023, NAICS 325412 and 325414.' },
  { k: 'battery', label: 'Battery plants', unit: 'plants', sources: ['S130'], note: 'U.S. DOE list of active and planned cell plants. Some are delayed.' },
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
export const topStates = (layer: Layer, n = 5) =>
  states.map(s => ({ code: s.code, name: s.name, v: layerValue(layer, s.code) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, n);

export const RAMP = ['#DCE8FA', '#A9C6F2', '#6F9EE3', '#3A75CF', '#17489A'];
export const shade = (v: number, max: number) => (v <= 0 ? null : RAMP[Math.min(4, Math.floor(Math.sqrt(v / max) * 4.99))]);

/** The three states the research recommends first, in the order they are presented. */
export const FOCUS = ['TX', 'VA', 'GA'] as const;
export const q3State = (code: string) => (market.q3.states as any[]).find(s => s.state === code);

/** Bounding box of an SVG path made of absolute M/L commands, as [x, y, w, h]. */
export function pathBox(d: string): [number, number, number, number] {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); }
  return [x0, y0, x1 - x0, y1 - y0];
}
