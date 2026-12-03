import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import qrcode from 'qrcode-generator';
import { analysis, competitors, market, sourceById, sources, states, presence } from '../data';
import { RIVALS } from '../rivals';
import { competitiveView, parseRoute } from '../route';
import deck from './notes.json';
import { FOCUS, LAYERS, layerMax, layerTotal, layerValue, pathBox, q3State, rampIndex, shade, topStates, zoomTo } from './mapdata';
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
    expect(parsePresent(parseRoute('#/present?n=6&s=1').params, STEPS)).toEqual({ pos: { i: 5, step: 1 }, view: 'audience', mode: 'exec' });
    expect(parsePresent(parseRoute('#/present?n=6&s=9').params, STEPS).pos).toEqual({ i: 5, step: STEPS[5] });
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
    expect(advance({ i: 2, step: 0 }, STEPS, 'nextSlide')).toEqual({ i: 3, step: 0 });
    expect(advance({ i: 3, step: 0 }, STEPS, 'prev')).toEqual({ i: 2, step: STEPS[2] });
    expect(advance({ i: 3, step: 2 }, STEPS, 'reset')).toEqual({ i: 3, step: 0 });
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


describe('four-sector data', () => {
  it('reads data center, battery and fab figures from the underlying evidence', () => {
    expect(layerValue('dc','TX')).toBe(58);
    expect(layerValue('dc','GA')).toBe(43);
    expect(layerValue('dc','VA')).toBe(41);
    expect(q3State('TX').under_construction).toBe(26);
    expect(q3State('VA').announced_b).toBe(162.1698);
    expect(q3State('TX').uc_b).toBe(52.9476);
    expect(q3State('VA').flagship).toMatch(/100B/);
    expect(layerTotal('battery')).toBe(20);
    expect(states.filter(x=>x.battery_cell_plants > 0)).toHaveLength(12);
    expect(market.q2.markets[0].rows).toHaveLength(4);
    expect(layerValue('fab','AZ')).toBeGreaterThan(0);
  });
  it('retains all original dashboard map layers outside the presentation', () => {
    for (const layer of LAYERS) {
      expect(layerTotal(layer.k)).toBeGreaterThanOrEqual(layerMax(layer.k));
      layer.sources.forEach(id=>expect(sourceById[id],id).toBeDefined());
    }
    expect(topStates('dc',3).map(x=>x.code)).toEqual(['TX','GA','VA']);
    expect(rampIndex(0,58)).toBe(-1);
    expect(shade(0,58)).toBeNull();
    expect(rampIndex(58,58)).toBe(4);
    expect(layerValue('dc','ZZ')).toBe(0);
    expect(zoomTo(null)).toEqual({k:1,x:0,y:0});
    for(const x of FOCUS) expect(zoomTo(x).k).toBeGreaterThan(1);
    expect(pathBox('M10,20L30,5L25,40Z')).toEqual([10,5,20,35]);
  });
  it('keeps construction-start reports apart from the wider project tracker', () => {
    expect(layerTotal('dc')).not.toBe(178);
    expect(market.q3.national.text).toContain('178 projects');
    expect(LAYERS.find(x=>x.k==='dc')!.note).toContain('wider count');
  });
  it('does not claim empty states have no competitors', () => {
    const competitorsIn = (code:string) => new Set(presence(code,false).map(p=>p.company)).size;
    expect(competitorsIn('TX')).toBeGreaterThan(0);
    expect(competitorsIn('CA')).toBeGreaterThan(0);
    expect(states.filter(s=>competitorsIn(s.code)>0).length).toBeGreaterThan(0);
  });
});

