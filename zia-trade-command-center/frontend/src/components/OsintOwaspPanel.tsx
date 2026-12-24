import React, { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Globe, Search, ShieldAlert, Wrench } from 'lucide-react';
import { OSINT_ENTITIES } from '../data/osintData';
import type { OwaspFinding, Severity } from '../types';

interface OsintOwaspPanelProps {
  findings: OwaspFinding[];
  onCycleStatus: (id: string) => void;
}

const SEV_BADGE: Record<Severity, string> = {
  CRITICAL: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  HIGH: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  MEDIUM: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  LOW: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  INFO: 'border-slate-600 bg-slate-800 text-slate-300',
};

const STATUS_BADGE: Record<OwaspFinding['status'], { label: string; cls: string }> = {
  OPEN: { label: 'OTWARTE', cls: 'border-rose-500/35 bg-rose-500/10 text-rose-300' },
  IN_REVIEW: { label: 'W ANALIZIE', cls: 'border-amber-500/35 bg-amber-500/10 text-amber-300' },
  MITIGATED: { label: 'ZABEZPIECZONE', cls: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300' },
};

export const OsintOwaspPanel: React.FC<OsintOwaspPanelProps> = ({ findings, onCycleStatus }) => {
  const [query, setQuery] = useState('');
  const [sevFilter, setSevFilter] = useState<'ALL' | Severity>('ALL');

  const filtered = useMemo(() => {
    return findings.filter((f) => {
      const matchSev = sevFilter === 'ALL' || f.severity === sevFilter;
      const q = query.trim().toLowerCase();
      const matchQ =
        !q ||
        f.title.toLowerCase().includes(q) ||
        f.code.toLowerCase().includes(q) ||
        f.cwe.toLowerCase().includes(q) ||
        f.toolRef.toLowerCase().includes(q);
      return matchSev && matchQ;
    });
  }, [findings, query, sevFilter]);

  const stats = useMemo(() => {
    return {
      mitigated: findings.filter((f) => f.status === 'MITIGATED').length,
      inReview: findings.filter((f) => f.status === 'IN_REVIEW').length,
      open: findings.filter((f) => f.status === 'OPEN').length,
    };
  }, [findings]);

  return (
    <div className="flex flex-col gap-4">
      {/* Banner etyki i autoryzacji */}
      <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 px-4 py-2.5 text-xs text-cyan-200">
        <strong>Zasada autoryzacji ZIA-TRADE:</strong> Moduł OSINT & OWASP służy wyłącznie do autoryzowanej
        inwentaryzacji własnych zasobów, audytu bezpieczeństwa i celów edukacyjnych Blue Team.
      </div>

      {/* Tabela OSINT */}
      <section className="glass-panel rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-indigo-400" />
            <h2 className="text-sm font-semibold text-white">
              Tablica Śledcza OSINT — ZIA-TRADE Impact Corp (Dane demonstracyjne / lab)
            </h2>
          </div>
          <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] text-indigo-300">
            {OSINT_ENTITIES.length} obiektów / IOC
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Typ</th>
                <th className="py-2 pr-3">Wartość / Obiekt</th>
                <th className="py-2 pr-3">Źródło</th>
                <th className="py-2 pr-3">Pewność</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Komentarz analityka</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {OSINT_ENTITIES.map((item) => (
                <tr key={item.id} className="hover:bg-slate-900/50">
                  <td className="py-2.5 pr-3 font-mono text-slate-400">{item.id}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                      {item.type}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-medium text-white">{item.value}</td>
                  <td className="py-2.5 pr-3 text-slate-300">{item.source}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-indigo-400"
                          style={{ width: `${item.confidence}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-slate-300">{item.confidence}%</span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === 'BLOCKED'
                          ? 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                          : item.status === 'MONITOR'
                            ? 'border-amber-500/35 bg-amber-500/15 text-amber-300'
                            : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-slate-400">{item.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Macierz OWASP Top 10 */}
      <section className="glass-panel rounded-2xl p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">Macierz Oceny OWASP Top 10</h2>
              <p className="text-[11px] text-slate-400">
                Kliknij status dowolnego punktu, aby przełączyć stan (OTWARTE → W ANALIZIE → ZABEZPIECZONE).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="flex items-center gap-1 rounded-md bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> {stats.mitigated} zabezpieczone
            </span>
            <span className="flex items-center gap-1 rounded-md bg-amber-500/10 px-2.5 py-1 text-amber-300">
              <Clock className="h-3.5 w-3.5" /> {stats.inReview} w analizie
            </span>
            <span className="flex items-center gap-1 rounded-md bg-rose-500/10 px-2.5 py-1 text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" /> {stats.open} otwarte
            </span>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj np. A03, CWE-78, Falco, BOLA..."
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'] as const).map((sev) => (
            <button
              key={sev}
              onClick={() => setSevFilter(sev)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                sevFilter === sev
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {sev === 'ALL' ? 'Wszystkie' : sev}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filtered.map((item) => {
            const st = STATUS_BADGE[item.status];
            return (
              <div
                key={item.id}
                className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-950/55 p-3.5 transition hover:border-slate-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
                      {item.code}
                    </span>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${SEV_BADGE[item.severity]}`}>
                      {item.severity}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">{item.cwe}</span>
                  </div>

                  <button
                    onClick={() => onCycleStatus(item.id)}
                    className={`rounded-md border px-2.5 py-0.5 text-[10px] font-semibold transition hover:brightness-125 ${st.cls}`}
                    title="Kliknij, aby zmienić status"
                  >
                    {st.label}
                  </button>
                </div>

                <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                <p className="text-xs leading-relaxed text-slate-400">{item.summary}</p>

                <div className="mt-auto rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-2.5 text-xs text-slate-300">
                  <span className="font-semibold text-emerald-300">Mitygacja: </span>
                  {item.remediation}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Zasób: <strong className="text-slate-300">{item.asset}</strong></span>
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Wrench className="h-3 w-3" /> {item.toolRef}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
