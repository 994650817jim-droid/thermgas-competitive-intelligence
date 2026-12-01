import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import qrcode from 'qrcode-generator';
import { analysis, competitors, market, sourceById, sources, states } from '../data';
import { RIVALS, ACTIONS } from '../rivals';
import { competitiveView, parseRoute } from '../route';
import deck from './notes.json';
import { FOCUS, LAYERS, PILOT, layerMax, layerTotal, layerValue, pathBox, q3State, rampIndex, shade, topStates, zoomTo } from './mapdata';
import { advance, clampPos, clearReturn, clock, fitScale, keyToAction, pace, parsePresent, presentHash, readReturn, saveReturn, STAGE_H, STAGE_W, words, type Pos } from './nav';

const STEPS = deck.slides.map(s => s.steps);
const LIVE_URL = 'https://994650817jim-droid.github.io/thermgas-competitive-intelligence/';

describe('routes', () => {
  it('opens the presentation and the four dashboard pages', () => {
    for (const p of ['home', 'competitive', 'market', 'sources', 'present']) expect(parseRoute(`#/${p}`)).toMatchObject({ path: p, known: true });
    expect(parseRoute('').path).toBe('home');
  });
  it('keeps old links working', () => {
    expect(parseRoute('#/overview').path).toBe('home');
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
  it('reads the slide, click step, view and script from the address', () => {
    expect(parsePresent(parseRoute('#/present?n=5&s=2').params, STEPS)).toEqual({ pos: { i: 4, step: 2 }, view: 'audience', mode: 'exec' });
    expect(parsePresent(parseRoute('#/present?n=5&s=9').params, STEPS).pos).toEqual({ i: 4, step: STEPS[4] });
    expect(parsePresent(parseRoute('#/present?n=99').params, STEPS).pos.i).toBe(STEPS.length - 1);
    expect(parsePresent(parseRoute('#/present?view=presenter&m=express').params, STEPS)).toMatchObject({ view: 'presenter', mode: 'express' });
    expect(parsePresent(parseRoute('#/present?print=1').params, STEPS).view).toBe('print');
    expect(parsePresent(parseRoute('#/present?lab=1').params, STEPS).view).toBe('lab');
    expect(presentHash({ i: 3, step: 2 }, 'presenter', 'express')).toBe('#/present?n=4&s=2&m=express&view=presenter');
    const p: Pos = { i: 5, step: 1 };
    expect(parsePresent(parseRoute(presentHash(p)).params, STEPS).pos).toEqual(p);
  });
});

describe('keyboard and navigation', () => {
  it('maps the keys speakers use', () => {
    for (const k of ['ArrowRight', ' ', 'PageDown', 'Enter']) expect(keyToAction(k)).toBe('next');
    for (const k of ['ArrowLeft', 'PageUp', 'Backspace']) expect(keyToAction(k)).toBe('prev');
    expect(keyToAction('ArrowDown')).toBe('nextSlide');
    expect(keyToAction('f')).toBe('fullscreen');
    expect(keyToAction('O')).toBe('overview');
    expect(keyToAction('n')).toBe('notes');
    expect(keyToAction('q')).toBe('appendix');
    expect(keyToAction('r')).toBe('reset');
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
  it('can skip a slide\'s clicks, go back to its finished state, and reset it', () => {
    expect(advance({ i: 3, step: 0 }, STEPS, 'nextSlide')).toEqual({ i: 4, step: 0 });
    expect(advance({ i: 4, step: 0 }, STEPS, 'prev')).toEqual({ i: 3, step: STEPS[3] });
    expect(advance({ i: 7, step: 3 }, STEPS, 'reset')).toEqual({ i: 7, step: 0 });
    expect(advance({ i: 5, step: 0 }, STEPS, 'first')).toEqual({ i: 0, step: 0 });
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
  it('tells the speaker when they are ahead, on time or behind', () => {
    expect(pace(100, 100)).toBe('ok'); expect(pace(115, 100)).toBe('behind'); expect(pace(70, 100)).toBe('ahead');
  });
});

describe('leaving for the dashboard and coming back', () => {
  const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('remembers the slide and clears it on return', () => {
    const s = store();
    expect(readReturn(s)).toBeNull();
    saveReturn(s, { i: 5, step: 1 });
    expect(readReturn(s)).toEqual({ i: 5, step: 1 });
    expect(presentHash(readReturn(s)!)).toBe('#/present?n=6&s=1');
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
  it('switching layer changes the leaders, the total and the scale', () => {
    expect(topStates('dc', 3).map(s => s.code)).toEqual(['TX', 'GA', 'VA']);
    expect(topStates('pharma', 1)[0].code).toBe('CA');
    for (const l of LAYERS) { expect(layerMax(l.k)).toBeGreaterThan(0); expect(layerTotal(l.k)).toBeGreaterThanOrEqual(layerMax(l.k)); l.sources.forEach(id => expect(sourceById[id], id).toBeDefined()); }
    expect(new Set(LAYERS.map(l => layerTotal(l.k))).size).toBe(LAYERS.length);
  });
  it('shades empty states as no data and never darker than the scale', () => {
    expect(rampIndex(0, 58)).toBe(-1); expect(shade(0, 58)).toBeNull();
    expect(rampIndex(58, 58)).toBe(4); expect(rampIndex(1, 58)).toBe(0);
  });
  it('zooms to a state and back to the nation', () => {
    expect(zoomTo(null)).toEqual({ k: 1, x: 0, y: 0 });
    for (const c of FOCUS) { const z = zoomTo(c); expect(z.k).toBeGreaterThan(1); expect(z.k).toBeLessThanOrEqual(4.5); }
    expect(zoomTo('GA').k).toBeGreaterThan(zoomTo('TX').k);
    expect(pathBox('M10,20L30,5L25,40Z')).toEqual([10, 5, 20, 35]);
  });
  it('keeps the battery pilot states apart from the data center states', () => {
    FOCUS.forEach(c => expect(q3State(c), c).toBeDefined());
    expect(PILOT[0].code).toBe('GA');
    PILOT.forEach(p => { expect(states.some(s => s.code === p.code), p.code).toBe(true); p.evidence.forEach(id => expect(sourceById[id], id).toBeDefined()); });
    expect(PILOT.map(p => p.code)).not.toEqual([...FOCUS]);
  });
});

describe('deck content', () => {
  const all = deck.slides;
  it('has exactly twelve slides, four per speaker, in speaker order', () => {
    expect(all).toHaveLength(12);
    expect(all.map(s => s.speaker)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3]);
    expect(new Set(all.map(s => s.id)).size).toBe(12);
  });
  it('has two scripts: about 7.5 minutes and about 5 minutes, split evenly', () => {
    expect(all.reduce((a, s) => a + s.seconds, 0)).toBe(deck.modes.exec.target_seconds);
    expect(all.reduce((a, s) => a + s.seconds_express, 0)).toBe(deck.modes.express.target_seconds);
    expect(deck.modes.exec.target_seconds).toBeGreaterThanOrEqual(420); expect(deck.modes.exec.target_seconds).toBeLessThanOrEqual(480);
    expect(deck.modes.express.target_seconds).toBe(300);
    for (const n of [1, 2, 3]) {
      expect(all.filter(s => s.speaker === n).reduce((a, s) => a + s.seconds, 0)).toBe(150);
      expect(all.filter(s => s.speaker === n).reduce((a, s) => a + s.seconds_express, 0)).toBe(100);
    }
  });
  it('can be spoken at a calm pace in both versions', () => {
    all.forEach(s => {
      expect(words(s.say) / s.seconds, `${s.id} exec`).toBeLessThan(2.7);
      expect(words(s.express) / s.seconds_express, `${s.id} express`).toBeLessThan(2.7);
      expect(words(s.express), s.id).toBeLessThan(words(s.say));
    });
  });
  it('gives every slide click cues and key facts, and hands over in words', () => {
    all.forEach(s => { expect(s.cue.length, s.id).toBeGreaterThan(10); expect(s.key.length, s.id).toBeGreaterThan(10); });
    for (const i of [3, 7]) { const h = (all[i] as any).handoff as string; expect(h).toBeTruthy(); expect(all[i].say).toContain(h); }
  });
  it('has no placeholder names or leftovers', () => {
    const strings: string[] = [];
    JSON.stringify(deck, (_k, v) => { if (typeof v === 'string') strings.push(v); return v; });
    expect(strings.length).toBeGreaterThan(60);
    strings.forEach(t => expect(t).not.toMatch(/\[[^\]]*\]|TODO|FIXME|lorem|your name|name here/i));
  });
  it('quotes only numbers that are in the data', () => {
    const say = (id: string) => { const s = all.find(x => x.id === id)!; return `${s.say} ${s.express} ${s.key}`; };
    const tx = q3State('TX'), va = q3State('VA'), ga = q3State('GA');
    expect(say('landscape')).toContain('eleven'); expect(competitors.filter(c => c.id !== 'thermgas')).toHaveLength(11);
    for (const x of [tx, ga, va]) expect(say('map')).toContain(`${x.projects}`);
    expect(say('states')).toContain(`${tx.under_construction} projects`); expect(say('states')).toContain(`$${tx.uc_b}B`);
    expect(say('states')).toContain(`$${va.announced_b}B`); expect(Math.round(va.announced_b - va.ex_largest_b)).toBe(100);
    expect(ga.under_construction).toBe(9); expect(say('states')).toContain('Georgia 9 under construction');
    expect(market.q3.national.text).toContain('$135.8B across 178 projects'); expect(say('four')).toContain('135.8');
    expect(say('four')).toContain(market.q1.adopted_summary.est.toLocaleString('en-US'));
    expect(market.q2.markets[0].rows).toHaveLength(4);
    expect((market.q2.markets[1].rows as any[]).filter(r => /mass production started|official production launch/i.test(r.status))).toHaveLength(2);
    expect(states.find(s => s.code === 'GA')!.battery_cell_plants).toBe(3);
    expect(analysis.roadmap.phases.map((p: any) => p.days)).toEqual(['Days 0-30', 'Days 31-60', 'Days 61-90']);
  });
});

describe('claims stay within the evidence', () => {
  it('every source a rival statement cites exists', () => {
    RIVALS.forEach(r => [r.who, r.size, r.how, r.strong, r.weak].forEach(c => c.s.forEach(id => expect(sourceById[id], `${r.id} ${id}`).toBeDefined())));
    RIVALS.forEach(r => r.short.s.forEach(id => expect(sourceById[id], id).toBeDefined()));
    ACTIONS.forEach(a => a.sources.forEach(id => expect(sourceById[id], id).toBeDefined()));
  });
  it('does not rank company size or performance without figures', () => {
    const us = RIVALS.find(r => r.id === 'thermgas')!;
    expect(us.size.st).toBe('Unknown');
    const txt = JSON.stringify(RIVALS) + JSON.stringify(deck);
    expect(txt).not.toMatch(/smallest|small private|largest company|market share of|best performance|outperforms/i);
    expect(competitors.find(c => c.id === 'thermgas')!.company_size).toMatch(/Unknown/);
  });
  it('never turns "not found" into "does not exist", and gives no market size or forecast', () => {
    const txt = JSON.stringify(deck).toLowerCase();
    expect(txt).not.toMatch(/has no customers|no customers exist|tam of|addressable market of|revenue of \$|roi of/);
    expect(txt).toContain('we found no vendor with a public u.s. customer');
  });
  it('counts sources from the data, not from memory', () => {
    expect(sources.length).toBe(new Set(sources.map(s => s.id)).size);
    expect(JSON.stringify(deck)).not.toMatch(/\b9[05] sources\b/);
  });
});

describe('QR code', () => {
  it('decodes to the live dashboard address', () => {
    const q = qrcode(0, 'M'); q.addData(LIVE_URL); q.make();
    const n = q.getModuleCount(), cell = 8, quiet = 4, size = (n + quiet * 2) * cell;
    const px = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c))
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const o = (((r + quiet) * cell + y) * size + (c + quiet) * cell + x) * 4; px[o] = 11; px[o + 1] = 27; px[o + 2] = 58; }
    expect(jsQR(px, size, size)?.data).toBe(LIVE_URL);
  });
});
