# RedHut // ZIA-TRADE Impact Corp — Command Center 3D (OSINT & OWASP)

Izolowane, kontenerowe środowisko śledczo-edukacyjne (**Blue Team**) z interaktywnym dashboardem 3D, wewnętrznym audytorem kontenera, agentem AI (opcjonalnie Ollama) oraz workflow podpisu **GPG RSA-4096**.

Dokumentacja rozszerzona (źródło wiki w repozytorium): [wiki/Home.md](wiki/Home.md).
Po utworzeniu pierwszej strony w GitHub Wiki te same pliki można wypchnąć do `lazygit.wiki.git`.

> **Nota etyczna:** projekt służy wyłącznie do autoryzowanego audytu, edukacji obronnej Blue Team oraz wzmacniania własnej infrastruktury. Nie zawiera sekretów, kluczy prywatnych ani kodu ofensywnego.

## Co zawiera

| Moduł | Opis |
| --- | --- |
| **Rdzeń 3D** | React 19 + Vite + Three.js — graf relacji OSINT, węzły OWASP, kotwica zaufania GPG |
| **Audytor** | `backend/auditor_server.py` — skany read-only `/proc`, gniazd TCP, CapEff, NoNewPrivs, Seccomp |
| **Agent AI** | analiza na żywych danych audytu; opcjonalny lokalny model Ollama w sieci `internal: true` |
| **GPG** | klucz imienny RSA-4096, manifest SHA-256, weryfikacja fail-closed przy starcie |
| **Know-How** | baza narzędzi Blue Team i bezpiecznych poleceń (zakładka UI + `docs/KNOW_HOW_PL.md`) |

## Struktura

```text
zia-trade-command-center/
├── frontend/                 # Dashboard 3D (React 19 + Vite + Tailwind + Three.js)
├── backend/
│   ├── auditor_server.py     # REST API audytora (stdlib Python 3)
│   └── rules_signatures.json
├── security/
│   ├── generate-gpg-key.sh
│   ├── sign-release.sh
│   ├── verify-integrity.sh
│   ├── internal-auditor.py
│   ├── seccomp-zia.json
│   ├── falco_rules_zia.yaml
│   └── egress-firewall.nft
├── Dockerfile
├── docker-compose.yml
├── entrypoint.sh
└── docs/KNOW_HOW_PL.md
```

## Szybki start (lokalnie)

Wymagania: **Python 3.12+**, **Node.js 22+**, **npm**.

```bash
cd zia-trade-command-center

# Terminal 1 — audytor (API na 127.0.0.1:8787)
python3 backend/auditor_server.py

# Terminal 2 — dashboard (Vite proxy /api → 127.0.0.1:8787)
cd frontend && npm install && npm run dev
```

UI: `http://127.0.0.1:5173`

## Szybki start (Docker)

Dashboard jest publikowany wyłącznie na **loopback hosta**.

```bash
cd zia-trade-command-center
docker compose up --build -d
```

UI: `http://127.0.0.1:8080`

Opcjonalny model AI w sieci izolowanej:

```bash
docker compose --profile ai up -d
```

## Zakładki dashboardu

1. **Rdzeń 3D** — scena Three.js i graf OSINT/OWASP  
2. **OSINT & OWASP** — inwentaryzacja i ustalenia (Blue Team)  
3. **Audytor Kontenera** — raport runtime (reguły RS-*/AX-*)  
4. **Agent AI** — wnioski na podstawie ostatniego audytu  
5. **GPG & Kontener** — status klucza, manifest, weryfikacja  
6. **Know-How & Narzędzia** — kompendium narzędzi i komend  

## GPG RSA-4096 (podpis imienny)

Klucza prywatnego i passphrase **nigdy** nie commituj do Gita ani nie wkładaj do obrazu Docker.

```bash
./security/generate-gpg-key.sh "Imię Nazwisko" "analyst@zia-trade.internal"
gpg --output zia-trade-revoke.asc --gen-revoke analyst@zia-trade.internal
./security/sign-release.sh analyst@zia-trade.internal
ZIA_STRICT_VERIFY=1 ./security/verify-integrity.sh
```

Do kontenera montuj wyłącznie **klucz publiczny** (`:ro`). Szczegóły: [wiki/GPG-i-integralność.md](wiki/GPG-i-integralność.md).

## Hardening kontenera

- użytkownik `10001:10001`, `cap_drop: ALL`, `no-new-privileges`
- `read_only: true` + tmpfs `noexec,nosuid,nodev`
- profil seccomp `security/seccomp-zia.json`
- sieć `zia_isolated` z `internal: true` (brak trasy do internetu)
- opcjonalnie `security/egress-firewall.nft` i Falco na hoście

## Audyt CLI

```bash
python3 security/internal-auditor.py
python3 security/internal-auditor.py --json
```

## Dokumentacja

| Dokument | Zawartość |
| --- | --- |
| [wiki/Home.md](wiki/Home.md) | Opis projektu, architektura, start, bezpieczeństwo |
| [docs/KNOW_HOW_PL.md](docs/KNOW_HOW_PL.md) | Podręcznik obrony Reverse Shell / ARTEX i narzędzi |
