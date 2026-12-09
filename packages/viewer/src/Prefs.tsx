/** The ⚙ preferences menu: interface language, yaku names and sound, kept in this browser. */
import { useEffect, useRef, useState } from "preact/hooks";
import { m, type Lang, type Prefs } from "./i18n.ts";
import { discardSound } from "./sound.ts";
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
        ⚙<span class="gearlabel"> {m.prefs}</span>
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
          <label class="check">
            <input type="checkbox" checked={prefs.sound} onChange={(e) => onChange({ ...prefs, sound: e.currentTarget.checked })} />
            {m.sound}
          </label>
          <label>
            {m.volume}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.volume}
              disabled={!prefs.sound}
              onChange={(e) => {
                onChange({ ...prefs, volume: Number(e.currentTarget.value) });
                discardSound();
              }}
            />
          </label>
          <div class="dim">{m.prefsNote}</div>
          <div class="dim">{m.voiceCredit}</div>
        </div>
      ) : null}
    </span>
  );
}
