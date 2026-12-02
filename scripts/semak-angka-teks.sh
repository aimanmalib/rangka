#!/usr/bin/env bash
# semak-angka-teks.sh — the submission texts carry the frozen number set (docs/kiro/angka-beku.md) and no stale draft number.
# 1. No line in the texts matches a pattern from docs/hantar/angka-lama.txt.
# 2. Every "Tempah N %" / "Hadir N %" in the texts equals the frozen value (counts like "N session logs" also name subsets, so
#    stale totals go in angka-lama.txt instead).
# Texts = README*.md, AI_USAGE.md, docs/HANTAR.md, docs/HOW-WE-USED-KIRO.md, docs/hantar/*.md (decision log = history, not checked).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
beku=docs/kiro/angka-beku.md
nilai() { awk -F'|' -v k="\`$1\`" '{gsub(/ /,"",$2)} $2==k {gsub(/ /,"",$3); print $3}' "$beku"; }
# docs/hantar/NARATOR.md is left out: it is the narration of the recorded video (v2, commit f54b257), whose numbers are that day's;
# the README says so in the video sentence (J11).
teks=(README*.md AI_USAGE.md docs/HANTAR.md docs/HOW-WE-USED-KIRO.md)
for f in docs/hantar/*.md; do [ "$f" = docs/hantar/NARATOR.md ] || teks+=("$f"); done
gagal=0
while IFS= read -r corak; do
  [[ -z "$corak" || "$corak" == \#* ]] && continue
  if grep -nE "$corak" "${teks[@]}"; then echo "GAGAL: stale number /$corak/ (docs/hantar/angka-lama.txt)"; gagal=1; fi
done < docs/hantar/angka-lama.txt
semak() { # $1 = label, $2 = regex with the number as the only digits run, $3 = frozen value
  local baris n
  while IFS= read -r baris; do
    n=$(grep -oE "$2" <<<"${baris#*:*:}" | grep -oE '[0-9][0-9,]*' | tr -d , | head -1)
    [ "$n" = "$3" ] || { echo "$baris"; echo "GAGAL: $1 = $n, frozen = $3"; gagal=1; }
  done < <(grep -nE "$2" "${teks[@]}" || true)
}
semak Tempah 'Tempah (is )?[0-9]+ ?%' "$(nilai peratusRangka.tempah.peratusRangka)"
semak Hadir 'Hadir (is )?[0-9]+ ?%' "$(nilai peratusRangka.hadir.peratusRangka)"
[ "$gagal" = 0 ] && echo "semak-angka-teks: LULUS (${#teks[@]} files)"
exit "$gagal"
