# Danger model: how dangerous is each tile, to whom, and why

Status: Accepted (2026-12-04) for the engine. The danger widget was dropped before 1.0.0 (D-033, 2026-12-23), so
nothing in the app shows these facts for now.

The analyzer's defensive half. For every decision it answers, **for each tile in the hand and each opponent**:
what orthodox safety facts apply, and what danger level the standard books give it. Detectors (P-006, P-007,
N-08) and the narrator consume the result; the viewer can overlay it on the hand.

It is deliberately **orthodox and explainable**, not a learned model: every danger level traces to facts a
learner can verify on the board ("8p didn't pass the new riichi").

## 1. Facts, per (tile, opponent)
All counts are from the reviewed player's point of view: own hand, every pond, every meld, dora indicators.

| # | Fact | Values | Notes |
|---|---|---|---|
| 1 | **Copies seen** | fresh (0 others seen) / 2nd / 3rd / 4th copy | For honors this is the main fact; "4th copy" = tanki-only. Also tracked for number tiles (a fresh tile late in the hand is a warning sign). |
| 1a | **Fresh** | no copy discarded by anyone yet (called discards count) / not fresh | Cutting it would be its first appearance in any pond. Shown in place of non-suji (and on honors) when nothing safer applies (owner, 2026-12-07). |
| 2 | **Genbutsu** | in their pond / passed after their riichi | Permanent against a riichi (furiten). Against a non-riichi player it only holds "for now". |
| 3 | **Kabe / chance, per side** | open / one-chance / no-chance, for the low and high ryanmen side separately | For tile *n*: low side is the shape (n-2, n-1), high side (n+1, n+2). Live count = 4 − visible copies of the scarcer tile in the shape. 0 = no-chance (kabe), 1 = one-chance. Both sides one-chance = double one-chance. |
| 4 | **Suji, per side** | covered by suji / covered by the riichi tile / open | Side covered when its other wait (n−3 or n+3) is genbutsu. Combined: full suji (1/9 via 4/6, 2/8 via 5, 3/7 via 6/4), nakasuji (4-6 with both sides), half suji (one side), non-suji. |
| 5 | **Honor value to them** | yakuhai for this opponent (dragon, round wind, their seat wind) / guest wind | Changes the honor danger row. |
| 6 | **Dora proximity** | dora / within 2 of dora / none | Book modifier: dora +1–2 ranks, neighbours ~+1 rank. |
| 7 | **Pond reads** (later) | tile outside an early discard; suit they're purging / holding; tedashi pattern | RMS: outside early discards ≈ 60% of normal danger. The owner's "a suit they haven't cut much of". |

Suji and kabe only rule out **ryanmen** waits. The narrator must say so: a suji tile can still deal into
kanchan, shanpon, tanki or penchan (the owner: "You deal into 88 and 79. It just can't deal into 67").

## 2. Danger levels from the books
The facts map to two published scales. Kai shows **both, attributed**, rather than inventing its own number.

**RiichiBook I §8.2.4 (Daina Chiba, CC BY-NC 3.0)**: 100% genbutsu > AAA 4th copy honor or suji terminal >
AA 3rd > A 2nd honor > BBB suji 4-5-6 or no-chance > BB+ suji 2/8 > BB− suji 3/7 or early one-chance > B 1st
honor > CC non-suji terminal > C late one-chance > DDD non-suji 2/8 > DD non-suji 3/7 > D non-suji 4-5-6.
Suji of the riichi declaration tile counts as non-suji.

**Riichi Mahjong Strategy p. 128 (Nemata)**: deal-in % against a riichi: genbutsu 0, tanki-only honor 0.9,
suji 1/9 2.9, other honors 3.4, suji 2/8 4.8, suji 3/7 5.5, non-suji 1/9 6.3, half-suji 4-5-6 7.0, non-suji
2/8 7.0, non-suji 3/7 7.1, non-suji 4-5-6 12.3; honors refined by a yakuhai/guest table (p. 145). It says
ura-suji and matagi-suji don't matter; RiichiBook treats the riichi tile's suji as non-suji. **Where the books
disagree, Kai reports both** (D-009).

