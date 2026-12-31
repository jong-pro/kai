/**
 * Opening Mahjong Soul links (docs/design/majsoul-fetch.md, D-035). log.jong.pro fetches the game's record, for a
 * browser holding the key cookie; the cookie is HttpOnly, so this code never sees it. The token is only ever sent.
 */
const API = (import.meta.env.VITE_MAJSOUL_API as string | undefined) ?? "https://log.jong.pro/api/majsoul";

const ID = /(?<![0-9a-z-])\d{6}-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?![0-9a-z-])/;

export interface MajsoulLink {
  /** Undefined for an anonymised link, which hides the real id. */
  id?: string;
  /** The account the link was copied from, when it names one: whose seat to open on. */
  account?: number;
}

/** A Mahjong Soul replay link, or a bare game id. */
export function parseMajsoulLink(text: string): MajsoulLink | undefined {
  const paipu = /[?&]paipu=([^&#\s]+)/.exec(text)?.[1];
  if (!paipu) {
    const bare = text.trim();
    return ID.exec(bare)?.[0] === bare ? { id: bare } : undefined;
  }
  // <id>, <id>_a<account, scrambled>, or an anonymised <scrambled id>_a<account>_2.
  const [id, who, anon] = paipu.split("_");
  if (anon === "2" || !id || ID.exec(id)?.[0] !== id) return {};
  const n = Number(/^a(\d+)$/.exec(who ?? "")?.[1]);
  const account = (((n - 1358437) ^ 86216345) - 1117113) / 7;
  return { id, ...(Number.isInteger(account) && account > 0 ? { account } : {}) };
}

export type MajsoulFail = "wait" | "token" | "forbidden" | "not_found" | "server";
export class MajsoulFetchError extends Error {
  constructor(
    readonly kind: MajsoulFail,
    /** Seconds until another game can be fetched (`wait` only). */
    readonly wait = 0,
  ) {
    super(kind);
  }
}

async function failure(res: Response): Promise<MajsoulFetchError> {
  const body = (await res.json().catch(() => null)) as { wait?: number } | null;
  if (res.status === 429) return new MajsoulFetchError("wait", Math.min(60, Math.max(1, Number(body?.wait) || 60)));
  return new MajsoulFetchError(res.status === 409 ? "token" : res.status === 403 ? "forbidden" : res.status === 404 ? "not_found" : "server");
}

export async function fetchMajsoulRecord(id: string, fetchFn: typeof fetch = fetch): Promise<Uint8Array> {
  let res: Response;
  try {
    res = await fetchFn(`${API}/${id}`, { credentials: "include" });
  } catch {
    throw new MajsoulFetchError("server");
  }
  if (!res.ok) throw await failure(res);
  return new Uint8Array(await res.arrayBuffer());
}

/** Saves the token the extension copied. False when log.jong.pro doesn't recognise it as one. */
export async function saveMajsoulToken(text: string, fetchFn: typeof fetch = fetch): Promise<boolean> {
  let body: string;
  try {
    body = JSON.stringify(JSON.parse(text));
  } catch {
    return false;
  }
  let res: Response;
  try {
    res = await fetchFn(`${API}/token`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body });
  } catch {
    throw new MajsoulFetchError("server");
  }
  if (res.status === 400) return false;
  if (!res.ok) throw await failure(res);
  return true;
}
