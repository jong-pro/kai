/**
 * "Your reviews" (reviewer.md, "Your reviews"): every review kept in this browser, so opening another game never
 * overwrites earlier work. Each review is stored under its own key; an index lists them for the open screen.
 *
 *   kai:library        LibraryEntry[] (newest first)
 *   kai:review:<id>    the saved review
 *   kai:draft:<id>     unsaved edits to it
 *   kai:current        the id open last: marked in the list, and reopened by a URL that holds a step (a reload)
 */
import { serialize, type Review } from "./review.ts";

export interface LibraryEntry {
  id: string;
  title: string;
  /** Number of notes in the saved review. */
  notes: number;
  /** ISO time of the last save or open. */
  updated: string;
  /** A Tenhou game id or other log identity, to find this game again. */
  game?: string;
}

const INDEX = "kai:library";
const CURRENT = "kai:current";
const reviewKey = (id: string) => `kai:review:${id}`;
const draftKey = (id: string) => `kai:draft:${id}`;
/** The single slot used before the library existed. */
const LEGACY = { saved: "kai:autosave", draft: "kai:draft" };

export class StorageFull extends Error {}

/** A short, stable identity for a review's game: its Tenhou id when it has one, else a hash of the log. */
export function gameId(r: Review): string {
  const text = "mjlog" in r.log ? r.log.mjlog : JSON.stringify(r.log);
  const ref = /\d{10}gm-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{8}/.exec("mjlog" in r.log || !("ref" in r.log) ? "" : (r.log.ref ?? ""))?.[0];
  if (ref) return ref;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `h${(h >>> 0).toString(36)}`;
}

export class Library {
  constructor(private store: Storage = localStorage) {
    this.migrate();
  }

  list(): LibraryEntry[] {
    try {
      const v = JSON.parse(this.store.getItem(INDEX) ?? "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  get(id: string): string | null {
    return this.store.getItem(reviewKey(id));
  }

  draft(id: string): string | null {
    return this.store.getItem(draftKey(id));
  }

  current(): string | null {
    const id = this.store.getItem(CURRENT);
    return id && this.get(id) !== null ? id : null;
  }

  setCurrent(id: string): void {
    this.store.setItem(CURRENT, id);
  }

  /**
   * Keep a freshly opened review and make it current. Reuses an entry holding exactly this review (reopening the
   * same file or share link), and drops entries without notes for other games (looked at, never reviewed), so the
   * list holds real work. Returns the entry's id.
   */
  add(r: Review): string {
    const text = serialize(r);
    const list = this.list();
    const same = list.find((e) => this.get(e.id) === text);
    const id = same?.id ?? this.newId(list);
    const kept = list.filter((e) => e.id !== id && (e.notes > 0 || this.draft(e.id) !== null));
    for (const e of list) if (e.id !== id && !kept.includes(e)) this.store.removeItem(reviewKey(e.id));
    this.write(id, text);
    this.writeIndex([this.entry(id, r), ...kept]);
    this.setCurrent(id);
    return id;
  }

  /** Save a review under its id (Save in the editor). */
  save(id: string, r: Review): void {
    this.write(id, serialize(r));
    this.store.removeItem(draftKey(id));
    this.writeIndex([this.entry(id, r), ...this.list().filter((e) => e.id !== id)]);
  }

  saveDraft(id: string, r: Review): void {
    this.write(draftKey(id), serialize(r), true);
  }

  dropDraft(id: string): void {
    this.store.removeItem(draftKey(id));
  }

  remove(id: string): void {
    this.store.removeItem(reviewKey(id));
    this.store.removeItem(draftKey(id));
    this.writeIndex(this.list().filter((e) => e.id !== id));
    if (this.store.getItem(CURRENT) === id) this.store.removeItem(CURRENT);
  }

  private entry(id: string, r: Review): LibraryEntry {
    return { id, title: r.title, notes: r.annotations.length, updated: new Date().toISOString(), game: gameId(r) };
  }

  private newId(list: LibraryEntry[]): string {
    const used = new Set(list.map((e) => e.id));
    for (;;) {
      const id = Math.random().toString(36).slice(2, 10);
      if (!used.has(id)) return id;
    }
  }

  private write(keyOrId: string, text: string, rawKey = false): void {
    try {
      this.store.setItem(rawKey ? keyOrId : reviewKey(keyOrId), text);
    } catch (e) {
      throw new StorageFull(`The browser's storage for Kai is full (${(e as Error).message}). Download and delete some reviews.`);
    }
  }

  private writeIndex(list: LibraryEntry[]): void {
    this.store.setItem(INDEX, JSON.stringify(list));
  }

  /** Move the old single autosave slot into the library. */
  private migrate(): void {
    const saved = this.store.getItem(LEGACY.saved);
    if (saved === null) return;
    try {
      const r = JSON.parse(saved) as Review;
      const id = this.newId(this.list());
      this.store.setItem(reviewKey(id), saved);
      const d = this.store.getItem(LEGACY.draft);
      if (d !== null) this.store.setItem(draftKey(id), d);
      this.writeIndex([this.entry(id, r), ...this.list()]);
      this.setCurrent(id);
    } catch {
      /* unreadable: drop it */
    }
    this.store.removeItem(LEGACY.saved);
    this.store.removeItem(LEGACY.draft);
  }
}
