import { describe, expect, it } from 'vitest';
import { analysis, competitors, market, sourceById, sources, states } from '../data';
import { RIVALS, ACTIONS } from '../rivals';
import { competitiveView, parseRoute } from '../route';
import deck from './notes.json';
import { FOCUS, LAYERS, layerMax, layerValue, pathBox, q3State, shade, topStates } from './mapdata';
import { advance, clampPos, clearReturn, clock, fitScale, keyToAction, parsePresent, presentHash, readReturn, saveReturn, STAGE_H, STAGE_W, words, type Pos } from './nav';

const STEPS = deck.slides.map(s => s.steps);

describe('routes', () => {
  it('opens the presentation and the four dashboard pages', () => {
    for (const p of ['home', 'competitive', 'market', 'sources', 'present']) expect(parseRoute(`#/${p}`)).toMatchObject({ path: p, known: true });
    expect(parseRoute('').path).toBe('home');
  });
  it('keeps old links working', () => {
    expect(parseRoute('#/overview').path).toBe('home');
    expect(parseRoute('#/battlecard?p=falco117')).toMatchObject({ path: 'competitive' });
    expect(parseRoute('#/battlecard?p=falco117').params.get('v')).toBe('compare');
    expect(parseRoute('#/battlecard?p=falco117').params.get('p')).toBe('falco117');
    expect(parseRoute('#/map').path).toBe('market');
    expect(parseRoute('#/slides').path).toBe('present');
  });
  it('flags an unknown page instead of pretending it exists', () => {
    expect(parseRoute('#/nope')).toMatchObject({ path: 'home', known: false });
  });
  it('serves the competitor map at #/competitive?v=map and reports an unknown view', () => {
    expect(competitiveView(parseRoute('#/competitive?v=map').params.get('v'))).toEqual({ view: 'map', unknown: null });
    expect(competitiveView(null)).toEqual({ view: 'who', unknown: null });
    expect(competitiveView('mapp')).toEqual({ view: 'who', unknown: 'mapp' });
  });
  it('reads the slide, click step and view from the address', () => {
    expect(parsePresent(parseRoute('#/present?n=4&s=2').params, STEPS)).toEqual({ pos: { i: 3, step: 2 }, view: 'audience' });
    expect(parsePresent(parseRoute('#/present?n=4&s=9').params, STEPS).pos).toEqual({ i: 3, step: STEPS[3] });
    expect(parsePresent(parseRoute('#/present?n=99').params, STEPS).pos.i).toBe(STEPS.length - 1);
    expect(parsePresent(parseRoute('#/present?view=presenter').params, STEPS).view).toBe('presenter');
    expect(parsePresent(parseRoute('#/present?print=1').params, STEPS).view).toBe('print');
    expect(presentHash({ i: 3, step: 2 }, 'presenter')).toBe('#/present?n=4&s=2&view=presenter');
    const p: Pos = { i: 4, step: 1 };
    expect(parsePresent(parseRoute(presentHash(p)).params, STEPS).pos).toEqual(p);
  });
});

