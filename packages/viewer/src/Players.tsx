/** The editor's Players panel: a display name and a badge picture for each seat, kept in the review. */
import type { GameLog } from "@kai/engine";
import { m } from "./i18n.ts";
import { NAME_MAX, PICTURE_MAX, safePicture, type PlayerInfo } from "./review.ts";

export function PlayersPanel({ log, players, onChange }: { log: GameLog; players?: PlayerInfo[]; onChange: (p: PlayerInfo[] | undefined) => void }) {
  const rows = Array.from({ length: log.players }, (_, i) => players?.[i] ?? {});
  const set = (i: number, p: PlayerInfo) => {
    const next = rows.map((r, j) => (j === i ? p : r)).map((r) => ({ ...(r.name ? { name: r.name } : {}), ...(r.picture ? { picture: r.picture } : {}) }));
    onChange(next.some((r) => r.name || r.picture) ? next : undefined);
  };
  return (
    <div class="players-panel">
      <table>
        <tbody>
          {rows.map((r, i) => {
            const bad = !!r.picture && !safePicture(r.picture);
            return (
              <tr key={i}>
                <td class="dim">{log.names[i] || m.seat(i)}</td>
                <td>
                  <input
                    value={r.name ?? ""}
                    maxLength={NAME_MAX}
                    placeholder={m.playerNamePh}
                    onInput={(e) => set(i, { ...r, name: e.currentTarget.value || undefined })}
                  />
                </td>
                <td>
                  <input
                    class={`url ${bad ? "bad" : ""}`}
                    value={r.picture ?? ""}
                    maxLength={PICTURE_MAX}
                    placeholder={m.pictureUrlPh}
                    onInput={(e) => set(i, { ...r, picture: e.currentTarget.value.trim() || undefined })}
                  />
                  {bad ? <span class="warn">{m.pictureBad}</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div class="dim">{m.playersNote}</div>
    </div>
  );
}
