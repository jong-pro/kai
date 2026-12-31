import { buildSteps, decisionState, findStep, isDecisionOf, startStep, type GameLog, type Step, type Tile } from "@kai/engine";
import { render, type ComponentChildren } from "preact";
import { playStep } from "./sound.ts";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { ActionMenu, StepBadge } from "./Actions.tsx";
import { describeStep, roundLabel, seatName } from "./describe.ts";
import { Editor } from "./Editor.tsx";
import { PrefsMenu } from "./Prefs.tsx";
import { AppSwitcher } from "./AppSwitcher.tsx";
import { fetchShort } from "./short.ts";
import { MajsoulBox, type MajsoulPending } from "./MajsoulBox.tsx";
import { MajsoulFetchError } from "./majsoul.ts";
import { SharePanel } from "./SharePanel.tsx";
import { GameDetails } from "./GameDetails.tsx";
import { Library, StorageFull, type LibraryEntry } from "./library.ts";
import {
  OpenError,
  SIZE_RANK,
  decodeShare,
  firstNoteStep,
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
  withNames,
} from "./review.ts";
import "./style.css";
import { Table } from "./Table.tsx";
import { kindLabel, Note } from "./Note.tsx";
import { m, prefs as initialPrefs, setPrefs, type Prefs } from "./i18n.ts";
import { installTileCss, parseTileName } from "./tiles.tsx";
import { timelineScale } from "./timeline.ts";

/** Every review kept in this browser ("Your reviews"). */
const library = new Library();
/** Trackpad travel per step after the first. */
const TRACKPAD_PX = 60;
/** The phone layout (reviewer.md, "Phones"): style.css has the same breakpoint. */
const PHONE = "(max-width: 800px)";
const isPhone = () => matchMedia(PHONE).matches;
/** The board's scale, --s (style.css zooms the 760px board by it). */
const setScale = (s: number) => document.documentElement.style.setProperty("--s", String(s));
/** Phones: the whole board scaled to the screen width. Wider screens fit it to the board column (App). */
function fitBoard() {
  if (isPhone()) setScale(Math.min(1, (document.documentElement.clientWidth - 12) / 760));
}
fitBoard();
addEventListener("resize", fitBoard);

type MinSize = 1 | 2 | 3;