describe('keyboard and navigation', () => {
  it('maps the keys speakers use', () => {
    for (const k of ['ArrowRight', ' ', 'PageDown', 'Enter']) expect(keyToAction(k)).toBe('next');
    for (const k of ['ArrowLeft', 'PageUp', 'Backspace']) expect(keyToAction(k)).toBe('prev');
    expect(keyToAction('f')).toBe('fullscreen');
    expect(keyToAction('O')).toBe('overview');
    expect(keyToAction('n')).toBe('notes');
    expect(keyToAction('q')).toBe('appendix');
    expect(keyToAction('Escape')).toBe('exit');
    expect(keyToAction('x')).toBeNull();
  });
  it('walks every click step, then the next slide, and stops at both ends', () => {
    let p: Pos = { i: 0, step: 0 }; let n = 0;
    const total = STEPS.reduce((a, s) => a + s + 1, 0) - 1;
    while (true) { const q = advance(p, STEPS, 'next'); if (q === p) break; p = q; n++; }
    expect(n).toBe(total);
    expect(p).toEqual({ i: STEPS.length - 1, step: STEPS[STEPS.length - 1] });
    while (true) { const q = advance(p, STEPS, 'prev'); if (q === p) break; p = q; n--; }
    expect(n).toBe(0);
    expect(p).toEqual({ i: 0, step: 0 });
  });
  it('going back lands on the finished state of the previous slide', () => {
    expect(advance({ i: 3, step: 0 }, STEPS, 'prev')).toEqual({ i: 2, step: STEPS[2] });
    expect(advance({ i: 2, step: 1 }, STEPS, 'nextSlide')).toEqual({ i: 3, step: 0 });
    expect(advance({ i: 5, step: 0 }, STEPS, 'first')).toEqual({ i: 0, step: 0 });
    expect(advance({ i: 0, step: 0 }, STEPS, 'last')).toEqual({ i: STEPS.length - 1, step: 0 });
    expect(clampPos({ i: -3, step: 7 }, STEPS)).toEqual({ i: 0, step: STEPS[0] });
  });
  it('fits the 16:9 stage inside the three target screens without cropping', () => {
    for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720]]) {
      const s = fitScale(w, h);
      expect(STAGE_W * s).toBeLessThanOrEqual(w + 0.01);
      expect(STAGE_H * s + 46).toBeLessThanOrEqual(h + 0.01);
      expect(s).toBeGreaterThan(0.7);
    }
    expect(clock(0)).toBe('0:00'); expect(clock(125.9)).toBe('2:05');
  });
});

describe('leaving for the dashboard and coming back', () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('remembers the slide and clears it on return', () => {
    const s = store();
    expect(readReturn(s)).toBeNull();
    saveReturn(s, { i: 4, step: 1 });
    expect(readReturn(s)).toEqual({ i: 4, step: 1 });
    expect(presentHash(readReturn(s)!)).toBe('#/present?n=5&s=1');
    clearReturn(s);
    expect(readReturn(s)).toBeNull();
  });
  it('ignores a damaged value', () => {
    const s = store();
    s.setItem('thermgas.present.return', '{oops');
    expect(readReturn(s)).toBeNull();
    s.setItem('thermgas.present.return', '{"i":-1,"step":0}');
    expect(readReturn(s)).toBeNull();
  });
});

describe('map layers', () => {
  it('reads every layer from the research data', () => {
    expect(layerValue('dc', 'TX')).toBe(q3State('TX').projects);
    expect(layerValue('pharma', 'CA')).toBe(market.q1.adopted_summary.top_states[0].est);
    expect(layerValue('battery', 'GA')).toBe(states.find(s => s.code === 'GA')!.battery_cell_plants);
    expect(layerValue('fab', 'AZ')).toBeGreaterThan(0);
    expect(layerValue('dc', 'ZZ')).toBe(0);
  });
  it('switching layer changes the leaders and the scale', () => {
    expect(topStates('dc', 3).map(s => s.code)).toEqual(['TX', 'GA', 'VA']);
    expect(topStates('pharma', 1)[0].code).toBe('CA');
    for (const l of LAYERS) { expect(layerMax(l.k)).toBeGreaterThan(0); l.sources.forEach(id => expect(sourceById[id], id).toBeDefined()); }
    expect(new Set(LAYERS.map(l => topStates(l.k, 3).map(s => s.code).join())).size).toBeGreaterThan(1);
  });
  it('shades empty states as no data and never darker than the scale', () => {
    expect(shade(0, 58)).toBeNull();
    expect(shade(58, 58)).toBe('#17489A');
    expect(shade(1, 58)).toBe('#DCE8FA');
  });
  it('the three focus states exist in the six-state research', () => {
    FOCUS.forEach(c => expect(q3State(c), c).toBeDefined());
    expect(pathBox('M10,20L30,5L25,40Z')).toEqual([10, 5, 20, 35]);
  });
});

