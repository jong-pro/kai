import { useEffect, useRef, useState } from "preact/hooks";
import { JONG_APPS } from "./apps.ts";
import { m, prefs } from "./i18n.ts";

/**
 * The ▾ left of the logo: hover (or focus, or tap) to list the jong.pro apps, each with its kanji, name and one
 * line. Kai is marked as the current app; the others link to their sites. Same design as log.jong.pro's header.
 */
export function AppSwitcher() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  // Touch browsers fire mouseenter/focus right before the click: a click just after opening keeps it open.
  const openedAt = useRef(0);
  // Opened by a click or tap: stays open until a click outside, Escape or ▾ again (mouseleave ignored).
  const pinned = useRef(false);

  useEffect(() => {
    if (!open) {
      pinned.current = false;
      return;
    }
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const show = () => {
    clearTimeout(timer.current);
    if (!open) openedAt.current = Date.now();
    setOpen(true);
  };
  const hide = () => {
    if (!pinned.current) timer.current = setTimeout(() => setOpen(false), 150);
  };
  const l = prefs.lang;

  return (
    <div
      class="appsw"
      ref={root}
      onMouseEnter={show}
      onMouseLeave={hide}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      onFocusOut={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        class={`appsw-btn ${open ? "on" : ""}`}
        aria-label={m.switchApp}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          const next = open && Date.now() - openedAt.current < 400 ? true : !open;
          pinned.current = next;
          setOpen(next);
        }}
        onFocus={show}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
      {open ? (
        <div class="appsw-menu" role="menu" aria-label={m.switchApp}>
          {JONG_APPS.map((a) => {
            const here = a.id === "kai";
            const body = (
              <>
                <span class="appsw-mark" lang="ja" aria-hidden="true" style={{ background: a.mark }}>
                  {a.kanji}
                </span>
                <span class="appsw-text">
                  <span class="appsw-name">
                    {a.name}
                    {here ? <span class="appsw-here"> · {m.youAreHere}</span> : null}
                  </span>
                  <span class="appsw-line">{a.line[l]}</span>
                </span>
              </>
            );
            return here ? (
              <div key={a.id} class="appsw-item here" role="menuitem" aria-current="page" aria-disabled="true">
                {body}
              </div>
            ) : (
              <a key={a.id} class="appsw-item" role="menuitem" href={a.url}>
                {body}
              </a>
            );
          })}
          <span class="appsw-foot">jong.pro</span>
        </div>
      ) : null}
    </div>
  );
}
