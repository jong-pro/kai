/**
 * Share (reviewer.md "Viewing and reviewing"): one popup, after Google Forms' "Send" link tab. The long link, which
 * carries the whole review in the URL, comes first with its length; "Shorten URL" swaps it for an l.jong.pro link
 * (D-024), made once per popup; Copy copies whichever is showing.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { m } from "./i18n.ts";
import { encodeShare, makeHash, type Review } from "./review.ts";
import { createShort } from "./short.ts";

/** Discord's message limit, the tightest place people paste links. */
const CHAT_LIMIT = 2000;

export function SharePanel({ review, stepId, onClose }: { review: Review; stepId: string; onClose: () => void }) {
  const [long, setLong] = useState("");
  const [short, setShort] = useState("");
  const [shorten, setShorten] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const hash = useRef("");

  useEffect(() => {
    let live = true;
    encodeShare(review).then((payload) => {
      if (!live) return;
      hash.current = makeHash(stepId, payload);
      setLong(`${location.origin}${location.pathname}${hash.current}`);
    });
    return () => {
      live = false;
    };
  }, [review, stepId]);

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

  const toggle = async (on: boolean) => {
    setShorten(on);
    setCopied(false);
    setError("");
    if (!on || short || !hash.current) return;
    setBusy(true);
    try {
      setShort(await createShort(hash.current.slice(1)));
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
          <input type="checkbox" checked={shorten} disabled={busy || !long} onChange={(e) => toggle(e.currentTarget.checked)} /> {m.shortenUrl}
        </label>
        <button class="primary" disabled={!link || busy} onClick={copy}>
          {copied ? m.copied : m.copy}
        </button>
      </div>
      {error ? <div class="error">{error}</div> : null}
      <div class="sharenote dim">{m.shareNote}</div>
    </div>
  );
}
