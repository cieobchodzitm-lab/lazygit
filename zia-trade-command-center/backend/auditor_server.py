#!/usr/bin/env python3
"""
ZIA-TRADE Impact Corp · RedHut Command Center
Wewnętrzny Audytor Bezpieczeństwa Kontenera i API Śledcze (Blue Team Only)

Czysta biblioteka standardowa Python 3 (minimalna powierzchnia ataku).
Wykonuje wyłącznie bezpieczne, odczytowe (read-only) kontrole:
- inspekcja /proc pod kątem sygnatur Reverse Shell oraz ARTEX/eksfiltracji
- inspekcja gniazd sieciowych (/proc/net/tcp, /proc/net/tcp6)
- ocena hardeningu kontenera (UID/GID, CapEff, NoNewPrivs, Seccomp, read-only rootfs)
- higiena zmiennych środowiskowych (tylko nazwy kluczy, nigdy wartości!)
- kontrola katalogów tymczasowych (/tmp, /dev/shm) pod kątem plików wykonywalnych
- weryfikacja integralności SHA-256 manifestu oraz statusu GPG / OpenSSL
- lokalny analityk AI oparty o bieżący stan audytu i reguły obronne
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import socket
import subprocess
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(__file__).resolve().parent
RULES_PATH = BACKEND_DIR / "rules_signatures.json"
MANIFEST_PATH = BASE_DIR / "security" / "SHA256SUMS.txt"

HOST = os.environ.get("AUDITOR_HOST", "127.0.0.1")
PORT = int(os.environ.get("AUDITOR_PORT", "8787"))

STARTED_AT = time.time()
AUDIT_HISTORY: list[dict[str, Any]] = []


def load_rules() -> dict[str, Any]:
    with open(RULES_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_proc_status() -> dict[str, str]:
    status: dict[str, str] = {}
    try:
        with open("/proc/self/status", "r", encoding="utf-8") as f:
            for line in f:
                if ":" in line:
                    k, v = line.split(":", 1)
                    status[k.strip()] = v.strip()
    except OSError:
        pass
    return status


def decode_hex_addr(raw: str) -> str:
    try:
        host_hex, port_hex = raw.split(":")
        port = int(port_hex, 16)
        if len(host_hex) == 8:
            octets = [str(int(host_hex[i : i + 2], 16)) for i in (6, 4, 2, 0)]
            return f"{'.'.join(octets)}:{port}"
        return f"[ipv6]:{port}"
    except Exception:
        return raw


def read_tcp_sockets() -> list[dict[str, Any]]:
    sockets: list[dict[str, Any]] = []
    state_map = {
        "01": "ESTABLISHED",
        "02": "SYN_SENT",
        "03": "SYN_RECV",
        "06": "TIME_WAIT",
        "0A": "LISTEN",
    }
    for proto, path in (("tcp", "/proc/net/tcp"), ("tcp6", "/proc/net/tcp6")):
        if not os.path.exists(path):
            continue
        try:
            with open(path, "r", encoding="utf-8") as f:
                next(f, None)
                for line in f:
                    parts = line.split()
                    if len(parts) < 4:
                        continue
                    local = decode_hex_addr(parts[1])
                    remote = decode_hex_addr(parts[2])
                    state = state_map.get(parts[3], parts[3])
                    is_loopback = local.startswith("127.") or local.startswith("0.0.0.0") or "[ipv6]" in local
                    sockets.append(
                        {
                            "proto": proto,
                            "local": local,
                            "remote": remote,
                            "state": state,
                            "external_peer": (
                                state == "ESTABLISHED"
                                and not remote.startswith("127.")
                                and not remote.startswith("0.0.0.0")
                                and not remote.endswith(":0")
                            ),
                            "loopback_only": is_loopback,
                        }
                    )
        except OSError:
            continue
    return sockets[:60]


def analyze_text_against_rules(text: str, rules: dict[str, Any]) -> list[dict[str, Any]]:
    findings: list[dict[str, Any]] = []
    for category, key in (("REVERSE_SHELL", "reverse_shell_indicators"), ("ARTEX_EXFIL", "artex_exfil_indicators")):
        for rule in rules.get(key, []):
            try:
                if re.search(rule["pattern"], text, flags=re.IGNORECASE):
                    findings.append(
                        {
                            "category": category,
                            "rule_id": rule["id"],
                            "name": rule["name"],
                            "severity": rule["severity"],
                            "mitre": rule["mitre"],
                            "owasp": rule["owasp"],
                            "remediation": rule["remediation"],
                        }
                    )
            except re.error:
                continue
    return findings


def scan_running_processes(rules: dict[str, Any]) -> dict[str, Any]:
    inspected = 0
    flagged: list[dict[str, Any]] = []
    self_pid = os.getpid()

    try:
        entries = os.listdir("/proc")
    except OSError:
        return {"inspected": 0, "flagged": [], "error": "Brak dostępu do /proc"}

    for entry in entries:
        if not entry.isdigit():
            continue
        pid = int(entry)
        if pid == self_pid:
            continue
        cmd_path = f"/proc/{pid}/cmdline"
        try:
            with open(cmd_path, "rb") as f:
                raw = f.read(4096)
            if not raw:
                continue
            cmdline = raw.replace(b"\x00", b" ").decode("utf-8", errors="replace").strip()
            if not cmdline:
                continue
            inspected += 1
            matches = analyze_text_against_rules(cmdline, rules)
            for match in matches:
                # Pomijamy własne nazwy plików/wzorce testowe jeżeli brak aktywnej komendy
                flagged.append(
                    {
                        "pid": pid,
                        "cmdline_preview": cmdline[:140],
                        **match,
                    }
                )
        except (OSError, PermissionError):
            continue

    return {"inspected": inspected, "flagged": flagged}


def scan_ephemeral_executables() -> list[dict[str, Any]]:
    suspicious: list[dict[str, Any]] = []
    for target in ("/tmp", "/dev/shm", "/var/tmp"):
        if not os.path.isdir(target):
            continue
        try:
            for item in os.listdir(target):
                full = os.path.join(target, item)
                if not os.path.isfile(full):
                    continue
                try:
                    mode = os.stat(full).st_mode
                    if mode & 0o111:
                        suspicious.append(
                            {
                                "path": full,
                                "mode": oct(mode & 0o777),
                                "note": "Plik wykonywalny w katalogu tymczasowym — sprawdź pochodzenie i zamontuj z noexec.",
                            }
                        )
                except OSError:
                    continue
        except (OSError, PermissionError):
            continue
    return suspicious[:20]


def check_env_hygiene(rules: dict[str, Any]) -> dict[str, Any]:
    patterns = rules.get("sensitive_env_name_patterns", [])
    flagged_names: list[str] = []
    for name in sorted(os.environ.keys()):
        upper = name.upper()
        if any(p in upper for p in patterns):
            flagged_names.append(name)
    return {
        "total_vars": len(os.environ),
        "sensitive_key_names_count": len(flagged_names),
        "sensitive_key_names": flagged_names,
        "note": "Wartości zmiennych nigdy nie są odczytywane ani zwracane przez API.",
    }


def compute_sha256_manifest() -> dict[str, str]:
    hashes: dict[str, str] = {}
    targets = [
        BASE_DIR / "backend" / "auditor_server.py",
        BASE_DIR / "backend" / "rules_signatures.json",
        BASE_DIR / "security" / "generate-gpg-key.sh",
        BASE_DIR / "security" / "sign-release.sh",
        BASE_DIR / "security" / "verify-integrity.sh",
        BASE_DIR / "security" / "seccomp-zia.json",
        BASE_DIR / "security" / "falco_rules_zia.yaml",
        BASE_DIR / "security" / "egress-firewall.nft",
        BASE_DIR / "Dockerfile",
        BASE_DIR / "docker-compose.yml",
        BASE_DIR / "entrypoint.sh",
    ]
    for path in targets:
        if path.is_file():
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            rel = str(path.relative_to(BASE_DIR))
            hashes[rel] = digest
    return hashes


def verify_manifest() -> dict[str, Any]:
    current = compute_sha256_manifest()
    if not MANIFEST_PATH.is_file():
        return {
            "baseline_present": False,
            "verified": False,
            "total_files": len(current),
            "mismatches": [],
            "missing": [],
            "current_hashes": current,
            "status": "NO_BASELINE",
            "message": "Brak podpisanego manifestu security/SHA256SUMS.txt — uruchom security/sign-release.sh.",
        }

    baseline: dict[str, str] = {}
    for line in MANIFEST_PATH.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split(None, 1)
        if len(parts) == 2:
            baseline[parts[1].lstrip("*")] = parts[0]

    mismatches: list[str] = []
    missing: list[str] = []
    for rel, expected in baseline.items():
        actual = current.get(rel)
        if actual is None:
            missing.append(rel)
        elif actual != expected:
            mismatches.append(rel)

    verified = not mismatches and not missing and len(baseline) > 0
    return {
        "baseline_present": True,
        "verified": verified,
        "total_files": len(current),
        "baseline_files": len(baseline),
        "mismatches": mismatches,
        "missing": missing,
        "current_hashes": current,
        "status": "VERIFIED" if verified else "DRIFT_DETECTED",
        "message": (
            "Integralność wszystkich plików bezpieczeństwa zgodna z manifestem SHA-256."
            if verified
            else "Wykryto różnice względem manifestu SHA-256 — zweryfikuj zmiany przed podpisaniem wydania."
        ),
    }


def get_gpg_status() -> dict[str, Any]:
    gpg_bin = shutil.which("gpg")
    openssl_bin = shutil.which("openssl")
    gnupg_home = Path(os.environ.get("GNUPGHOME", str(Path.home() / ".gnupg")))
    sig_file = BASE_DIR / "security" / "SHA256SUMS.txt.asc"
    pub_file = BASE_DIR / "security" / "zia-trade-pubkey.asc"

    gpg_version = None
    if gpg_bin:
        try:
            out = subprocess.run([gpg_bin, "--version"], capture_output=True, text=True, timeout=3)
            gpg_version = (out.stdout.splitlines() or [None])[0]
        except Exception:
            gpg_version = "unknown"

    openssl_version = None
    if openssl_bin:
        try:
            out = subprocess.run([openssl_bin, "version"], capture_output=True, text=True, timeout=3)
            openssl_version = out.stdout.strip()
        except Exception:
            openssl_version = "unknown"

    manifest = verify_manifest()
    return {
        "timestamp": now_iso(),
        "gpg_installed": bool(gpg_bin),
        "gpg_path": gpg_bin,
        "gpg_version": gpg_version,
        "openssl_installed": bool(openssl_bin),
        "openssl_path": openssl_bin,
        "openssl_version": openssl_version,
        "gnupg_home_exists": gnupg_home.exists(),
        "detached_signature_present": sig_file.is_file(),
        "public_key_exported": pub_file.is_file(),
        "expected_key_policy": {
            "algorithm": "RSA-4096",
            "digest": "SHA-512",
            "uid_template": "Imię Nazwisko (RedHut ZIA-TRADE Analyst) <analyst@zia-trade.internal>",
            "expiration": "1y (zalecana coroczna rotacja)",
        },
        "manifest": manifest,
    }


def run_container_audit() -> dict[str, Any]:
    rules = load_rules()
    proc_status = parse_proc_status()
    uid = os.geteuid() if hasattr(os, "geteuid") else -1
    gid = os.getegid() if hasattr(os, "getegid") else -1
    non_root = uid != 0

    no_new_privs = proc_status.get("NoNewPrivs", "0") == "1"
    seccomp_mode = proc_status.get("Seccomp", "0")
    cap_eff = proc_status.get("CapEff", "unknown")
    caps_zero = cap_eff == "0000000000000000"

    rootfs_readonly = not os.access("/", os.W_OK)
    docker_sock_exposed = os.path.exists("/var/run/docker.sock")
    in_container = os.path.exists("/.dockerenv") or os.path.exists("/run/.containerenv")

    proc_scan = scan_running_processes(rules)
    sockets = read_tcp_sockets()
    external_peers = [s for s in sockets if s["external_peer"]]
    ephemeral_execs = scan_ephemeral_executables()
    env_hygiene = check_env_hygiene(rules)
    manifest = verify_manifest()

    checks = [
        {
            "id": "HARD-01",
            "name": "Uruchomienie bez uprawnień root (non-root UID)",
            "passed": non_root,
            "severity": "CRITICAL",
            "detail": f"UID={uid}, GID={gid}",
            "recommendation": "Ustaw USER zia (UID 10001) w Dockerfile i zabroń uruchomienia jako root.",
        },
        {
            "id": "HARD-02",
            "name": "Brak narażonego gniazda docker.sock",
            "passed": not docker_sock_exposed,
            "severity": "CRITICAL",
            "detail": "docker.sock nie jest zamontowany" if not docker_sock_exposed else "Wykryto /var/run/docker.sock!",
            "recommendation": "Usuń wolumen docker.sock — montaż pozwala na ucieczkę z kontenera (T1611).",
        },
        {
            "id": "HARD-03",
            "name": "System plików rootfs tylko do odczytu",
            "passed": rootfs_readonly,
            "severity": "HIGH",
            "detail": "read-only rootfs" if rootfs_readonly else "rootfs zapisywalny (aktywny w trybie dev/sandbox)",
            "recommendation": "W środowisku produkcyjnym ustaw read_only: true w docker-compose.yml i użyj tmpfs z noexec.",
        },
        {
            "id": "HARD-04",
            "name": "Flaga jądra NoNewPrivs",
            "passed": no_new_privs,
            "severity": "HIGH",
            "detail": f"NoNewPrivs={proc_status.get('NoNewPrivs', 'n/a')}",
            "recommendation": "Dodaj security_opt: ['no-new-privileges:true'] w definicji kontenera.",
        },
        {
            "id": "HARD-05",
            "name": "Profil Seccomp aktywny",
            "passed": seccomp_mode in ("1", "2"),
            "severity": "HIGH",
            "detail": f"Seccomp mode={seccomp_mode} (2=filter)",
            "recommendation": "Zastosuj security/seccomp-zia.json przy uruchomieniu kontenera.",
        },
        {
            "id": "HARD-06",
            "name": "Wyzerowane Capabilities (CapEff=0)",
            "passed": caps_zero,
            "severity": "HIGH",
            "detail": f"CapEff={cap_eff}",
            "recommendation": "Uruchom kontener z cap_drop: [ALL] i bez niepotrzebnych uprawnień Linux.",
        },
        {
            "id": "HARD-07",
            "name": "Brak aktywnych sygnatur Reverse Shell / ARTEX w /proc",
            "passed": len(proc_scan["flagged"]) == 0,
            "severity": "CRITICAL",
            "detail": f"Przeskanowano {proc_scan['inspected']} procesów, alertów: {len(proc_scan['flagged'])}",
            "recommendation": "W przypadku alertu natychmiast izoluj kontener (docker network disconnect) i pobierz zrzut z /proc.",
        },
        {
            "id": "HARD-08",
            "name": "Integralność manifestu SHA-256",
            "passed": manifest["verified"],
            "severity": "MEDIUM",
            "detail": manifest["message"],
            "recommendation": "Uruchom security/sign-release.sh z własnym kluczem GPG RSA-4096.",
        },
    ]

    passed_count = sum(1 for c in checks if c["passed"])
    score = round((passed_count / len(checks)) * 100)

    result = {
        "timestamp": now_iso(),
        "hostname": socket.gethostname(),
        "in_container": in_container,
        "uptime_sec": round(time.time() - STARTED_AT, 1),
        "rules_version": rules.get("version"),
        "hardening_score": score,
        "checks_passed": passed_count,
        "checks_total": len(checks),
        "checks": checks,
        "process_scan": proc_scan,
        "sockets_total": len(sockets),
        "external_peers_count": len(external_peers),
        "sockets": sockets[:25],
        "ephemeral_executables": ephemeral_execs,
        "env_hygiene": env_hygiene,
        "manifest_status": manifest["status"],
        "rule_counts": {
            "reverse_shell": len(rules.get("reverse_shell_indicators", [])),
            "artex_exfil": len(rules.get("artex_exfil_indicators", [])),
        },
    }

    AUDIT_HISTORY.append(
        {
            "timestamp": result["timestamp"],
            "score": score,
            "flagged_processes": len(proc_scan["flagged"]),
            "external_peers": len(external_peers),
        }
    )
    if len(AUDIT_HISTORY) > 25:
        AUDIT_HISTORY.pop(0)

    return result


def build_ai_response(query: str) -> dict[str, Any]:
    q = query.lower().strip()
    audit = run_container_audit()
    gpg = get_gpg_status()
    rules = load_rules()

    sources = [
        "live:/api/audit/run",
        "backend/rules_signatures.json",
        "security/falco_rules_zia.yaml",
    ]

    if any(k in q for k in ("reverse", "shell", "powłok", "netcat", "dev/tcp", "egress")):
        lines = [
            "### Analiza obrony przed Reverse Shell (RedHut / ZIA-TRADE)",
            f"Aktualnie audytor monitoruje **{len(rules['reverse_shell_indicators'])} sygnatur Reverse Shell** (wyłącznie read-only w `/proc`). Wynik ostatniego skanu: **{len(audit['process_scan']['flagged'])} wykrytych alertów** w {audit['process_scan']['inspected']} procesach.",
            "",
            "**Dlaczego reverse shell jest groźny w kontenerach:**",
            "Atakujący omija reguły ruchu przychodzącego (ingress), zmuszając skompromitowany proces wewnątrz kontenera do zestawienia połączenia *wychodzącego* (egress) z powłoką interaktywną.",
            "",
            "**4 warstwy obrony wbudowane w ZIA-TRADE:**",
            "1. **Izolacja sieci (`internal: true` + `nftables`):** domyślna polityka DROP dla ruchu wychodzącego (`security/egress-firewall.nft`).",
            "2. **Minimalny obraz & `noexec`:** brak `nc`, `socat`, `curl` w warstwie runtime oraz flagi `noexec,nosuid,nodev` na `/tmp` i `/dev/shm`.",
            "3. **Detekcja runtime (`Falco` + `auditor_server.py`):** reguły wykrywające powłoki potomne, `/dev/tcp`, `pty.spawn` i `mkfifo` (`security/falco_rules_zia.yaml`).",
            "4. **Least privilege:** `cap_drop: [ALL]`, `no-new-privileges:true`, profil `security/seccomp-zia.json` oraz użytkownik non-root.",
        ]
        sources.append("security/egress-firewall.nft")
    elif any(k in q for k in ("artex", "rat", "eksfiltr", "exfil", "c2", "persystencj", "base64")):
        lines = [
            "### Analiza obrony przed ARTEX / RAT / Eksfiltracją danych",
            f"Aktywny zestaw zawiera **{len(rules['artex_exfil_indicators'])} sygnatur ARTEX/Exfil** (MITRE T1105, T1027, T1041, T1611, T1053). Wykryte pliki wykonywalne w `/tmp` i `/dev/shm`: **{len(audit['ephemeral_executables'])}**.",
            "",
            "**Główne wektory ryzyka:**",
            "- pobieranie i uruchamianie skryptów z `/tmp` lub `/dev/shm` (`AX-001`),",
            "- dekodowanie ładunków w locie przez `base64 -d | sh` (`AX-002`),",
            "- pakowanie wrażliwych katalogów (`.gnupg`, `.ssh`, `/etc`) i wysyłanie poza kontener (`AX-003`),",
            "- próby ucieczki z kontenera przez `docker.sock` lub `nsenter` (`AX-004`).",
            "",
            "**Playbook reakcji (Incident Response):**",
            "1. Odłącz sieć kontenera (zachowaj stan RAM do analizy forensycznej).",
            "2. Zweryfikuj integralność plików skryptem `security/verify-integrity.sh`.",
            "3. Sprawdź zdarzenia `EXECVE` w `ausearch`/`Falco` i wygeneruj podpisany raport SHA-256.",
        ]
        sources.append("security/verify-integrity.sh")
    elif any(k in q for k in ("gpg", "rsa", "klucz", "podpis", "manifest", "sha", "integral")):
        gpg_state = "zainstalowany" if gpg["gpg_installed"] else "brak w bieżącym sandboxie (zainstalowany w obrazie Docker)"
        lines = [
            "### Status podpisów GPG RSA-4096 i integralności manifestu",
            f"- **GnuPG:** {gpg_state}",
            f"- **OpenSSL:** {'dostępny (' + str(gpg['openssl_version']) + ')' if gpg['openssl_installed'] else 'niedostępny'}",
            f"- **Status manifestu SHA-256:** `{gpg['manifest']['status']}` ({gpg['manifest']['message']})",
            f"- **Podpis odłączony (`.asc`):** {'obecny' if gpg['detached_signature_present'] else 'jeszcze nie wygenerowany'}",
            "",
            "**Procedura podpisania imiennym kluczem GPG RSA-4096:**",
            "1. Uruchom `./security/generate-gpg-key.sh` — wygeneruje osobisty klucz **RSA-4096** (bez hashy/sekretów zaszytych w repozytorium).",
            "2. Uruchom `./security/sign-release.sh` — wyliczy `SHA256SUMS.txt` i utworzy podpis `SHA256SUMS.txt.asc`.",
            "3. Przy starcie kontenera `entrypoint.sh` wywoła `verify-integrity.sh` (tryb *fail-closed*).",
        ]
        sources.extend(["security/generate-gpg-key.sh", "security/sign-release.sh"])
    elif any(k in q for k in ("owasp", "osint", "top 10", "plan", "hardening")):
        failed = [c for c in audit["checks"] if not c["passed"]]
        lines = [
            "### Priorytetowy plan hardeningu OWASP & Kontenera (ZIA-TRADE)",
            f"Bieżący wynik hardeningu środowiska: **{audit['hardening_score']}%** ({audit['checks_passed']}/{audit['checks_total']} testów OK).",
            "",
            "**Najważniejsze działania na podstawie żywego audytu:**",
        ]
        if failed:
            for item in failed:
                lines.append(f"- **[{item['severity']}] {item['id']} – {item['name']}**: {item['recommendation']}")
        else:
            lines.append("- Wszystkie kontrole bazowe przeszły pomyślnie. Utrzymuj rotację kluczy GPG i skany Trivy/Semgrep w CI.")
        lines.extend(
            [
                "",
                "**Mapowanie narzędzi OSINT + OWASP:**",
                "- Rozpoznanie powierzchni ataku (autoryzowane): `OWASP Amass`, `Subfinder`, `httpx`.",
                "- Testy DAST/SAST: `OWASP ZAP`, `Nuclei`, `Semgrep`, `Gitleaks`.",
                "- Bezpieczeństwo kontenera & łańcucha dostaw: `Trivy`, `Syft/Grype`, `Falco`, `Lynis`.",
            ]
        )
    else:
        failed_count = audit["checks_total"] - audit["checks_passed"]
        lines = [
            "### Triage RedHut / ZIA-TRADE Impact Core",
            f"- **Host / środowisko:** `{audit['hostname']}` ({'kontener' if audit['in_container'] else 'środowisko robocze / sandbox'})",
            f"- **Wynik hardeningu:** **{audit['hardening_score']}%** ({audit['checks_passed']}/{audit['checks_total']} zaliczonych, {failed_count} do poprawy w produkcji)",
            f"- **Przeskanowane procesy (`/proc`):** {audit['process_scan']['inspected']} | **Alerty:** {len(audit['process_scan']['flagged'])}",
            f"- **Połączenia zewnętrzne (ESTABLISHED):** {audit['external_peers_count']} | **Pliki wykonywalne w `/tmp`:** {len(audit['ephemeral_executables'])}",
            f"- **Integralność manifestu SHA-256:** `{audit['manifest_status']}`",
            "",
            "Zapytaj mnie szczegółowo o: **reverse shell**, **ARTEX i eksfiltrację**, **podpis GPG RSA-4096** lub **plan hardeningu OWASP**.",
        ]

    return {
        "timestamp": now_iso(),
        "engine": "ZIA-Local-RuleGrounded-Analyst v1.0",
        "ollama_ready": bool(os.environ.get("LLM_BASE_URL")),
        "answer_markdown": "\n".join(lines),
        "sources": sorted(set(sources)),
        "telemetry_snapshot": {
            "hardening_score": audit["hardening_score"],
            "flagged_processes": len(audit["process_scan"]["flagged"]),
            "manifest_status": audit["manifest_status"],
        },
    }


class AuditorHandler(BaseHTTPRequestHandler):
    server_version = "ZIA-Auditor/1.0"

    def log_message(self, format: str, *args: Any) -> None:
        # Cichy log operacyjny bez ujawniania danych wrażliwych
        pass

    def _send_json(self, code: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict[str, Any]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0 or length > 65536:
            return {}
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
            return data if isinstance(data, dict) else {}
        except json.JSONDecodeError:
            return {}

    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path == "/api/health":
            self._send_json(
                200,
                {
                    "status": "ok",
                    "service": "zia-trade-internal-auditor",
                    "timestamp": now_iso(),
                    "uptime_sec": round(time.time() - STARTED_AT, 1),
                },
            )
            return
        if path == "/api/audit/run":
            self._send_json(200, run_container_audit())
            return
        if path == "/api/audit/history":
            self._send_json(200, {"history": AUDIT_HISTORY})
            return
        if path == "/api/audit/rules":
            self._send_json(200, load_rules())
            return
        if path == "/api/gpg/status":
            self._send_json(200, get_gpg_status())
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        path = urlparse(self.path).path
        body = self._read_json_body()

        if path == "/api/audit/analyze-text":
            sample = str(body.get("text", ""))[:4000]
            rules = load_rules()
            matches = analyze_text_against_rules(sample, rules)
            self._send_json(
                200,
                {
                    "timestamp": now_iso(),
                    "mode": "PASSIVE_IN_MEMORY_SIGNATURE_CHECK",
                    "input_length": len(sample),
                    "matched_count": len(matches),
                    "verdict": "ALERT" if matches else "CLEAN",
                    "matches": matches,
                },
            )
            return

        if path == "/api/gpg/verify-manifest":
            self._send_json(200, verify_manifest())
            return

        if path == "/api/ai/query":
            question = str(body.get("query", "")).strip()[:1000]
            if not question:
                question = "Wykonaj triage aktualnego stanu kontenera"
            self._send_json(200, build_ai_response(question))
            return

        self._send_json(404, {"error": "Not found"})


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), AuditorHandler)
    print(f"[ZIA-AUDITOR] Listening on http://{HOST}:{PORT} (Blue Team Read-Only Mode)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
