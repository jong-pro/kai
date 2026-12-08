/** The ⚙ preferences menu: interface language and yaku names, kept in this browser. */
import { useEffect, useRef, useState } from "preact/hooks";
import { m, type Lang, type Prefs } from "./i18n.ts";
import type { YakuNameSet } from "./yakuNames.ts";

const SETS: YakuNameSet[] = ["ja", "romaji", "ema", "thorough", "majsoul"];

export function PrefsMenu({ prefs, onChange }: { prefs: Prefs; onChange: (p: Prefs) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("mousedown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("mousedown", close);
      removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <span class="prefs" ref={box}>
      <button class="gear" title={m.prefs} aria-label={m.prefs} onClick={() => setOpen(!open)}>
        ⚙
      </button>
      {open ? (
        <div class="prefsbox" role="dialog" aria-label={m.prefs}>
          <label>
            {m.language}
            <select value={prefs.lang} onChange={(e) => onChange({ ...prefs, lang: e.currentTarget.value as Lang })}>
              <option value="en">English</option>
              <option value="ja">日本語</option>
            </select>
          </label>
          <label>
            {m.yakuNames}
            <select value={prefs.yaku} onChange={(e) => onChange({ ...prefs, yaku: e.currentTarget.value as Prefs["yaku"] })}>
              <option value="auto">{m.yakuAuto}</option>
              {SETS.map((k) => (
                <option key={k} value={k}>
                  {m.yakuSets[k]}
                </option>
              ))}
            </select>
          </label>
          <div class="dim">{m.prefsNote}</div>
        </div>
      ) : null}
    </span>
  );
}
