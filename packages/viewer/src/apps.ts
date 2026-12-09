/**
 * The jong.pro apps, as listed in the header's app switcher. log.jong.pro keeps the same list in
 * anyriichi/apps/web/src/lib/jong-apps.ts: change both together.
 */
export type JongApp = {
  id: "logs" | "kai";
  kanji: string;
  name: string;
  url: string;
  /** CSS colour of the kanji square. */
  mark: string;
  line: { en: string; ja: string };
};

export const JONG_APPS: JongApp[] = [
  {
    id: "logs",
    kanji: "譜",
    name: "Logs",
    url: "https://log.jong.pro",
    mark: "var(--mark-logs)",
    line: {
      en: "Your riichi stats across Tenhou and Mahjong Soul, in one place.",
      ja: "天鳳と雀魂の成績を、ひとつの場所に。",
    },
  },
  {
    id: "kai",
    kanji: "解",
    name: "Kai",
    url: "https://kai.jong.pro",
    mark: "var(--mark)",
    line: {
      en: "The ultimate mahjong log viewer, with custom annotations and detailed reviews.",
      ja: "注釈と詳しい検討を書き込める、究極の麻雀牌譜ビューア。",
    },
  },
];
