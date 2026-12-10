/**
 * Edit (reviewer.md "Viewing and reviewing"): the game's details, apart from the notes. Title, reviewer, and each
 * player's display name and picture (a URL only: no uploads, owner 2026-12-10). Later: felt, tile backs, tile faces.
 * Works on a copy; Save hands it back.
 */
import type { GameLog } from "@kai/engine";
import { useEffect, useState } from "preact/hooks";
import { m } from "./i18n.ts";
import { PlayersPanel } from "./Players.tsx";
import type { Review } from "./review.ts";

export function GameDetails({ review, log, onSave, onClose }: { review: Review; log: GameLog; onSave: (r: Review) => void; onClose: () => void }) {
  const [r, setR] = useState<Review>(() => structuredClone(review));
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div class="modalback" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div class="modal" role="dialog" aria-label={m.gameDetails}>
        <div class="sharehead">
          <b>{m.gameDetails}</b>
          <button class="x" onClick={onClose} aria-label={m.close}>
            ✕
          </button>
        </div>
        <div class="detailgrid">
          <label>
            {m.titlePh}
            <input value={r.title} placeholder={m.titlePh} onInput={(e) => setR({ ...r, title: e.currentTarget.value })} />
          </label>
          <label>
            {m.reviewerPh}
            <input value={r.reviewer} placeholder={m.reviewerPh} onInput={(e) => setR({ ...r, reviewer: e.currentTarget.value })} />
          </label>
        </div>
        <b class="sublabel">{m.players}</b>
        <PlayersPanel log={log} players={r.players} onChange={(players) => setR({ ...r, players })} />
        <div class="modalbtns">
          <button onClick={onClose}>{m.cancel}</button>
          <button class="primary" onClick={() => onSave(r)}>
            {m.save}
          </button>
        </div>
      </div>
    </div>
  );
}
