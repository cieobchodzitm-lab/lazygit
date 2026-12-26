# Bezpieczeństwo (Blue Team)

Pełny podręcznik: [`docs/KNOW_HOW_PL.md`](https://github.com/cieobchodzitm-lab/lazygit/blob/master/zia-trade-command-center/docs/KNOW_HOW_PL.md).

## Reverse Shell — warstwy

1. **Sieć:** `zia_isolated` z `internal: true`; opcjonalnie `egress-firewall.nft` (`policy drop` na output).  
2. **Narzędzia:** obraz runtime bez `nc`/`curl`/`wget`; tmpfs `noexec`.  
3. **Syscalls:** non-root, `cap_drop ALL`, seccomp, `no-new-privileges`.  
4. **Detekcja:** audytor `/proc` i `/proc/net/tcp` (reguły RS-001–RS-005); Falco `security/falco_rules_zia.yaml` na hoście.

## ARTEX / eksfiltracja

ARTEX w tym projekcie oznacza klasę: RCE, ładunki w tmp, obfuskacja, persystencja, ucieczka z kontenera, eksfiltracja.

Obrona: rootfs `read_only`, reguły AX-001–AX-005 (exec z `/tmp`, potoki decode→interpreter, archiwizacja `.gnupg`/`.ssh`, `docker.sock`, `nsenter`), weryfikacja manifestu.

## Zakres etyczny

Używaj wyłącznie wobec systemów, które masz prawo audytować. Narzędzia OSINT/DAST w zakładce Know-How (Amass, ZAP, Nuclei, Trivy, Gitleaks, …) opisują **obronne** zastosowania na własnym stagingu i kodzie.
