#!/usr/bin/env bash
# ==============================================================================
# ZIA-TRADE Impact Corp · Entrypoint kontenera
# 1. Weryfikacja integralności SHA-256 / podpisu GPG RSA-4096
# 2. Uruchomienie wewnętrznego audytora bezpieczeństwa (Python stdlib)
# 3. Serwowanie zbudowanego dashboardu 3D i proxy /api -> 127.0.0.1:8787
# ==============================================================================
set -euo pipefail

echo "[ZIA-TRADE] Uruchamianie weryfikacji integralności..."
/opt/zia-trade/security/verify-integrity.sh

echo "[ZIA-TRADE] Uruchamianie wewnętrznego audytora (Blue Team)..."
python3 /opt/zia-trade/backend/auditor_server.py &
AUDITOR_PID=$!

cleanup() {
  echo "[ZIA-TRADE] Zamykanie audytora (PID ${AUDITOR_PID})..."
  kill "${AUDITOR_PID}" 2>/dev/null || true
}
trap cleanup TERM INT EXIT

# Lekki wbudowany serwer statyczny + proxy API (w trybie produkcyjnym może być nginx)
exec python3 - <<'PYEOF'
import http.server
import os
import urllib.request

DIST = "/opt/zia-trade/dist"
API = f"http://127.0.0.1:{os.environ.get('AUDITOR_PORT', '8787')}"

class CombinedHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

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
                self.end_headers()
                self.wfile.write(data)
        except Exception as exc:
            msg = str(exc).encode("utf-8")
            self.send_response(502)
            self.end_headers()
            self.wfile.write(msg)

    def do_GET(self):
        if self.path.startswith("/api/"):
            return self._proxy()
        if not os.path.exists(os.path.join(DIST, self.path.lstrip("/").split("?")[0])):
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/"):
            return self._proxy()
        self.send_response(405)
        self.end_headers()

server = http.server.ThreadingHTTPServer(("0.0.0.0", 8080), CombinedHandler)
print("[ZIA-TRADE] Dashboard 3D gotowy na http://0.0.0.0:8080", flush=True)
server.serve_forever()
PYEOF
