/**
 * Short links (D-024): opt-in, from the ☰ menu. The review hash ("s=<step>&r=<review>", what a long share link
 * carries after '#') is stored at log.jong.pro, and l.jong.pro/<code> sends the reader to kai.jong.pro/#l=<code>,
 * which fetches it back. The long Share link stays the default and uploads nothing.
 */
const API = (import.meta.env.VITE_SHORT_API as string | undefined) ?? "https://log.jong.pro/api/short";

export async function createShort(hash: string): Promise<string> {
  const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hash }) });
  const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !body?.url) throw new Error(body?.error === "rate_limited" ? "rate_limited" : body?.error ?? `HTTP ${res.status}`);
  return body.url;
}

export async function fetchShort(code: string): Promise<string> {
  const res = await fetch(`${API}/${encodeURIComponent(code)}`);
  const body = (await res.json().catch(() => null)) as { hash?: string } | null;
  if (res.status === 404) throw new Error("not_found");
  if (!res.ok || !body?.hash) throw new Error(`HTTP ${res.status}`);
  return body.hash;
}
