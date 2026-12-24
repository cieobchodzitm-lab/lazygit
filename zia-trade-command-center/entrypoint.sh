#!/usr/bin/env bash
# ==============================================================================
# ZIA-TRADE Impact Corp · Entrypoint kontenera
# 1. Weryfikacja integralności SHA-256 / podpisu GPG RSA-4096
# 2. Uruchomienie wewnętrznego audytora bezpieczeństwa (Python stdlib)
# 3. Serwowanie zbudowanego dashboardu 3D i proxy /api -> 127.0.0.1:AUDITOR_PORT
# ==============================================================================
set -euo pipefail

ZIA_ROOT="${ZIA_ROOT:-/opt/zia-trade}"
DIST_DIR="${DIST_DIR:-${ZIA_ROOT}/dist}"
AUDITOR_PORT="${AUDITOR_PORT:-8787}"
DASHBOARD_HOST="${DASHBOARD_HOST:-0.0.0.0}"
DASHBOARD_PORT="${DASHBOARD_PORT:-8080}"

echo "[ZIA-TRADE] Uruchamianie weryfikacji integralności (${ZIA_ROOT})..."
"${ZIA_ROOT}/security/verify-integrity.sh"

echo "[ZIA-TRADE] Uruchamianie wewnętrznego audytora (Blue Team) na 127.0.0.1:${AUDITOR_PORT}..."
python3 "${ZIA_ROOT}/backend/auditor_server.py" &
AUDITOR_PID=$!

WEB_PID=""
cleanup() {
  echo "[ZIA-TRADE] Zamykanie usług..."
  [[ -n "${WEB_PID}" ]] && kill "${WEB_PID}" 2>/dev/null || true
  kill "${AUDITOR_PID}" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup TERM INT EXIT

# Czekaj krótko na gotowość API audytora
python3 - <<PYEOF
import time, urllib.request
for _ in range(25):
    try:
        with urllib.request.urlopen("http://127.0.0.1:${AUDITOR_PORT}/api/health", timeout=1) as r:
            if r.status == 200:
                break
    except Exception:
        time.sleep(0.15)
PYEOF

# Lekki wbudowany serwer statyczny + proxy API (bez dodatkowych zależności)
DIST_DIR="${DIST_DIR}" AUDITOR_PORT="${AUDITOR_PORT}" DASHBOARD_HOST="${DASHBOARD_HOST}" DASHBOARD_PORT="${DASHBOARD_PORT}" python3 - <<'PYEOF' &
import http.server
import os
import urllib.error
import urllib.request

DIST = os.environ["DIST_DIR"]
API = f"http://127.0.0.1:{os.environ['AUDITOR_PORT']}"
HOST = os.environ["DASHBOARD_HOST"]
PORT = int(os.environ["DASHBOARD_PORT"])

class CombinedHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def log_message(self, format, *args):
        pass

    def _proxy(self):
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length > 0 else None
        req = urllib.request.Request(
            f"{API}{self.path}",
            data=body,
            method=self.command,
            headers={"Content-Type": self.headers.get("Content-Type", "application/json")},
        )
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = resp.read()
                self.send_response(resp.status)
                self.send_header("Content-Type", resp.headers.get("Content-Type", "application/json"))
                self.send_header("Content-Length", str(len(data)))
                self.send_header("X-Content-Type-Options", "nosniff")
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as exc:
            data = exc.read()
            self.send_response(exc.code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        except Exception as exc:
            msg = str(exc).encode("utf-8")
            self.send_response(502)
            self.send_header("Content-Length", str(len(msg)))
            self.end_headers()
            self.wfile.write(msg)

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self._proxy()
        clean = self.path.lstrip("/").split("?")[0]
        target = os.path.join(DIST, clean)
        if not clean or not os.path.isfile(target):
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self._proxy()
        self.send_response(405)
        self.end_headers()

server = http.server.ThreadingHTTPServer((HOST, PORT), CombinedHandler)
print(f"[ZIA-TRADE] Dashboard 3D gotowy na http://{HOST}:{PORT}", flush=True)
server.serve_forever()
PYEOF
WEB_PID=$!

wait -n "${AUDITOR_PID}" "${WEB_PID}"
