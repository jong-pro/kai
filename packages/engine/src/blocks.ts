/**
 * Block analysis (the "five-block" view): split a hand into complete sets, partial sets (ryanmen, kanchan,
 * penchan, pairs) and floaters. Among the splits with the best shanten, prefer the one with the most blocks — that's
 * the count RiichiBook Ch. 4 and the owner's "6 blocks" reviews use.
 */
import { fromKind, type Tile } from "./tiles.ts";

export type BlockType = "set" | "run" | "pair" | "ryanmen" | "penchan" | "kanchan" | "float";

export interface Block {
  type: BlockType;
  /** Tile kinds (0–33) in the block. */
  kinds: number[];
}

export interface BlockSplit {
  blocks: Block[];
  /** Non-floater blocks, including called melds. */
  count: number;
  complete: number;
  partial: number;
  pairs: number;
  floats: number;
}

const RANK: Record<BlockType, number> = { set: 6, run: 6, ryanmen: 4, pair: 3, kanchan: 2, penchan: 1, float: 0 };

/** Shape quality of a block, higher is better (RMS §1.1 order: penchan < kanchan < pair < ryanmen < complete). */
export function blockRank(b: Block): number {
  if (b.type === "kanchan") {
    const n = b.kinds[0]! % 9;
    return n === 0 || n === 6 ? 1.5 : 2; // outer kanchan (13, 79) below inner
  }
  return RANK[b.type];
}

export function splitBlocks(counts: number[], melds = 0): BlockSplit {
  const c = [...counts];
  const cur: Block[] = [];
  let best: { score: number[]; blocks: Block[] } | undefined;
  const evaluate = () => {
    const complete = cur.filter((b) => b.type === "set" || b.type === "run").length + melds;
    const pairs = cur.filter((b) => b.type === "pair").length;
    const partial = cur.filter((b) => b.type !== "set" && b.type !== "run" && b.type !== "float").length;
    const noHead = 8 - 2 * complete - Math.min(partial, 4 - complete);
    const withHead = pairs > 0 ? 7 - 2 * complete - Math.min(partial - 1, 4 - complete) : Infinity;
    const shanten = Math.min(noHead, withHead);
    const count = complete + partial;
    const score = [-shanten, count, complete, cur.reduce((n, b) => n + blockRank(b), 0)];
    if (!best || cmp(score, best.score) > 0) best = { score, blocks: [...cur] };
  };
  const rec = (i: number) => {
    while (i < 34 && c[i] === 0) i++;
    if (i === 34) return evaluate();
    const suited = i < 27;
    const pos = i % 9;
    const take = (type: BlockType, ks: number[]) => {
      for (const k of ks) c[k]!--;
      cur.push({ type, kinds: ks });
      rec(i);
      cur.pop();
      for (const k of ks) c[k]!++;
    };
    if (c[i]! >= 3) take("set", [i, i, i]);
    if (suited && pos <= 6 && c[i + 1]! > 0 && c[i + 2]! > 0) take("run", [i, i + 1, i + 2]);
    if (c[i]! >= 2) take("pair", [i, i]);
    if (suited && pos <= 7 && c[i + 1]! > 0) take(pos === 0 || pos === 7 ? "penchan" : "ryanmen", [i, i + 1]);
    if (suited && pos <= 6 && c[i + 2]! > 0) take("kanchan", [i, i + 2]);
    take("float", [i]);
  };
  rec(0);
  const blocks = best!.blocks;
  return {
    blocks,
    count: blocks.filter((b) => b.type !== "float").length + melds,
    complete: blocks.filter((b) => b.type === "set" || b.type === "run").length + melds,
    partial: blocks.filter((b) => b.type !== "set" && b.type !== "run" && b.type !== "float").length,
    pairs: blocks.filter((b) => b.type === "pair").length,
    floats: blocks.filter((b) => b.type === "float").length,
  };
}

function cmp(a: number[], b: number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return 0;
}

export function blockName(b: Block): string {
  const t = b.kinds.map(fromKind);
  const suit = t[0]! > 40 ? "z" : "mps"[Math.floor(t[0]! / 10) - 1]!;
  return t.map((x: Tile) => x % 10).join("") + suit;
}
