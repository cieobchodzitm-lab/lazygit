# RedHut // ZIA-TRADE Impact Corp — Interaktywny Dashboard 3D OSINT & OWASP Core

Izolowane, kontenerowe środowisko śledczo-edukacyjne (**Blue Team**) łączące:
- **Interaktywny Dashboard 3D (Three.js + React + TypeScript)** z grafem relacji OSINT, węzłami OWASP, kotwicą zaufania GPG oraz symulacją obrony tarczy firewall przed wektorami **Reverse Shell** i **ARTEX/Eksfiltracja**.
- **Wewnętrznego Audytora Kontenera (`backend/auditor_server.py`)** w czystej bibliotece standardowej Python 3 — rzeczywiste skany read-only `/proc`, `/proc/net/tcp`, `CapEff`, `NoNewPrivs`, `Seccomp`, katalogów tymczasowych i higieny zmiennych środowiskowych.
- **Natywnego Agenta AI** uziemionego w żywych danych z audytora i gotowego do podpięcia lokalnego modelu **Ollama** w sieci `internal: true`.
- **Workflow podpisu imiennego GPG RSA-4096** + manifestu integralności **SHA-256** (`security/generate-gpg-key.sh`, `sign-release.sh`, `verify-integrity.sh`).
- **Bazę wiedzy i najnowszych narzędzi (`Know-How & Narzędzia`)** z opisem działania i bezpiecznymi poleceniami uruchomieniowymi.

## Struktura projektu

```text
zia-trade-command-center/
├── frontend/               # Dashboard 3D (React 19 + Vite + Tailwind + Three.js)
├── backend/
│   ├── auditor_server.py   # Audytor wewnętrzny i REST API (read-only Blue Team)
│   └── rules_signatures.json
├── security/
│   ├── generate-gpg-key.sh # Generator imiennego klucza GPG RSA-4096
│   ├── sign-release.sh     # Manifest SHA-256 + podpis odłączony .asc
│   ├── verify-integrity.sh # Weryfikacja fail-closed przy starcie kontenera
│   ├── internal-auditor.py # Samodzielny audytor CLI (tekst / JSON)
│   ├── seccomp-zia.json    # Profil seccomp least-privilege
│   ├── falco_rules_zia.yaml# Reguły Falco (Reverse Shell, ARTEX, eksfiltracja)
│   └── egress-firewall.nft # Polityka egress default-drop nftables
├── Dockerfile              # Wielostopniowy, utwardzony obraz (UID 10001)
├── docker-compose.yml      # Izolowana sieć internal: true + read_only + cap_drop ALL
├── entrypoint.sh           # Weryfikacja SHA-256/GPG + start audytora i UI
└── docs/KNOW_HOW_PL.md     # Pełny podręcznik bezpieczeństwa i narzędzi
```

## Szybki start

```bash
# 1. Start audytora wewnętrznego
python3 backend/auditor_server.py

# 2. Start dashboardu 3D (proxy /api -> 127.0.0.1:8787)
cd frontend && npm install && npm run dev
```

Lub w izolowanym kontenerze Docker:

```bash
docker compose up --build -d
```

> **Nota etyczna i bezpieczeństwa:** Cały projekt służy wyłącznie do autoryzowanego audytu, edukacji obronnej Blue Team oraz wzmacniania bezpieczeństwa własnej infrastruktury. Nie zawiera żadnych sekretów, kluczy prywatnych ani kodu ofensywnego.
