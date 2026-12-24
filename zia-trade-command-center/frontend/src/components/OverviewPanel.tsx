import React, { useState } from 'react';
import {
  Activity,
  Eye,
  KeyRound,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Target,
  X,
} from 'lucide-react';
import { CyberScene3D } from './CyberScene3D';
import type { AuditReport, GpgStatus, GraphEdge3D, GraphNode3D, TabId } from '../types';

interface OverviewPanelProps {
  nodes: GraphNode3D[];
  edges: GraphEdge3D[];
  audit: AuditReport | null;
  gpg: GpgStatus | null;
  openOwaspCount: number;
  onNavigate: (tab: TabId) => void;
}

const SEV_STYLE: Record<string, string> = {
  CRITICAL: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  HIGH: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  MEDIUM: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  LOW: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  INFO: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40',
};

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  nodes,
  edges,
  audit,
  gpg,
  openOwaspCount,
  onNavigate,
}) => {
  const [selectedNode, setSelectedNode] = useState<GraphNode3D | null>(nodes[0] ?? null);
  const [showShield, setShowShield] = useState(true);
  const [simulateThreats, setSimulateThreats] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [focusMode, setFocusMode] = useState<'all' | 'security' | 'osint' | 'threats'>('all');
  const [resetSignal, setResetSignal] = useState(0);

  const hardeningScore = audit?.hardening_score ?? 75;
  const manifestVerified = gpg?.manifest.verified ?? false;

  return (
    <div className="flex flex-col gap-4">
      {/* Górna listwa KPI */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-panel rounded-xl p-3.5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Hardening kontenera</span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-white">{hardeningScore}%</span>
            <span className="text-xs text-emerald-400">
              {audit ? `${audit.checks_passed}/${audit.checks_total} OK` : 'Oczekiwanie'}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${hardeningScore}%` }}
            />
          </div>
        </div>

        <button
          onClick={() => onNavigate('auditor')}
          className="glass-panel rounded-xl p-3.5 text-left transition hover:border-cyan-400/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Alerty Reverse Shell / ARTEX</span>
            <Activity className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">
              {audit ? audit.process_scan.flagged.length : 0}
            </span>
            <span className="text-xs text-slate-400">
              w {audit?.process_scan.inspected ?? 0} procesach
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-cyan-300">Ochrona aktywna · kliknij, aby uruchomić audyt</p>
        </button>

        <button
          onClick={() => onNavigate('gpg')}
          className="glass-panel rounded-xl p-3.5 text-left transition hover:border-emerald-400/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Integralność SHA-256 / GPG</span>
            <KeyRound className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className={`text-lg font-bold ${manifestVerified ? 'text-emerald-300' : 'text-amber-300'}`}>
              {gpg?.manifest.status ?? 'CHECKING'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {gpg?.manifest.total_files ?? 0} plików objętych polityką RSA-4096
          </p>
        </button>

        <button
          onClick={() => onNavigate('osint')}
          className="glass-panel rounded-xl p-3.5 text-left transition hover:border-amber-400/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Otwarte punkty OWASP</span>
            <Target className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">{openOwaspCount}</span>
            <span className="text-xs text-amber-300">do przeglądu / zamknięcia</span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">10 węzłów aktywnych w grafie 3D OSINT</p>
        </button>
      </div>

      {/* Główny obszar 3D + Inspektor */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="glass-panel relative flex h-[540px] flex-col overflow-hidden rounded-2xl xl:col-span-8">
          {/* Pasek sterowania 3D */}
          <div className="z-10 flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/15 bg-slate-950/75 px-3.5 py-2.5 backdrop-blur">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'Wszystkie'],
                  ['security', 'Tarcza & GPG'],
                  ['osint', 'OSINT & OWASP'],
                  ['threats', 'Wektory ataku'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setFocusMode(id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    focusMode === id
                      ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/50'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowShield((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition ${
                  showShield
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
                title="Pokaż/ukryj kopułę firewall i audytora"
              >
                <Shield className="h-3.5 w-3.5" />
                Tarcza
              </button>
              <button
                onClick={() => setSimulateThreats((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition ${
                  simulateThreats
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
                title="Wizualizacja blokowanych prób Reverse Shell i ARTEX"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Symulacja obrony
              </button>
              <button
                onClick={() => setIsPaused((v) => !v)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-400/40"
                title={isPaused ? 'Wznów animację' : 'Pauza'}
              >
                {isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                onClick={() => setResetSignal((n) => n + 1)}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-400/40"
                title="Resetuj kamerę 3D"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Scena Three.js */}
          <div className="relative flex-1">
            <CyberScene3D
              nodes={nodes}
              edges={edges}
              selectedNodeId={selectedNode?.id ?? null}
              onSelectNode={setSelectedNode}
              showShield={showShield}
              simulateThreats={simulateThreats}
              isPaused={isPaused}
              focusMode={focusMode}
              resetSignal={resetSignal}
              hardeningScore={hardeningScore}
            />

            {/* Legenda w rogu */}
            <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 rounded-lg border border-slate-700/60 bg-slate-950/80 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-cyan-400" />
                ZIA Core / Ruch zaszyfrowany
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Audytor / GPG
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-400" />
                OSINT
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-500" />
                Zablokowane Reverse Shell / ARTEX
              </span>
            </div>

            <div className="pointer-events-none absolute right-3 bottom-3 hidden rounded-lg border border-slate-700/60 bg-slate-950/80 px-2.5 py-1 text-[10px] text-slate-400 backdrop-blur sm:block">
              Przeciągnij: obrót · Scroll: zoom · Kliknij węzeł: inspekcja
            </div>
          </div>
        </div>

        {/* Panel Inspektora węzła */}
        <div className="glass-panel flex h-[540px] flex-col rounded-2xl p-4 xl:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Inspektor Węzła 3D</h2>
            </div>
            {selectedNode && (
              <button
                onClick={() => setSelectedNode(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {selectedNode ? (
            <div className="mt-3 flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">{selectedNode.label}</h3>
                  <p className="text-xs text-cyan-300">{selectedNode.subtitle}</p>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    SEV_STYLE[selectedNode.severity]
                  }`}
                >
                  {selectedNode.severity}
                </span>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Indeks ryzyka węzła</span>
                  <span className="font-mono font-bold text-white">{selectedNode.riskScore}/100</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      selectedNode.riskScore >= 75
                        ? 'bg-rose-500'
                        : selectedNode.riskScore >= 45
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${selectedNode.riskScore}%` }}
                  />
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-300">{selectedNode.description}</p>

              {(selectedNode.owaspRef || selectedNode.mitreRef) && (
                <div className="flex flex-wrap gap-2">
                  {selectedNode.owaspRef && (
                    <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                      OWASP: {selectedNode.owaspRef}
                    </span>
                  )}
                  {selectedNode.mitreRef && (
                    <span className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] text-rose-300">
                      MITRE: {selectedNode.mitreRef}
                    </span>
                  )}
                </div>
              )}

              <div>
                <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Wskaźniki i fakty operacyjne
                </h4>
                <ul className="space-y-1.5">
                  {selectedNode.indicators.map((ind, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                      {ind}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Zalecana obrona / mitygacja
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{selectedNode.mitigation}</p>
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-xs text-slate-400">
              <p>Wybierz węzeł w przestrzeni 3D lub poniżej, aby zobaczyć szczegóły śledztwa i zabezpieczeń.</p>
            </div>
          )}

          {/* Szybki selektor węzłów */}
          <div className="mt-3 border-t border-slate-800 pt-3">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Szybki wybór węzła
            </p>
            <div className="flex flex-wrap gap-1.5">
              {nodes.map((n) => (
                <button
                  key={n.id}
                  onClick={() => setSelectedNode(n)}
                  className={`rounded-md border px-2 py-1 text-[11px] transition ${
                    selectedNode?.id === n.id
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                      : n.category === 'threat'
                        ? 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:border-rose-400'
                        : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
