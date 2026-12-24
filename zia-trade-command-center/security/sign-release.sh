#!/usr/bin/env bash
# ==============================================================================
# ZIA-TRADE Impact Corp · RedHut Command Center
# Tworzenie manifestu SHA-256 i podpisu odłączonego GPG RSA-4096
# ==============================================================================
set -euo pipefail

KEY_ID="${1:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
MANIFEST="${SCRIPT_DIR}/SHA256SUMS.txt"
SIG_FILE="${SCRIPT_DIR}/SHA256SUMS.txt.asc"

cd "${ROOT_DIR}"

FILES=(
  "backend/auditor_server.py"
  "backend/rules_signatures.json"
  "security/generate-gpg-key.sh"
  "security/sign-release.sh"
  "security/verify-integrity.sh"
  "security/seccomp-zia.json"
  "security/falco_rules_zia.yaml"
  "security/egress-firewall.nft"
  "Dockerfile"
  "docker-compose.yml"
  "entrypoint.sh"
)

echo "=== Wyliczanie sum kontrolnych SHA-256 ==="
: > "${MANIFEST}"
for f in "${FILES[@]}"; do
  if [[ -f "$f" ]]; then
    sha256sum "$f" >> "${MANIFEST}"
  fi
done
echo "[OK] Zapisano manifest: ${MANIFEST}"

if command -v gpg >/dev/null 2>&1 && [[ -n "${KEY_ID}" ]]; then
  echo "=== Podpisywanie manifestu kluczem GPG (${KEY_ID}) ==="
  gpg --armor --detach-sign --digest-algo SHA512 --local-user "${KEY_ID}" --output "${SIG_FILE}" "${MANIFEST}"
  echo "[OK] Utworzono podpis odłączony: ${SIG_FILE}"
  gpg --verify "${SIG_FILE}" "${MANIFEST}"
else
  echo "[INFO] Aby podpisać manifest kluczem GPG RSA-4096, uruchom:"
  echo "       ./security/sign-release.sh <email-lub-fingerprint-klucza>"
fi
