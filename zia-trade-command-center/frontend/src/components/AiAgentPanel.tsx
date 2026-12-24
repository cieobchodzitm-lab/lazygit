import React, { useState } from 'react';
import { Bot, Cpu, Send, Sparkles, User } from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: string[];
}

const QUICK_PROMPTS = [
  'Wykonaj triage aktualnego stanu kontenera',
  'Jak zabezpieczyć kontener przed reverse shell?',
  'Jak działa ochrona przed ARTEX i eksfiltracją?',
  'Sprawdź status podpisu GPG RSA-4096 i manifestu',
  'Pokaż priorytetowy plan hardeningu OWASP',
];

function renderFormattedLine(line: string, idx: number): React.ReactNode {
  if (line.startsWith('### ')) {
    return (
      <h4 key={idx} className="mt-2 mb-1 text-sm font-bold text-cyan-300">
        {line.slice(4)}
      </h4>
    );
  }
  if (!line.trim()) return <div key={idx} className="h-1.5" />;

  // Pogrubienie **...** oraz inline code `...`
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return (
    <p key={idx} className="text-xs leading-relaxed text-slate-200">
      {parts.map((part, pIdx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={pIdx} className="font-semibold text-white">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith('`') && part.endsWith('`')) {
          return (
            <code
              key={pIdx}
              className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={pIdx}>{part}</span>;
      })}
    </p>
  );
}

export const AiAgentPanel: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      timestamp: new Date().toLocaleTimeString('pl-PL'),
      text: [
        '### Witaj w ZIA-TRADE AI Investigate Core',
        'Jestem lokalnym asystentem analitycznym działającym w izolowanym środowisku **RedHut / ZIA-TRADE**. Odpowiedzi uziemiam w żywych danych z audytora `/api/audit/run`, statusie manifestu GPG oraz regułach obronnych `Falco` / `nftables`.',
        '',
        'Wybierz jedno z szybkich pytań poniżej lub wpisz własne zagadnienie śledcze.',
      ].join('\n'),
      sources: ['live:/api/audit/run', 'backend/rules_signatures.json'],
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendQuery = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      timestamp: new Date().toLocaleTimeString('pl-PL'),
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const resp = await fetch('/api/ai/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          answer_markdown: string;
          sources: string[];
        };
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            timestamp: new Date().toLocaleTimeString('pl-PL'),
            text: data.answer_markdown,
            sources: data.sources,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            timestamp: new Date().toLocaleTimeString('pl-PL'),
            text: 'Nie udało się połączyć z backendem audytora `/api/ai/query`. Sprawdź, czy proces `auditor_server.py` działa.',
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Główny czat */}
      <div className="glass-panel flex h-[620px] flex-col rounded-2xl xl:col-span-8">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/15">
              <Bot className="h-4 w-4 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Agent AI · ZIA-Local-RuleGrounded-Analyst</h2>
              <p className="text-[11px] text-emerald-400">Tryb prywatny / offline · zero wysyłania danych na zewnątrz</p>
            </div>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[10px] font-mono text-slate-300">
            AIR-GAPPED READY
          </span>
        </div>

        {/* Lista wiadomości */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10">
                  <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl border p-3.5 ${
                  msg.role === 'user'
                    ? 'border-rose-500/35 bg-rose-500/10 text-white'
                    : 'border-slate-800 bg-slate-950/75 text-slate-200'
                }`}
              >
                <div className="space-y-0.5">
                  {msg.text.split('\n').map((line, i) => renderFormattedLine(line, i))}
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-1.5 text-[10px] text-slate-500">
                  <span>{msg.timestamp}</span>
                  {msg.sources && msg.sources.length > 0 && (
                    <span className="font-mono text-cyan-400/80">
                      Źródła: {msg.sources.join(', ')}
                    </span>
                  )}
                </div>
              </div>

              {msg.role === 'user' && (
                <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10">
                  <User className="h-3.5 w-3.5 text-rose-300" />
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="text-xs text-cyan-300">Analizowanie bieżącej telemetrii audytora...</div>
          )}
        </div>

        {/* Formularz */}
        <div className="border-t border-slate-800 p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((q) => (
              <button
                key={q}
                onClick={() => void sendQuery(q)}
                className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuery(input);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Zadaj pytanie śledcze (np. Jak zablokować ARTEX i reverse shell?)..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex items-center gap-1.5 rounded-xl bg-cyan-500/20 px-4 py-2.5 text-xs font-semibold text-cyan-200 ring-1 ring-cyan-400/40 transition hover:bg-cyan-500/30 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Wyślij
            </button>
          </form>
        </div>
      </div>

      {/* Prawy panel: integracja lokalnego LLM */}
      <aside className="glass-panel flex flex-col gap-3 rounded-2xl p-4 xl:col-span-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Architektura AI w Izolowanym Kontenerze</h3>
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Domyślny silnik analityczny działa w 100% lokalnie bez kluczy API i bez połączeń zewnętrznych. W pliku{' '}
          <code className="text-cyan-300">docker-compose.yml</code> przewidziano profil{' '}
          <code className="text-emerald-300">--profile ai</code> do podpięcia lokalnego modelu Ollama wewnątrz
          sieci <code className="text-cyan-300">zia_isolated (internal: true)</code>.
        </p>

        <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-cyan-200">
{`# Uruchom z lokalnym modelem AI offline
docker compose --profile ai up -d

# Zmienna środowiskowa dla backendu:
LLM_BASE_URL=http://zia-ollama:11434`}
        </pre>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-xs">
          <h4 className="font-semibold text-amber-300">Zasady OWASP dla LLM (Bezpieczeństwo AI)</h4>
          <ul className="mt-1.5 space-y-1 text-[11px] text-slate-300">
            <li>• <strong>LLM01 Prompt Injection:</strong> traktuj zewnętrzne logi OSINT jako dane niezaufane.</li>
            <li>• <strong>LLM02/06 Wyciek danych:</strong> nigdy nie przekazuj kluczy prywatnych ani haseł do kontekstu modelu.</li>
            <li>• <strong>Zero Auto-Exec:</strong> agent AI nie uruchamia samodzielnie żadnych poleceń w kontenerze.</li>
          </ul>
        </div>
      </aside>
    </div>
  );
};