describe('deck content', () => {
  const all = deck.slides;
  it('has nine slides, three per speaker, in speaker order', () => {
    expect(all).toHaveLength(9);
    expect(all.map(s => s.speaker)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3]);
    expect(new Set(all.map(s => s.id)).size).toBe(9);
  });
  it('runs about five minutes and splits evenly', () => {
    const secs = all.reduce((a, s) => a + s.seconds, 0);
    expect(secs).toBe(deck.target_seconds);
    for (const n of [1, 2, 3]) expect(all.filter(s => s.speaker === n).reduce((a, s) => a + s.seconds, 0)).toBe(100);
    const total = all.reduce((a, s) => a + words(s.say), 0);
    expect(total).toBeGreaterThan(600); expect(total).toBeLessThan(760);
    all.forEach(s => expect(words(s.say) / s.seconds, s.id).toBeLessThan(2.7));
  });
  it('has no placeholder names or leftovers', () => {
    const strings: string[] = [];
    JSON.stringify(deck, (_k, v) => { if (typeof v === 'string') strings.push(v); return v; });
    expect(strings.length).toBeGreaterThan(40);
    strings.forEach(t => expect(t).not.toMatch(/\[[^\]]*\]|TODO|FIXME|lorem|your name|name here/i));
  });
  it('hands over between speakers in words', () => {
    expect(all[2]).toHaveProperty('handoff'); expect(all[5]).toHaveProperty('handoff');
    expect(all[2].say).toContain((all[2] as any).handoff); expect(all[5].say).toContain((all[5] as any).handoff);
  });
  it('quotes only numbers that are in the data', () => {
    const say = (id: string) => all.find(s => s.id === id)!.say;
    const tx = q3State('TX'), va = q3State('VA'), ga = q3State('GA');
    expect(say('landscape')).toContain('eleven'); expect(competitors.filter(c => c.id !== 'thermgas')).toHaveLength(11);
    expect(say('map')).toContain(`${tx.projects}`); expect(say('map')).toContain(`${ga.projects}`); expect(say('map')).toContain(`${va.projects}`);
    expect(say('states')).toContain(`${tx.under_construction} projects`); expect(Math.round(tx.uc_b)).toBe(53);
    expect(Math.round(va.announced_b)).toBe(162); expect(Math.round(va.announced_b - va.ex_largest_b)).toBe(100);
    expect(ga.under_construction).toBe(9);
    expect(market.q3.national.text).toContain('$135.8B across 178 projects'); expect(say('qualify')).toContain('135.8');
    expect(say('qualify')).toContain(`${market.q1.adopted_summary.est_50plus}`);
    expect(analysis.roadmap.phases.map((p: any) => p.days)).toEqual(['Days 0-30', 'Days 31-60', 'Days 61-90']);
  });
});

describe('claims stay within the evidence', () => {
  it('every source a rival statement cites exists', () => {
    RIVALS.forEach(r => [r.who, r.size, r.how, r.strong, r.weak].forEach(c => c.s.forEach(id => expect(sourceById[id], `${r.id} ${id}`).toBeDefined())));
    RIVALS.forEach(r => r.short.s.forEach(id => expect(sourceById[id], id).toBeDefined()));
    ACTIONS.forEach(a => a.sources.forEach(id => expect(sourceById[id], id).toBeDefined()));
  });
  it('does not rank company size without figures', () => {
    const us = RIVALS.find(r => r.id === 'thermgas')!;
    expect(us.size.st).toBe('Unknown');
    expect(JSON.stringify(RIVALS) + JSON.stringify(deck)).not.toMatch(/smallest|small private|largest company/i);
    expect(competitors.find(c => c.id === 'thermgas')!.company_size).toMatch(/Unknown/);
  });
  it('counts sources from the data, not from memory', () => {
    expect(sources.length).toBe(new Set(sources.map(s => s.id)).size);
    expect(JSON.stringify(deck)).not.toMatch(/\b9[05] sources\b/);
  });
});
