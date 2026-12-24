import React, { useMemo, useState } from 'react';
import { BookOpen, Check, Copy, Search, ShieldCheck, Terminal } from 'lucide-react';
import { TOOLS_KNOW_HOW } from '../data/toolsKnowHow';
import type { ToolKnowHow } from '../types';

const CATEGORIES = [
  'Wszystkie',
  'OSINT',
  'OWASP / AppSec',
  'Kontener & Runtime',
  'Sieć & Audyt',
  'Kryptografia',
  'AI Lokalne',
] as const;

export const KnowHowPanel: React.FC = () => {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Wszystkie');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ToolKnowHow>(TOOLS_KNOW_HOW[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOOLS_KNOW_HOW.filter((t) => {
      const catOk = category === 'Wszystkie' || t.category === category;
      const qOk =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q));
      return catOk && qOk;
    });
  }, [category, search]);

  const copyCmd = async (tool: ToolKnowHow) => {
    await navigator.clipboard.writeText(tool.quickstartCmd);
    setCopiedId(tool.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10">
            <BookOpen className="h-5 w-5 text-indigo-300" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Baza Wiedzy & Najnowsze Narzędzia (Internal Know-How)
            </h2>
            <p className="text-xs text-slate-400">
              Praktyczny przewodnik działania i bezpiecznego uruchamiania {TOOLS_KNOW_HOW.length} nowoczesnych narzędzi obronnych, OSINT i OWASP.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj narzędzia (np. Falco, Trivy, GPG)..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Filtry kategorii */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategory(cat)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
              category === cat
                ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Lista + Szczegółowa karta edukacyjna */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:col-span-6 xl:max-h-[620px] xl:overflow-y-auto xl:pr-1">
          {filtered.map((tool) => {
            const active = selected.id === tool.id;
            return (
              <button
                key={tool.id}
                onClick={() => setSelected(tool)}
                className={`flex flex-col rounded-xl border p-3.5 text-left transition ${
                  active
                    ? 'border-cyan-400/70 bg-cyan-500/10'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{tool.name}</h3>
                    <p className="text-[11px] text-cyan-300">{tool.vendor}</p>
                  </div>
                  <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                    {tool.level}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{tool.tagline}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {tool.tags.slice(0, 3).map((tag) => (
                    <span
                      key={tag}
                      className="rounded border border-slate-700/70 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Szczegółowy panel nauki */}
        <article className="glass-panel flex flex-col gap-4 rounded-2xl p-5 xl:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <span className="rounded border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                {selected.category} · {selected.versionTag}
              </span>
              <h3 className="mt-1.5 text-xl font-bold text-white">{selected.name}</h3>
              <p className="text-xs text-slate-400">{selected.vendor} · Poziom: {selected.level}</p>
            </div>
          </div>

          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              Jak to działa?
            </h4>
            <p className="text-xs leading-relaxed text-slate-200">{selected.howItWorks}</p>
          </div>

          <div>
            <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Rola w ZIA-TRADE Impact Corp
            </h4>
            <p className="text-xs leading-relaxed text-slate-200">{selected.roleInZia}</p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Terminal className="h-3.5 w-3.5" /> Jak uruchomić (bezpieczny przykład CLI)
              </h4>
              <button
                onClick={() => void copyCmd(selected)}
                className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:border-cyan-400/50"
              >
                {copiedId === selected.id ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedId === selected.id ? 'Skopiowano' : 'Kopiuj'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-cyan-200">
              {selected.quickstartCmd}
            </pre>
          </div>

          <div className="mt-auto flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs text-slate-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <strong className="text-emerald-300">Higiena bezpieczeństwa: </strong>
              {selected.safetyNote}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
