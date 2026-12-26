# Szybki start

Kod leży w `zia-trade-command-center/`.

## Lokalnie (dewelopersko)

Wymagania: Python 3.12+, Node.js 22+, npm.

```bash
cd zia-trade-command-center
python3 backend/auditor_server.py
```

W drugim terminalu:

```bash
cd zia-trade-command-center/frontend
npm install
npm run dev
```

- Dashboard: `http://127.0.0.1:5173`  
- Audytor API: `http://127.0.0.1:8787` (Vite proxy `/api`)

## Docker

```bash
cd zia-trade-command-center
docker compose up --build -d
```

Dashboard: `http://127.0.0.1:8080` (bind wyłącznie na loopback).

Opcjonalny lokalny model AI:

```bash
docker compose --profile ai up -d
```

## Audyt z CLI

```bash
python3 security/internal-auditor.py
python3 security/internal-auditor.py --json
```

## Healthcheck

Kontener sprawdza `http://127.0.0.1:8787/api/health`.
