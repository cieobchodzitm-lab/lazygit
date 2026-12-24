#!/usr/bin/env python3
"""Samodzielny audytor CLI ZIA-TRADE (dla crona, CI/CD lub analizy incydentu)."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
import auditor_server  # noqa: E402


def main() -> int:
    report = auditor_server.run_container_audit()
    if "--json" in sys.argv:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print(f"=== ZIA-TRADE Wewnętrzny Audytor [{report['timestamp']}] ===")
        print(f"Wynik hardeningu: {report['hardening_score']}% ({report['checks_passed']}/{report['checks_total']})")
        print(f"Procesy przeskanowane: {report['process_scan']['inspected']} | Alerty: {len(report['process_scan']['flagged'])}")
        print(f"Połączenia zewnętrzne: {report['external_peers_count']} | Pliki wykonywalne /tmp: {len(report['ephemeral_executables'])}")
        print(f"Manifest SHA-256: {report['manifest_status']}")
        print()
        for c in report["checks"]:
            icon = "OK  " if c["passed"] else "WARN"
            print(f"  [{icon}] {c['id']} {c['name']} -> {c['detail']}")
    return 0 if len(report["process_scan"]["flagged"]) == 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
