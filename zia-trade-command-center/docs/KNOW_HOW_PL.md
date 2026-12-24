# Podręcznik Know-How — ZIA-TRADE Impact Corp · RedHut Command Center

Ten dokument stanowi wewnętrzne kompendium wiedzy obronnej (**Blue Team**) dla środowiska **OSINT & OWASP 3D Investigate Core** z wbudowanym audytorem kontenerowym oraz podpisami imiennymi **GPG RSA-4096**.

---

## 1. Obrona przed atakiem Reverse Shell (wielowarstwowa)

**Czym jest Reverse Shell?**
W przeciwieństwie do połączenia przychodzącego, skompromitowany proces wewnątrz kontenera inicjuje połączenie *wychodzące* (egress) do zdalnego serwera, przekierowując standardowe strumienie (`stdin`/`stdout`/`stderr`) do interaktywnej powłoki.

**Jak chroni ZIA-TRADE:**
1. **Izolacja sieciowa (Warstwa 1 — najmocniejsza):**
   - `docker-compose.yml` definiuje sieć `zia_isolated` z opcją `internal: true`. Kontener nie ma domyślnej trasy do internetu.
   - `security/egress-firewall.nft` wymusza politykę `policy drop` na łańcuchu `output`.
2. **Minimalizacja narzędzi & `noexec` (Warstwa 2):**
   - Obraz nie zawiera `nc`, `netcat`, `socat`, `curl` ani `wget` w warstwie runtime.
   - `/tmp`, `/var/log` i `/run` są montowane jako `tmpfs` z flagami `noexec,nosuid,nodev`.
3. **Ograniczenie wywołań systemowych (Warstwa 3):**
   - Użytkownik `10001:10001` (non-root), `cap_drop: [ALL]`, `no-new-privileges:true`, profil `security/seccomp-zia.json`.
4. **Detekcja runtime i audytor wewnętrzny (Warstwa 4):**
   - `backend/auditor_server.py` (reguły `RS-001`–`RS-005`) monitoruje `/proc` i `/proc/net/tcp` wyłącznie w trybie odczytu.
   - `security/falco_rules_zia.yaml` dostarcza gotowe reguły eBPF dla Falco na hoście Linux.

---

## 2. Obrona przed ARTEX (Automated Remote Threats & Exfiltration)

Przez **ARTEX** w tym środowisku oznaczamy klasę zagrożeń obejmującą zdalne wykonywanie kodu, zrzucanie ładunków do katalogów tymczasowych, obfuskację (np. `base64 -d | sh`), persystencję, ucieczkę z kontenera oraz eksfiltrację danych/kluczy.

**Mechanizmy obrony w ZIA-TRADE:**
- `read_only: true` na głównym systemie plików uniemożliwia modyfikację skryptów aplikacji i tworzenie trwałej persystencji.
- Reguły `AX-001`–`AX-005` monitorują:
  - uruchamianie plików wykonywalnych z `/tmp`, `/dev/shm`, `/var/tmp`,
  - potoki dekodowania prowadzące do interpretera,
  - archiwizację i wysyłkę wrażliwych katalogów (`.gnupg`, `.ssh`, `/etc`),
  - próby dostępu do `/var/run/docker.sock` oraz `nsenter`.
- Weryfikacja integralności `security/verify-integrity.sh` zatrzymuje start kontenera w przypadku nieautoryzowanej zmiany plików (`ZIA_STRICT_VERIFY=1`).

---

## 3. Ceremonia imiennego klucza GPG RSA-4096

> **Nigdy nie przechowuj klucza prywatnego ani hasła (passphrase) w repozytorium Git lub w obrazie Docker.**

```bash
# 1. Wygenerowanie osobistego klucza RSA-4096 (SHA-512, ważność 1 rok)
./security/generate-gpg-key.sh "Imię Nazwisko" "analyst@zia-trade.internal"

# 2. Utworzenie certyfikatu unieważnienia (przechowuj offline!)
gpg --output zia-trade-revoke.asc --gen-revoke analyst@zia-trade.internal

# 3. Wyliczenie manifestu SHA-256 i podpisanie kluczem GPG
./security/sign-release.sh analyst@zia-trade.internal

# 4. Weryfikacja integralności i podpisu (fail-closed)
ZIA_STRICT_VERIFY=1 ./security/verify-integrity.sh
```

Do kontenera Docker montuj wyłącznie **klucz publiczny** w trybie tylko do odczytu (`:ro`).

---

## 4. Przewodnik po najnowszych narzędziach w stacku ZIA-TRADE

| Obszar | Narzędzie | Zastosowanie obronne |
| --- | --- | --- |
| OSINT / ASM | OWASP Amass, Subfinder + httpx | Pasywna inwentaryzacja własnych domen, DNS, ASN i TLS |
| OWASP DAST | OWASP ZAP, Nuclei | Testy stagingu aplikacji webowych, API i nagłówków HTTP |
| SAST & Sekrety | Semgrep, Gitleaks | Wykrywanie błędów OWASP w kodzie i wycieków kluczy w Git |
| Kontenery & SBOM | Trivy, Syft + Grype | Skan CVE, konfiguracji Dockerfile oraz generowanie SBOM CycloneDX |
| Runtime & Sieć | Falco, nftables, Lynis, auditd | Detekcja reverse shell/ARTEX na poziomie jądra i blokada egressu |
| Kryptografia | GnuPG (RSA-4096), Cosign | Podpisywanie manifestów SHA-256 i obrazów kontenerowych |
| AI Offline | Ollama (`--profile ai`) | Prywatna analiza śledcza wewnątrz izolowanej sieci `internal: true` |

Szczegółowe komendy uruchomieniowe znajdują się również w interaktywnej zakładce **Know-How & Narzędzia** w dashboardzie 3D.

---

## 5. Uruchomienie całego stosu

### Tryb developerski (lokalny):
```bash
# Terminal 1 — Audytor wewnętrzny i API
python3 backend/auditor_server.py

# Terminal 2 — Dashboard 3D
cd frontend && npm install && npm run dev
```

### Tryb izolowanego kontenera produkcyjnego:
```bash
docker compose up --build -d
# Opcjonalnie z lokalnym modelem AI w sieci internal: true:
docker compose --profile ai up -d
```

### Audyt z linii poleceń (cron / CI / forensics):
```bash
python3 security/internal-auditor.py
python3 security/internal-auditor.py --json
```
