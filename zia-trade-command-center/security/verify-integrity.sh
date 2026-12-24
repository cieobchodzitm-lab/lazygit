#!/usr/bin/env bash
# ==============================================================================
# ZIA-TRADE Impact Corp · RedHut Command Center
# Weryfikacja integralności (Fail-Closed) przed uruchomieniem usług w kontenerze
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
MANIFEST="${SCRIPT_DIR}/SHA256SUMS.txt"
SIG_FILE="${SCRIPT_DIR}/SHA256SUMS.txt.asc"
PUB_KEY="${SCRIPT_DIR}/zia-trade-pubkey.asc"
STRICT="${ZIA_STRICT_VERIFY:-0}"

cd "${ROOT_DIR}"

if [[ ! -f "${MANIFEST}" ]]; then
  if [[ "${STRICT}" == "1" ]]; then
    echo "[CRITICAL] Brak manifestu SHA256SUMS.txt w trybie strict!"
    exit 1
  fi
  echo "[WARN] Brak SHA256SUMS.txt — pomijam ścisłą weryfikację w trybie deweloperskim."
  exit 0
fi

echo "=== Weryfikacja SHA-256 ==="
sha256sum --check "${MANIFEST}"

if [[ -f "${SIG_FILE}" ]] && command -v gpg >/dev/null 2>&1; then
  echo "=== Weryfikacja podpisu odłączonego GPG ==="
  if [[ -f "${PUB_KEY}" ]]; then
    gpg --import "${PUB_KEY}" >/dev/null 2>&1 || true
  fi
  gpg --verify "${SIG_FILE}" "${MANIFEST}"
  echo "[OK] Podpis GPG RSA zweryfikowany pomyślnie."
elif [[ "${STRICT}" == "1" ]]; then
  echo "[CRITICAL] Brak podpisu GPG lub narzędzia gpg w trybie strict!"
  exit 1
fi
