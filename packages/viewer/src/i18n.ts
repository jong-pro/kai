/**
 * Interface language and yaku names (reviewer.md, "Preferences"). Each language is a table of messages (strings, or
 * functions for messages with values in them); `m` is the current table. The choice lives in this browser only
 * (localStorage "kai:prefs"), never in reviews.
 */
import { YAKU, type FuPart } from "@kai/engine";
import { YAKU_NAMES, type YakuNameSet } from "./yakuNames.ts";

export type Lang = "en" | "ja";
export interface Prefs {
  lang: Lang;
  /** "auto": romaji in English, Japanese in Japanese. */
  yaku: YakuNameSet | "auto";
  /** Table sounds and call voices (sound.ts). */
  sound: boolean;
  /** 0..1. */
  volume: number;
}

const PREFS = "kai:prefs";
const SUITS_EN = "mps";
const SUITS_JA = ["萬", "筒", "索"];
const HONORS_EN = ["East", "South", "West", "North", "White", "Green", "Red"];
const HONORS_JA = ["東", "南", "西", "北", "白", "發", "中"];
const WINDS_EN = ["East", "South", "West", "North"];
const WINDS_JA = ["東", "南", "西", "北"];
const n = (x: number) => x.toLocaleString("en-US");
const plural = (k: number, one: string, many = one + "s") => `${k} ${k === 1 ? one : many}`;

