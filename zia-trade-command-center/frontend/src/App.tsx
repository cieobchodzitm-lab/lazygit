import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Box,
  Globe,
  KeyRound,
  Shield,
  ShieldCheck,
} from 'lucide-react';
import { GRAPH_EDGES_3D, GRAPH_NODES_3D, INITIAL_OWASP_FINDINGS } from './data/osintData';
import type { AuditReport, GpgStatus, OwaspFinding, RulesPayload, TabId } from './types';
import { OverviewPanel } from './components/OverviewPanel';
import { OsintOwaspPanel } from './components/OsintOwaspPanel';
import { AuditorPanel } from './components/AuditorPanel';
import { AiAgentPanel } from './components/AiAgentPanel';
import { GpgContainerPanel } from './components/GpgContainerPanel';
import { KnowHowPanel } from './components/KnowHowPanel';

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Rdzeń 3D', icon: Box },
  { id: 'osint', label: 'OSINT & OWASP', icon: Globe },
  { id: 'auditor', label: 'Audytor Kontenera', icon: Shield },
  { id: 'ai', label: 'Agent AI', icon: Bot },
  { id: 'gpg', label: 'GPG & Kontener', icon: KeyRound },
  { id: 'knowhow', label: 'Know-How & Narzędzia', icon: BookOpen },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [audit, setAudit] = useState<AuditReport | null>(null);
  const [gpg, setGpg] = useState<GpgStatus | null>(null);
  const [rules, setRules] = useState<RulesPayload | null>(null);
  const [owaspFindings, setOwaspFindings] = useState<OwaspFinding[]>(INITIAL_OWASP_FINDINGS);
  const [auditing, setAuditing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);

  const fetchAudit = useCallback(async () => {
    setAuditing(true);
    try {
      const resp = await fetch('/api/audit/run');
      if (resp.ok) {
        setAudit((await resp.json()) as AuditReport);
        setBackendOnline(true);
      } else {
        setBackendOnline(false);
      }
    } catch {
      setBackendOnline(false);
    } finally {
      setAuditing(false);
    }
  }, []);

  const fetchGpgAndRules = useCallback(async () => {
    try {
      const [gResp, rResp] = await Promise.all([fetch('/api/gpg/status'), fetch('/api/audit/rules')]);
      if (gResp.ok) setGpg((await gResp.json()) as GpgStatus);
      if (rResp.ok) setRules((await rResp.json()) as RulesPayload);
    } catch {
      // ignore if offline
    }
  }, []);

  const verifyManifest = useCallback(async () => {
    setVerifying(true);
    try {
      const resp = await fetch('/api/gpg/verify-manifest', { method: 'POST' });
      if (resp.ok) {
        await fetchGpgAndRules();
      }
    } finally {
      setVerifying(false);
    }
  }, [fetchGpgAndRules]);

  useEffect(() => {
    void fetchAudit();
    void fetchGpgAndRules();
  }, [fetchAudit, fetchGpgAndRules]);

  const handleCycleOwaspStatus = (id: string) => {
    const order: OwaspFinding['status'][] = ['OPEN', 'IN_REVIEW', 'MITIGATED'];
    setOwaspFindings((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length];
        return { ...item, status: next };
      })
    );
  };

  const openOwaspCount = owaspFindings.filter((f) => f.status !== 'MITIGATED').length;

  return (
    <div className="cyber-grid-bg flex min-h-screen flex-col text-slate-100">
      {/* Górny pasek dowodzenia */}
      <header className="sticky top-0 z-30 border-b border-cyan-500/15 bg-[#050811]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-rose-500/40 bg-gradient-to-br from-rose-600/30 to-cyan-500/20 shadow-lg shadow-rose-900/20">
              <ShieldCheck className="h-5 w-5 text-rose-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold tracking-wide text-white sm:text-base">
                  REDHUT <span className="text-rose-400">//</span> ZIA-TRADE <span className="text-cyan-300">IMPACT CORP</span>
                </h1>
                <span className="hidden rounded border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-300 md:inline">
                  BLUE TEAM CORE
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                OSINT & OWASP 3D Investigate Core · Audytor Reverse Shell / ARTEX · GPG RSA-4096
              </p>
            </div>
          </div>

          {/* Live statusy */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono ${
                backendOnline
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  backendOnline ? 'animate-pulse-slow bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {backendOnline ? 'AUDYTOR ONLINE' : backendOnline === false ? 'TRYB OFFLINE' : 'ŁĄCZENIE...'}
            </span>
            <span className="hidden rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 font-mono text-cyan-200 sm:inline">
              {gpg?.manifest.verified ? 'SHA-256 VERIFIED' : 'GPG POLICY READY'}
            </span>
          </div>
        </div>

        {/* Nawigacja zakładek */}
        <nav className="mx-auto flex max-w-[1600px] gap-1 overflow-x-auto px-4 pb-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/45'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Główna zawartość */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 p-4">
        {activeTab === 'overview' && (
          <OverviewPanel
            nodes={GRAPH_NODES_3D}
            edges={GRAPH_EDGES_3D}
            audit={audit}
            gpg={gpg}
            openOwaspCount={openOwaspCount}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'osint' && (
          <OsintOwaspPanel findings={owaspFindings} onCycleStatus={handleCycleOwaspStatus} />
        )}
        {activeTab === 'auditor' && (
          <AuditorPanel
            audit={audit}
            rules={rules}
            isLoading={auditing}
            onRefreshAudit={() => void fetchAudit()}
          />
        )}
        {activeTab === 'ai' && <AiAgentPanel />}
        {activeTab === 'gpg' && (
          <GpgContainerPanel
            gpg={gpg}
            onVerifyManifest={() => void verifyManifest()}
            verifying={verifying}
          />
        )}
        {activeTab === 'knowhow' && <KnowHowPanel />}
      </main>

      {/* Stopka */}
      <footer className="border-t border-slate-800/70 bg-[#050811]/80 px-4 py-2.5 text-center text-[11px] text-slate-500">
        ZIA-TRADE Impact Corp · RedHut Command Center — wyłącznie do autoryzowanego audytu, nauki obronnej Blue Team i bezpiecznego badania OSINT/OWASP.
      </footer>
    </div>
  );
};

export default App;