## 3. Per opponent → per decision
- **Threat level per opponent:** riichi (with ippatsu flag and turns since), dealer, open hands (melds, yakuhai
  shown, flush/toitoi reads), otherwise "not a threat yet". Danger is shown for every threat, not averaged away.
- **Two riichis:** RMS §2.3: prefer a tile *confirmed* safe against the more threatening player over one that only
  *looks* safe against both.
- **Ippatsu:** an extra flag on the newest riichi (a tile that deals in now costs more). No book source yet; it is
  the owner's point (P-006) and attributed to the owner.
- **Allowance by hand strength** (RiichiBook §8.3, N-08): at 2-shanten or worse only ≤ B; at 1-shanten ≤ C (D only
  with a sure mangan); D tiles only at tenpai. RMS gives push tables by seat, wait, turn and danger (pp. 132–134).

## 4. How it drives the conversation
1. **Detectors.** P-006 fires when the chosen tile is two or more levels more dangerous (against the main threat)
   than the safest tile that serves the same plan (fold → any tile; push → tiles that keep shanten). N-08 fires
   when the tile exceeds the allowance for the player's shanten and value. P-007 uses the danger of the tile a
   push would require.
2. **`analyze` output.** For the decision it gives the facts for the tile actually cut, and for comparison the
   safest tiles that served the same plan, plus the threat summary — never the whole raw table — and must name the facts it
   relies on ("9p is genbutsu to the new riichi, and you hold two, so it buys two turns").
3. **Chat tool.** `danger(tile, opponent?)` returns the facts and both book levels, so "is 5p safe?" gets a
   factual answer with sources.
4. **Viewer.** Optional heat overlay on the hand tiles, switchable per opponent, with the facts in a tooltip.

## 5. Worked example (prototype output on real data)
R2 E2-0, the student's turn 12 (eval case `R2-E2-0-cut-4p`). Dealer (kamicha) in riichi since turn 8; shimocha
just declared riichi (ippatsu live). Owner: "4p is very dangerous for the new riichi. i might play 9p … safe from
the new riichi ippatsu. it's obviously not safe to oya".

```
hand: 5m 5m 0m 7m 8m 9m 4p 5p 9p 9p 4s      drew 4s, cut 4p
  kamicha  dealer: RIICHI (riichi tile 3m, 12 discards since)
  shimocha       : RIICHI (riichi tile 4m, 2 discards since, IPPATSU live)

4p | vs kamicha: genbutsu 0%            | vs shimocha: half-suji ~7.0% — low side (23p) suji via 1p; high side (56p) open
9p | vs kamicha: non-suji 1/9 ~6.3%     | vs shimocha: genbutsu 0%, pair → two safe turns
8m | vs kamicha: non-suji ~7.0%         | vs shimocha: genbutsu 0%
7m | vs kamicha: suji 3/7 ~5.5%         | vs shimocha: suji of the riichi tile 4m → counts as non-suji (RiichiBook)
5m | vs kamicha: non-suji 4-5-6 ~12.3%, low side one-chance | vs shimocha: half-suji ~7.0%
```
Turn 14 (case `R2-E2-0-cut-8p`): 8p shows "genbutsu — passed after riichi" to the dealer but "non-suji ~7.0%" to
shimocha, while 3p is genbutsu to both — exactly the owner's "8p did not pass the new riichi … since we're fully
folding, 3p".

The facts match the owner's reasoning in both positions. Not yet modelled: the owner's suit-purge read ("a suit
they haven't cut much of … they're purging manzu"), which is fact #7.

## 6. Scope and open points
- Sanma: same facts with 3 opponents' worth of tiles removed (no 2–8m), kita counted as visible North. Book
  percentages are 4-player figures; sanma needs its own source (sanma book 1).
- Open hands: same facts, plus wait reads from melds (later).
- Prototype lives outside the repo; implementation waits for this doc to be Accepted.
