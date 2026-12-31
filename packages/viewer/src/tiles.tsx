/** Tile images (FluffyStuff, CC0) as CSS data URIs, and tile-code parsing for note text. */
import { FLOWERS, isFlower, isHonor, isRed, isUnknown, num, POCCHI, suit, tileName, type Tile } from "@kai/engine";
import type { ComponentChildren } from "preact";
import { m } from "./i18n.ts";

const svgs = import.meta.glob("../../../assets/tiles/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const svg = (name: string) => svgs[`../../../assets/tiles/${name}.svg`]!;
const url = (name: string) => `url("data:image/svg+xml,${encodeURIComponent(svg(name)).replace(/'/g, "%27")}")`;

const HONOR_ART = ["Ton", "Nan", "Shaa", "Pei", "Haku", "Hatsu", "Chun"];

export function art(t: Tile): string {
  if (isFlower(t)) return "Flower";
  if (t === POCCHI) return "Pocchi";
  if (isHonor(t)) return HONOR_ART[num(t) - 1]!;
  return `${["Man", "Pin", "Sou"][suit(t)]}${num(t)}${isRed(t) ? "-Dora" : ""}`;
}

const ALL: Tile[] = [...[11, 21, 31].flatMap((b) => [...Array(9).keys()].map((i) => b + i)), 51, 52, 53, 41, 42, 43, 44, 45, 46, 47, POCCHI, FLOWERS[0]!];

/** Install the tile stylesheet once. */
export function installTileCss(): void {
  if (document.getElementById("tile-css")) return;
  const css =
    `:root{--front:${url("Front")}}\n.x-Back{background:${url("Back")} center/100% 100% no-repeat!important}\n` +
    ALL.map((t) => `.x-${art(t)}{--f:${url(art(t))}}`).join("\n");
  const el = document.createElement("style");
  el.id = "tile-css";
  el.textContent = css;
  document.head.appendChild(el);
}

/** Readable tile name: "5m", "red 5p", "East" (Japanese: "5萬", "赤5筒", "東"). */
export function longName(t: Tile): string {
  if (isUnknown(t)) return m.unseenTile;
  if (isFlower(t)) return m.flowerTile;
  if (t === POCCHI) return m.pocchiTile;
  return m.tile(isHonor(t) ? 3 : suit(t), num(t), isRed(t), isHonor(t));
}

export function T({ t, cls = "", title }: { t: Tile; cls?: string; title?: string }) {
  // A tile nobody saw (kai-log `?`): a back with a mark, so it reads apart from a hidden tile.
  if (isUnknown(t)) return <span class={`t x-Back unk ${cls}`} title={title ?? m.unseenTile} role="img" aria-label={m.unseenTile} />;
  const name = title ?? longName(t);
  return <span class={`t x-${art(t)} ${cls}`} title={name} role="img" aria-label={name} />;
}

export function Back({ cls = "" }: { cls?: string }) {
  return <span class={`t x-Back ${cls}`} role="img" aria-label={m.hiddenTile} />;
}

const HONOR_CODES: Record<string, Tile> = { E: 41, S: 42, W: 43, N: 44, Wh: 45, Gr: 46, Rd: 47, P: 45, F: 46, C: 47 };

/** "4p" → 24, "0m" → 51, "E"/"Wh" → honors, "3z" → 43. Undefined if not a tile. */
export function parseTileName(s: string): Tile | undefined {
  if (s in HONOR_CODES) return HONOR_CODES[s];
  const m = /^([0-9])([mpszf])$/.exec(s);
  if (!m) return undefined;
  const n = Number(m[1]);
  if (m[2] === "z") return n === 0 ? POCCHI : n <= 7 ? 40 + n : undefined;
  if (m[2] === "f") return FLOWERS[n - 1];
  if (n === 0) return { m: 51, p: 52, s: 53 }[m[2] as "m" | "p" | "s"];
  return ("mps".indexOf(m[2]!) + 1) * 10 + n;
}

/** "[123m]" / "[0p]" / "[E]" → tiles. */
function parseGroup(s: string): Tile[] | undefined {
  if (s in HONOR_CODES) return [HONOR_CODES[s]!];
  const m = /^([0-9]+)([mpszf])$/.exec(s);
  if (!m) return undefined;
  const out = [...m[1]!].map((d) => parseTileName(d + m[2]));
  return out.every((x) => x !== undefined) ? (out as Tile[]) : undefined;
}

export { tileName };

/**
 * Note text → elements. Blank lines separate paragraphs; **bold**; [text](https://…) and bare https links; tile codes
 * render as tiles: bare "4p", "0m", or bracketed groups "[456s]", "[E]", "[Wh]".
 */
export function RichText({ text }: { text: string }) {
  const paras = text.split(/\n\s*\n/).filter((p) => p.trim());
  return (
    <>
      {paras.map((p, i) => (
        <p key={i}>{inline(p)}</p>
      ))}
    </>
  );
}

const TOKEN = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)]+)|\[([0-9]+[mpszf]|E|S|W|N|Wh|Gr|Rd)\]|\b([0-9][mps])\b|\n/g;

function inline(s: string): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let last = 0;
  let k = 0;
  for (const m of s.matchAll(TOKEN)) {
    if (m.index! > last) out.push(s.slice(last, m.index));
    last = m.index! + m[0].length;
    if (m[1] !== undefined) out.push(<b key={k++}>{inline(m[1])}</b>);
    else if (m[2] !== undefined) out.push(<a key={k++} href={m[3]} target="_blank" rel="noopener noreferrer">{m[2]}</a>);
    else if (m[4] !== undefined) out.push(<a key={k++} href={m[4]} target="_blank" rel="noopener noreferrer">{m[4]}</a>);
    else if (m[5] !== undefined || m[6] !== undefined) {
      const tiles = parseGroup((m[5] ?? m[6])!);
      if (tiles) out.push(<span class="inl" key={k++}>{tiles.map((t, i) => <T key={i} t={t} />)}</span>);
      else out.push(m[0]);
    } else out.push(<br key={k++} />);
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
