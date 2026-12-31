# Opening Mahjong Soul games by link

Status: Accepted (2026-12-30, D-035). Only the owner can fetch at first (owner). Built, not deployed.

Paste a Mahjong Soul replay link into Kai and it opens, as a Tenhou link does. log.jong.pro fetches the game with a
spare account's token, because Mahjong Soul gives records only to a logged-in client.

## What was tested (2026-12-30, from the owner's machine)
- [V] Logging in with a copied token works on the English server: `requestConnection`, `oauth2Auth`, `oauth2Check`,
  `oauth2Login`, then `fetchGameRecord`. Leaving out `requestConnection` gives the "error 151" that
  Majsoul-to-NAGA describes as a login block (explained in InjusticeJudge issue 37).
- [V] One 4-player game came back with its log inline, converted with majsoul-naga, and loads in the engine. Scores
  carry from round to round and match the game's own final scores.
- [V] The same fetch works from a Vercel function (iad1) and returns a byte-identical log.
- Unknown: how long a token lasts.

## Who can fetch: a cookie
- The key is 32 random bytes in hex (`openssl rand -hex 32`). The database holds only its SHA-256.
- The owner adds it by hand in DevTools as a cookie on **log.jong.pro**: name `kai_majsoul`, `HttpOnly`, `Secure`,
  `SameSite=Strict`, path `/`, no domain, expiring in 400 days (Chrome's limit).
- Kai and log.jong.pro are the same site, so the browser sends the cookie when Kai asks with
  `credentials: "include"`. Kai's own code can't read it, and it never appears in a link or a review.
- The endpoint allows credentials only from kai.jong.pro and kai-edge.jong.pro, and refuses other origins. A local
  dev server (localhost) is another site, so it can't use the cookie.
- To revoke it, replace the hash. A phone has no DevTools; it would need a small page that sets the cookie (later).

## Endpoints (Logs repo, beside `/api/short`)
`GET /api/majsoul/<game id>`

| Answer | When |
|---|---|
| 200, the raw record | Saved copy, or fetched now |
| 403 | No cookie, or a wrong one |
| 429 and seconds to wait | Another game was fetched less than 60 seconds ago |
| 409 `token` | `MAJSOUL_TOKEN` is missing, or Mahjong Soul refused the login |
| 404 | Mahjong Soul has no such game |
| 502 | Mahjong Soul couldn't be reached |

**The token** is the environment variable `MAJSOUL_TOKEN` of the Logs project on Vercel (D-036): the JSON the extension
copies. Only `wss://` addresses under `mahjongsoul.com` are accepted. A change takes effect with the next deployment.

- **Limit:** one row holds the time of the last fetch, and a request claims it in a single update, so two servers
  can't both fetch. Failed fetches count. Saved copies don't.
- **One login per fetch**, then disconnect. Nothing runs in the background and nothing retries by itself.
- **Database:** tables are closed to everyone. The functions take the key and check its hash themselves, so they work
  with the anon key like short links, without the service role.
- **Saved copies** are the raw record, so a better converter later doesn't need to fetch again. They hold player
  names: the privacy policy needs a line.

## In Kai
- The open box accepts Mahjong Soul links and game ids. Anonymised links are refused with a reason.
- A link that names its player (`_a…`) opens on that player's seat.
- On 429 it counts down, then fetches once. On 409 it says to replace the token on Vercel. On 403 it says Mahjong Soul
  links aren't open to everyone yet, and that a converted log can be pasted instead.
- The converter moves into the engine (`src/ingest/majsoul.ts`), ported from majsoul-naga (MIT, credited), 4-player
  first. A 3-player game gets a clear message until Kai has its own converter for it (D-008).

## Getting a token
A small unpacked extension reads the login message the game sends and offers a Copy button. It makes no network calls
and keeps the token in memory. It is in `tools/majsoul-token/` (load unpacked). What it copies includes the game's version,
which the login needs, so after a game update a fresh copy may be needed even if the token is still good.

## Risks
- Mahjong Soul's terms forbid unofficial clients and second accounts. The spare account can be banned; the limit makes
  that less likely, not impossible.
- An update to the game can break the login at any time.

## Build order
1. Done: one fetch from a Vercel preview deployment.
2. The endpoints, tables and privacy policy line (Logs repo).
3. The converter, the open box and the token box (Kai).

## Turning it on
1. Apply the Logs migrations (`*_majsoul_*.sql`), then deploy Logs and Kai.
2. Make the key with `openssl rand -hex 32`, and store its hash (`printf %s <key> | shasum -a 256`):
   `update public.majsoul_fetch set key_sha256 = '<hash>';`
3. Add the cookie on log.jong.pro (see "Who can fetch").
4. Set the token, and again whenever Mahjong Soul refuses it. Press Copy in the extension, then in the Logs repo:
   `pbpaste | vercel env add MAJSOUL_TOKEN production --sensitive --force`, and redeploy
   (`vercel redeploy log.jong.pro`).
