/**
 * The slim timeline's scale (reviewer.md, "Slim timeline"): step index → x in px and back. Steps sit evenly, except
 * that where events crowd, the stretch between two of them widens to at least `gap` px and the quiet stretches shrink
 * to pay for it. A crowded game on a narrow screen gets as much gap as fits.
 */
export interface TimelineScale {
  /** The x (px) of step `i`. */
  x: (i: number) => number;
  /** The step nearest to x (px). */
  at: (px: number) => number;
  /** The gap actually kept between neighbouring events. */
  gap: number;
}

export function timelineScale(n: number, events: number[], width: number, gap: number): TimelineScale {
  const last = Math.max(1, n - 1);
  const ev = new Set(events.filter((i) => i >= 0 && i <= last));
  const g = ev.size ? Math.min(gap, (width * 0.85) / ev.size) : gap;
  const keys = [...new Set([0, last, ...ev])].sort((a, b) => a - b);
  const lens = keys.slice(1).map((k, j) => k - keys[j]!);
  const need = lens.map((_, j) => (ev.has(keys[j]!) && ev.has(keys[j + 1]!) ? g : 0));
  // Fix the stretches that would come out narrower than they need at the even scale, then share what's left among
  // the rest; repeat until none is short.
  const fixed = lens.map(() => false);
  let scale = width / last;
  for (;;) {
    const free = lens.reduce((t, l, j) => t + (fixed[j] ? 0 : l), 0);
    const room = width - need.reduce((t, w, j) => t + (fixed[j] ? w : 0), 0);
    if (free <= 0) break;
    scale = Math.max(0, room / free);
    let changed = false;
    lens.forEach((l, j) => {
      if (!fixed[j] && l * scale < need[j]!) changed = fixed[j] = true;
    });
    if (!changed) break;
  }
  const xs = [0];
  lens.forEach((l, j) => xs.push(xs[j]! + (fixed[j] ? need[j]! : l * scale)));
  const seg = (i: number) => {
    let lo = 0, hi = keys.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (keys[mid]! <= i) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const x = (i: number) => {
    const c = Math.max(0, Math.min(last, i));
    const j = seg(c);
    const a = keys[j]!, b = keys[j + 1]!;
    return xs[j]! + (xs[j + 1]! - xs[j]!) * ((c - a) / (b - a));
  };
  const at = (px: number) => {
    const p = Math.max(0, Math.min(xs[xs.length - 1]!, px));
    let j = 0;
    while (j < xs.length - 2 && xs[j + 1]! < p) j++;
    const w = xs[j + 1]! - xs[j]!;
    const a = keys[j]!, b = keys[j + 1]!;
    return Math.round(a + (w > 0 ? ((p - xs[j]!) / w) * (b - a) : 0));
  };
  return { x, at, gap: g };
}