const en = {
  // Opening logs
  errReach: (id: string, why: string) => `Couldn't reach Tenhou to fetch ${id}: ${why}`,
  errNoGame: (id: string) => `Tenhou has no game ${id} (or didn't return it).`,
  errEmpty: "Nothing to open.",
  errNotLog: "This isn't JSON, a Tenhou viewer link, or Tenhou mjlog XML.",
  errOtherGame: (n: number) => `Line ${n} is a hand from another game (different players or rules); paste one game's hands at a time.`,
  errNotT6: 'JSON found, but it is neither a Kai review nor a tenhou.net/6 log (no "log" array).',
  errReplay: (why: string) => `The log didn't replay: ${why}`,
  errVersion: (v: number) => `Review file version ${v} is newer than this viewer understands.`,
  errMsAnon: "That's an anonymised Mahjong Soul link, which hides the game's id. Copy the normal link instead.",
  errMsNoGame: (id: string) => `Mahjong Soul has no game ${id} (or didn't return it).`,
  errMsServer: "Couldn't fetch the game from Mahjong Soul. Try again in a minute.",
  errMsToken: "Kai can't log in to Mahjong Soul right now, so new games can't be fetched until its owner renews the login. You can paste a converted tenhou.net/6 log instead.",
  errMsSanma: "Kai can't open 3-player Mahjong Soul games by link yet.",
  msWait: (s: number) => `One Mahjong Soul game can be fetched a minute. Opening yours in ${s} s…`,
  wholeGame: "That export held one hand; loaded the whole game from Tenhou.",
  oneHandOnly: "That export holds only one hand, and the whole game couldn't be fetched from Tenhou.",
  // App, header and controls
  title: "mahjong log review",
  reviewedBy: (who: string) => `reviewed by ${who}`,
  titlePh: "Title",
  reviewerPh: "Reviewer",
  reviewing: "Reviewing",
  reviewingTip: "The player this review is about: their hand faces you and only their moves take notes",
  allHands: "All hands",
  editing: "Editing",
  cancel: "Cancel",
  cancelTip: "Leave edit mode and throw away the changes",
  save: "Save",
  saveTip: "Keep the changes and leave edit mode",
  edit: "Edit",
  saved: "Saved.",
  discardChanges: "Discard your unsaved changes?",
  copyLink: "Copy this link:",
  shortFailed: (why: string) => `Couldn't make a short link (${why}). The normal Share link still works.`,
  shortBusy: "too many links from here just now; try again later",
  shortNotFound: "This short link doesn't exist (check it was copied whole).",
  shareUnreadable: (why: string) => `This share link couldn't be read: ${why}`,
  couldntOpen: (why: string) => `Couldn't open that: ${why}`,
  savedUnreadable: (why: string) => `That saved review couldn't be read: ${why}`,
  deleteSaved: (title: string) => `Delete "${title}" from this browser? Share a link to it first if you want to keep it.`,
  untitled: "Untitled",
  povStranded: (k: number, who: string) =>
    `${k === 1 ? "1 note is" : `${k} notes are`} not on ${who}'s moves and will be flagged until moved or deleted. Review ${who} anyway?`,
  prevRound: "◀◀ Round",
  prevDecision: "◀ Decision",
  prevDecisionTip: "↑ the reviewed player's previous decision",
  prevStep: "◀ Step",
  nextStep: "Step ▶",
  nextDecision: "Decision ▶",
  nextDecisionTip: "↓ the reviewed player's next decision",
  nextRound: "Round ▶▶",
  prevNote: "◀ Note",
  nextNote: "Note ▶",
  filterTip: "Which mistakes N/P and the timeline show",
  allMistakes: "All mistakes",
  mediumLarge: "Medium and large",
  largeOnly: "Large only",
  goodPlays: "Good plays",
  noNotesHere: "No notes at this step.",
  notesGoOn: (who: string) => `Notes go on ${who}'s decisions: discards, calls, kans, wins, and discards they could have called.`,
  jumpBetween: "jump between them.",
  addNote: (id: string) => `+ Add note at ${id}`,
  allNotes: (k: number) => `All notes (${k})`,
  allNotesTip: "— jump to any; their text shows when you get there",
  stepMissing: "step not in this log",
  notADecision: "not one of the reviewed player's decisions",
  keys: ["step", "decisions", "round", "notes", "click or wheel on the table steps"],
  timelineTip: "Click or drag to jump",
  viewFrom: (n: string) => `View from ${n}`,
  viewingFrom: (n: string) => `Viewing from ${n}`,
  backToReviewed: (n: string) => `Back to ${n} (reviewed)`,
  menu: "Menu",
  // Header, drawer, share and game details (reviewer.md "Viewing and reviewing")
  review: "Review",
  reviewTip: "Write notes on this game (opens the notes drawer)",
  editTip: "Game details: title, reviewer, player names and pictures",
  gameDetails: "Game details",
  close: "Close",
  home: "Kai home",
  shareBtn: "Share",
  shareTitle: "Share this review",
  linkLabel: "Link",
  shortenUrl: "Shorten URL",
  linkToMove: (id: string) => `Link to this specific move: ${id}`,
  shortening: "Shortening…",
  copy: "Copy",
  copied: "Copied.",
  linkLength: (n: number, chat: boolean) =>
    `${n.toLocaleString("en-US")} characters${chat ? "" : ": opens in any browser, but too long for a Discord message (2,000)"}`,
  copyT6: "Copy as tenhou.net/6 log",
  copyT6Tip: "The game alone, without notes, as JSON for Tenhou's viewer and other tools. An open riichi becomes a plain riichi.",
  copyT6Prompt: "Copy this log:",
  t6Blocked: "This game can't be written as a tenhou.net/6 log:",
  colon: ": ",
  t6Why: {
    unknown: (who: string) => `${who ? `${who} has` : "there are"} tiles nobody saw`,
    flower: (_who: string) => "it has flower tiles",
    pocchi: (who: string) => `${who} wins on the shiro pocchi as a wild card`,
    shouhai: (who: string) => `${who} has too few tiles (shouhai)`,
    taahai: (who: string) => `${who} has too many tiles (taahai)`,
    "chiitoi-riichi": (who: string) => `${who} calls riichi on seven pairs with four of a kind`,
    "chiitoi-win": (who: string) => `${who} wins on seven pairs with four of a kind`,
    ruling: (who: string) => `the table ruled on ${who ? `${who}'s` : "a"} hand in the middle of play`,
    scores: (_who: string) => "the scores aren't known",
    unfinished: (_who: string) => "the hand has no result",
    order: (_who: string) => "play goes out of turn",
  },
  shareNote:
    "Shortening stores this review at log.jong.pro and gives an l.jong.pro link anyone can open. The long link keeps everything in the URL and is never stored.",
  notesTitle: "Notes",
  notesOn: (who: string) => `on ${who}'s decisions`,
  hideNotes: "Hide notes",
  showNotes: "Show notes",
  // Home
  homeTagline: "The ultimate mahjong log viewer, with support for human reviews and annotations.",
  homeDesc: "Import a log, mark it up with progress saved on your local device, and share it back out.",
  importTitle: "Import a log",
  importPh: "Paste a Tenhou link, a game id, tenhou.net/6 JSON or a Kai review",
  chooseFile: "Choose a file",
  importFiles: "Tenhou mjlog, tenhou.net/6 JSON (Mahjong Soul logs convert to it) or a Kai review. You can also drop a file anywhere.",
  homeSteps: [
    ["Import", "Step through it like Tenhou's viewer."],
    ["Mark it up", "Notes and calculators, saved on this device."],
    ["Share", "One link carries the game and every note."],
  ] as [string, string][],
  samplesTitle: "Try a sample",
  sampleName: (stem: string, i: number) =>
    stem.includes("open-riichi")
      ? "Open riichi sample"
      : stem.includes("shouhai")
        ? "Shouhai sample (over the board)"
        : stem.includes("camera")
          ? "Camera sample (partly seen)"
          : `Mahjong Soul hanchan ${i}`,
  backTo: (title: string) => `Back to ${title}`,
  homeFoot: "Part of jong.pro. Reviews stay in your browser until you share a link.",
  // Open screen
  openBtn: "Open",
  fetching: "Fetching…",
  yourReviews: "Your reviews",
  yourReviewsNote: "Kept in this browser only. Download a review to keep a copy or move it to another device.",
  notesCount: (k: number) => plural(k, "note"),
  openNow: "open now",
  lastOpen: "last opened",
  switchApp: "jong.pro apps",
  youAreHere: "you are here",
  delete: "Delete",
  deleteTip: "Delete from this browser",
  // Preferences
  prefs: "Preferences",
  language: "Language",
  yakuNames: "Yaku names",
  yakuAuto: "Match language",
  yakuSets: { ja: "Japanese (混一色)", romaji: "Romaji (Honitsu)", ema: "EMA (Half flush)", thorough: "Thorough (Common Flush)", majsoul: "Mahjong Soul (Half Flush)" },
  prefsNote: "Saved in this browser only.",
  players: "Players",
  playerNamePh: "Name (blank: as in the log)",
  pictureUrlPh: "Picture URL (https://…)",
  pictureBad: "Use an https:// image link",
  playersNote: "Pictures load from the sites they're on whenever someone opens this review or its share link.",
  sound: "Sound",
  volume: "Volume",
  voiceCredit: "Voice: VOICEVOX:九州そら",
  // Steps and the table
  seat: (i: number) => `Seat ${i + 1}`,
  wind: (w: number) => WINDS_EN[w]!,
  round: (round: number, honba: number) => `${"ESWN"[Math.floor(round / 4)]}${(round % 4) + 1}-${honba}`,
  roundShort: (round: number) => `${"ESWN"[Math.floor(round / 4)]}${(round % 4) + 1}`,
  /** The centre box: "East 1" (the honba stick shows the honba). */
  roundLong: (round: number) => `${WINDS_EN[Math.floor(round / 4)]} ${(round % 4) + 1}`,
  /** For the timeline, where space is short. */
  roundCompact: (round: number, honba: number) => `${"ESWN"[Math.floor(round / 4)]}${(round % 4) + 1}-${honba}`,
  tile: (suit: number, num: number, red: boolean, honor: boolean) => (honor ? HONORS_EN[num - 1]! : `${red ? "red 5" : num}${SUITS_EN[suit]}`),
  starts: (round: string, dealer: string) => `${round} starts; ${dealer} deals`,
  draws: (who: string, t: string, rinshan: boolean) => `${who} draws ${t}${rinshan ? " (replacement)" : ""}`,
  declaresRiichi: (who: string, open: boolean) => `${who} declares ${open ? "open riichi" : "riichi"}`,
  discards: (who: string, t: string, tsumogiri: boolean, riichi: boolean) =>
    `${who} discards ${t}${tsumogiri ? " (tsumogiri)" : ""}${riichi ? " for riichi" : ""}`,
  calls: (who: string, call: string, t: string) => `${who} calls ${call.toLowerCase()} on ${t}`,
  kan: (who: string, closed: boolean, t: string) => `${who} declares ${closed ? "a closed" : "an added"} kan of ${t}`,
  kita: (who: string) => `${who} sets aside North (kita)`,
  flower: (who: string) => `${who} sets aside a flower`,
  callout: (c: string) => (c === "Chi" ? "Chii" : c === "OpenRiichi" ? "Open riichi" : c),
  wins: (who: string) => `${who} wins`,
  drawEnds: "The round ends in a draw",
  left: (k: number) => `${k} left`,
  sticks: (k: number) => plural(k, "riichi stick"),
  honbaCount: (k: number) => `${k} honba`,
  doraIndicator: (t: string) => `dora indicator ${t}`,
  tsumogiriMark: " (tsumogiri)",
  riichiMark: " (riichi)",
  riichiStick: "riichi stick",
  shownTile: (t: string) => `${t}, shown (open riichi)`,
  hiddenTile: "hidden tile",
  // kai-log (native-log.md): irregular play, rulings, tiles nobody saw
  unseenTile: "unseen tile",
  flowerTile: "a flower",
  pocchiTile: "shiro pocchi",
  unsureMark: " (not known whether tsumogiri)",
  shouhai: (k: number) => `Shouhai: ${k} tiles`,
  taahai: (k: number) => `Taahai: ${k} tiles`,
  deadHand: "Dead hand",
  countTip: (k: number, want: number) => `${k} tiles in hand where ${want} belong`,
  shows: (who: string, tiles: string) => `${who} shows ${tiles}`,
  deadHandRuled: (who: string, why: string) => `${who}'s hand is ruled dead${why ? ` (${why})` : ""}`,
  penalty: (who: string, why: string) => `Penalty${who ? ` on ${who}` : ""}${why ? `: ${why}` : ""}`,
  /** A hand stopped before its end: an abortive draw, a chombo, or a reason the log writes out. */
  handEnded: (why: string) => `Hand ended${why ? `: ${why}` : ""}`,
  logEnds: "The log ends here",
  handUnknown: "Hand not fully known",
  handIrregular: "Irregular hand",
  handDead: "Dead hand: no calculation",
  // Result screen
  fu: "Fu",
  han: "Han",
  points: "Points",
  all: (x: number | string) => `${x} all`,
  limit: { mangan: "Mangan", haneman: "Haneman", baiman: "Baiman", sanbaiman: "Sanbaiman", yakuman: "Yakuman", kazoe: "Kazoe yakuman" } as Record<string, string>,
  yakumanTimes: (k: number) => (k > 1 ? `Yakuman ×${k}` : "Yakuman"),
  hanCount: (k: number) => `${k} Han`,
  tsumoBy: (who: string) => `${who} tsumo`,
  ronBy: (who: string, from: string) => `${who} ron from ${from}`,
  dealtIn: "Dealt in",
  ura: "Ura dora indicators",
  doraInd: "Dora indicators",
  howFu: "How the fu was counted",
  fuPart: (p: FuPart, tile: string): string => {
    switch (p.id) {
      case "base":
        return "Base (futei)";
      case "closed-ron":
        return "Closed hand ron";
      case "tsumo":
        return "Tsumo";
      case "chiitoitsu":
        return "Seven pairs (fixed)";
      case "pinfu-tsumo":
        return "Pinfu tsumo (fixed)";
      case "open-pinfu":
        return "Open hand with no fu: raised to 30";
      case "round-up":
        return "Rounded up";
      case "set":
        return `${p.open ? "Open" : "Concealed"} ${p.kan ? "quad" : "triplet"} of ${tile}`;
      case "pair":
        return `Pair of ${tile} (${p.why === "dragon" ? "dragon" : p.why === "seat" ? "seat wind" : p.why === "round" ? "round wind" : "yakuhai for everyone"})`;
      case "wait":
        return p.wait === "kanchan" ? "Closed wait" : p.wait === "penchan" ? "Edge wait" : "Single wait";
    }
  },
  tenpai: "Tenpai",
  noten: "Noten",
  hide: "OK",
  hideTip: "Hide this panel to see the table (it comes back at the next result)",
  showResult: "Show result",
  honbaSticks: (honba: number, sticks: number) => `${honba} honba · ${sticks} riichi`,
  draws_: {
    exhaustive: "Exhaustive draw",
    allTenpai: "Draw: all tenpai",
    noneTenpai: "Draw: nobody tenpai",
    nagashi: "Nagashi mangan",
    nine: "Hand ended: nine terminals",
    winds: "Hand ended: four winds",
    riichi4: "Hand ended: four riichi",
    kan4: "Hand ended: four kans",
    ron3: "Hand ended: triple ron",
  } as Record<string, string>,
  // Notes and the editor
  kinds: { small: "Small", medium: "Medium", large: "Large", good: "Good" } as Record<string, string>,
  preferred: "Preferred",
  preferredColon: "Preferred:",
  actions: { call: "call", "skip call": "skip call", riichi: "riichi", dama: "dama" } as Record<string, string>,
  emptyNote: "(empty note)",
  offMove: (who: string) =>
    `This note isn't on one of ${who}'s decisions. Move it to one (a discard, call, kan, win, or a discard they could have called) or delete it.`,
  deleteNote: "Delete this note?",
  notePh:
    "What happened and what you'd do instead. Tile codes render as tiles: 4p, 0m (red five), [345s], [E], [Wh]. **bold**, [link](https://…). A blank line starts a paragraph.",
  preferCut: (t: string) => `Prefer cutting ${t}`,
  noAction: "(no action)",
  unknownTile: (t: string) => `unknown tile ${t}`,
  widgets: "Widgets",
  step: "Step",
  moveNote: "Move note",
  noStep: (id: string) => `no step ${id}`,
  notDecisionOf: (id: string, who: string) => `${id} isn't one of ${who}'s decisions`,
  previewView: (who: string) => `Preview · widgets show ${who}'s view`,
  // Actions menu
  actionsThisRound: (who: string) => `${who}'s actions this round`,
  noneYet: "None yet.",
  verb: { draw: "draw", discard: "discard", riichi: "riichi", chi: "chi", pon: "pon", kan: "kan", kita: "kita", flower: "flower", tsumo: "tsumo", ron: "ron", pass: "pass" } as Record<string, string>,
  passed: (opts: string[]) => `passed ${opts.join("/")} on`,
  passedTip: "Another player's discard they could have called; they passed",
  turn: (k: number) => `T${k}`,
  shanten: (k: number) => (k < 0 ? "complete" : k === 0 ? "tenpai" : `${k} shanten`),
  shantenTip: "Shanten of the hand at the start of the turn → after the discard",
  tenpaiTag: "tenpai",
  tenpaiTip: "This turn made the hand tenpai",
  declined: "tenpai declined",
  declinedTip: (left: string) => `Another cut would have been tenpai; this one left ${left}`,
  // Widgets
  widgetNames: { efficiency: "Efficiency", value: "Value" } as Record<string, string>,
  viewOf: (who: string) => `${who}'s view`,
  handIs: (sh: string, k: number) => `Hand is ${sh}; ${k} live tiles improve it:`,
  cut: "Cut",
  shantenCol: "Shanten",
  live: "Live",
  accepted: "Accepted tiles",
  played: "played",
  preferredTag: "preferred",
  // Value widget
  dealer: "Dealer",
  nonDealer: "Non-dealer",
  alreadyRiichi: "already in riichi",
  damaOrRiichi: "dama or riichi",
  openNoRiichi: "open hand: no riichi",
  valueNote:
    'Ron points (tsumo: non-dealers/dealer pay, or "all"), before honba and sticks. Hover a value for its yaku. Riichi values leave out ura dora and ippatsu; a red five as the winning tile adds 1 han.',
  noYaku: "no yaku",
  someNoYaku: " (some waits no yaku)",
  waitLive: "Wait (live)",
  damaRon: "Dama ron",
  damaTsumo: "Dama tsumo",
  riichiRon: "Riichi ron",
  riichiTsumo: "Riichi tsumo",
  furiten: "furiten",
  furitenTip: "A wait is in this player's pond: no ron",
  liveCount: (k: number) => `${k} live`,
  noHand: "No hand to project.",
  tooFar: (sh: number) => `${sh} shanten`,
  afterCutting: "after cutting",
  tooFarTail: ": too far from tenpai to project values.",
  oneShanten: "1 shanten",
  mostEfficient: " (most efficient)",
  playedP: " (played)",
  preferredP: " (preferred)",
  outsIntro: ". Tiles that bring tenpai, and what that tenpai is worth:",
  drawLive: "Draw (live)",
  thenCut: "Then cut",
  waitsLive: "Waits (live)",
  valueDetail: (han: number, fu: number, limit?: string) => `${han} han ${fu} fu${limit ? ` (${limit})` : ""}`,
};

