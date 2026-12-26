# Architektura

## Warstwy

```text
Przeglądarka (127.0.0.1)
        │
        ▼
Dashboard 3D (Vite / nginx-less Python static w kontenerze, port 8080)
        │  /api/*
        ▼
auditor_server.py  (127.0.0.1:8787)
        │
        ├── /proc, /proc/net/tcp  (read-only)
        ├── rules_signatures.json
        └── SHA256SUMS.txt + GPG (status, weryfikacja)
```

## Sieci Docker

| Sieć | Rola |
| --- | --- |
| `zia_ui_local` | publikacja UI na `127.0.0.1:8080` |
| `zia_isolated` | `internal: true` — bez trasy do internetu; tu trafia opcjonalna Ollama |

## Hardening obrazu

- wielostopniowy Dockerfile: build frontendu (Node) → runtime Python slim  
- UID/GID `10001`, `USER` non-root  
- `cap_drop: ALL`, `no-new-privileges`, limit PID/CPU/RAM  
- `read_only: true` + tmpfs `noexec,nosuid,nodev` na `/tmp`, `/var/log`, `/run`, `~/.gnupg`  
- profil `security/seccomp-zia.json`  

## Frontend

Pliki w `frontend/src/`:

- `App.tsx` — nawigacja zakładek i wywołania `/api/audit/*`, `/api/gpg/*`  
- `components/CyberScene3D.tsx` — scena Three.js  
- panele: Overview, OSINT/OWASP, Auditor, AI, GPG, Know-How  

## Backend

`backend/auditor_server.py` (stdlib): raporty RS-\* (reverse shell) i AX-\* (ARTEX/eksfiltracja), status GPG, health, historia audytów. Wartości sekretów ze zmiennych środowiskowych **nie** są zwracane — tylko nazwy kluczy.
