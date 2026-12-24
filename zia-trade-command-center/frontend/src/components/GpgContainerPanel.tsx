import React, { useState } from 'react';
import { Check, CheckCircle2, Container, Copy, KeyRound, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import type { GpgStatus } from '../types';

interface GpgContainerPanelProps {
  gpg: GpgStatus | null;
  onVerifyManifest: () => void;
  verifying: boolean;
}

const CONFIG_SNIPPETS: Record<string, { title: string; path: string; code: string }> = {
  gpg: {
    title: 'Ceremonia GPG RSA-4096',
    path: 'security/generate-gpg-key.sh',
    code: `# 1. Wygeneruj imienny klucz RSA-4096 (bez haseł w repozytorium)
./security/generate-gpg-key.sh "Twoje Imię Nazwisko" "analyst@zia-trade.internal"

# 2. Wylicz SHA-256 i utwórz podpis odłączony SHA256SUMS.txt.asc
./security/sign-release.sh analyst@zia-trade.internal

# 3. Zweryfikuj integralność (tryb fail-closed przed startem kontenera)
ZIA_STRICT_VERIFY=1 ./security/verify-integrity.sh`,
  },
  compose: {
    title: 'docker-compose.yml',
    path: 'docker-compose.yml',
    code: `services:
  zia-command-center:
    build: .
    read_only: true
    user: "10001:10001"
    cap_drop: [ALL]
    security_opt:
      - no-new-privileges:true
      - seccomp:./security/seccomp-zia.json
    tmpfs:
      - /tmp:rw,noexec,nosuid,nodev,size=64m
    networks:
      - zia_isolated

networks:
  zia_isolated:
    driver: bridge
    internal: true   # blokada egressu (obrona przed reverse shell)`,
  },
  falco: {
    title: 'falco_rules_zia.yaml',
    path: 'security/falco_rules_zia.yaml',
    code: `- rule: ZIA Reverse Shell Indicator
  condition: >
    zia_container and spawned_process and (
      (proc.name in (bash, sh, zsh) and proc.cmdline contains "/dev/tcp") or
      proc.name in (nc, ncat, netcat, socat)
    )
  priority: CRITICAL

- rule: ZIA ARTEX Drop And Execute In Ephemeral Dir
  condition: >
    zia_container and spawned_process and
    (proc.exepath startswith /tmp/ or proc.exepath startswith /dev/shm/)
  priority: CRITICAL`,
  },
  nft: {
    title: 'egress-firewall.nft',
    path: 'security/egress-firewall.nft',
    code: `chain output {
  type filter hook output priority 0; policy drop;
  oif "lo" accept
  ct state established,related accept
  ip daddr 172.28.0.0/24 accept
  log prefix "[ZIA-EGRESS-BLOCKED] " counter drop
}`,
  },
};

export const GpgContainerPanel: React.FC<GpgContainerPanelProps> = ({
  gpg,
  onVerifyManifest,
  verifying,
}) => {
  const [activeSnippet, setActiveSnippet] = useState<keyof typeof CONFIG_SNIPPETS>('gpg');
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(CONFIG_SNIPPETS[activeSnippet].code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Status kryptograficzny */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Silnik GnuPG / OpenSSL</span>
            <KeyRound className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-sm font-bold text-white">
            GPG: {gpg?.gpg_installed ? 'Zainstalowany' : 'Tryb Docker (brak w sandboxie)'}
          </p>
          <p className="mt-1 font-mono text-[11px] text-cyan-300">
            {gpg?.openssl_version ?? 'OpenSSL niedostępny'}
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            W obrazie <code className="text-slate-200">Dockerfile</code> pakiet <code className="text-emerald-300">gnupg</code> jest instalowany automatycznie.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Polityka Klucza Imiennego</span>
            <Lock className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 font-mono text-base font-bold text-white">
            {gpg?.expected_key_policy.algorithm ?? 'RSA-4096'} · {gpg?.expected_key_policy.digest ?? 'SHA-512'}
          </p>
          <p className="mt-1 text-[11px] text-slate-300">
            {gpg?.expected_key_policy.uid_template}
          </p>
          <p className="mt-2 text-[11px] text-slate-400">
            Rotacja: <strong className="text-slate-200">{gpg?.expected_key_policy.expiration ?? '1y'}</strong>
          </p>
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-4">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">Manifest Integralności SHA-256</span>
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            </div>
            <p
              className={`mt-2 font-mono text-base font-bold ${
                gpg?.manifest.verified ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {gpg?.manifest.status ?? 'CHECKING'}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">{gpg?.manifest.message}</p>
          </div>
          <button
            onClick={onVerifyManifest}
            disabled={verifying}
            className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${verifying ? 'animate-spin' : ''}`} />
            Ponownie zweryfikuj SHA-256
          </button>
        </div>
      </div>

      {/* Pliki konfiguracji i ceremonia */}
      <section className="glass-panel rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Container className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">
              Konfiguracja Izolowanego Kontenera i Podpisu GPG RSA-4096
            </h2>
          </div>

          <button
            onClick={() => void handleCopy()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400/50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Skopiowano' : 'Kopiuj kod'}
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {(Object.keys(CONFIG_SNIPPETS) as Array<keyof typeof CONFIG_SNIPPETS>).map((key) => (
            <button
              key={key}
              onClick={() => setActiveSnippet(key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                activeSnippet === key
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {CONFIG_SNIPPETS[key].title}
            </button>
          ))}
        </div>

        <p className="mb-2 font-mono text-[11px] text-slate-400">
          Plik w repozytorium: <span className="text-cyan-300">{CONFIG_SNIPPETS[activeSnippet].path}</span>
        </p>

        <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-emerald-200">
          {CONFIG_SNIPPETS[activeSnippet].code}
        </pre>
      </section>

      {/* Tabela skrótów SHA-256 */}
      <section className="glass-panel rounded-2xl p-4">
        <h3 className="mb-3 text-sm font-semibold text-white">
          Zweryfikowane Skróty Plików Bezpieczeństwa (SHA-256)
        </h3>
        <div className="max-h-60 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-950/90 text-[11px] uppercase text-slate-400">
              <tr>
                <th className="py-1.5 pr-3">Status</th>
                <th className="py-1.5 pr-3">Plik</th>
                <th className="py-1.5">Skrót SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono text-[11px]">
              {Object.entries(gpg?.manifest.current_hashes ?? {}).map(([file, hash]) => {
                const isBad = gpg?.manifest.mismatches.includes(file);
                return (
                  <tr key={file}>
                    <td className="py-1.5 pr-3">
                      <span className={`inline-flex items-center gap-1 ${isBad ? 'text-rose-400' : 'text-emerald-400'}`}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isBad ? 'DRIFT' : 'OK'}
                      </span>
                    </td>
                    <td className="py-1.5 pr-3 text-slate-200">{file}</td>
                    <td className="py-1.5 text-slate-400">{hash.slice(0, 32)}…{hash.slice(-12)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
