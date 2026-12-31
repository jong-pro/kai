/**
 * Share (reviewer.md "Viewing and reviewing"): one popup, after Google Forms' "Send" link tab. The long link, which
 * carries the whole review in the URL, comes first with its length; "Shorten URL" swaps it for an l.jong.pro link
 * (D-024), made once per link; Copy copies whichever is showing. The link opens the review from the start (its first
 * note, if any) unless "Link to this specific move" is ticked. Below the link, the game alone can be copied as a
 * tenhou.net/6 log (D-038), or the button says on hover (or a tap) why it can't.
 */
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { describeBlocks } from "./describe.ts";
import { m } from "./i18n.ts";
import { encodeShare, makeHash, reviewTenhou6, type Review } from "./review.ts";
import { createShort } from "./short.ts";

/** Discord's message limit, the tightest place people paste links. */
const CHAT_LIMIT = 2000;

export function SharePanel({ review, stepId, onClose }: { review: Review; stepId: string; onClose: () => void }) {
  const [payload, setPayload] = useState("");
  /** Short links made so far, by the hash they store. */
  const [shorts, setShorts] = useState<Record<string, string>>({});
  const [toMove, setToMove] = useState(false);
  const [shorten, setShorten] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedT6, setCopiedT6] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const t6 = useMemo(() => {
    const { log, out } = reviewTenhou6(review);
    return out.json ? { text: JSON.stringify(out.json) } : { why: describeBlocks(log, out.blocks) };
  }, [review]);

  const hashFor = (move: boolean) => (payload ? makeHash(move ? stepId : undefined, payload) : "");
  const hash = hashFor(toMove);
  const long = hash && `${location.origin}${location.pathname}${hash}`;
  const short = shorts[hash];

  useEffect(() => {
    let live = true;
    encodeShare(review).then((p) => live && setPayload(p));
    return () => {
      live = false;
    };
  }, [review]);

  // Stepping on with the popup open changes a link to the move: back to the long link, so each step isn't uploaded.
  useEffect(() => {
    setCopied(false);
    if (toMove) setShorten(false);
  }, [stepId]);

  // Close on Escape or a press outside.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const down = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!box.current?.contains(t) && !t.closest(".sharebtn")) onClose();
    };
    addEventListener("keydown", key);
    addEventListener("pointerdown", down);
    return () => {
      removeEventListener("keydown", key);
      removeEventListener("pointerdown", down);
    };
  }, [onClose]);

  const update = async (move: boolean, on: boolean) => {
    setToMove(move);
    setShorten(on);
    setCopied(false);
    setError("");
    const h = hashFor(move);
    if (!on || shorts[h] || !h) return;
    setBusy(true);
    try {
      const url = await createShort(h.slice(1));
      setShorts((s) => ({ ...s, [h]: url }));
    } catch (e) {
      setShorten(false);
      setError(m.shortFailed((e as Error).message === "rate_limited" ? m.shortBusy : (e as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const link = shorten && short ? short : long;
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      prompt(m.copyLink, link);
    }
  };

  const copyT6 = async () => {
    setCopiedT6(false);
    setError(t6.why ?? "");
    if (t6.text === undefined) return;
    try {
      await navigator.clipboard.writeText(t6.text);
      setCopiedT6(true);
    } catch {
      prompt(m.copyT6Prompt, t6.text);
    }
  };

  return (
    <div class="sharepop" role="dialog" aria-label={m.shareTitle} ref={box}>
      <div class="sharehead">
        <b>{m.shareTitle}</b>
        <button class="x" onClick={onClose} aria-label={m.close}>
          ✕
        </button>
      </div>
      <label class="sharelabel" for="sharelink">
        {m.linkLabel}
      </label>
      <input id="sharelink" readOnly value={busy ? m.shortening : link} onFocus={(e) => e.currentTarget.select()} />
      {link && !(shorten && short) ? <div class="dim">{m.linkLength(link.length, link.length <= CHAT_LIMIT)}</div> : null}
      <div class="sharerow">
        <label>
          <input type="checkbox" checked={toMove} disabled={busy || !long} onChange={(e) => update(e.currentTarget.checked, shorten)} /> {m.linkToMove(stepId)}
        </label>
      </div>
      <div class="sharerow">
        <label>
          <input type="checkbox" checked={shorten} disabled={busy || !long} onChange={(e) => update(toMove, e.currentTarget.checked)} /> {m.shortenUrl}
        </label>
        <button class="primary" disabled={!link || busy} onClick={copy}>
          {copied ? m.copied : m.copy}
        </button>
      </div>
      <div class="sharerow">
        <button class="copyt6" aria-disabled={t6.why !== undefined} title={t6.why ?? m.copyT6Tip} onClick={copyT6}>
          {copiedT6 ? m.copied : m.copyT6}
        </button>
      </div>
      {error ? <div class="error">{error}</div> : null}
      <div class="sharenote dim">{m.shareNote}</div>
    </div>
  );
}
