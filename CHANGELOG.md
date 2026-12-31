# Release notes

What changed for people using Kai, newest first. Changes collect under "Unreleased" until a release is cut.

## Unreleased

- Shared reviews open at the first note, or at the start of the game if there are none, instead of wherever you were
  when you pressed Share. To link to one spot, tick "Link to this specific move" in the Share popup.
- "All notes" starts unfolded and, on desktops, sits above the note, so it's easy to jump between the notes in a review.
- Kai can open 4-player Mahjong Soul games: paste the replay link. One new game can be fetched a minute, shared by
  everyone, so you may see a short countdown. 3-player games and anonymised links don't work yet.
- The Share popup can copy the game as a tenhou.net/6 log, for Tenhou's viewer and other tools. When a game can't be
  written that way (too many or too few tiles, unseen tiles, and so on), hover over the button to see why.
- 3-player tenhou.net/6 logs with an empty fourth seat open as 3-player games, with the right dealer in South rounds.
- kai-log can hold 3-player games that set aside flowers instead of Norths. Kai shows a player's flowers as one tile
  with a count, and scores them.
- kai-log can hold the shiro pocchi, the marked White that is a wild card when drawn in riichi. There's a sample with
  both on the home page.
- kai-log can say which tiles are yakuhai for everyone in each round, for rules such as tonshaba (West in the East round)
  or North as a yakuhai. Hand values follow it.

## 1.0.0 (2026-12-23)

Kai's first official release, live at https://kai.jong.pro.

### What Kai does
- Steps through 4-player and sanma games like Tenhou's viewer, from a Tenhou link or id, a tenhou.net/6 JSON log, a
  Tenhou mjlog, a kai-log file or a Kai review.
- Reviews with ranked, editable notes on the reviewed player's decisions, kept in your browser and shared as links.
- Widgets for efficiency and hand value, with the numbers worked out by Kai.
- kai-log, Kai's own log format, for irregular play, rulings and tiles nobody saw.
- English and Japanese, a phone layout, tile sounds and voiced calls.

### Latest changes
- Left-click the table to step forward, the same as one notch of the mouse wheel. On tablets, a tap does it.
- The "Chii" call has a clearer "ch"; it could sound like "thii".
- The danger widget is gone: it wasn't ready. Reviews and links that used it still open, without the widget.
