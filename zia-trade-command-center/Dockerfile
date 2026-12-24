# ==============================================================================
# ZIA-TRADE Impact Corp · RedHut Command Center
# Wielostopniowy, utwardzony obraz kontenerowy (non-root, minimalna powierzchnia)
# ==============================================================================

# --- Etap 1: Budowa interfejsu 3D (React + Vite + Three.js) ---
FROM node:22-alpine AS frontend-builder
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# --- Etap 2: Izolowane środowisko uruchomieniowe ---
FROM python:3.12-slim-bookworm AS runtime

LABEL org.opencontainers.image.title="ZIA-TRADE Impact Corp · RedHut Command Center" \
      org.opencontainers.image.description="OSINT & OWASP Investigate Core z wewnętrznym audytorem Reverse Shell / ARTEX i podpisami GPG RSA-4096" \
      org.opencontainers.image.vendor="ZIA-TRADE Impact Corp" \
      security.hardening="non-root,read-only,cap-drop-all,seccomp"

# Instalacja wyłącznie niezbędnych pakietów (bez zbędnych serwerów / narzędzi sieciowych typu nc/curl)
RUN apt-get update && apt-get install -y --no-install-recommends \
      gnupg \
      ca-certificates \
      iproute2 \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 zia \
    && useradd --uid 10001 --gid 10001 --create-home --shell /usr/sbin/nologin zia

WORKDIR /opt/zia-trade

# Kopiujemy wszystkie pliki objęte manifestem SHA256SUMS.txt
COPY backend/ ./backend/
COPY security/ ./security/
COPY Dockerfile docker-compose.yml entrypoint.sh ./
COPY --from=frontend-builder /build/dist ./dist

RUN chmod 750 /opt/zia-trade/entrypoint.sh \
    && chmod 750 /opt/zia-trade/security/*.sh /opt/zia-trade/security/internal-auditor.py \
    && chown -R zia:zia /opt/zia-trade

# Uruchomienie bez uprawnień root
USER 10001:10001

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ZIA_ROOT=/opt/zia-trade \
    DIST_DIR=/opt/zia-trade/dist \
    DASHBOARD_HOST=0.0.0.0 \
    DASHBOARD_PORT=8080 \
    AUDITOR_HOST=127.0.0.1 \
    AUDITOR_PORT=8787 \
    ZIA_STRICT_VERIFY=0 \
    GNUPGHOME=/home/zia/.gnupg

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8787/api/health', timeout=3)" || exit 1

ENTRYPOINT ["/opt/zia-trade/entrypoint.sh"]
