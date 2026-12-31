/** Yaku ids Kai uses, with Tenhou's numeric ids and the Japanese names tenhou.net/6 logs carry. */
export interface YakuDef {
  id: string;
  name: string;
  tenhou: number[];
  ja: string[];
}

export const YAKU: YakuDef[] = [
  { id: "menzen-tsumo", name: "Menzen tsumo", tenhou: [0], ja: ["門前清自摸和"] },
  { id: "riichi", name: "Riichi", tenhou: [1], ja: ["立直"] },
  { id: "ippatsu", name: "Ippatsu", tenhou: [2], ja: ["一発"] },
  { id: "chankan", name: "Chankan", tenhou: [3], ja: ["槍槓"] },
  { id: "rinshan", name: "Rinshan kaihou", tenhou: [4], ja: ["嶺上開花"] },
  { id: "haitei", name: "Haitei", tenhou: [5], ja: ["海底摸月"] },
  { id: "houtei", name: "Houtei", tenhou: [6], ja: ["河底撈魚"] },
  { id: "pinfu", name: "Pinfu", tenhou: [7], ja: ["平和"] },
  { id: "tanyao", name: "Tanyao", tenhou: [8], ja: ["断幺九"] },
  { id: "iipeikou", name: "Iipeikou", tenhou: [9], ja: ["一盃口"] },
  { id: "seat-wind", name: "Seat wind", tenhou: [10, 11, 12, 13], ja: ["自風 東", "自風 南", "自風 西", "自風 北"] },
  { id: "round-wind", name: "Round wind", tenhou: [14, 15, 16, 17], ja: ["場風 東", "場風 南", "場風 西", "場風 北"] },
  { id: "haku", name: "Haku", tenhou: [18], ja: ["役牌 白"] },
  { id: "hatsu", name: "Hatsu", tenhou: [19], ja: ["役牌 發"] },
  { id: "chun", name: "Chun", tenhou: [20], ja: ["役牌 中"] },
  { id: "double-riichi", name: "Double riichi", tenhou: [21], ja: ["両立直"] },
  // Not a Tenhou yaku: Kai's open-riichi extension (D-025) writes this name in tenhou.net/6 results.
  { id: "open-riichi", name: "Open riichi", tenhou: [], ja: ["オープン立直"] },
  { id: "chiitoitsu", name: "Chiitoitsu", tenhou: [22], ja: ["七対子"] },
  { id: "chanta", name: "Chanta", tenhou: [23], ja: ["混全帯幺九"] },
  { id: "ittsuu", name: "Ittsuu", tenhou: [24], ja: ["一気通貫"] },
  { id: "sanshoku", name: "Sanshoku doujun", tenhou: [25], ja: ["三色同順"] },
  { id: "sanshoku-doukou", name: "Sanshoku doukou", tenhou: [26], ja: ["三色同刻"] },
  { id: "sankantsu", name: "Sankantsu", tenhou: [27], ja: ["三槓子"] },
  { id: "toitoi", name: "Toitoi", tenhou: [28], ja: ["対々和"] },
  { id: "sanankou", name: "Sanankou", tenhou: [29], ja: ["三暗刻"] },
  { id: "shousangen", name: "Shousangen", tenhou: [30], ja: ["小三元"] },
  { id: "honroutou", name: "Honroutou", tenhou: [31], ja: ["混老頭"] },
  { id: "ryanpeikou", name: "Ryanpeikou", tenhou: [32], ja: ["二盃口"] },
  { id: "junchan", name: "Junchan", tenhou: [33], ja: ["純全帯幺九"] },
  { id: "honitsu", name: "Honitsu", tenhou: [34], ja: ["混一色"] },
  { id: "chinitsu", name: "Chinitsu", tenhou: [35], ja: ["清一色"] },
  { id: "renhou", name: "Renhou", tenhou: [36], ja: ["人和"] },
  { id: "tenhou", name: "Tenhou", tenhou: [37], ja: ["天和"] },
  { id: "chiihou", name: "Chiihou", tenhou: [38], ja: ["地和"] },
  { id: "daisangen", name: "Daisangen", tenhou: [39], ja: ["大三元"] },
  { id: "suuankou", name: "Suuankou", tenhou: [40, 41], ja: ["四暗刻", "四暗刻単騎"] },
  { id: "kokushi", name: "Kokushi musou", tenhou: [42, 43], ja: ["国士無双", "国士無双１３面", "国士無双13面"] },
  { id: "daisuushii", name: "Daisuushii", tenhou: [44], ja: ["大四喜"] },
  { id: "shousuushii", name: "Shousuushii", tenhou: [45], ja: ["小四喜"] },
  { id: "tsuuiisou", name: "Tsuuiisou", tenhou: [46], ja: ["字一色"] },
  { id: "ryuuiisou", name: "Ryuuiisou", tenhou: [47], ja: ["緑一色"] },
  { id: "chinroutou", name: "Chinroutou", tenhou: [48], ja: ["清老頭"] },
  { id: "chuuren", name: "Chuuren poutou", tenhou: [49, 50], ja: ["九蓮宝燈", "純正九蓮宝燈"] },
  { id: "suukantsu", name: "Suukantsu", tenhou: [51], ja: ["四槓子"] },
  { id: "dora", name: "Dora", tenhou: [52], ja: ["ドラ"] },
  { id: "ura", name: "Ura dora", tenhou: [53], ja: ["裏ドラ"] },
  { id: "aka", name: "Red fives", tenhou: [54], ja: ["赤ドラ"] },
  { id: "kita", name: "Kita (nukidora)", tenhou: [], ja: ["抜きドラ"] },
  { id: "flower", name: "Flower (nukidora)", tenhou: [], ja: ["花牌"] },
];

const BY_TENHOU = new Map(YAKU.flatMap((y) => y.tenhou.map((n) => [n, y.id] as const)));
const BY_JA = new Map(YAKU.flatMap((y) => y.ja.map((n) => [n, y.id] as const)));

export function yakuFromTenhouId(n: number): string {
  return BY_TENHOU.get(n) ?? `tenhou-${n}`;
}

/** "役牌 發(1飜)" → { id: "hatsu", han: 1 }; yakuman entries ("大三元(役満)") get han 13. */
export function yakuFromJa(s: string): { id: string; han: number } {
  const m = /^(.*?)\((\d+)飜\)$/.exec(s) ?? /^(.*?)\(役満\)$/.exec(s);
  const name = (m?.[1] ?? s).trim();
  return { id: BY_JA.get(name) ?? `ja:${name}`, han: m?.[2] ? Number(m[2]) : 13 };
}

/** The yaku id of a tile that is everyone's yakuhai without being the round wind (D-041): "yakuhai:3z". */
export const yakuhaiId = (k: number): string => `yakuhai:${k < 27 ? `${(k % 9) + 1}${"mps"[Math.floor(k / 9)]}` : `${k - 26}z`}`;

/** Its name in a tenhou.net/6 result: "役牌 西", "役牌 5m". */
export const yakuhaiJa = (id: string): string => {
  const t = id.slice("yakuhai:".length);
  return `役牌 ${t.endsWith("z") ? ("東南西北"[Number(t[0]) - 1] ?? t) : t}`;
};
