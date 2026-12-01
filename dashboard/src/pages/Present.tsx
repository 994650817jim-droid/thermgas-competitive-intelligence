import { useCallback, useEffect, useRef, useState } from 'react';
import deck from '../present/notes.json';
import { BODY, IDS, MAIN, SLIDES, STEPS } from '../present/slides';
import { advance, BAR_H, clearReturn, clock, fitScale, keyToAction, parsePresent, presentHash, saveReturn, STAGE_H, STAGE_W, type Action, type Pos } from '../present/nav';
import '../present/present.css';

const MAIN_STEPS = STEPS.slice(0, MAIN);
const APPENDIX = MAIN;
const speaker = (i: number) => (i < MAIN ? deck.speakers.find(s => s.n === SLIDES[i].speaker)! : null);
const plannedBy = (i: number) => SLIDES.slice(0, Math.min(i, MAIN - 1) + 1).reduce((a, s) => a + s.seconds, 0);

/** One slide drawn at its design size and scaled to `scale`. */
function Stage({ i, step, scale, setStep, open, print, onAdvance }: { i: number; step: number; scale: number; setStep?: (n: number) => void; open?: (h: string) => void; print?: boolean; onAdvance?: () => void }) {
  const Body = BODY[IDS[i]];
  return (
    <div className="pz-fit" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
      <div className="pz-stage" style={{ transform: `scale(${scale})` }}
        onClick={e => { if (onAdvance && !(e.target as HTMLElement).closest('button, a, [data-stop]')) onAdvance(); }}>
        <Body step={step} setStep={setStep ?? (() => {})} open={open ?? (() => {})} print={print} />
      </div>
    </div>
  );
}

/** Static copy for PDF: every slide in its final state, one per page. */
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
  const pages = IDS.flatMap((id, i) => (id === 'states' ? Array.from({ length: STEPS[i] + 1 }, (_, s) => ({ i, step: s })) : [{ i, step: STEPS[i] }]));
  const scale = Math.min(1, (w - 48) / STAGE_W);
  return (
    <div className="pz-print">
      <div className="pz-print-bar">
        <b>PDF copy</b><span>{pages.length} pages, each slide in its final state. Choose "Save as PDF", landscape, no margins.</span>
        <button className="btn primary" onClick={() => window.print()}>Print / Save as PDF</button>
        <a className="btn" href="#/present">Back to slides</a>
      </div>
      {pages.map((p, k) => <div key={k} className="pz-page" style={{ ['--s' as any]: scale }}><Stage i={p.i} step={p.step} scale={1} print /></div>)}
    </div>
  );
}

