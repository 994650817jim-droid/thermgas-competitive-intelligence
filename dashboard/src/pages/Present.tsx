import { useCallback, useEffect, useRef, useState } from 'react';
import deck from '../present/notes.json';
import { appendixLabel, BODY, IDS, MAIN, SLIDES, STEPS, ThemeCtx, type Theme } from '../present/slides';
import { advance, BAR_H, clearReturn, clock, fitScale, keyToAction, pace, parsePresent, presentHash, saveReturn, STAGE_H, STAGE_W, type Action, type Mode, type Pos } from '../present/nav';
import '../present/present.css';

const MAIN_STEPS = STEPS.slice(0, MAIN);
const QUESTIONS = MAIN;
const speaker = (i: number) => (i < MAIN ? deck.speakers.find(s => s.n === SLIDES[i].speaker)! : null);
const secs = (i: number, m: Mode) => (m === 'express' ? SLIDES[i].seconds_express : SLIDES[i].seconds);
const plannedBy = (i: number, m: Mode) => SLIDES.slice(0, Math.min(i, MAIN - 1) + 1).reduce((a, _s, k) => a + secs(k, m), 0);

/** One slide drawn at its design size and scaled to `scale`. */
function Stage({ i, step, scale, setStep, open, act, print, onAdvance }: { i: number; step: number; scale: number; setStep?: (n: number) => void; open?: (h: string) => void; act?: (a: Action) => void; print?: boolean; onAdvance?: () => void }) {
  const Body = BODY[IDS[i]];
  return (
    <div className="pz-fit" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
      <div className="pz-stage" style={{ transform: `scale(${scale})` }}
        onClick={e => { if (onAdvance && !(e.target as Element).closest('button, a, [data-stop]')) onAdvance(); }}>
        <Body step={step} setStep={setStep ?? (() => {})} open={open ?? (() => {})} act={act} print={print} />
      </div>
    </div>
  );
}

/** Static copy for PDF: the main slides, each in its final state, one per page. */
function PrintView() {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    const st = document.createElement('style');
    st.textContent = `@page { size: ${STAGE_W}px ${STAGE_H}px; margin: 0; }`;
    document.head.appendChild(st);
    document.body.classList.add('pz-printing');
    return () => { window.removeEventListener('resize', on); st.remove(); document.body.classList.remove('pz-printing'); };
  }, []);
  const scale = Math.min(1, (w - 48) / STAGE_W);
  return (
    <div className="pz-print">
      <div className="pz-print-bar">
        <b>PDF copy</b><span>{MAIN} pages, each slide in its final state. Choose "Save as PDF", no margins, background graphics on.</span>
        <button className="btn primary" onClick={() => window.print()}>Print / Save as PDF</button>
        <a className="btn" href="#/present">Back to slides</a>
      </div>
      {SLIDES.map((s, i) => <div key={s.id} className="pz-page" style={{ ['--s' as any]: scale }}><Stage i={i} step={STEPS[i]} scale={1} print /></div>)}
    </div>
  );
}

