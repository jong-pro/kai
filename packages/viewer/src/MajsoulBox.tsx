/**
 * Under the import box when a Mahjong Soul game can't be fetched right away (docs/design/majsoul-fetch.md): a countdown
 * to the next allowed fetch, or a field for a new token.
 */
import { useEffect, useState } from "preact/hooks";
import { m } from "./i18n.ts";
import { saveMajsoulToken } from "./majsoul.ts";

export type MajsoulPending = { kind: "wait"; until: number } | { kind: "token" };

export function MajsoulBox({ pending, onReady, onCancel }: { pending: MajsoulPending; onReady: () => void; onCancel: () => void }) {
  return (
    <div class="msbox" role="status">
      {pending.kind === "wait" ? <Countdown until={pending.until} onReady={onReady} /> : <TokenForm onSaved={onReady} />}
      <button onClick={onCancel}>{m.cancel}</button>
    </div>
  );
}

function Countdown({ until, onReady }: { until: number; onReady: () => void }) {
  const left = () => Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const [secs, setSecs] = useState(left);
  useEffect(() => {
    const tick = setInterval(() => {
      setSecs(left());
      if (left() > 0) return;
      clearInterval(tick);
      onReady();
    }, 250);
    return () => clearInterval(tick);
  }, [until]);
  return <span>{m.msWait(secs)}</span>;
}

function TokenForm({ onSaved }: { onSaved: () => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<"" | "saving" | "invalid" | "failed">("");
  const save = async () => {
    setState("saving");
    try {
      if (await saveMajsoulToken(text)) return onSaved();
      setState("invalid");
    } catch {
      setState("failed");
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() && state !== "saving") void save();
      }}
    >
      <label>
        {m.msToken}
        <input type="password" autocomplete="off" value={text} placeholder={m.msTokenPh} onInput={(e) => setText(e.currentTarget.value)} />
      </label>
      <button class="primary" disabled={!text.trim() || state === "saving"}>
        {m.msTokenSave}
      </button>
      {state === "invalid" || state === "failed" ? <span class="error">{state === "invalid" ? m.msTokenBad : m.msTokenFailed}</span> : null}
    </form>
  );
}