function App() {
  // Edit mode works on a draft: Save makes it the review and leaves edit mode; Cancel throws it away.
  const [saved, setSaved] = useState<Review | null>(null);
  const [draft, setDraft] = useState<Review | null>(null);
  const review = draft ?? saved;
  const edit = draft !== null;
  const [idx, setIdx] = useState(0);
  /** The notes drawer, shown for a review with notes or while editing, can be hidden by the reader. */
  const [drawerHidden, setDrawerHidden] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [details, setDetails] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  /** The camera (reviewer.md, "Camera"): the seat watched from, when it isn't the reviewed player's. View state only. */
  const [camera, setCamera] = useState<number | null>(null);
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
  /** The short-link code the open review came from (D-024): kept in the URL instead of the long payload. */
  const sharedShort = useRef<string | undefined>(undefined);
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

  const baseLog: GameLog | null = useMemo(() => (review ? parseLog(review.log) : null), [review?.log]);
  const steps: Step[] = useMemo(() => (baseLog ? buildSteps(baseLog) : []), [baseLog]);
  // The reviewer's names for the players, where given (the steps don't depend on names).
  const log: GameLog | null = useMemo(() => (baseLog ? withNames(baseLog, review?.players) : null), [baseLog, review?.players]);
  const step = steps[idx];

  const load = useCallback((r: Review, stepId?: string, round?: number) => {
    const lg = parseLog(r.log);
    const st = buildSteps(lg);
    setSaved(r);
    setDraft(null);
    setCamera(null);
    setHandsOpen(r.handsOpen);
    setDrawerHidden(false);
    setSharing(false);
    setDetails(false);
    // A link's step, else a hand asked for, else the step a kai-log names (`start`), else the beginning.
    const i = stepId ? findStep(st, stepId) : round !== undefined ? st.findIndex((x) => x.roundIndex === round) : startStep(st, lg);
    setIdx(i >= 0 ? i : 0);
    setOpening(false);
    setPending(null);
    setError("");
  }, []);

  /** Keep a newly opened review in the library and show it: at the step or hand asked for, else at its first note. */
  const loadNew = (r: Review, stepId?: string, round?: number) => {
    keep(() => {
      currentId.current = library.add(r);
    });
    load(r, stepId ?? (round === undefined ? firstNoteStep(r) : undefined), round);
  };

  const openSaved = (id: string, stepId?: string) => {
    const text = library.get(id);
    if (text === null) return;
    try {
      const r = openText(text);
      sharedPayload.current = undefined;
      sharedShort.current = undefined;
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

  // Start: a share link opens its review. A bare visit shows the open screen, your reviews listed there to pick from
  // (owner, 2026-12-09), rather than dropping you back into the last one; a URL holding a step (a reload, or a link to
  // a place) still reopens the review open last at that step.
  useEffect(() => {
    installTileCss();
    const { step: s, review: payload, open, short, camera: tw } = parseHash(location.hash);
    const watch = () => tw !== undefined && setCamera(tw);
    if (open) {
      openFromText(open);
      return;
    }
    if (short) {
      fetchShort(short)
        .then(async (hash) => {
          const stored = parseHash("#" + hash);
          if (!stored.review) throw new Error("empty");
          const r = await decodeShare(stored.review);
          sharedPayload.current = stored.review;
          sharedShort.current = short;
          loadNew(r, s ?? stored.step);
          watch();
        })
        .catch((e) => setError((e as Error).message === "not_found" ? m.shortNotFound : m.shareUnreadable((e as Error).message)));
      return;
    }
    if (payload) {
      decodeShare(payload)
        .then((r) => {
          sharedPayload.current = payload;
          loadNew(r, s);
          watch();
        })
        .catch((e) => setError(m.shareUnreadable((e as Error).message)));
      return;
    }
    const id = library.current();
    if (id && s) {
      openSaved(id, s);
      watch();
    }
  }, []);


  /** Change the draft (edit mode only). */
  const update = (f: (r: Review) => Review) => setDraft((r) => (r ? f(r) : r));

  useEffect(() => {
    const id = currentId.current;
    if (draft && id) keep(() => library.saveDraft(id, draft));
  }, [draft]);

  const startEdit = () => {
    setDraft(structuredClone(saved));
    setDrawerHidden(false);
  };
  /** Game details (Edit): into the draft while reviewing, else saved straight away. */
  const saveDetails = (r: Review) => {
    setDetails(false);
    if (draft) {
      setDraft(r);
      return;
    }
    setSaved(r);
    const id = currentId.current;
    if (id) keep(() => library.save(id, r));
    else keep(() => (currentId.current = library.add(r)));
    sharedPayload.current = undefined;
    sharedShort.current = undefined;
    flash(m.saved);
  };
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
    sharedShort.current = undefined;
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
  /** A Mahjong Soul game waiting for its minute or for a new token (docs/design/majsoul-fetch.md). */
  const [pending, setPending] = useState<(MajsoulPending & { text: string }) | null>(null);
  const openFromText = async (text: string, waited = false) => {
    setBusy(true);
    setError("");
    setPending(null);
    try {
      const { review: r, round, note } = await openInput(text);
      sharedPayload.current = undefined;
      sharedShort.current = undefined;
      loadNew(r, undefined, round);
      if (note) flash(note);
    } catch (e) {
      const kind = e instanceof MajsoulFetchError ? e.kind : undefined;
      // One countdown per press of Open: if another game takes the next minute too, say so and stop.
      if (kind === "wait" && !waited) setPending({ kind, until: Date.now() + (e as MajsoulFetchError).wait * 1000, text });
      else if (kind === "token") setPending({ kind, text });
      else setError(e instanceof OpenError ? e.message : kind ? m.errMsServer : m.couldntOpen((e as Error).message));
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
  // The camera seat, and the seat whose turns ↑/↓, the action list and the shanten badges follow: in a review the
  // reviewed player's (D-021), otherwise the camera's.
  const cam = camera !== null && log && camera < log.players ? camera : pov;
  const reviewing = edit || notes.length > 0;
  const focus = reviewing ? pov : cam;
  const watchSeat = (seat: number) => setCamera(seat === pov ? null : seat);
  const visibleKind = (k: NoteKind) => (k === "good" ? showGood : SIZE_RANK[k] >= minSize);
  const notedSteps = useMemo(() => {
    const m = new Map<number, Annotation[]>();
    for (const a of notes) {
      const i = findStep(steps, a.step);
      if (i >= 0) m.set(i, [...(m.get(i) ?? []), a]);
    }
    return m;
  }, [notes, steps]);

  // Keep the URL on the current step.
  useEffect(() => {
    if (!step) return;
    history.replaceState(null, "", makeHash(step.id, sharedPayload.current, sharedShort.current, cam !== pov ? cam : undefined) || location.pathname);
  }, [step?.id, cam, pov]);
  // A note is about the reviewed player's decision, so arriving at a noted step turns the camera back to them.
  useEffect(() => {
    if ((notedSteps.get(idx) ?? []).some((a) => visibleKind(a.kind))) setCamera(null);
  }, [idx, notedSteps]);

  // Navigation reads the position from a ref, so keys pressed faster than the page re-renders each still count.
  const at = useRef(idx);
  at.current = idx;
  const go = (i: number) => {
    const from = at.current;
    at.current = Math.max(0, Math.min(steps.length - 1, i));
    // Sounds only when stepping forward one step, as at the table; never when jumping or going back.
    if (at.current === from + 1) playStep(steps[at.current]!);
    setIdx(at.current);
  };
  const seek = (dir: 1 | -1, pred: (s: Step) => boolean) => {
    for (let i = at.current + dir; i >= 0 && i < steps.length; i += dir) if (pred(steps[i]!)) return go(i);
  };
  const nav = {
    prev: () => go(at.current - 1),
    next: () => go(at.current + 1),
    prevTurn: () => seek(-1, (s) => isDecisionOf(s, focus)),
    nextTurn: () => seek(1, (s) => isDecisionOf(s, focus)),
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
  // Wider screens: the board grows or shrinks to fill its column, below the header and above the step controls, as
  // Tenhou's viewer fills the window (reviewer.md "Viewing and reviewing").
  const boardCol = useRef<HTMLDivElement>(null);
  const drawerShown = !!review && (edit || notes.length > 0) && !drawerHidden;
  useLayoutEffect(() => {
    const col = boardCol.current;
    if (!col) return;
    const fit = () => {
      if (isPhone()) return fitBoard();
      let others = 0;
      for (const c of Array.from(col.children) as HTMLElement[]) {
        if (c === boardWrap.current) continue;
        const cs = getComputedStyle(c);
        others += c.offsetHeight + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom);
      }
      const room = Math.min(col.clientWidth, col.clientHeight - others);
      setScale(Math.max(0.4, Math.min(2, room / 760)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(col);
    return () => ro.disconnect();
  }, [!!review, opening, drawerShown]);
  // Clicking the board steps forward, like one notch of the wheel. Phones: the left third steps back and the rest
  // forward. On touch screens the centre box has its own tap.
  const onBoardClick = (e: MouseEvent) => {
    const on = (sel: string) => !!(e.target as HTMLElement).closest(sel);
    if (on("button, a, input, select")) return;
    if (matchMedia("(hover: none)").matches && on(".centre")) return;
    if (!isPhone()) return nav.next();
    if (on(".result, .centre, .seatinfo, .cambar")) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    (e.clientX - r.left < r.width / 3 ? nav.prev : nav.next)();
  };
  // The ☰ menu (phones) closes on any tap outside it.
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: Event) => {
      if (!(e.target as HTMLElement).closest(".hdrmenu, .burger")) setMenuOpen(false);
    };
    addEventListener("pointerdown", close);
    return () => removeEventListener("pointerdown", close);
  }, [menuOpen]);
  useEffect(() => {
    const el = boardWrap.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  if (!review || !log || !step || opening) {
    return (
      <OpenScreen
        onText={(t) => openFromText(t)}
        busy={busy}
        error={error}
        pending={
          pending ? (
            <MajsoulBox pending={pending} onReady={() => openFromText(pending.text, pending.kind === "wait")} onCancel={() => setPending(null)} />
          ) : null
        }
        onCancel={review ? () => setOpening(false) : undefined}
        openTitle={review?.title || m.untitled}
        entries={entries}
        currentId={review ? currentId.current : library.current()}
        reviewOpen={!!review}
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

  return (
    <div class="app">
      <header>
        <AppSwitcher />
        <h1>
          <button class="homelink" onClick={() => setOpening(true)} title={m.home} aria-label={m.home}>
            <Logo />
          </button>
        </h1>
        <span class="title">{review.title}</span>
        {review.reviewer ? <span class="sub">{m.reviewedBy(review.reviewer)}</span> : null}
        <span class="spacer" />
        {/* Share stays outside the ☰ menu on phones too. */}
        {!edit ? (
          <button class={`sharebtn ${sharing ? "on" : ""}`} onClick={() => setSharing(!sharing)} aria-expanded={sharing} title={m.shareTitle}>
            <ShareIcon /> <span class="sharelbl">{m.shareBtn}</span>
          </button>
        ) : null}
        <button class={`burger ${menuOpen ? "on" : ""}`} aria-label={m.menu} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          ☰
        </button>
        {/* On desktops these sit in the header as they are; on phones they fold into the ☰ menu. */}
        <div
          class={`hdrmenu ${menuOpen ? "open" : ""}`}
          onClick={(e) => {
            const b = (e.target as HTMLElement).closest("button");
            if (b && !b.classList.contains("gear")) setMenuOpen(false);
          }}
        >
          <label class="hdr">
            <input type="checkbox" checked={handsOpen} onChange={(e) => setHandsOpen(e.currentTarget.checked)} /> {m.allHands}
          </label>
          {edit ? (
            <>
              <span class="hdr editing">{m.editing}</span>
              <button onClick={() => setDetails(true)} title={m.editTip}>
                {m.edit}
              </button>
              <button onClick={cancel} title={m.cancelTip}>
                {m.cancel}
              </button>
              <button class="save" onClick={save} title={m.saveTip}>
                {m.save}
              </button>
            </>
          ) : (
            <>
              <button class="review" onClick={startEdit} title={m.reviewTip}>
                {m.review}
              </button>
              <button onClick={() => setDetails(true)} title={m.editTip}>
                {m.edit}
              </button>
            </>
          )}
          <PrefsMenu prefs={prefs} onChange={changePrefs} />
        </div>
      </header>
      {sharing && !edit ? <SharePanel review={review} stepId={step.id} onClose={() => setSharing(false)} /> : null}
      {details ? <GameDetails review={review} log={baseLog!} onSave={saveDetails} onClose={() => setDetails(false)} /> : null}
      {toast ? <div class="toast">{toast}</div> : null}
      <main>
        <div class="boardcol" ref={boardCol}>
          <div ref={boardWrap} class="boardwrap" onClick={onBoardClick}>
            <Table log={log} step={step} pov={cam} handsOpen={handsOpen} preferredTile={prefTile} actor={actor} players={review.players} onWatch={watchSeat} />
            {reviewing && cam !== pov ? (
              <div class="cambar">
                <span>{m.viewingFrom(seatName(log, cam))}</span>
                <button onClick={() => setCamera(null)}>{m.backToReviewed(seatName(log, pov))}</button>
              </div>
            ) : null}
          </div>
          <Timeline steps={steps} idx={idx} notedSteps={notedSteps} visibleKind={visibleKind} go={go} log={log} />
          <div class="controls">
            <HoldButton act={nav.prevRound} title="PgUp"><NavLabel text={m.prevRound} /></HoldButton>
            <HoldButton act={nav.prevTurn} title={m.prevDecisionTip}><NavLabel text={m.prevDecision} /></HoldButton>
            <HoldButton act={nav.prev} title="←"><NavLabel text={m.prevStep} /></HoldButton>
            <HoldButton act={nav.next} title="→"><NavLabel text={m.nextStep} /></HoldButton>
            <HoldButton act={nav.nextTurn} title={m.nextDecisionTip}><NavLabel text={m.nextDecision} /></HoldButton>
            <HoldButton act={nav.nextRound} title="PgDn"><NavLabel text={m.nextRound} /></HoldButton>
          </div>
          <div class="where">
            <select value={step.roundIndex} onChange={(e) => go(steps.findIndex((s) => s.roundIndex === Number(e.currentTarget.value)))}>
              {log.rounds.map((_, ri) => (
                <option key={ri} value={ri}>
                  {roundLabel(log, ri)}
                </option>
              ))}
            </select>{" "}
            <ActionMenu log={log} steps={steps} step={step} pov={focus} go={go} /> · {describeStep(log, step)}{" "}
            <StepBadge steps={steps} step={step} pov={focus} />
          </div>
        </div>
        {(edit || notes.length > 0) && drawerHidden ? (
          <button class="drawertab" onClick={() => setDrawerHidden(false)} title={m.showNotes}>
            ‹ {m.notesTitle} <span class="count">{notes.length}</span>
          </button>
        ) : null}
        {drawerShown ? (
        <aside class="drawer">
          <div class="drawerhead">
            <b>{m.notesTitle}</b> <span class="count">{notes.length}</span>
            {edit ? (
              <label class="hdrpov" title={m.reviewingTip}>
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
              <span class="dim">{m.notesOn(seatName(log, pov))}</span>
            )}
            <span class="spacer" />
            <button class="hide" onClick={() => setDrawerHidden(true)} title={m.hideNotes} aria-label={m.hideNotes}>
              ›
            </button>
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
          {/* Above the note, so a long note or widget never hides it; phones put it below (style.css). */}
          <NoteIndex notes={notes} steps={steps} log={log} go={go} visibleKind={visibleKind} current={idx} flag={edit ? offMove : undefined} />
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
          <div class="keys">
            <kbd>←</kbd>
            <kbd>→</kbd> {m.keys[0]} · <kbd>↑</kbd>
            <kbd>↓</kbd> {m.keys[1]} · <kbd>PgUp</kbd>
            <kbd>PgDn</kbd> {m.keys[2]} · <kbd>N</kbd>
            <kbd>P</kbd> {m.keys[3]} · {m.keys[4]}
          </div>
        </aside>
        ) : null}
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
  const starts = steps.filter((s) => s.kind === "start");
  const marks = [...notedSteps.entries()].flatMap(([i, as]) => {
    const shown = as.filter((a) => visibleKind(a.kind));
    if (!shown.length) return [];
    const top = shown.reduce((x, y) => (SIZE_RANK[y.kind] > SIZE_RANK[x.kind] ? y : x));
    return [{ i, kind: top.kind }];
  });
  // The hand's big moments, each its own click target: riichi, calls (kan and kita included), wins and draws.
  const events = steps.flatMap((s) =>
    s.callout ? [{ i: s.index, type: s.kind === "riichi" ? "riichi" : s.kind === "win" ? "win" : s.kind === "ryuukyoku" ? "draw" : "call", step: s }] : [],
  );
  // One slim row (reviewer.md, "Slim timeline"): a thin bar per event, notes under them. Where events crowd, that
  // stretch widens so bars stay at least GAP px apart (timeline.ts); clicks and drags map back through the same scale.
  const el = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(760);
  useEffect(() => {
    const ro = new ResizeObserver(() => el.current && setW(el.current.clientWidth));
    if (el.current) ro.observe(el.current);
    return () => ro.disconnect();
  }, []);
  const coarse = matchMedia("(pointer: coarse)").matches;
  const scale = useMemo(() => timelineScale(n, events.map((e) => e.i), W, coarse ? 10 : 6), [n, steps, W, coarse]);
  const X = (i: number) => `${scale.x(i).toFixed(1)}px`;
  // A tap within SNAP px of a bar jumps to its event.
  const SNAP = coarse ? 12 : 6;
  const LABEL = 26;
  // Press anywhere and drag to scrub; a press let go without moving jumps to the nearest bar within SNAP px, else to
  // that point. The drag follows the pointer on the window, so it doesn't depend on staying over the bar.
  const local = (x: number) => x - el.current!.getBoundingClientRect().left;
  const seekTo = (x: number) => go(scale.at(local(x)));
  const nearest = (x: number) => {
    const px = local(x);
    let best: number | undefined, d = SNAP + 0.01;
    for (const e of events) {
      const dd = Math.abs(scale.x(e.i) - px);
      if (dd < d) (d = dd), (best = e.i);
    }
    return best;
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX;
    let dragging = false;
    const move = (mv: PointerEvent) => {
      if (mv.pointerId !== e.pointerId) return;
      if (!dragging && Math.abs(mv.clientX - x0) > 4) dragging = true;
      if (dragging) seekTo(mv.clientX);
    };
    const end = (u: PointerEvent) => {
      if (u.pointerId !== e.pointerId) return;
      if (!dragging && u.type === "pointerup") {
        const hit = nearest(x0);
        if (hit !== undefined) go(hit);
        else seekTo(x0);
      }
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  };
  return (
    <div class="timeline" ref={el} onPointerDown={onPointerDown} title={m.timelineTip}>
      {starts.map((s, k) => {
        // A round label that would run into the next one is left out.
        const room = (k + 1 < starts.length ? scale.x(starts[k + 1]!.index) : W) - scale.x(s.index);
        return (
          <span key={s.id} class="tl-round" style={{ left: X(s.index) }}>
            {room >= LABEL ? <span class="tl-label">{m.roundCompact(log.rounds[s.roundIndex]!.round, log.rounds[s.roundIndex]!.honba)}</span> : null}
          </span>
        );
      })}
      {events.map((e) => (
        <button
          key={e.step.id}
          type="button"
          class={`tl-ev e-${e.type} ${e.i === idx ? "on" : ""}`}
          style={{ left: X(e.i), width: `${Math.max(4, scale.gap)}px`, marginLeft: `${-Math.max(4, scale.gap) / 2}px` }}
          title={`${roundLabel(log, e.step.roundIndex)}: ${describeStep(log, e.step)}`}
          // Pointer presses are handled by the timeline (above); this is for the keyboard.
          onClick={(ev) => ev.detail === 0 && go(e.i)}
        />
      ))}
      {marks.map((mk) => (
        <span key={mk.i} class={`tl-mark k-${mk.kind}`} style={{ left: X(mk.i) }} />
      ))}
      <span class="tl-cursor" style={{ left: X(idx) }} />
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
  // Long lists scroll inside their own box: keep the current note's row in view.
  const ul = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const box = ul.current;
    const li = box?.querySelector<HTMLElement>("li.cur");
    if (!box || !li) return;
    const by = li.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (by < 0) box.scrollTop += by;
    else if (by + li.offsetHeight > box.clientHeight) box.scrollTop += by + li.offsetHeight - box.clientHeight;
  }, [current]);
  if (!list.length) return null;
  return (
    // Unfolded to start with, so a reader sees where the notes are (owner, 2026-12-23).
    <details class="index" open>
      <summary>
        {m.allNotes(list.length)} <span class="dim">{m.allNotesTip}</span>
      </summary>
      <ul ref={ul}>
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

/** Built for kai-edge.jong.pro, which runs main ahead of the next release (D-034). */
const EDGE = !!import.meta.env.VITE_EDGE;

/** The logo: 解 ("to understand, to solve" — kai) beside the name. */
function Logo() {
  return (
    <span class="logo">
      <span class="logo-kanji" lang="ja">
        解
      </span>
      <span class="logo-name">Kai</span>
      {EDGE ? <span class="logo-edge">edge</span> : null}
    </span>
  );
}

/** Share: three linked nodes, drawn in the text colour. */
function ShareIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  );
}

const SAMPLES = import.meta.glob(["../../../data/logs/*.tenhou6.json", "../../../data/logs/*.kai-log.json"], { query: "?raw", import: "default" }) as Record<
  string,
  () => Promise<string>
>;
/** Samples that show a feature, listed after the hanchan. */
const special = (path: string) => !path.split("/").pop()!.startsWith("majsoul");

/** Home (reviewer.md "Viewing and reviewing"): what Kai is, importing a log, your reviews and samples. */
function OpenScreen({
  onText,
  error,
  pending,
  onCancel,
  openTitle,
  busy,
  entries,
  currentId,
  reviewOpen,
  onOpenSaved,
  onDelete,
  prefs,
  onPrefs,
}: {
  reviewOpen: boolean;
  prefs: Prefs;
  onPrefs: (p: Prefs) => void;
  onText: (t: string) => void;
  error: string;
  /** Shown under the import box while a Mahjong Soul game waits. */
  pending: ComponentChildren;
  onCancel?: () => void;
  openTitle: string;
  busy: boolean;
  entries: LibraryEntry[];
  currentId: string | null;
  onOpenSaved: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const samples = Object.entries(SAMPLES).sort(([a], [b]) => (special(a) ? 1 : 0) - (special(b) ? 1 : 0) || a.localeCompare(b));
  let hanchan = 0;
  return (
    <>
      <header class="openbar">
        <AppSwitcher />
        <h1>
          <Logo />
        </h1>
        <span class="spacer" />
        <PrefsMenu prefs={prefs} onChange={onPrefs} />
      </header>
      <div class="home">
        <div class="homemain">
          <div class="homehead">
            <span class="logo-kanji big" lang="ja" aria-hidden="true">
              解
            </span>
            <h1>Kai</h1>
          </div>
          <p class="tagline">{m.homeTagline}</p>
          <p class="homedesc">{m.homeDesc}</p>
          {onCancel ? (
            <button class="back" onClick={onCancel}>
              ← {m.backTo(openTitle)}
            </button>
          ) : null}
          <div class="importbox">
            <b>{m.importTitle}</b>
            <div class="importrow">
              <textarea
                value={text}
                rows={2}
                aria-label={m.importTitle}
                placeholder={m.importPh}
                onInput={(e) => setText(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && text.trim()) {
                    e.preventDefault();
                    onText(text);
                  }
                }}
              />
              <button class="primary" disabled={!text.trim() || busy} onClick={() => onText(text)}>
                {busy ? m.fetching : m.openBtn}
              </button>
            </div>
            <div class="importfoot">
              <button onClick={() => file.current?.click()}>{m.chooseFile}</button>
              <span class="dim">{m.importFiles}</span>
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
            {error ? <p class="error">{error}</p> : null}
            {pending}
          </div>
          <div class="homesteps">
            {m.homeSteps.map(([t, d], i) => (
              <div key={i}>
                <b>
                  {i + 1} · {t}
                </b>
                <span class="dim">{d}</span>
              </div>
            ))}
          </div>
        </div>
        <div class="homeside">
          <YourReviews entries={entries} currentId={currentId} reviewOpen={reviewOpen} onOpen={onOpenSaved} onDelete={onDelete} />
          {samples.length ? (
            <div class="samples">
              <b>{m.samplesTitle}</b>
              {samples.map(([path, load]) => {
                const stem = path.split("/").pop()!;
                if (!special(path)) hanchan++;
                return (
                  <button key={path} class="sample" onClick={async () => onText(await load())}>
                    {m.sampleName(stem, hanchan)}
                  </button>
                );
              })}
            </div>
          ) : null}
          <p class="homefoot dim">
            {m.homeFoot.split("jong.pro")[0]}
            <a href="https://jong.pro/">jong.pro</a>
            {m.homeFoot.split("jong.pro").slice(1).join("jong.pro")}
          </p>
        </div>
      </div>
    </>
  );
}

function YourReviews({
  entries,
  currentId,
  reviewOpen,
  onOpen,
  onDelete,
}: {
  reviewOpen: boolean;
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
                {e.id === currentId ? ` · ${reviewOpen ? m.openNow : m.lastOpen}` : ""}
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

/** A stepping button's label: the word on top and its arrows on the line below, so every button's arrows line up. */
/**
 * A step button that repeats while held, as a key does: once on press, then after a pause every REPEAT_MS until let
 * go. Keyboard presses (Enter, Space) still go through click.
 */
const HOLD_MS = 400, REPEAT_MS = 110;
function HoldButton({ act, title, children }: { act: () => void; title: string; children: ComponentChildren }) {
  const timer = useRef<number | undefined>(undefined);
  const stop = () => {
    clearTimeout(timer.current);
    clearInterval(timer.current);
    timer.current = undefined;
  };
  useEffect(() => stop, []);
  // The latest action, so a long hold keeps working as the page re-renders.
  const latest = useRef(act);
  latest.current = act;
  return (
    <button
      title={title}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        stop();
        latest.current();
        timer.current = window.setTimeout(() => {
          timer.current = window.setInterval(() => latest.current(), REPEAT_MS);
        }, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.detail === 0 && act()}
    >
      {children}
    </button>
  );
}

function NavLabel({ text }: { text: string }) {
  const arrows = text.match(/[◀▶]+/)?.[0] ?? "";
  const word = text.replace(arrows, "").trim();
  return (
    <span class="navlabel">
      <span>{word}</span>
      <span class="arr">{arrows}</span>
    </span>
  );
}
