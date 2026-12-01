/** Pure presentation logic: no React, no DOM. Everything here is unit-tested. */

export interface Pos { i: number; step: number }
export type View = 'audience' | 'presenter' | 'print' | 'lab';
/** Two scripts for the same slides: the full executive talk and a shorter express run. */
export type Mode = 'exec' | 'express';
export type Action = 'next' | 'prev' | 'nextSlide' | 'prevSlide' | 'first' | 'last' | 'overview' | 'fullscreen' | 'notes' | 'appendix' | 'reset' | 'exit';

/** Design size of every slide. The stage is scaled to fit, so nothing reflows between screens. */
export const STAGE_W = 1600;
export const STAGE_H = 900;
export const BAR_H = 46;

const KEYS: Record<string, Action> = {
  ArrowRight: 'next', PageDown: 'next', ' ': 'next', Spacebar: 'next', Enter: 'next',
  ArrowLeft: 'prev', PageUp: 'prev', Backspace: 'prev',
  ArrowDown: 'nextSlide', ArrowUp: 'prevSlide',
  Home: 'first', End: 'last',
  o: 'overview', O: 'overview', f: 'fullscreen', F: 'fullscreen', n: 'notes', N: 'notes', q: 'appendix', Q: 'appendix', r: 'reset', R: 'reset',
  Escape: 'exit',
};
export const keyToAction = (key: string): Action | null => KEYS[key] ?? null;

export const clampPos = (p: Pos, steps: number[]): Pos => {
  const i = Math.min(steps.length - 1, Math.max(0, Math.trunc(p.i) || 0));
  return { i, step: Math.min(steps[i], Math.max(0, Math.trunc(p.step) || 0)) };
};

/** `steps[i]` is how many extra clicks slide i has. Next walks the steps first, then the slides. */
export function advance(p: Pos, steps: number[], a: Action): Pos {
  const last = steps.length - 1;
  switch (a) {
    case 'next': return p.step < steps[p.i] ? { i: p.i, step: p.step + 1 } : p.i < last ? { i: p.i + 1, step: 0 } : p;
    case 'prev': return p.step > 0 ? { i: p.i, step: p.step - 1 } : p.i > 0 ? { i: p.i - 1, step: steps[p.i - 1] } : p;
    case 'nextSlide': return p.i < last ? { i: p.i + 1, step: 0 } : p;
    case 'prevSlide': return p.i > 0 ? { i: p.i - 1, step: 0 } : p;
    case 'first': return { i: 0, step: 0 };
    case 'last': return { i: last, step: 0 };
    case 'reset': return { i: p.i, step: 0 };
    default: return p;
  }
}

/** #/present?n=3&s=1&view=presenter (n is 1-based, as people say it). */
export function parsePresent(params: URLSearchParams, steps: number[]): { pos: Pos; view: View; mode: Mode } {
  const view: View = params.get('print') ? 'print' : params.get('lab') ? 'lab' : params.get('view') === 'presenter' ? 'presenter' : 'audience';
  const mode: Mode = params.get('m') === 'express' ? 'express' : 'exec';
  return { pos: clampPos({ i: (Number(params.get('n')) || 1) - 1, step: Number(params.get('s')) || 0 }, steps), view, mode };
}
export const presentHash = (p: Pos, view: View = 'audience', mode: Mode = 'exec') =>
  `#/present?n=${p.i + 1}${p.step ? `&s=${p.step}` : ''}${mode === 'express' ? '&m=express' : ''}${view === 'presenter' ? '&view=presenter' : view === 'print' ? '&print=1' : view === 'lab' ? '&lab=1' : ''}`;

/** Pacing against the plan, as in a speaker view: ahead (can slow down), on track, or behind (speed up). */
export const pace = (elapsed: number, planned: number, slack = 10): 'ahead' | 'ok' | 'behind' => (elapsed > planned + slack ? 'behind' : elapsed < planned - 2 * slack ? 'ahead' : 'ok');

/** Largest scale at which the 16:9 stage fits the window above the control bar. */
export const fitScale = (vw: number, vh: number, bar = BAR_H) => Math.max(0.1, Math.min(vw / STAGE_W, (vh - bar) / STAGE_H));

/* ----- Leaving for the dashboard during Q&A, and coming back to the same slide ----- */
const KEY = 'thermgas.present.return';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const saveReturn = (s: Store, p: Pos) => s.setItem(KEY, JSON.stringify(p));
export const clearReturn = (s: Store) => s.removeItem(KEY);
export function readReturn(s: Store): Pos | null {
  try {
    const v = JSON.parse(s.getItem(KEY) ?? 'null');
    return v && Number.isInteger(v.i) && Number.isInteger(v.step) && v.i >= 0 && v.step >= 0 ? { i: v.i, step: v.step } : null;
  } catch { return null; }
}

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