/** The three visual directions that were explored, each shown on the cover, the map and the competitive slide. */
const LAB: { k: Theme; name: string; note: string }[] = [
  { k: 'A', name: 'A · Executive Editorial', note: 'Navy cover, paper analysis pages, a clear grid and large headlines.' },
  { k: 'B', name: 'B · Cinematic Data Story', note: 'Dark throughout. The map glows and everything else recedes.' },
  { k: 'C', name: 'C · Modern Consulting', note: 'White, hairlines, one blue. Charts and type carry everything.' },
];
function LabView() {
  const picks = ['cover', 'dcmap', 'landscape'];
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => { const on = () => setW(window.innerWidth); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  const scale = Math.max(0.16, Math.min(0.36, (w - 96) / 3 / STAGE_W));
  return (
    <div className="pz-lab">
      <header><h1>Three visual directions</h1><p>The same three slides in each direction, with the real data. The deck uses a mix: <b>A</b> for the open, the close and the analysis pages, and <b>B</b> for the two map slides, where one image should hold the room. <b>C</b> lent its hairline tables and its rule of labelling values directly.</p><a className="btn" href="#/present">Back to slides</a></header>
      {LAB.map(t => (
        <section key={t.k}>
          <h2>{t.name}</h2><p>{t.note}</p>
          <ThemeCtx.Provider value={t.k}>
            <div className="pz-lab-row">{picks.map(id => <Stage key={id} i={IDS.indexOf(id)} step={STEPS[IDS.indexOf(id)]} scale={scale} print />)}</div>
          </ThemeCtx.Provider>
        </section>
      ))}
    </div>
  );
}

export default function Present({ params }: { params: URLSearchParams }) {
  const init = useRef(parsePresent(params, STEPS)).current;
  const [pos, setPosRaw] = useState<Pos>(init.pos);
  const [mode, setMode] = useState<Mode>(init.mode);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [overview, setOverview] = useState(false);
  const [notes, setNotes] = useState(false);
  const [t0, setT0] = useState<number | null>(null);
  const [held, setHeld] = useState(0);
  const [, tick] = useState(0);
  const beforeQuestions = useRef<Pos>({ i: MAIN - 1, step: 0 });
  const chan = useRef<BroadcastChannel | null>(null);
  const view = parsePresent(params, STEPS).view;

  const setPos = useCallback((next: Pos | ((p: Pos) => Pos), broadcast = true) => {
    setPosRaw(prev => {
      const p = typeof next === 'function' ? next(prev) : next;
      if (broadcast && (p.i !== prev.i || p.step !== prev.step)) chan.current?.postMessage(p);
      return p;
    });
  }, []);

  const act = useCallback((a: Action) => {
    if (a === 'overview') return setOverview(o => !o);
    if (a === 'notes') return setNotes(n => !n);
    if (a === 'fullscreen') { try { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); } catch { /* not allowed here */ } return; }
    if (a === 'exit') { if (document.fullscreenElement) document.exitFullscreen?.(); window.location.hash = '#/home'; return; }
    setOverview(false);
    setPos(p => {
      if (a === 'appendix') {
        if (p.i === QUESTIONS) return beforeQuestions.current;
        beforeQuestions.current = p;
        return { i: QUESTIONS, step: 0 };
      }
      if (p.i === QUESTIONS) return a === 'prev' || a === 'prevSlide' ? beforeQuestions.current : a === 'first' ? { i: 0, step: 0 } : p;
      return advance(p, MAIN_STEPS, a);
    });
  }, [setPos]);

  useEffect(() => {
    clearReturn(sessionStorage);
    const onSize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.drawer-backdrop')) return;
      if ((e.target as Element)?.closest?.('input, textarea, select')) return;
      const a = keyToAction(e.key);
      if (!a) return;
      e.preventDefault();
      if (a === 'exit' && document.querySelector('.pz-over')) return setOverview(false);
      act(a);
    };
    window.addEventListener('resize', onSize);
    document.addEventListener('fullscreenchange', onSize);
    window.addEventListener('keydown', onKey);
    if ('BroadcastChannel' in window) {
      chan.current = new BroadcastChannel('thermgas-present');
      chan.current.onmessage = e => { const p = e.data as Pos; if (p && Number.isInteger(p.i) && Number.isInteger(p.step)) setPos({ i: p.i, step: p.step }, false); };
    }
    return () => { window.removeEventListener('resize', onSize); document.removeEventListener('fullscreenchange', onSize); window.removeEventListener('keydown', onKey); chan.current?.close(); };
  }, [act, setPos]);

  // A link or a typed address (not our own replaceState) moves the deck to that slide.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } const p = parsePresent(params, STEPS); setPos(p.pos); setMode(p.mode); }, [params, setPos]);
  // Keep the address in step with the slide, so a reload or a shared link lands on the same place.
  const live = view === 'audience' || view === 'presenter';
  useEffect(() => { if (live) window.history.replaceState(null, '', presentHash(pos, view, mode)); }, [pos, view, mode, live]);
  // The clock starts on the first move off the cover.
  useEffect(() => { if (t0 === null && held === 0 && (pos.i > 0 || pos.step > 0)) setT0(Date.now()); }, [pos, t0, held]);
  useEffect(() => { if (t0 === null) return; const id = window.setInterval(() => tick(x => x + 1), 500); return () => window.clearInterval(id); }, [t0]);

  if (view === 'print') return <PrintView />;
  if (view === 'lab') return <LabView />;

  const M = deck.modes[mode];
  const elapsed = held + (t0 === null ? 0 : (Date.now() - t0) / 1000);
  const toggleClock = () => { if (t0 === null) setT0(Date.now()); else { setHeld(elapsed); setT0(null); } };
  const resetClock = () => { setT0(null); setHeld(0); };
  const open = (hash: string) => { saveReturn(sessionStorage, pos.i === QUESTIONS ? beforeQuestions.current : pos); window.location.hash = hash; };
  const setStep = (n: number) => setPos(p => ({ i: p.i, step: Math.max(0, Math.min(STEPS[p.i], n)) }));
  const sp = speaker(pos.i);
  const meta = pos.i < MAIN ? SLIDES[pos.i] : null;
  const say = meta ? (mode === 'express' ? meta.express : meta.say) : deck.appendix.say;
  const atEnd = pos.i === MAIN - 1 && pos.step === MAIN_STEPS[MAIN - 1];

  const bar = (
    <div className="pz-bar" style={{ height: BAR_H }}>
      <button onClick={() => act('prev')} disabled={pos.i === 0 && pos.step === 0} aria-label="Previous">←</button>
      <button onClick={() => act('next')} disabled={atEnd || pos.i === QUESTIONS} aria-label="Next">→</button>
      <span className="pz-count" aria-live="polite">{pos.i < MAIN ? `${pos.i + 1} / ${MAIN}` : 'Q&A'}</span>
      <span className={`pz-who pz-who-${sp?.n ?? 0}`}>{sp ? `${sp.label} · ${sp.section}` : appendixLabel(IDS[pos.i])}</span>
      <div className="pz-prog" role="progressbar" aria-valuemin={1} aria-valuemax={MAIN} aria-valuenow={Math.min(pos.i + 1, MAIN)}>
        {SLIDES.map((s, i) => <i key={s.id} className={`sp${s.speaker} ${i < pos.i ? 'done' : i === pos.i ? 'cur' : ''}`} />)}
      </div>
      <span className="pz-clock">{clock(elapsed)} / {clock(M.target_seconds)}</span>
      <button onClick={() => setMode(mode === 'exec' ? 'express' : 'exec')} title={`${M.name}. Click to switch script.`}>{M.label}</button>
      <button onClick={() => act('overview')} title="Overview (O)">Overview</button>
      <button onClick={() => act('appendix')} title="Questions (Q)">Q&amp;A</button>
      <button onClick={() => act('notes')} title="Speaker notes (N)" aria-pressed={notes}>Notes</button>
      {view === 'audience' && <button onClick={() => window.open(presentHash(pos, 'presenter', mode), 'thermgas-presenter', 'width=1280,height=760')} title="Opens in a second window and stays in step">Presenter view</button>}
      {view === 'audience' && <a href="#/present?print=1" title="A static copy of every slide">PDF</a>}
      <button onClick={() => act('fullscreen')} title="Full screen (F)">Full screen</button>
      <button onClick={() => act('exit')} title="Exit (Esc)">Exit</button>
    </div>
  );

  const over = overview && (
    <div className="pz-over" onClick={() => setOverview(false)}>
      <div className="pz-over-grid" onClick={e => e.stopPropagation()}>
        {IDS.map((id, i) => {
          const s = speaker(i);
          return (
            <button key={id} className={`pz-thumb ${i === pos.i ? 'cur' : ''} sp${s?.n ?? 0}`} onClick={() => { setPos({ i, step: 0 }); setOverview(false); }}>
              <span>{i < MAIN ? String(i + 1).padStart(2, '0') : 'Q&A'}{s && <em>{s.label}</em>}</span>
              <b>{i < MAIN ? SLIDES[i].title : deck.appendix.title}</b>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (view === 'presenter') {
    const left = Math.max(320, size.w * 0.58 - 32);
    const scale = Math.min(left / STAGE_W, (size.h - BAR_H - 32) / STAGE_H);
    const nextI = pos.i < MAIN - 1 ? pos.i + 1 : null;
    const plan = plannedBy(pos.i, mode);
    return (
      <div className="pz pz-presenter">
        <div className="pz-pv">
          <div className="pz-pv-slide"><Stage i={pos.i} step={pos.step} scale={scale} setStep={setStep} open={open} act={act} onAdvance={() => act('next')} /></div>
          <aside className="pz-pv-side">
            <div className="pz-pv-clock">
              <b className={`pace-${pace(elapsed, plan)}`}>{clock(elapsed)}</b>
              <span>of {clock(M.target_seconds)} · this slide should end by {clock(plan)}</span>
              <button onClick={toggleClock}>{t0 === null ? 'Start' : 'Pause'}</button><button onClick={resetClock}>Reset</button>
            </div>
            <div className="pz-pv-meta">
              <span className={`pz-pv-who pz-who-${sp?.n ?? 0}`}>{sp ? `${sp.label} · ${sp.section}` : appendixLabel(IDS[pos.i])}</span>
              <span className="pz-pv-mode" role="group" aria-label="Script">
                {(['exec', 'express'] as Mode[]).map(m => <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>{deck.modes[m].label}</button>)}
              </span>
              {meta && meta.speaker > 0 && <em>{secs(pos.i, mode)} s{meta.steps > 0 ? ` · click ${pos.step} of ${meta.steps}` : ''}</em>}
            </div>
            <p className="pz-pv-say">{say}</p>
            {meta?.cue && <p className="pz-pv-cue"><b>Clicks</b>{meta.cue}</p>}
            {meta?.key && <p className="pz-pv-cue"><b>Key facts</b>{meta.key}</p>}
            {meta && 'handoff' in meta && meta.handoff && <p className="pz-pv-cue pz-pv-hand"><b>Hand over</b>“{meta.handoff}”</p>}
            {nextI !== null && (
              <div className="pz-pv-next"><b>Next · {speaker(nextI)?.label ?? appendixLabel(IDS[nextI])}</b><span>{SLIDES[nextI].title}</span>
                <div className="pz-pv-mini"><Stage i={nextI} step={0} scale={0.2} /></div>
              </div>
            )}
          </aside>
        </div>
        {bar}{over}
      </div>
    );
  }

  // ?clean=1 shows the slide alone, with no control bar: used to capture images for the PowerPoint copy.
  const clean = params.get('clean') === '1';
  const scale = fitScale(size.w, size.h, clean ? 0 : BAR_H);
  return (
    <div className="pz" role="region" aria-label="Presentation">
      <div className="pz-main" key={pos.i}><Stage i={pos.i} step={pos.step} scale={scale} setStep={setStep} open={open} act={act} print={clean} onAdvance={() => act('next')} /></div>
      {notes && <div className="pz-notes" role="note"><b>{sp?.label ?? appendixLabel(IDS[pos.i])} · {M.label}</b>{say}</div>}
      {!clean && bar}{over}
    </div>
  );
}
