/** Under the import box while a Mahjong Soul game waits for the next allowed fetch (docs/design/majsoul-fetch.md). */
import { useEffect, useState } from "preact/hooks";
import { m } from "./i18n.ts";

export function MajsoulWait({ until, onReady, onCancel }: { until: number; onReady: () => void; onCancel: () => void }) {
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
  return (
    <div class="msbox" role="status">
      <span>{m.msWait(secs)}</span>
      <button onClick={onCancel}>{m.cancel}</button>
    </div>
  );
}
