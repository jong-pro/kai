# Research: existing AI review engines

> Researched 2026-12-04. **[V]** verified, **[S]** secondary source, **[I]** inferred.

## mjai-reviewer (Equim-chan/mjai-reviewer)
- Apache-2.0, Rust CLI (formerly akochan-reviewer). [V]
- Converts a log (tenhou URL, `-t <id> -a <seat>`, or local tenhou.net/6 JSON with `-i`) to mjai events, runs them
  through an mjai-compatible engine, and renders an **HTML report** comparing the player's actions with the
  engine's. No JSON output documented. [V]
- Has no AI of its own; engines: `-e mortal`, `-e akochan`. [V]
- Hosted version mjai.ekyu.moe runs Mortal; free; **no API**. [V/S]

## Mortal
- AGPL-3.0 code; **trained weights are not public** ("You also need a trained model file"). [V]
- 4-player only as far as known. [I]

## akochan (critter-mj/akochan)
- C++, speaks mjai; ships parameters in `params/`. [V]
- License (Japanese, decoded from Shift_JIS) [V], summary:
  - Free for **private** research and study.
  - **Non-commercial** reposting/publishing of its outputs (logs, evaluation values) is allowed **with credit**.
  - Any other use (e.g. publication by sole proprietors or companies) needs the author's permission.
  - Redistribution by non-commercial parties allowed without modifying the AI part, with credit and the same terms;
    modifying the AI part is generally prohibited.
- 4-player only as far as known. [I]

## Conclusion for Kai
No engine is usable for sanma, and the 4-player options are either unavailable (Mortal) or need permission for a
hosted service (akochan). Kai's flags come from its own principle detectors (D-005). An akochan "AI disagrees"
signal is a possible later add-on (Q-004).

## Mahjong Soul → tenhou6 conversion
- AsaChiri/majsoul-naga (MIT): schema-free protobuf decoder + converter to tenhou.net/6, golden-tested against
  tensoul-py; `recordToTenhou(resGameRecordBytes)` takes the raw `fetchGameRecord` response. 4-player only. [V]
- tensoul / tensoul-py (MIT): server-side converters. [S]
