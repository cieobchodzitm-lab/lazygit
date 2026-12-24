#!/usr/bin/env bash
# ==============================================================================
# ZIA-TRADE Impact Corp · RedHut Command Center
# Generator imiennego klucza GPG RSA-4096 (bez zaszytych sekretów w repo)
# ==============================================================================
set -euo pipefail

umask 077

NAME="${1:-RedHut ZIA-TRADE Analyst}"
EMAIL="${2:-analyst@zia-trade.internal}"
COMMENT="${3:-OSINT & OWASP Investigate Core Key}"
EXPIRE="${4:-1y}"
OUT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GNUPG_DIR="${GNUPGHOME:-$HOME/.gnupg}"

mkdir -p "$GNUPG_DIR"
chmod 700 "$GNUPG_DIR"

if ! command -v gpg >/dev/null 2>&1; then
  echo "[BŁĄD] Brak narzędzia gpg. Zainstaluj pakiet gnupg lub uruchom wewnątrz kontenera Docker."
  exit 1
fi

echo "=== Generowanie imiennego klucza GPG RSA-4096 ==="
echo "  Właściciel : ${NAME} (${COMMENT}) <${EMAIL}>"
echo "  Ważność    : ${EXPIRE}"
echo "  GNUPGHOME  : ${GNUPG_DIR}"
echo
echo "Uwaga: Zostaniesz poproszony o bezpieczne hasło (passphrase) w trybie interaktywnym."
echo "       Nigdy nie zapisuj klucza prywatnego ani hasła w Git lub w obrazie Docker!"
echo

BATCH_FILE="$(mktemp)"
trap 'rm -f "$BATCH_FILE"' EXIT

cat > "$BATCH_FILE" <<EOF
%echo Generowanie klucza RSA-4096 dla ZIA-TRADE Command Center
Key-Type: RSA
Key-Length: 4096
Key-Usage: sign,cert
Subkey-Type: RSA
Subkey-Length: 4096
Subkey-Usage: encrypt,sign
Name-Real: ${NAME}
Name-Comment: ${COMMENT}
Name-Email: ${EMAIL}
Expire-Date: ${EXPIRE}
Preferences: SHA512 SHA384 SHA256 AES256 AES192 ZLIB BZIP2 ZIP Uncompressed
%commit
%echo Zakończono
EOF

gpg --batch --generate-key "$BATCH_FILE"

echo
echo "=== Eksport klucza publicznego (bezpieczny do współdzielenia) ==="
gpg --armor --export "${EMAIL}" > "${OUT_DIR}/zia-trade-pubkey.asc"
chmod 644 "${OUT_DIR}/zia-trade-pubkey.asc"

echo "Odcisk palca (fingerprint):"
gpg --fingerprint "${EMAIL}"
echo
echo "[OK] Klucz publiczny zapisano w: ${OUT_DIR}/zia-trade-pubkey.asc"
echo "Następny krok: ./security/sign-release.sh ${EMAIL}"
