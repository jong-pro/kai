import { buildSteps, decisionState, findStep, isDecisionOf, type GameLog, type Step, type Tile } from "@kai/engine";
import { render } from "preact";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { ActionMenu, StepBadge } from "./Actions.tsx";
import { describeStep, roundLabel, seatName } from "./describe.ts";
import { Editor } from "./Editor.tsx";
import { PrefsMenu } from "./Prefs.tsx";
import { Library, StorageFull, type LibraryEntry } from "./library.ts";
import {
  OpenError,
  SIZE_RANK,
  decodeShare,
  encodeShare,
  makeHash,
  newId,
  openInput,
  openText,
  parseHash,
  parseLog,
  serialize,
  type Annotation,
  type NoteKind,
  type Review,
} from "./review.ts";
import "./style.css";
import { Table } from "./Table.tsx";
import { kindLabel, Note } from "./Note.tsx";
import { m, prefs as initialPrefs, setPrefs, type Prefs } from "./i18n.ts";
import { installTileCss, parseTileName } from "./tiles.tsx";

/** Every review kept in this browser ("Your reviews"). */
const library = new Library();
/** Trackpad travel per step after the first. */
const TRACKPAD_PX = 60;

type MinSize = 1 | 2 | 3;

function App() {
  // Edit mode works on a draft: Save makes it the review and leaves edit mode; Cancel throws it away.
  const [saved, setSaved] = useState<Review | null>(null);
  const [draft, setDraft] = useState<Review | null>(null);
  const review = draft ?? saved;
  const edit = draft !== null;
  const [idx, setIdx] = useState(0);
  const [minSize, setMinSize] = useState<MinSize>(1);
  const [showGood, setShowGood] = useState(true);
  const [handsOpen, setHandsOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  // Language and yaku names: changing them re-renders everything from the new message table.
  const [prefs, setPrefsState] = useState<Prefs>(initialPrefs);
  const changePrefs = (p: Prefs) => {
    setPrefs(p);
    setPrefsState(p);
  };
  useEffect(() => {
    document.documentElement.lang = prefs.lang;
  }, []);
  /** The share payload this page was opened from, kept in the URL until the review is edited. */
  const sharedPayload = useRef<string | undefined>(undefined);
  /** The library entry of the open review. */
  const currentId = useRef<string | null>(null);
  const [entries, setEntries] = useState<LibraryEntry[]>(() => library.list());
  const refreshList = () => setEntries(library.list());
  /** Run a library write; storage can fill up. */
  const keep = (f: () => void) => {
    try {
      f();
    } catch (e) {
      if (e instanceof StorageFull) flash(e.message);
      else throw e;
    }
    refreshList();
  };

  const log: GameLog | null = useMemo(() => (review ? parseLog(review.log) : null), [review?.log]);
  const steps: Step[] = useMemo(() => (log ? buildSteps(log) : []), [log]);
  const step = steps[idx];

  const load = useCallback((r: Review, stepId?: string, round?: number) => {
    const lg = parseLog(r.log);
    const st = buildSteps(lg);
    setSaved(r);
    setDraft(null);
    setHandsOpen(r.handsOpen);
    const i = stepId ? findStep(st, stepId) : round !== undefined ? st.findIndex((x) => x.roundIndex === round) : -1;
    setIdx(i >= 0 ? i : 0);
    setOpening(false);
    setError("");
  }, []);

  /** Keep a newly opened review in the library and show it. */
  const loadNew = (r: Review, stepId?: string, round?: number) => {
    keep(() => {
      currentId.current = library.add(r);
    });
    load(r, stepId, round);
  };

  const openSaved = (id: string, stepId?: string) => {
    const text = library.get(id);
    if (text === null) return;
    try {
      const r = openText(text);
      sharedPayload.current = undefined;
      currentId.current = id;
      library.setCurrent(id);
      load(r, stepId);
      const d = library.draft(id);
      if (d) setDraft(openText(d));
    } catch (e) {
      setError(m.savedUnreadable((e as Error).message));
    }
  };

  const deleteSaved = (id: string) => {
    const e = entries.find((x) => x.id === id);
    if (!confirm(m.deleteSaved(e?.title || m.untitled))) return;
    library.remove(id);
    refreshList();
    if (currentId.current === id) {
      currentId.current = null;
      setSaved(null);
      setDraft(null);
    }
  };

  // Start: a share link, else the review open last, else the open screen.
  useEffect(() => {
    installTileCss();
    const { step: s, review: payload, open } = parseHash(location.hash);
    if (open) {
      openFromText(open);
      return;
    }
    if (payload) {
      decodeShare(payload)
        .then((r) => {
          sharedPayload.current = payload;
          loadNew(r, s);
        })
        .catch((e) => setError(m.shareUnreadable((e as Error).message)));
      return;
    }
    const id = library.current();
    if (id) openSaved(id, s);
  }, []);

  // Keep the URL on the current step.
  useEffect(() => {
    if (!step) return;
    history.replaceState(null, "", makeHash(step.id, sharedPayload.current) || location.pathname);
  }, [step?.id]);

  /** Change the draft (edit mode only). */
  const update = (f: (r: Review) => Review) => setDraft((r) => (r ? f(r) : r));

  useEffect(() => {
    const id = currentId.current;
    if (draft && id) keep(() => library.saveDraft(id, draft));
  }, [draft]);

  const startEdit = () => setDraft(structuredClone(saved));
  const save = () => {
    if (!draft) return;
    // Notes left completely empty are dropped.
    const r = { ...draft, annotations: draft.annotations.filter((a) => a.text.trim() || a.preferred || a.widgets.length) };
    setSaved(r);
    setDraft(null);
    const id = currentId.current;
    if (id) keep(() => library.save(id, r));
    else keep(() => (currentId.current = library.add(r)));
    sharedPayload.current = undefined;
    flash(m.saved);
  };
  const cancel = () => {
    if (draft && saved && serialize(draft) !== serialize(saved) && !confirm(m.discardChanges)) return;
    setDraft(null);
    if (currentId.current) library.dropDraft(currentId.current);
  };

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const [busy, setBusy] = useState(false);
  const openFromText = async (text: string) => {
    setBusy(true);
    setError("");
    try {
      const { review: r, round, note } = await openInput(text);
      sharedPayload.current = undefined;
      loadNew(r, undefined, round);
      if (note) flash(note);
    } catch (e) {
      setError(e instanceof OpenError ? e.message : m.couldntOpen((e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  // Drop a file anywhere.
  useEffect(() => {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = async (e: DragEvent) => {
      e.preventDefault();
      const f = e.dataTransfer?.files[0];
      if (f) openFromText(await f.text());
    };
    addEventListener("dragover", over);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", over);
      removeEventListener("drop", drop);
    };
  }, []);

  const pov = review?.pov ?? 0;
  const notes = review?.annotations ?? [];
  const visibleKind = (k: NoteKind) => (k === "good" ? showGood : SIZE_RANK[k] >= minSize);
  const notedSteps = useMemo(() => {
    const m = new Map<number, Annotation[]>();
    for (const a of notes) {
      const i = findStep(steps, a.step);
      if (i >= 0) m.set(i, [...(m.get(i) ?? []), a]);
    }
    return m;
  }, [notes, steps]);

  // Navigation reads the position from a ref, so keys pressed faster than the page re-renders each still count.
  const at = useRef(idx);
  at.current = idx;
  const go = (i: number) => {
    at.current = Math.max(0, Math.min(steps.length - 1, i));
    setIdx(at.current);
  };
  const seek = (dir: 1 | -1, pred: (s: Step) => boolean) => {
    for (let i = at.current + dir; i >= 0 && i < steps.length; i += dir) if (pred(steps[i]!)) return go(i);
  };
  const nav = {
    prev: () => go(at.current - 1),
    next: () => go(at.current + 1),
    prevTurn: () => seek(-1, (s) => isDecisionOf(s, pov)),
    nextTurn: () => seek(1, (s) => isDecisionOf(s, pov)),
    prevRound: () => {
      const r = steps[at.current]!.roundIndex;
      const start = steps.findIndex((s) => s.roundIndex === r);
      go(at.current > start ? start : steps.findIndex((s) => s.roundIndex === r - 1));
    },
    nextRound: () => {
      const i = steps.findIndex((s) => s.roundIndex === steps[at.current]!.roundIndex + 1);
      if (i >= 0) go(i);
    },
    nextNote: () => seek(1, (s) => (notedSteps.get(s.index) ?? []).some((a) => visibleKind(a.kind))),
    prevNote: () => seek(-1, (s) => (notedSteps.get(s.index) ?? []).some((a) => visibleKind(a.kind))),
  };

  // Keyboard, as in Tenhou's viewer: ←/→ step, ↑/↓ own turn, PgUp/PgDn round, N/P note.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!review) return;
      const map: Record<string, () => void> = {
        ArrowLeft: nav.prev,
        ArrowRight: nav.next,
        ArrowUp: nav.prevTurn,
        ArrowDown: nav.nextTurn,
        PageUp: nav.prevRound,
        PageDown: nav.nextRound,
        n: nav.nextNote,
        p: nav.prevNote,
        Home: () => go(0),
        End: () => go(steps.length - 1),
      };
      const f = map[e.key];
      if (f) {
        e.preventDefault();
        f();
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  // Mouse wheel over the table steps through the game: one notch, one step (as in Tenhou's viewer). Trackpads send
  // a stream of small deltas, so those step on the first event of a gesture and then every TRACKPAD_PX of travel.
  const wheel = useRef({ acc: 0, last: 0 });
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    if (e.deltaY === 0) return;
    const dir = e.deltaY > 0 ? 1 : -1;
    const step = dir > 0 ? nav.next : nav.prev;
    const w = wheel.current;
    const now = e.timeStamp;
    const idle = now - w.last > 250;
    w.last = now;
    const legacy = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY ?? 0;
    const notch = e.deltaMode !== 0 || (legacy !== 0 && legacy % 120 === 0);
    if (notch || idle || Math.sign(w.acc) !== dir) {
      w.acc = 0;
      step();
      if (!notch) w.acc = dir * 0.001; // remember the gesture's direction
      return;
    }
    w.acc += e.deltaY;
    if (Math.abs(w.acc) >= TRACKPAD_PX) {
      w.acc = dir * 0.001;
      step();
    }
  };
  const boardWrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = boardWrap.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  if (!review || !log || !step || opening) {
    return (
      <OpenScreen
        onText={openFromText}
        busy={busy}
        error={error}
        onCancel={review ? () => setOpening(false) : undefined}
        entries={entries}
        currentId={review ? currentId.current : null}
        onOpenSaved={openSaved}
        onDelete={deleteSaved}
        prefs={prefs}
        onPrefs={changePrefs}
      />
    );
  }

  const here = notedSteps.get(idx) ?? [];
  // Notes belong to the reviewed player's decisions, and widgets show that player's view of the decision.
  const actor = pov;
  const canNote = isDecisionOf(step, pov);
  const atDecision = decisionState(steps, idx);
  const offMove = (a: Annotation) => {
    const s = steps[findStep(steps, a.step)];
    return !s || !isDecisionOf(s, pov);
  };
  const setPov = (seat: number) => {
    const stranded = notes.filter((a) => {
      const s = steps[findStep(steps, a.step)];
      return !s || !isDecisionOf(s, seat);
    }).length;
    if (stranded && !confirm(m.povStranded(stranded, seatName(log, seat)))) return;
    update((r) => ({ ...r, pov: seat }));
  };
  const actualCut = nextCut(steps, idx, actor);
  const prefTile = here.map((a) => (a.preferred?.tile ? parseTileName(a.preferred.tile) : undefined)).find((t) => t !== undefined);

  const download = () => {
    const blob = new Blob([serialize(review)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(review.title || "review").replace(/[^\w.-]+/g, "_").slice(0, 60)}.kai.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const share = async () => {
    const payload = await encodeShare(review);
    const link = `${location.origin}${location.pathname}${makeHash(step.id, payload)}`;
    try {
      await navigator.clipboard.writeText(link);
      flash(m.shareCopied(Math.round(link.length / 1024)));
    } catch {
      prompt(m.copyLink, link);
    }
  };

  return (
    <div class="app">
      <header>
        <h1>
          <Logo />
        </h1>
        {edit ? (
          <input class="title-in" value={review.title} placeholder={m.titlePh} onInput={(e) => update((r) => ({ ...r, title: e.currentTarget.value }))} />
        ) : (
          <span class="title">{review.title}</span>
        )}
        {edit ? (
          <input class="rev-in" value={review.reviewer} placeholder={m.reviewerPh} onInput={(e) => update((r) => ({ ...r, reviewer: e.currentTarget.value }))} />
        ) : review.reviewer ? (
          <span class="sub">{m.reviewedBy(review.reviewer)}</span>
        ) : null}
        <span class="spacer" />
        {edit ? (
          <label class="hdr" title={m.reviewingTip}>
            {m.reviewing}
            <select value={pov} onChange={(e) => setPov(Number(e.currentTarget.value))}>
              {log.names.map((_, s) => (
                <option key={s} value={s}>
                  {seatName(log, s)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span class="hdr">{m.reviewing} {seatName(log, pov)}</span>
        )}
        <label class="hdr">
          <input type="checkbox" checked={handsOpen} onChange={(e) => setHandsOpen(e.currentTarget.checked)} /> {m.allHands}
        </label>
        {edit ? (
          <>
            <span class="hdr editing">{m.editing}</span>
            <button onClick={cancel} title={m.cancelTip}>{m.cancel}</button>
            <button class="save" onClick={save} title={m.saveTip}>{m.save}</button>
          </>
        ) : (
          <>
            <button onClick={() => setOpening(true)}>{m.open}</button>
            <button onClick={download} title={m.downloadTip}>{m.download}</button>
            <button onClick={share} title={m.shareTip}>{m.share}</button>
            <button onClick={startEdit}>{m.edit}</button>
          </>
        )}
        <PrefsMenu prefs={prefs} onChange={changePrefs} />
      </header>
      {toast ? <div class="toast">{toast}</div> : null}
      <main>
        <div class="boardcol">
          <div ref={boardWrap}>
            <Table log={log} step={step} pov={pov} handsOpen={handsOpen} preferredTile={prefTile} actor={actor} />
          </div>
          <Timeline steps={steps} idx={idx} notedSteps={notedSteps} visibleKind={visibleKind} go={go} log={log} />
        </div>
        <div class="col">
          <div class="controls">
            <button onClick={nav.prevRound} title="PgUp">{m.prevRound}</button>
            <button onClick={nav.prevTurn} title={m.prevDecisionTip}>{m.prevDecision}</button>
            <button onClick={nav.prev} title="←">{m.prevStep}</button>
            <button onClick={nav.next} title="→">{m.nextStep}</button>
            <button onClick={nav.nextTurn} title={m.nextDecisionTip}>{m.nextDecision}</button>
            <button onClick={nav.nextRound} title="PgDn">{m.nextRound}</button>
          </div>
          <div class="controls2">
            <button onClick={nav.prevNote} title="P">{m.prevNote}</button>
            <select value={minSize} onChange={(e) => setMinSize(Number(e.currentTarget.value) as MinSize)} title={m.filterTip}>
              <option value={1}>{m.allMistakes}</option>
              <option value={2}>{m.mediumLarge}</option>
              <option value={3}>{m.largeOnly}</option>
            </select>
            <label>
              <input type="checkbox" checked={showGood} onChange={(e) => setShowGood(e.currentTarget.checked)} /> {m.goodPlays}
            </label>
            <button onClick={nav.nextNote} title="N">{m.nextNote}</button>
          </div>
          <div class="where">
            <select value={step.roundIndex} onChange={(e) => go(steps.findIndex((s) => s.roundIndex === Number(e.currentTarget.value)))}>
              {log.rounds.map((_, ri) => (
                <option key={ri} value={ri}>
                  {roundLabel(log, ri)}
                </option>
              ))}
            </select>{" "}
            <ActionMenu log={log} steps={steps} step={step} pov={pov} go={go} /> · {describeStep(log, step)}{" "}
            <StepBadge steps={steps} step={step} pov={pov} />
          </div>
          <div class="panel">
            {here.length === 0 && !edit ? <p class="quiet">{m.noNotesHere}</p> : null}
            {here.map((a) =>
              edit ? (
                <Editor
                  key={a.id}
                  pov={pov}
                  offMove={offMove(a)}
                  note={a}
                  log={log}
                  step={step}
                  actor={actor}
                  onSave={(n) => update((r) => ({ ...r, annotations: r.annotations.map((x) => (x.id === n.id ? n : x)) }))}
                  onDelete={() => update((r) => ({ ...r, annotations: r.annotations.filter((x) => x.id !== a.id) }))}
                  steps={steps}
                  renderNote={(n) => <Note a={n} log={log} state={atDecision} actor={actor} actual={actualCut} />}
                />
              ) : (
                <Note key={a.id} a={a} log={log} state={atDecision} actor={actor} actual={actualCut} />
              ),
            )}
            {edit && !canNote ? (
              <p class="quiet">
                {m.notesGoOn(seatName(log, pov))} <kbd>↑</kbd>
                <kbd>↓</kbd> {m.jumpBetween}
              </p>
            ) : null}
            {edit && canNote ? (
              <button
                class="add"
                onClick={() =>
                  update((r) => ({
                    ...r,
                    annotations: [...r.annotations, { id: newId(r), step: step.id, kind: "medium", text: "", widgets: [] }],
                  }))
                }
              >
                {m.addNote(step.id)}
              </button>
            ) : null}
          </div>
          <NoteIndex notes={notes} steps={steps} log={log} go={go} visibleKind={visibleKind} current={idx} flag={edit ? offMove : undefined} />
          <div class="keys">
            <kbd>←</kbd>
            <kbd>→</kbd> {m.keys[0]} · <kbd>↑</kbd>
            <kbd>↓</kbd> {m.keys[1]} · <kbd>PgUp</kbd>
            <kbd>PgDn</kbd> {m.keys[2]} · <kbd>N</kbd>
            <kbd>P</kbd> {m.keys[3]} · {m.keys[4]}
          </div>
        </div>
      </main>
    </div>
  );
}

/** The tile `seat` cuts next in this round, from step `i` on. */
function nextCut(steps: Step[], i: number, seat: number): Tile | undefined {
  const ri = steps[i]!.roundIndex;
  if (steps[i]!.kind === "discard" && steps[i]!.seat === seat) return steps[i]!.tile;
  for (let j = i + 1; j < steps.length && steps[j]!.roundIndex === ri; j++) {
    const s = steps[j]!;
    if (s.seat !== seat) continue;
    if (s.kind === "discard") return s.tile;
    if (s.kind === "draw" || s.kind === "call") return undefined;
  }
  return undefined;
}

function Timeline({
  steps,
  idx,
  notedSteps,
  visibleKind,
  go,
  log,
}: {
  steps: Step[];
  idx: number;
  notedSteps: Map<number, Annotation[]>;
  visibleKind: (k: NoteKind) => boolean;
  go: (i: number) => void;
  log: GameLog;
}) {
  const n = steps.length;
  const pct = (i: number) => `${(i / Math.max(1, n - 1)) * 100}%`;
  const starts = steps.filter((s) => s.kind === "start");
  const marks = [...notedSteps.entries()].flatMap(([i, as]) => {
    const shown = as.filter((a) => visibleKind(a.kind));
    if (!shown.length) return [];
    const top = shown.reduce((x, y) => (SIZE_RANK[y.kind] > SIZE_RANK[x.kind] ? y : x));
    return [{ i, kind: top.kind }];
  });
  const onClick = (e: MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    go(Math.round(((e.clientX - r.left) / r.width) * (n - 1)));
  };
  return (
    <div class="timeline" onClick={onClick} title={m.timelineTip}>
      {starts.map((s) => (
        <span key={s.id} class="tl-round" style={{ left: pct(s.index) }}>
          <span class="tl-label">{m.roundCompact(log.rounds[s.roundIndex]!.round, log.rounds[s.roundIndex]!.honba)}</span>
        </span>
      ))}
      {marks.map((m) => (
        <span key={m.i} class={`tl-mark k-${m.kind}`} style={{ left: pct(m.i) }} />
      ))}
      <span class="tl-cursor" style={{ left: pct(idx) }} />
    </div>
  );
}

function NoteIndex({
  notes,
  steps,
  log,
  go,
  visibleKind,
  current,
  flag,
}: {
  flag?: (a: Annotation) => boolean;
  notes: Annotation[];
  steps: Step[];
  log: GameLog;
  go: (i: number) => void;
  visibleKind: (k: NoteKind) => boolean;
  current: number;
}) {
  const list = notes
    .map((a) => ({ a, i: findStep(steps, a.step) }))
    .filter((x) => visibleKind(x.a.kind))
    .sort((x, y) => x.i - y.i);
  if (!list.length) return null;
  return (
    <details class="index">
      <summary>
        {m.allNotes(list.length)} <span class="dim">{m.allNotesTip}</span>
      </summary>
      <ul>
        {list.map(({ a, i }) => (
          <li key={a.id} class={i === current ? "cur" : ""}>
            <button onClick={() => i >= 0 && go(i)} disabled={i < 0}>
              <span class={`badge k-${a.kind}`}>{kindLabel(a.kind)}</span> {a.step}
              {i >= 0 ? <span class="dim"> · {describeStep(log, steps[i]!)}</span> : <span class="dim"> · {m.stepMissing}</span>}
              {flag?.(a) ? <span class="error"> · {m.notADecision}</span> : null}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** The logo: 解 ("to understand, to solve" — kai) beside the name. */
function Logo() {
  return (
    <span class="logo">
      <span class="logo-kanji" lang="ja">
        解
      </span>
      <span class="logo-name">Kai</span>
    </span>
  );
}

const SAMPLES = import.meta.glob("../../../data/logs/*.tenhou6.json", { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>;

function OpenScreen({
  onText,
  error,
  onCancel,
  busy,
  entries,
  currentId,
  onOpenSaved,
  onDelete,
  prefs,
  onPrefs,
}: {
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onText: (t: string) => void;
  error: string;
  onCancel?: () => void;
  busy: boolean;
  entries: LibraryEntry[];
  currentId: string | null;
  onOpenSaved: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const file = useRef<HTMLInputElement>(null);
  return (
    <div class="open">
      <div class="openprefs">
        <PrefsMenu prefs={prefs} onChange={onPrefs} />
      </div>
      <h1>
        <Logo /> {m.title}
      </h1>
      <p>
        {m.openIntro1}
        <b>{m.tenhouLink}</b> (<code>tenhou.net/0/?log=…</code>){m.openIntro2}
        <b>tenhou.net/6 JSON</b>
        {m.openIntro3}
        <b>mjlog</b>
        {m.openIntro4}
        <b>.kai.json</b>
        {m.openIntro5}
      </p>
      <div class="drop" onClick={() => file.current?.click()}>
        {m.dropHere}
        <input
          ref={file}
          type="file"
          accept=".json,.mjlog,.xml,.txt"
          hidden
          onChange={async (e) => {
            const f = e.currentTarget.files?.[0];
            if (f) onText(await f.text());
          }}
        />
      </div>
      <p>{m.orPaste}</p>
      <textarea
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
        rows={8}
        placeholder={"https://tenhou.net/0/?log=2026110704gm-0001-0000-7d66651a&tw=0\n\nor {\"title\": …, \"name\": […], \"log\": [[…]]}"}
      />
      <div class="openbtns">
        <button class="primary" disabled={!text.trim() || busy} onClick={() => onText(text)}>
          {busy ? m.fetching : m.openBtn}
        </button>
        {Object.keys(SAMPLES).length ? (
          <button
            onClick={async () => {
              const first = Object.values(SAMPLES)[0]!;
              onText(await first());
            }}
          >
            {m.sample}
          </button>
        ) : null}
        {onCancel ? <button onClick={onCancel}>{m.cancel}</button> : null}
      </div>
      {error ? <p class="error">{error}</p> : null}
      <YourReviews entries={entries} currentId={currentId} onOpen={onOpenSaved} onDelete={onDelete} />
    </div>
  );
}

function YourReviews({
  entries,
  currentId,
  onOpen,
  onDelete,
}: {
  entries: LibraryEntry[];
  currentId: string | null;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (!entries.length) return null;
  return (
    <section class="library">
      <h2>{m.yourReviews}</h2>
      <p class="dim">{m.yourReviewsNote}</p>
      <ul>
        {entries.map((e) => (
          <li key={e.id} class={e.id === currentId ? "cur" : ""}>
            <button class="lib-open" onClick={() => onOpen(e.id)}>
              <span class="lib-title">{e.title || m.untitled}</span>
              <span class="dim">
                {" "}
                · {m.notesCount(e.notes)} · {new Date(e.updated).toLocaleDateString(document.documentElement.lang)}
                {e.id === currentId ? ` · ${m.openNow}` : ""}
              </span>
            </button>
            <button class="lib-del" title={m.deleteTip} onClick={() => onDelete(e.id)}>
              {m.delete}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

render(<App />, document.getElementById("app")!);
