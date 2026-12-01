/** Hash routing, kept free of the DOM so it can be tested: #/page?key=value */

export const PAGE_PATHS = ['home', 'competitive', 'market', 'sources', 'present'] as const;
export type PagePath = typeof PAGE_PATHS[number];

/** Old page names keep working: they map to a page plus a sub-view. */
const ALIAS: Record<string, { path: PagePath; v?: string }> = {
  overview: { path: 'home' },
  competitors: { path: 'competitive', v: 'list' },
  battlecard: { path: 'competitive', v: 'compare' },
  strategy: { path: 'competitive', v: 'strategy' },
  landscape: { path: 'competitive' },
  map: { path: 'market' },
  presentation: { path: 'present' },
  slides: { path: 'present' },
};

export function parseRoute(hash: string): { path: PagePath; params: URLSearchParams; known: boolean } {
  const h = hash.replace(/^#\/?/, '');
  const [raw, qs] = h.split('?');
  const params = new URLSearchParams(qs ?? '');
  const name = raw || 'home';
  const a = ALIAS[name];
  if (a) { if (a.v && !params.get('v')) params.set('v', a.v); return { path: a.path, params, known: true }; }
  const known = (PAGE_PATHS as readonly string[]).includes(name);
  return { path: known ? (name as PagePath) : 'home', params, known };
}

/** Sub-views of the Competitive page. An unknown ?v= falls back to the first one, visibly, not silently. */
export const COMPETITIVE_VIEWS = ['who', 'map', 'compare', 'list', 'strategy'] as const;
export type CompetitiveView = typeof COMPETITIVE_VIEWS[number];
export const competitiveView = (v: string | null): { view: CompetitiveView; unknown: string | null } =>
  !v ? { view: 'who', unknown: null } : (COMPETITIVE_VIEWS as readonly string[]).includes(v) ? { view: v as CompetitiveView, unknown: null } : { view: 'who', unknown: v };
