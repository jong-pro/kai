#!/bin/sh
# Renders the call voices (assets/voice/*.m4a) with a running VOICEVOX (the app or engine, http://127.0.0.1:50021).
# Voice: VOICEVOX:九州そら (speaker 16, ノーマル), free for commercial and non-commercial use with that credit
# (https://zunko.jp/con_ongen_kiyaku.html, https://voicevox.hiroshiba.jp/term/). Needs macOS afconvert.
set -eu
API=${VOICEVOX:-http://127.0.0.1:50021}
SPEAKER=${SPEAKER:-16}
OUT=$(cd "$(dirname "$0")/.." && pwd)/assets/voice
TMP=$(mktemp -d)
mkdir -p "$OUT"
for pair in riichi:リーチ chii:チー pon:ポン kan:カン kita:ペイ ron:ロン tsumo:ツモ; do
  name=${pair%%:*}; text=${pair#*:}
  curl -sf -X POST "$API/audio_query?speaker=$SPEAKER" --get --data-urlencode "text=$text" -o "$TMP/q.json"
  # Kita is called "pei" (北, as the tile) at the table, though the text says Kita.
  # A crisp table call: a little faster and livelier than reading speed, no lead-in silence. Riichi keeps the
  # voice's own pitch. Pon's "p" is doubled, with a little more lead-in, or it is heard as "kon".
  python3 -c '
import json, sys
q = json.load(open(sys.argv[1]))
q.update(speedScale=1.1, intonationScale=1.3, prePhonemeLength=0.02, postPhonemeLength=0.05)
if sys.argv[2] == "pon":
    q.update(prePhonemeLength=0.05)
    q["accent_phrases"][0]["moras"][0]["consonant_length"] *= 2.0
json.dump(q, open(sys.argv[1], "w"))' "$TMP/q.json" "$name"
  curl -sf -X POST "$API/synthesis?speaker=$SPEAKER" -H 'Content-Type: application/json' --data @"$TMP/q.json" -o "$TMP/$name.wav"
  afconvert -f m4af -d aac -b 64000 "$TMP/$name.wav" "$OUT/$name.m4a"
  echo "$name ← $text"
done
rm -rf "$TMP"
