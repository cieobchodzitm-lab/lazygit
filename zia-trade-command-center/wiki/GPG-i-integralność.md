# GPG i integralność

Workflow imiennego klucza **RSA-4096** (SHA-512) i manifestu **SHA-256**.

**Zasada:** klucz prywatny i passphrase nigdy nie trafiają do Gita ani do obrazu Docker. Do kontenera montuj wyłącznie klucz publiczny w trybie `:ro`.

## Ceremonia

```bash
./security/generate-gpg-key.sh "Imię Nazwisko" "analyst@zia-trade.internal"
gpg --output zia-trade-revoke.asc --gen-revoke analyst@zia-trade.internal
./security/sign-release.sh analyst@zia-trade.internal
ZIA_STRICT_VERIFY=1 ./security/verify-integrity.sh
```

Certyfikat unieważnienia przechowuj **offline**.

## Pliki

| Skrypt | Rola |
| --- | --- |
| `security/generate-gpg-key.sh` | generacja klucza imiennego |
| `security/sign-release.sh` | `SHA256SUMS.txt` + podpis odłączony `.asc` |
| `security/verify-integrity.sh` | weryfikacja fail-closed przy starcie |
| `security/SHA256SUMS.txt` | manifest plików objętych kontrolą |

## Kontener

`entrypoint.sh` uruchamia weryfikację, potem audytor i UI.

`ZIA_STRICT_VERIFY=1` zatrzymuje start przy nieautoryzowanej zmianie plików. W `docker-compose.yml` domyślnie `ZIA_STRICT_VERIFY=0` (wygodny start bez podmontowanego podpisu); w środowisku produkcyjnym włącz tryb ścisły.
