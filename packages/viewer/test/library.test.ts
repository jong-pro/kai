import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Library, gameId } from "../src/library.ts";
import { newReview, serialize, type Review } from "../src/review.ts";

class MemStore implements Storage {
  m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  clear() {
    this.m.clear();
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}

const mjlog = readFileSync(new URL("../../../data/fixtures/tenhou/2026111205gm-0019-0000-90cefc50.mjlog", import.meta.url), "utf8");
const review = (title: string, notes = 0): Review => {
  const r = newReview({ mjlog: mjlog + "<!--" + title + "-->" });
  r.title = title;
  for (let i = 0; i < notes; i++) r.annotations.push({ id: `a${i}`, step: "E1-0.1", kind: "small", text: "x", widgets: [] });
  return r;
};

describe("Your reviews", () => {
  it("keeps reviewed games when another game is opened, and drops untouched ones", () => {
    const lib = new Library(new MemStore());
    const a = lib.add(review("A"));
    lib.save(a, review("A", 2));
    const b = lib.add(review("B"));
    const c = lib.add(review("C"));
    const ids = lib.list().map((e) => e.id);
    expect(ids).toEqual([c, a]); // B had no notes and was left for C
    expect(lib.list()[1]!.notes).toBe(2);
    expect(lib.get(b)).toBeNull();
    expect(lib.current()).toBe(c);
  });

  it("keeps an untouched game that has a draft, and reuses the entry for the same review", () => {
    const lib = new Library(new MemStore());
    const a = lib.add(review("A"));
    lib.saveDraft(a, review("A", 1));
    const b = lib.add(review("B"));
    expect(lib.list().map((e) => e.id)).toEqual([b, a]);
    expect(lib.add(review("B"))).toBe(b);
    expect(lib.list()).toHaveLength(2);
  });

  it("moves the old single autosave slot into the library", () => {
    const store = new MemStore();
    store.setItem("kai:autosave", serialize(review("Old", 3)));
    store.setItem("kai:draft", serialize(review("Old", 4)));
    const lib = new Library(store);
    const [e] = lib.list();
    expect(e).toMatchObject({ title: "Old", notes: 3 });
    expect(lib.current()).toBe(e!.id);
    expect(lib.draft(e!.id)).toContain("Old");
    expect(store.getItem("kai:autosave")).toBeNull();
  });

  it("removes a review and its draft", () => {
    const lib = new Library(new MemStore());
    const a = lib.add(review("A"));
    lib.saveDraft(a, review("A", 1));
    lib.remove(a);
    expect(lib.list()).toEqual([]);
    expect(lib.draft(a)).toBeNull();
    expect(lib.current()).toBeNull();
  });

  it("identifies a game by its Tenhou ref or a log hash", () => {
    expect(gameId(newReview({ title: [], name: [], rule: {}, log: [], ref: "2026111205gm-0019-0000-90cefc50" } as never))).toBe(
      "2026111205gm-0019-0000-90cefc50",
    );
    expect(gameId(review("A"))).toMatch(/^h[0-9a-z]+$/);
  });
});