export default function Present({ params }: { params: URLSearchParams }) {
  const init = useRef(parsePresent(params, STEPS)).current;
  const [pos, setPosRaw] = useState<Pos>(init.pos);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [overview, setOverview] = useState(false);
  const [notes, setNotes] = useState(false);
  const [t0, setT0] = useState<number | null>(null);
  const [held, setHeld] = useState(0);
  const [, tick] = useState(0);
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
      if (a === 'appendix') return p.i === APPENDIX ? { i: MAIN - 1, step: MAIN_STEPS[MAIN - 1] } : { i: APPENDIX, step: 0 };
      if (p.i === APPENDIX) return a === 'prev' || a === 'prevSlide' ? { i: MAIN - 1, step: MAIN_STEPS[MAIN - 1] } : a === 'first' ? { i: 0, step: 0 } : p;
      return advance(p, MAIN_STEPS, a);
    });
  }, [setPos]);

  useEffect(() => {
    clearReturn(sessionStorage);
    const onSize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.drawer-backdrop')) return;
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return;
      const a = keyToAction(e.key);
      if (!a) return;
      e.preventDefault();
      if (a === 'exit' && document.querySelector('.pz-over')) return setOverview(false);
      act(a);
    };
    window.addEventListener('resize', onSize);
    window.addEventListener('keydown', onKey);
    if ('BroadcastChannel' in window) {
      chan.current = new BroadcastChannel('thermgas-present');
      chan.current.onmessage = e => { const p = e.data as Pos; if (p && Number.isInteger(p.i)) setPos({ i: p.i, step: p.step }, false); };
    }
    return () => { window.removeEventListener('resize', onSize); window.removeEventListener('keydown', onKey); chan.current?.close(); };
  }, [act, setPos]);

  // A link or a typed address (not our own replaceState) moves the deck to that slide.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setPos(parsePresent(params, STEPS).pos); }, [params, setPos]);
  // Keep the address in step with the slide, so a reload or a shared link lands on the same place.
  useEffect(() => { if (view !== 'print') window.history.replaceState(null, '', presentHash(pos, view)); }, [pos, view]);
  // The clock starts on the first move off the opening slide.
  useEffect(() => { if (t0 === null && held === 0 && (pos.i > 0 || pos.step > 0)) setT0(Date.now()); }, [pos, t0, held]);
  useEffect(() => { if (t0 === null) return; const id = window.setInterval(() => tick(x => x + 1), 500); return () => window.clearInterval(id); }, [t0]);

  if (view === 'print') return <PrintView />;

  const elapsed = held + (t0 === null ? 0 : (Date.now() - t0) / 1000);
  const toggleClock = () => { if (t0 === null) setT0(Date.now()); else { setHeld(elapsed); setT0(null); } };
  const resetClock = () => { setT0(null); setHeld(0); };
  const open = (hash: string) => { saveReturn(sessionStorage, pos); window.location.hash = hash; };
  const setStep = (n: number) => setPos(p => ({ i: p.i, step: Math.max(0, Math.min(STEPS[p.i], n)) }));
  const sp = speaker(pos.i);
  const meta = pos.i < MAIN ? SLIDES[pos.i] : null;
  const say = meta ? meta.say : deck.appendix.say;
  const atEnd = pos.i === MAIN - 1 && pos.step === MAIN_STEPS[MAIN - 1];

  const bar = (
    <div className="pz-bar" style={{ height: BAR_H }}>
      <button onClick={() => act('prev')} disabled={pos.i === 0 && pos.step === 0} aria-label="Previous">←</button>
      <button onClick={() => act('next')} disabled={atEnd || pos.i === APPENDIX} aria-label="Next">→</button>
      <span className="pz-count" aria-live="polite">{pos.i < MAIN ? `${pos.i + 1} / ${MAIN}` : 'Q&A'}</span>
      <span className={`pz-who pz-who-${sp?.n ?? 0}`}>{sp ? `${sp.label} · ${sp.section}` : 'Questions'}</span>
      <div className="pz-prog" role="progressbar" aria-valuemin={1} aria-valuemax={MAIN} aria-valuenow={Math.min(pos.i + 1, MAIN)}>
        {SLIDES.map((s, i) => <i key={s.id} className={`sp${s.speaker} ${i < pos.i ? 'done' : i === pos.i ? 'cur' : ''}`} />)}
      </div>
      <span className="pz-clock">{clock(elapsed)} / {clock(deck.target_seconds)}</span>
      <button onClick={() => act('overview')} title="Overview (O)">Overview</button>
      <button onClick={() => act('appendix')} title="Questions (Q)">Q&amp;A</button>
      <button onClick={() => act('notes')} title="Speaker notes (N)" aria-pressed={notes}>Notes</button>
      {view === 'audience' && <button onClick={() => window.open(presentHash(pos, 'presenter'), 'thermgas-presenter', 'width=1280,height=760')} title="Opens in a second window and stays in step">Presenter view</button>}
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
              <span>{i < MAIN ? i + 1 : 'Q&A'}{s && <em>{s.label}</em>}</span>
              <b>{i < MAIN ? SLIDES[i].title : deck.appendix.title}</b>
            </button>
          );
        })}
      </div>
    </div>
  );

  if (view === 'presenter') {
    const left = Math.max(320, size.w * 0.6 - 32);
    const scale = Math.min(left / STAGE_W, (size.h - BAR_H - 32) / STAGE_H);
    const nextI = pos.i < MAIN - 1 ? pos.i + 1 : null;
    const late = elapsed > plannedBy(pos.i);
    return (
      <div className="pz pz-presenter">
        <div className="pz-pv">
          <div className="pz-pv-slide"><Stage i={pos.i} step={pos.step} scale={scale} setStep={setStep} open={open} onAdvance={() => act('next')} /></div>
          <aside className="pz-pv-side">
            <div className="pz-pv-clock">
              <b className={late ? 'late' : ''}>{clock(elapsed)}</b>
              <span>of {clock(deck.target_seconds)} · this slide should end by {clock(plannedBy(pos.i))}</span>
              <button onClick={toggleClock}>{t0 === null ? 'Start' : 'Pause'}</button><button onClick={resetClock}>Reset</button>
            </div>
            <div className={`pz-pv-who pz-who-${sp?.n ?? 0}`}>{sp ? `${sp.label} · ${sp.section}` : 'Questions'}{meta && meta.steps > 0 && <em>click {pos.step} of {meta.steps}</em>}</div>
            <p className="pz-pv-say">{say}</p>
            {meta?.cue && <p className="pz-pv-cue"><b>Cue</b>{meta.cue}</p>}
            {meta && 'handoff' in meta && meta.handoff && <p className="pz-pv-cue pz-pv-hand"><b>Hand over</b>“{meta.handoff}”</p>}
            {nextI !== null && (
              <div className="pz-pv-next"><b>Next · {speaker(nextI)!.label}</b><span>{SLIDES[nextI].title}</span>
                <div className="pz-pv-mini"><Stage i={nextI} step={0} scale={0.2} /></div>
              </div>
            )}
          </aside>
        </div>
        {bar}{over}
      </div>
    );
  }

  const scale = fitScale(size.w, size.h);
  return (
    <div className="pz" role="region" aria-label="Presentation">
      <div className="pz-main"><Stage key={pos.i} i={pos.i} step={pos.step} scale={scale} setStep={setStep} open={open} onAdvance={() => act('next')} /></div>
      {notes && <div className="pz-notes" role="note"><b>{sp?.label ?? 'Q&A'}</b>{say}</div>}
      {bar}{over}
    </div>
  );
}
