#!/usr/bin/env bash
# gerbang-ujian.sh — gerbang CI tempatan untuk Rangka.
#
# Penggunaan:
#   bash scripts/gerbang-ujian.sh
#
# Pembolehubah persekitaran:
#   GERBANG_TANPA_PASANG=1   — langkau `playwright install webkit`
#
set -euo pipefail

# ---------------------------------------------------------------------------
# Semak versi Node
# ---------------------------------------------------------------------------
NODE_UTAMA=$(node --version | sed 's/v//' | cut -d. -f1)
if [[ "$NODE_UTAMA" -lt 22 ]]; then
  echo "RALAT: Node.js versi 22 atau lebih baru diperlukan. Versi semasa: $(node --version)" >&2
  echo "Sila naik taraf Node.js sebelum menjalankan gerbang-ujian." >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# Pindah ke akar repo (ibu bapa folder scripts/)
# ---------------------------------------------------------------------------
SKRIP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AKAR_REPO="$(dirname "$SKRIP_DIR")"
cd "$AKAR_REPO"

echo ""
echo "================================================"
echo "  gerbang-ujian — Rangka"
echo "  Akar: $AKAR_REPO"
echo "================================================"
echo ""

# ---------------------------------------------------------------------------
# Langkah-langkah gerbang
# ---------------------------------------------------------------------------

echo "== pasang kebergantungan"
pnpm install --frozen-lockfile

echo ""
echo "== semak lint"
pnpm lint

echo ""
echo "== semak jenis (typecheck)"
pnpm typecheck

echo ""
echo "== ujian unit dan integrasi"
pnpm test

echo ""
echo "== semak padanan kunci BM/EN"
pnpm semak-i18n

# ---------------------------------------------------------------------------
# Ujian e2e — hanya jika folder e2e/ wujud
# ---------------------------------------------------------------------------
if [[ -d "$AKAR_REPO/e2e" ]]; then
  echo ""
  echo "== ujian e2e (WebKit iPhone 13)"

  if [[ "${GERBANG_TANPA_PASANG:-0}" != "1" ]]; then
    echo "   memasang penyemak imbas webkit..."
    pnpm exec playwright install webkit
  else
    echo "   (GERBANG_TANPA_PASANG=1 — pasangan webkit dilangkau)"
  fi

  pnpm exec playwright test --project=webkit-iphone13
else
  echo ""
  echo "== ujian e2e dilangkau (folder e2e/ tiada)"
fi

# ---------------------------------------------------------------------------
# Selesai
# ---------------------------------------------------------------------------
echo ""
echo "================================================"
echo "  gerbang-ujian LULUS"
echo "================================================"
echo ""