export type Messages = typeof en;

const ja: Messages = {
  errReach: (id, why) => `天鳳に接続できず ${id} を取得できませんでした：${why}`,
  errNoGame: (id) => `天鳳に ${id} の牌譜がありません（または取得できませんでした）。`,
  errEmpty: "開くものがありません。",
  errNotLog: "JSON、天鳳の牌譜リンク、天鳳の mjlog XML のいずれでもありません。",
  errOtherGame: (n: number) => `${n} 行目は別の対局の局です（面子かルールが違います）。一度に貼るのは一対局分にしてください。`,
  errNotT6: "JSON ですが、Kai の検討ファイルでも tenhou.net/6 形式の牌譜（\"log\" 配列）でもありません。",
  errReplay: (why) => `牌譜を再生できませんでした：${why}`,
  errVersion: (v) => `検討ファイルのバージョン ${v} はこのビューアより新しいため読み込めません。`,
  errMsAnon: "匿名化された雀魂のリンクには対局IDが含まれていません。通常のリンクをコピーしてください。",
  errMsNoGame: (id) => `雀魂に ${id} の牌譜がありません（または取得できませんでした）。`,
  errMsServer: "雀魂から牌譜を取得できませんでした。1分ほど待ってからもう一度お試しください。",
  errMsToken: "現在 Kai から雀魂にログインできないため、運営者がログインを更新するまで新しい牌譜を取得できません。変換した tenhou.net/6 の牌譜を貼り付けることはできます。",
  errMsSanma: "雀魂の三人麻雀は、まだリンクから開けません。",
  msWait: (s) => `雀魂の牌譜を取得できるのは1分に1局です。あと${s}秒で開きます…`,
  wholeGame: "この牌譜は1局分だったため、天鳳から半荘全体を読み込みました。",
  oneHandOnly: "この牌譜は1局分のみで、天鳳から半荘全体を取得できませんでした。",
  title: "麻雀牌譜検討",
  reviewedBy: (who) => `検討：${who}`,
  titlePh: "タイトル",
  reviewerPh: "検討者",
  reviewing: "検討対象",
  reviewingTip: "この検討の対象プレイヤー：手牌が手前に表示され、メモはこのプレイヤーの選択にだけ付けられます",
  allHands: "全員の手牌",
  editing: "編集中",
  cancel: "キャンセル",
  cancelTip: "変更を破棄して編集を終了",
  save: "保存",
  saveTip: "変更を保存して編集を終了",
  edit: "編集",
  saved: "保存しました。",
  discardChanges: "保存していない変更を破棄しますか？",
  copyLink: "このリンクをコピーしてください：",
  shortFailed: (why) => `短縮リンクを作れませんでした（${why}）。通常の共有リンクは使えます。`,
  shortBusy: "このネットワークからの作成が多すぎます。しばらくしてからお試しください",
  shortNotFound: "この短縮リンクは存在しません（リンク全体がコピーされているか確認してください）。",
  shareUnreadable: (why) => `この共有リンクを読み込めませんでした：${why}`,
  couldntOpen: (why) => `開けませんでした：${why}`,
  savedUnreadable: (why) => `保存された検討を読み込めませんでした：${why}`,
  deleteSaved: (title) => `「${title}」をこのブラウザから削除しますか？残したい場合は先に共有リンクを作ってください。`,
  untitled: "無題",
  povStranded: (k, who) => `${k}件のメモが${who}の選択以外に付いており、移動か削除するまで警告が表示されます。${who}を検討対象にしますか？`,
  prevRound: "◀◀ 局",
  prevDecision: "◀ 選択",
  prevDecisionTip: "↑ 検討対象の前の選択",
  prevStep: "◀ 1手",
  nextStep: "1手 ▶",
  nextDecision: "選択 ▶",
  nextDecisionTip: "↓ 検討対象の次の選択",
  nextRound: "局 ▶▶",
  prevNote: "◀ メモ",
  nextNote: "メモ ▶",
  filterTip: "N/P とタイムラインに表示するミス",
  allMistakes: "すべてのミス",
  mediumLarge: "中・大",
  largeOnly: "大のみ",
  goodPlays: "好手",
  noNotesHere: "この手にメモはありません。",
  notesGoOn: (who) => `メモは${who}の選択（打牌、鳴き、カン、和了、鳴けた他家の打牌）に付けます。`,
  jumpBetween: "で移動。",
  addNote: (id) => `+ ${id} にメモを追加`,
  allNotes: (k) => `メモ一覧（${k}）`,
  allNotesTip: "— クリックで移動。本文はその手に着くと表示されます",
  stepMissing: "この牌譜にない手",
  notADecision: "検討対象の選択ではありません",
  keys: ["1手", "選択", "局", "メモ", "盤上のクリック・ホイールで1手ずつ"],
  timelineTip: "クリック・ドラッグで移動",
  viewFrom: (n) => `${n} の視点で見る`,
  viewingFrom: (n) => `${n} の視点で表示中`,
  backToReviewed: (n) => `${n}（検討対象）に戻る`,
  menu: "メニュー",
  review: "検討する",
  reviewTip: "この対局にメモを書く（メモ欄を開く）",
  editTip: "対局の情報：タイトル、検討者、プレイヤー名と画像",
  gameDetails: "対局の情報",
  close: "閉じる",
  home: "Kai ホーム",
  shareBtn: "共有",
  shareTitle: "この検討を共有",
  linkLabel: "リンク",
  shortenUrl: "URL を短縮",
  linkToMove: (id) => `この手へのリンクにする：${id}`,
  shortening: "短縮中…",
  copy: "コピー",
  copied: "コピーしました。",
  linkLength: (n, chat) => `${n.toLocaleString("ja-JP")}文字${chat ? "" : "：どのブラウザでも開けますが、Discord のメッセージ（2,000文字）には長すぎます"}`,
  copyT6: "tenhou.net/6 形式でコピー",
  copyT6Tip: "メモを含まない牌譜だけを、天鳳のビューアなどで使える JSON でコピーします。オープン立直は通常の立直になります。",
  copyT6Prompt: "この牌譜をコピーしてください：",
  t6Blocked: "この対局は tenhou.net/6 形式にできません：",
  colon: "：",
  t6Why: {
    unknown: (who) => `${who ? `${who}に` : ""}見えなかった牌があります`,
    flower: () => "花牌があります",
    pocchi: (who) => `${who}が白ポッチをオールマイティとして和了しています`,
    shouhai: (who) => `${who}が少牌です`,
    taahai: (who) => `${who}が多牌です`,
    "chiitoi-riichi": (who) => `${who}が同じ牌4枚を含む七対子で立直しています`,
    "chiitoi-win": (who) => `${who}が同じ牌4枚を含む七対子で和了しています`,
    ruling: (who) => `局の途中で${who ? `${who}に` : ""}裁定がありました`,
    scores: () => "点数がわかりません",
    unfinished: () => "局の結果がありません",
    order: () => "順番どおりでない進行があります",
  },
  shareNote:
    "短縮すると、この検討が log.jong.pro に保存され、誰でも開ける l.jong.pro のリンクになります。長いリンクはすべてを URL に含み、どこにも保存されません。",
  notesTitle: "メモ",
  notesOn: (who) => `${who}の選択`,
  hideNotes: "メモを隠す",
  showNotes: "メモを表示",
  homeTagline: "人の手による検討と注釈に対応した、究極の麻雀牌譜ビューア。",
  homeDesc: "牌譜を読み込み、この端末に保存しながら書き込み、共有できます。",
  importTitle: "牌譜を読み込む",
  importPh: "天鳳のリンク、ゲームID、tenhou.net/6 の JSON、Kai の検討を貼り付け",
  chooseFile: "ファイルを選択",
  importFiles: "天鳳の mjlog、tenhou.net/6 の JSON（雀魂の牌譜も変換可）、Kai の検討ファイル。どこにでもドロップできます。",
  homeSteps: [
    ["読み込む", "天鳳のビューアのように1手ずつ進めます。"],
    ["書き込む", "メモと計算機能。この端末に保存されます。"],
    ["共有する", "対局とメモのすべてを1つのリンクで。"],
  ],
  samplesTitle: "サンプルを見る",
  sampleName: (stem, i) =>
    stem.includes("open-riichi")
      ? "オープンリーチのサンプル"
      : stem.includes("shouhai")
        ? "少牌のサンプル（リアル卓）"
        : stem.includes("camera")
          ? "カメラ映像のサンプル（一部のみ）"
          : `雀魂の半荘 ${i}`,
  backTo: (title) => `「${title}」に戻る`,
  homeFoot: "jong.pro の一部です。検討はリンクを共有するまでこのブラウザに残ります。",
  openBtn: "開く",
  fetching: "取得中…",
  yourReviews: "保存した検討",
  yourReviewsNote: "このブラウザにのみ保存されます。控えを残す・別の端末に移すにはダウンロードしてください。",
  notesCount: (k) => `メモ${k}件`,
  openNow: "表示中",
  lastOpen: "前回表示",
  switchApp: "jong.pro のアプリ",
  youAreHere: "表示中",
  delete: "削除",
  deleteTip: "このブラウザから削除",
  prefs: "設定",
  language: "言語",
  yakuNames: "役名",
  yakuAuto: "言語に合わせる",
  yakuSets: { ja: "日本語（混一色）", romaji: "ローマ字（Honitsu）", ema: "EMA（Half flush）", thorough: "詳細英訳（Common Flush）", majsoul: "雀魂英語版（Half Flush）" },
  prefsNote: "このブラウザにのみ保存されます。",
  players: "プレイヤー",
  playerNamePh: "表示名（空欄：牌譜のまま）",
  pictureUrlPh: "画像URL（https://…）",
  pictureBad: "https:// の画像リンクを指定してください",
  playersNote: "画像は、このレビューや共有リンクを開くたびに掲載元のサイトから読み込まれます。",
  sound: "効果音・音声",
  volume: "音量",
  voiceCredit: "音声：VOICEVOX:九州そら",
  seat: (i) => `${i + 1}番`,
  wind: (w) => WINDS_JA[w]!,
  round: (round, honba) => `${WINDS_JA[Math.floor(round / 4)]}${(round % 4) + 1}局${honba ? ` ${honba}本場` : ""}`,
  roundShort: (round) => `${WINDS_JA[Math.floor(round / 4)]}${(round % 4) + 1}局`,
  roundLong: (round) => `${WINDS_JA[Math.floor(round / 4)]}${(round % 4) + 1}局`,
  roundCompact: (round, honba) => `${WINDS_JA[Math.floor(round / 4)]}${(round % 4) + 1}-${honba}`,
  tile: (suit, num, red, honor) => (honor ? HONORS_JA[num - 1]! : `${red ? "赤5" : num}${SUITS_JA[suit]}`),
  starts: (round, dealer) => `${round} 開始（親：${dealer}）`,
  draws: (who, t, rinshan) => `${who} ${rinshan ? "嶺上" : ""}ツモ ${t}`,
  declaresRiichi: (who, open) => `${who} ${open ? "オープンリーチ" : "リーチ"}`,
  discards: (who, t, tsumogiri, riichi) => `${who} 打 ${t}${tsumogiri ? "（ツモ切り）" : ""}${riichi ? "（リーチ宣言牌）" : ""}`,
  calls: (who, call, t) => `${who} ${ja.callout(call)} ${t}`,
  kan: (who, closed, t) => `${who} ${closed ? "暗槓" : "加槓"} ${t}`,
  kita: (who) => `${who} 北抜き`,
  flower: (who) => `${who} 花抜き`,
  callout: (c) => ({ Riichi: "リーチ", OpenRiichi: "オープンリーチ", Chi: "チー", Pon: "ポン", Kan: "カン", Kita: "キタ", Flower: "花", Tsumo: "ツモ", Ron: "ロン", Draw: "流局" })[c] ?? c,
  wins: (who) => `${who} 和了`,
  drawEnds: "流局",
  left: (k) => `残り${k}枚`,
  sticks: (k) => `供託${k}本`,
  honbaCount: (k) => `${k}本場`,
  doraIndicator: (t) => `ドラ表示牌 ${t}`,
  tsumogiriMark: "（ツモ切り）",
  riichiMark: "（リーチ）",
  riichiStick: "リーチ棒",
  shownTile: (t) => `${t}（オープン）`,
  hiddenTile: "伏せ牌",
  unseenTile: "不明の牌",
  flowerTile: "花牌",
  pocchiTile: "白ポッチ",
  unsureMark: "（ツモ切りか手出しか不明）",
  shouhai: (k) => `少牌：${k}枚`,
  taahai: (k) => `多牌：${k}枚`,
  deadHand: "和了放棄",
  countTip: (k, want) => `手牌${k}枚（正しくは${want}枚）`,
  shows: (who, tiles) => `${who} ${tiles}を公開`,
  deadHandRuled: (who, why) => `${who} 和了放棄${why ? `（${why}）` : ""}`,
  penalty: (who, why) => `罰符${who ? `：${who}` : ""}${why ? `（${why}）` : ""}`,
  handEnded: (why) => `途中終了${why ? `：${why}` : ""}`,
  logEnds: "記録はここまで",
  handUnknown: "手牌に不明の牌あり",
  handIrregular: "手牌の枚数が不正",
  handDead: "和了放棄：計算なし",
  fu: "符",
  han: "飜",
  points: "点",
  all: (x) => `${x}オール`,
  limit: { mangan: "満貫", haneman: "跳満", baiman: "倍満", sanbaiman: "三倍満", yakuman: "役満", kazoe: "数え役満" },
  yakumanTimes: (k) => (k > 1 ? `${k}倍役満` : "役満"),
  hanCount: (k) => `${k}飜`,
  tsumoBy: (who) => `${who} ツモ和了`,
  ronBy: (who, from) => `${who} ロン和了（放銃：${from}）`,
  dealtIn: "放銃",
  ura: "裏ドラ表示牌",
  doraInd: "ドラ表示牌",
  howFu: "符の内訳",
  fuPart: (p, tile) => {
    switch (p.id) {
      case "base":
        return "副底";
      case "closed-ron":
        return "門前加符";
      case "tsumo":
        return "ツモ符";
      case "chiitoitsu":
        return "七対子（固定）";
      case "pinfu-tsumo":
        return "平和ツモ（固定）";
      case "open-pinfu":
        return "喰い平和形（30符に繰り上げ）";
      case "round-up":
        return "切り上げ";
      case "set":
        return `${p.kan ? (p.open ? "明槓" : "暗槓") : p.open ? "明刻" : "暗刻"} ${tile}`;
      case "pair":
        return `雀頭 ${tile}（${p.why === "dragon" ? "三元牌" : p.why === "seat" ? "自風" : p.why === "round" ? "場風" : "役牌"}）`;
      case "wait":
        return p.wait === "kanchan" ? "嵌張待ち" : p.wait === "penchan" ? "辺張待ち" : "単騎待ち";
    }
  },
  tenpai: "聴牌",
  noten: "ノーテン",
  hide: "OK",
  hideTip: "この画面を閉じて盤面を表示（次の和了・流局で再表示）",
  showResult: "結果を表示",
  honbaSticks: (honba, sticks) => `${honba}本場・供託${sticks}本`,
  draws_: {
    exhaustive: "流局",
    allTenpai: "流局（全員聴牌）",
    noneTenpai: "流局（全員ノーテン）",
    nagashi: "流し満貫",
    nine: "途中流局：九種九牌",
    winds: "途中流局：四風連打",
    riichi4: "途中流局：四家立直",
    kan4: "途中流局：四槓散了",
    ron3: "途中流局：三家和了",
  },
  kinds: { small: "小", medium: "中", large: "大", good: "好手" },
  preferred: "推奨",
  preferredColon: "推奨：",
  actions: { call: "鳴く", "skip call": "鳴かない", riichi: "リーチ", dama: "ダマ" },
  emptyNote: "（空のメモ）",
  offMove: (who) => `このメモは${who}の選択に付いていません。選択（打牌、鳴き、カン、和了、鳴けた他家の打牌）に移動するか削除してください。`,
  deleteNote: "このメモを削除しますか？",
  notePh: "何が起きたか、どう打つべきか。牌コードは牌で表示されます：4p、0m（赤5）、[345s]、[E]、[Wh]。**太字**、[リンク](https://…)。空行で段落を分けます。",
  preferCut: (t) => `${t}切りを推奨`,
  noAction: "（行動なし）",
  unknownTile: (t) => `不明な牌 ${t}`,
  widgets: "ウィジェット",
  step: "手",
  moveNote: "メモを移動",
  noStep: (id) => `${id} という手はありません`,
  notDecisionOf: (id, who) => `${id} は${who}の選択ではありません`,
  previewView: (who) => `プレビュー・ウィジェットは${who}の視点`,
  actionsThisRound: (who) => `${who}のこの局の行動`,
  noneYet: "まだありません。",
  verb: { draw: "ツモ", discard: "打", riichi: "リーチ", chi: "チー", pon: "ポン", kan: "カン", kita: "北抜き", flower: "花抜き", tsumo: "ツモ", ron: "ロン", pass: "見送り" },
  passed: (opts) => `${opts.map((o) => ja.callout(o[0]!.toUpperCase() + o.slice(1))).join("/")}見送り`,
  passedTip: "鳴けた他家の打牌を見送った",
  turn: (k) => `${k}巡`,
  shanten: (k) => (k < 0 ? "和了形" : k === 0 ? "聴牌" : `${k}向聴`),
  shantenTip: "巡の開始時 → 打牌後の向聴数",
  tenpaiTag: "聴牌",
  tenpaiTip: "この巡で聴牌",
  declined: "聴牌取らず",
  declinedTip: (left) => `別の打牌なら聴牌でした。この打牌では${left}`,
  widgetNames: { efficiency: "牌効率", value: "打点" },
  viewOf: (who) => `${who}の視点`,
  handIs: (sh, k) => `${sh}。有効牌 ${k}枚：`,
  cut: "打牌",
  shantenCol: "向聴",
  live: "残り",
  accepted: "有効牌",
  played: "実戦",
  preferredTag: "推奨",
  dealer: "親",
  nonDealer: "子",
  alreadyRiichi: "リーチ済み",
  damaOrRiichi: "ダマかリーチ",
  openNoRiichi: "副露手：リーチ不可",
  valueNote:
    "ロンの点数（ツモは子/親の支払い、または「オール」）。本場・供託は含みません。カーソルを合わせると役を表示。リーチの点数は裏ドラ・一発を含まず、赤5での和了は1飜加算されます。",
  noYaku: "役なし",
  someNoYaku: "（役なしの待ちあり）",
  waitLive: "待ち（残り）",
  damaRon: "ダマ ロン",
  damaTsumo: "ダマ ツモ",
  riichiRon: "リーチ ロン",
  riichiTsumo: "リーチ ツモ",
  furiten: "フリテン",
  furitenTip: "待ちが自分の河にある：ロン不可",
  liveCount: (k) => `残り${k}枚`,
  noHand: "予測する手牌がありません。",
  tooFar: (sh) => `${sh}向聴`,
  afterCutting: "打牌後",
  tooFarTail: "：聴牌まで遠く、打点を予測できません。",
  oneShanten: "1向聴",
  mostEfficient: "（最効率）",
  playedP: "（実戦）",
  preferredP: "（推奨）",
  outsIntro: "。聴牌になる牌と、その聴牌の打点：",
  drawLive: "ツモ（残り）",
  thenCut: "打牌",
  waitsLive: "待ち（残り）",
  valueDetail: (han, fu, limit) => `${han}飜${fu}符${limit ? `（${limit}）` : ""}`,
};

