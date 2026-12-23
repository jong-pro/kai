# Thanks

Projects and people whose work Kai builds on.

- **anyRiichi**, now 譜 Logs (jong-pro/log) — Tenhou log access research, Mahjong Soul capture research and the debug
  extension used to capture the owner's reviewed replays.
- **mjai-reviewer** (Equim-chan, Apache-2.0) — studied for how AI log review works; informs Kai's design
  (`docs/research/review-engines.md`). No code used.
- **akochan** (critter-mj) — licence reviewed; not used.
- **majsoul-naga** (AsaChiri, MIT) — used as a pinned devDependency to decode Mahjong Soul `fetchGameRecord`
  captures into tenhou.net/6 JSON (`scripts/majsoul-to-tenhou6.mjs`, D-008).
- **Daina Chiba, *Riichi Book I*** (CC BY-NC 3.0, github.com/dainachiba/RiichiBooks) — the safety ranking scale
  (AAA … D) in the engine's danger facts (`docs/design/danger.md`).
- **Nemata, *現代麻雀技術論*** (edited by Fukuchi Makoto), and the anonymous translator of *Riichi Mahjong Strategy* —
  the deal-in percentage table in the engine's danger facts.
- **Riichi-Trainer** (Euophrys, GPL-3.0) — the efficiency/ukeire tool and replay-analyzer ideas behind Kai's
  `efficiency` tool. No code used (GPL-3.0 would bind Kai's licence); Kai implements its own shanten/ukeire.
- **riichi-mahjong-tiles** (FluffyStuff, CC0 / public domain, github.com/FluffyStuff/riichi-mahjong-tiles) — the
  tile artwork (`assets/tiles/`, the Regular set, minified with svgo).
- **killer_mortal_gui** (killerducky / Andy Olsen, MIT, github.com/killerducky/killer_mortal_gui) — the
  viewer's table layout (hands and ponds around a central info square, step-through controls) follows its design. Kai's
  code is its own.
- **Tenhou English UI** (Mai / ApplySci and contributors, MIT, gitlab.com/ApplySci/tenhou-english-ui) — the yaku
  name sets (Japanese, romaji, EMA, thorough) behind the yaku-names preference (`packages/viewer/src/yakuNames.ts`,
  licence text included there).
- **amae-koromo** (SAPikachu, MIT, github.com/SAPikachu/amae-koromo) — Mahjong Soul's English yaku names, the
  "Mahjong Soul" yaku-names choice (`packages/viewer/src/yakuNames.ts`, licence text included there).
- **Preact** (MIT) and **Vite** (MIT) — the viewer's UI library and build tool.
- **VOICEVOX:九州そら** (voicevox.hiroshiba.jp; voice library by the 東北ずん子 project, zunko.jp/con_ongen_kiyaku.html) — the
  call voices in `assets/voice/`, rendered with VOICEVOX. Free for commercial and non-commercial use with the credit
  "VOICEVOX:九州そら". These clips are not under Kai's licence: anyone reusing them must follow the VOICEVOX and
  九州そら terms.
