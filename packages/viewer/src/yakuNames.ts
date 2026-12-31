/**
 * @license
 * Yaku names in four sets, as Tenhou English UI offers them (https://gitlab.com/ApplySci/tenhou-english-ui, MIT,
 * © 2017 Mai, licence below; see THANKS.md): Japanese as Tenhou shows it, romaji, EMA-style English, and "thorough"
 * (WRC-style) English. Seat and round wind yaku are per wind ("seat-wind:1" is South). Kita, flower and open riichi are Kai's own entries.
 * Generated from that project's translations.js; edit by hand from here on.
 *
 * The fifth set is Mahjong Soul's English client names, from amae-koromo (https://github.com/SAPikachu/amae-koromo,
 * src/locales/en.json, MIT, © 2020 SAPikachu, licence at the end of this comment).
 *
 * Tenhou English UI licence:
 *
 * Copyright 2017 Mai (mai@ryuzu.io)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 * amae-koromo licence:
 *
 * MIT License
 *
 * Copyright (c) 2020 SAPikachu
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
export type YakuNameSet = "ja" | "romaji" | "ema" | "thorough" | "majsoul";

/** id → [Japanese, romaji, EMA, thorough, Mahjong Soul] */
export const YAKU_NAMES: Record<string, [string, string, string, string, string]> = {
  "menzen-tsumo": ["門前清自摸和", "Menzen tsumo", "Self-drawn fully concealed", "Fully Concealed", "Fully Concealed Hand"],
  "riichi": ["立直", "Riichi", "Riichi", "Riichi", "Riichi"],
  "ippatsu": ["一発", "Ippatsu", "One-shot", "Unbroken", "Ippatsu"],
  "chankan": ["槍槓", "Chankan", "Robbing a kong", "Robbing a Quad", "Robbing a Kan"],
  "rinshan": ["嶺上開花", "Rinshan kaihou", "After a kong", "After a Quad", "After a Kan"],
  "haitei": ["海底摸月", "Haitei raoyue", "Bottom of the sea (drawn)", "Last Tile Draw", "Under the Sea"],
  "houtei": ["河底撈魚", "Houtei raoyui", "Bottom of the sea (discard)", "Last Tile Claim", "Under the River"],
  "pinfu": ["平和", "Pinfu", "Pinfu", "Pinfu", "Pinfu"],
  "tanyao": ["断幺九", "Tanyao", "All simples", "All Inside", "All Simples"],
  "iipeikou": ["一盃口", "Iipeikou", "Pure Double Chow", "Twin Sequences", "Pure Double Sequence"],
  "seat-wind:0": ["自風 東", "Jikaze Ton", "E Seat wind", "Value Honour (E seat)", "Seat Wind"],
  "seat-wind:1": ["自風 南", "Jikaze Nan", "S Seat wind", "Value Honour (S seat)", "Seat Wind"],
  "seat-wind:2": ["自風 西", "Jikaze Sha", "W Seat wind", "Value Honour (W seat)", "Seat Wind"],
  "seat-wind:3": ["自風 北", "Jikaze Pei", "N Seat wind", "Value Honour (N seat)", "Seat Wind"],
  "round-wind:0": ["場風 東", "Bakaze Ton", "E Round Wind", "Value Honour (E round)", "Prevalent Wind"],
  "round-wind:1": ["場風 南", "Bakaze Nan", "S Round wind", "Value Honour (S round)", "Prevalent Wind"],
  "round-wind:2": ["場風 西", "Bakaze Shaa", "W Round wind", "Value Honour (W round)", "Prevalent Wind"],
  "round-wind:3": ["場風 北", "Bakaze Pei", "N Round wind", "Value Honour (N round)", "Prevalent Wind"],
  "haku": ["役牌 白", "Yakuhai Haku", "White dragons", "Value Honour (White)", "White Dragon (Haku)"],
  "hatsu": ["役牌 發", "Yakuhai Hatsu", "Green dragons", "Value Honour (Green)", "Green Dragon (Hatsu)"],
  "chun": ["役牌 中", "Yakuhai Chun", "Red dragons", "Value Honour (Red)", "Red Dragon (Chun)"],
  "double-riichi": ["両立直", "Double riichi", "Double riichi", "Double Riichi", "Double riichi"],
  // Kai's own entry (open riichi, D-025); not a Tenhou or Mahjong Soul yaku.
  "open-riichi": ["オープン立直", "Open riichi", "Open riichi", "Open Riichi", "Open riichi"],
  "chiitoitsu": ["七対子", "Chiitoitsu", "7 pairs", "Seven Pairs", "Seven Pairs"],
  "chanta": ["混全帯幺九", "Chanta", "Outside hand", "Common Ends", "Half Outside Hand"],
  "ittsuu": ["一気通貫", "Ikkitsuukan", "Pure straight", "Full Straight", "Pure Straight"],
  "sanshoku": ["三色同順", "Sanshoku doujun", "Mixed Triple Chow", "Mixed Sequences", "Mixed Triple Sequence"],
  "sanshoku-doukou": ["三色同刻", "Sanshoku doukou", "Triple Pung", "Mixed Triplets", "Triple Triplets"],
  "sankantsu": ["三槓子", "Sankantsu", "3 kongs", "Three quads", "Three Quads"],
  "toitoi": ["対々和", "Toitoi", "All pungs", "All Triplets", "All Triplets"],
  "sanankou": ["三暗刻", "Sanankou", "3 concealed pungs", "Three Concealed Triplets", "Three Concealed Triplets"],
  "shousangen": ["小三元", "Shousangen", "Little 3 dragons", "Little Dragons", "Little Three Dragons"],
  "honroutou": ["混老頭", "Honroutou", "Only terminals & honours", "Common Terminals", "All Terminals and Honours"],
  "ryanpeikou": ["二盃口", "Ryanpeikou", "Twice pure double chow", "Double Twin Sequences", "Twice Pure Double Sequence"],
  "junchan": ["純全帯幺九", "Junchan", "Terminals in all sets", "Perfect Ends", "Fully Outside Hand"],
  "honitsu": ["混一色", "Honitsu", "Half flush", "Common Flush", "Half Flush"],
  "chinitsu": ["清一色", "Chinitsu", "Full flush", "Perfect Flush", "Full Flush"],
  "renhou": ["人和", "Renhou", "Man's blessing", "Blessing of Man", "Hand of Man"],
  "tenhou": ["天和", "Tenhou", "Heaven's blessing", "Blessing of Heaven", "Blessing of Heaven"],
  "chiihou": ["地和", "Chiihou", "Earth's blessing", "Blessing of Earth", "Blessing of Earth"],
  "daisangen": ["大三元", "Daisangen", "3 Big Dragons", "Big Dragons", "Big Three Dragons"],
  "suuankou": ["四暗刻", "Suuankou", "4 concealed pungs", "Four Concealed Triplets", "Four Concealed Triplets"],
  "kokushi": ["国士無双", "Kokushi musou", "13 orphans", "Thirteen Orphans", "Thirteen Orphans"],
  "daisuushii": ["大四喜", "Daisuushi", "Big 4 winds", "Big Winds", "Four Big Winds"],
  "shousuushii": ["小四喜", "Shousuushi", "Little 4 winds", "Little Winds", "Four Little Winds"],
  "tsuuiisou": ["字一色", "Tsuuiisou", "All honours", "All Honours", "All Honors"],
  "ryuuiisou": ["緑一色", "Ryuuiisou", "All green", "All Green", "All Green"],
  "chinroutou": ["清老頭", "Chinroutou", "All terminals", "Perfect Terminals", "All Terminals"],
  "chuuren": ["九蓮宝燈", "Chuuren poutou", "9 gates", "Nine Gates", "Nine Gates"],
  "suukantsu": ["四槓子", "Suukantsu", "4 kongs", "Four Quads", "Four Quads"],
  "dora": ["ドラ", "Dora", "Dora", "Dora", "Dora"],
  "ura": ["裏ドラ", "Uradora", "Uradora", "Ura dora", "Uradora"],
  "aka": ["赤ドラ", "Akadora", "Red fives", "Red fives", "Red Five"],
  "kita": ["抜きドラ", "Nukidora", "North (kita)", "North Dora", "Kita"],
  "flower": ["花牌", "Hanahai", "Flower", "Flower", "Flower"],
};