const TABLES: Record<Lang, Messages> = { en, ja };

function load(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? "{}");
    const lang: Lang = p.lang === "ja" || p.lang === "en" ? p.lang : navigator.language?.startsWith("ja") ? "ja" : "en";
    const yaku = ["ja", "romaji", "ema", "thorough", "majsoul"].includes(p.yaku) ? p.yaku : "auto";
    const sound = p.sound !== false;
    const volume = typeof p.volume === "number" && p.volume >= 0 && p.volume <= 1 ? p.volume : 0.7;
    return { lang, yaku, sound, volume };
  } catch {
    return { lang: "en", yaku: "auto", sound: true, volume: 0.7 };
  }
}

export let prefs: Prefs = typeof localStorage === "undefined" ? { lang: "en", yaku: "auto", sound: true, volume: 0.7 } : load();
/** The current message table. */
export let m: Messages = TABLES[prefs.lang];

export function setPrefs(p: Prefs): void {
  prefs = p;
  m = TABLES[p.lang];
  localStorage.setItem(PREFS, JSON.stringify(p));
  document.documentElement.lang = p.lang;
}

const SET_INDEX: Record<YakuNameSet, number> = { ja: 0, romaji: 1, ema: 2, thorough: 3, majsoul: 4 };

/** A yaku's name in the chosen set. Seat and round wind yaku need the wind (0 E … 3 N). */
export function yakuName(id: string, wind?: number): string {
  const set = prefs.yaku === "auto" ? (prefs.lang === "ja" ? "ja" : "romaji") : prefs.yaku;
  // A tile the table's rules make everyone's yakuhai (D-041).
  if (/^yakuhai:([1-9][mps]|[1-7]z)$/.test(id)) {
    const n = Number(id[8]);
    const suit = "mpsz".indexOf(id[9]!);
    const tile = (set === "ja" ? TABLES.ja : m).tile(suit, n, false, suit === 3);
    return set === "ja" ? `役牌 ${tile}` : `Yakuhai (${tile})`;
  }
  const key = (id === "seat-wind" || id === "round-wind") && wind !== undefined ? `${id}:${wind}` : id;
  const row = YAKU_NAMES[key] ?? (id === "seat-wind" || id === "round-wind" ? YAKU_NAMES[`${id}:0`] : undefined);
  if (!row) return YAKU.find((y) => y.id === id)?.name ?? id;
  if (wind === undefined && (id === "seat-wind" || id === "round-wind")) return set === "ja" ? (id === "seat-wind" ? "自風" : "場風") : id === "seat-wind" ? "Seat wind" : "Round wind";
  return row[SET_INDEX[set]]!;
}
