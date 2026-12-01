import { analysis } from './data';
import { threatLevel } from './model';

/** One plain-language statement with the sources behind it. */
export type Cell = { t: string; s: string[]; st?: string };
/** `short` is the one-screen version: what it is, one strength, one weakness, with the sources behind all three. */
export interface Rival { id: string; name: string; tag: string; product?: string; short: { is: string; plus: string; minus: string; win?: string; s: string[] }; who: Cell; size: Cell; how: Cell; strong: Cell; weak: Cell }

/**
 * Plain-language summary for executives, shared by the Competitive page and the presentation.
 * Every cell restates a claim already held in competitors.json or the analysis.json battlecards,
 * in everyday words, and keeps the same sources.
 */
export const RIVALS: Rival[] = [
  {
    id: 'thermgas', name: 'ThermGAS', tag: 'Us',
    short: { is: 'U.S. maker of gas-leak monitors.', plus: 'Measures DMC itself, with no lamp to replace.', minus: 'We found no published flammable-area rating, price or U.S. battery customer.', s: ['S02', 'S09', 'S03', 'S04'] },
    who: { t: 'U.S. maker of gas-leak monitors, based in Roswell, Georgia.', s: ['S06'] },
    size: { t: 'Private company, in business since the late 1980s. It publishes no staff or sales figures, so its size is unknown.', s: ['S217'], st: 'Unknown' },
    how: { t: 'Measures DMC, the battery solvent, specifically. One unit can watch up to 24 spots.', s: ['S02', 'S04'] },
    strong: { t: 'Reads the one vapor that matters, and has no lamp or sensor to keep replacing.', s: ['S02', 'S09'] },
    weak: { t: 'We found no published safety rating for rooms with flammable vapor, no public price, and no named U.S. battery customer.', s: ['S03', 'S04'] },
  },
  {
    id: 'ionscience', name: 'ION Science', tag: 'Direct rival', product: 'falco117',
    short: { is: 'British maker of a low-cost vapor sensor.', plus: 'Cheap (about $3,500) and safety-approved.', minus: 'Its sensor type responds to many solvents, not DMC alone. Lamp life is up to 4 months.', win: 'A DMC-specific reading where several solvents are used. Needs a test to prove.', s: ['S22', 'S24', 'S25', 'S02'] },
    who: { t: 'British sensor maker with a U.S. office in Texas and distributors in 10 states.', s: ['S23'] },
    size: { t: 'Private British company, owned by Hive Technologies Group. Staff and sales figures not confirmed.', s: ['S214'], st: 'Unknown' },
    how: { t: 'Reacts to many solvent vapors at once. It cannot tell DMC apart from alcohol cleaners.', s: ['S22'], st: 'Inferred' },
    strong: { t: 'Low price (about $3,500 a unit) and approved for rooms with flammable vapor.', s: ['S24', 'S22'] },
    weak: { t: 'Its lamp lasts about 4 months, and each unit watches only one spot.', s: ['S22', 'S25'] },
  },
  {
    id: 'riken', name: 'Riken Keiki', tag: 'Direct rival', product: 'riken_fill',
    short: { is: 'Japanese gas-detection company, sold in the U.S. as RKI.', plus: 'The most battery-plant experience.', minus: 'We found no published DMC detection limit.', win: 'Publish a tested DMC number. We found none from Riken.', s: ['S51', 'S52', 'S02'] },
    who: { t: 'Japanese gas-detection company. It sells in the U.S. through RKI Instruments in California.', s: ['S51'] },
    size: { t: 'Mid-sized and listed in Tokyo: about ¥55 billion in yearly sales and 1,465 staff.', s: ['S213'] },
    how: { t: 'General flammable-gas sensors placed around the electrolyte filling area.', s: ['S52'] },
    strong: { t: 'The most battery experience: it says over 10,000 of its detectors run in battery plants worldwide.', s: ['S52'] },
    weak: { t: 'Publishes no DMC-specific detection limit. It will customise for a customer, so do not assume it cannot.', s: ['S52'], st: 'Inferred' },
  },
  {
    id: 'honeywell', name: 'Honeywell', tag: 'Same budget, different job', product: 'liontamer',
    short: { is: 'Industrial giant selling a battery fire-warning system.', plus: 'Strong brand and fire-safety sales channel.', minus: 'Sounds an alarm. Does not measure the vapor.', win: 'Sell alongside it: their alarm, our measurement.', s: ['S37', 'S38'] },
    who: { t: 'Large U.S. industrial group. It sells through fire-safety channels.', s: ['S38'] },
    size: { t: 'Very large: about $37 billion in sales and 101,000 staff in 2025, before it spun off its aerospace arm in June 2026.', s: ['S215', 'S216'] },
    how: { t: 'A fire early-warning sensor. It signals when a battery cell starts leaking gas; it does not measure how much DMC is in the air.', s: ['S37'] },
    strong: { t: 'Brand, fire-safety approvals, and it is sold as part of the plant\'s fire system.', s: ['S37', 'S34', 'S38'] },
    weak: { t: 'Gives an alarm, not a reading, so it cannot track leaks or worker exposure.', s: ['S37'] },
  },
];

export const RIVAL_ROWS: { k: 'who' | 'size' | 'how' | 'strong' | 'weak'; label: string }[] = [
  { k: 'who', label: 'Who they are' },
  { k: 'size', label: 'Company size' },
  { k: 'how', label: 'How the product works' },
  { k: 'strong', label: 'Biggest strength' },
  { k: 'weak', label: 'Biggest weakness' },
];

/** Three recommendations from analysis.json, said plainly. Sources stay with the recommendation. */
const PLAIN: Record<string, [string, string]> = {
  R1: ['Publish one tested DMC detection number', 'Neither direct rival publishes one. A tested number gives buyers something they can check.'],
  R3: ['Settle the safety-rating question', 'Both direct rivals show safety approvals for flammable-vapor rooms. ThermGAS needs a clear written answer.'],
  R5: ['Win a first U.S. pilot customer', 'No vendor has a public U.S. battery-plant customer. The first documented pilot becomes the proof for every later sale.'],
};
export const ACTIONS: { id: string; title: string; why: string; sources: string[] }[] = Object.entries(PLAIN).map(([id, [title, why]]) => ({
  id, title, why, sources: analysis.recommendations.find((r: any) => r.id === id)?.evidence ?? [],
}));

export const rivalThreat = (product?: string): string | null => {
  const t = analysis.threats.find((x: any) => x.product === product);
  return t ? threatLevel(t.task_overlap, t.battery_gtm) : null;
};