describe('15-slide four-sector deck', () => {
  const slides=deck.slides;
  const names=['cover','takeaway','aidrivers','dcmap','dcstates','batterymap','batterystatus','fabs','plantdetection','opportunity','fabgases','landscape','rivals','presence','decision'];
  it('has exactly the desired fifteen slides and three speaker assignments', () => {
    expect(slides.map(s=>s.id)).toEqual(names);
    expect(slides.map(s=>s.speaker)).toEqual([1,1,2,2,2,2,2,2,2,2,3,3,3,3,3]);
    expect(new Set(slides.map(s=>s.id)).size).toBe(15);
  });
  it('allocates 1:30 / 4:00 / 4:30 in the 10-minute script', () => {
    expect(slides.reduce((n,s)=>n+s.seconds,0)).toBe(deck.modes.exec.target_seconds);
    expect(deck.modes.exec.target_seconds).toBe(600);
    expect(slides.reduce((n,s)=>n+s.seconds_express,0)).toBe(deck.modes.express.target_seconds);
    expect(deck.modes.express.target_seconds).toBe(420);
    expect([1,2,3].map(sp=>slides.filter(s=>s.speaker===sp).reduce((n,s)=>n+s.seconds,0))).toEqual([90,240,270]);
  });
  it('keeps the opening longer than the executive summary', () => {
    expect(slides[0].seconds).toBeGreaterThan(slides[1].seconds);
    expect(slides[1].seconds).toBe(30);
  });
  it('has practical notes and handoffs at the right pages', () => {
    slides.forEach(s=>{
      expect(s.say.length).toBeGreaterThan(60);
      expect(s.express.length).toBeGreaterThan(35);
      expect(s.cue.length).toBeGreaterThan(15);
      expect(s.key.length).toBeGreaterThan(15);
      expect(words(s.say)/s.seconds).toBeLessThan(2.7);
      expect(words(s.express)/s.seconds_express).toBeLessThan(2.7);
    });
    for(const i of [1,9]){
      const h=(slides[i] as any).handoff as string;
      expect(h).toBeTruthy();
      expect(slides[i].say).toContain(h);
      expect(slides[i].express).toContain(h);
    }
  });
  it('has no pharma specialization, recommendation or approval request in the main deck', () => {
    const t=JSON.stringify(slides);
    expect(t).not.toMatch(/pharmaceutical|pharma|90-day|approve|outreach|recommendation/i);
    expect(t).toMatch(/data center/i);
    expect(t).toMatch(/battery/i);
    expect(t).toMatch(/semiconductor/i);
    expect(t).toMatch(/competitor/i);
  });
  it('uses matching data and distinguishes vendor claims from verified installations', () => {
    const s=JSON.stringify(slides);
    expect(s).toContain('58');
    expect(s).toContain('52.9');
    expect(s).toContain('162.2');
    expect(s).toMatch(/ION Science/);
    expect(s).toMatch(/Riken Keiki/);
    expect(s).not.toMatch(/actual market share|confirmed sales to U.S. battery plants/i);
    for(const id of ['M18','M31','M30','M14','S130','S22','S52','S23','S51','M21','S143']) expect(sourceById[id],id).toBeDefined();
    expect(analysis.threat_rules.dimensions.battery_gtm.High).toMatch(/marketing AND verified U\.S\./);
    expect(competitors.filter(c=>c.id!=='thermgas')).toHaveLength(11);
    expect(RIVALS.find(x=>x.id==='thermgas')!.size.st).toBe('Unknown');
  });
  it('does not invent market size or customer status', () => {
    const t=JSON.stringify(slides).toLowerCase();
    expect(t).not.toMatch(/has no customers|no customers exist|tam of|roi of|addressable market|profit forecast|cheapest/i);
    expect(t).toContain('not proof');
  });
  it('keeps the three market slides linked to the current evidence register', () => {
    const growth = market.ai_growth;
    expect(growth.tsmc.text).toBe('$265B');
    expect(market.q2.markets[0].rows[0].investment).toContain(growth.tsmc.text);
    expect(growth.plants.map((p: {points: unknown[]}) => p.points.length)).toEqual([4, 4, 4]);
    for (const id of ['aidrivers', 'plantdetection', 'opportunity']) {
      const slide = slides.find(s => s.id === id)!;
      expect(slide.speaker).toBe(2);
      slide.sources.forEach(source => expect(sourceById[source], source).toBeDefined());
    }
    expect(slides.filter(s => 'handoff' in s).map(s => s.id)).toEqual(['takeaway', 'opportunity']);
  });
  it('keeps source entries and URLs valid', () => {
    expect(sources.length).toBe(new Set(sources.map(s=>s.id)).size);
    sources.forEach(s=>expect(s.url,s.id).toMatch(/^https?:\/\//));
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
