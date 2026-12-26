import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Search,
  CheckCircle2,
  Lightbulb,
  ShieldAlert,
  ArrowRight,
  KeyRound,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { GUIDE_CATEGORIES, TOOL_GUIDES, type GuideCategory } from '../../data/toolGuidesData';

export const ToolGuidesPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTool = searchParams.get('tool') || '';

  const [category, setCategory] = useState<'All' | GuideCategory>('All');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    TOOL_GUIDES.some((g) => g.id === requestedTool) ? requestedTool : TOOL_GUIDES[0].id
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOL_GUIDES.filter((g) => {
      if (category !== 'All' && g.category !== category) return false;
      if (
        q &&
        !`${g.name} ${g.summary} ${g.category} ${g.audience} ${g.keywords.join(' ')}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [category, query]);

  const active = useMemo(() => {
    return (
      filtered.find((g) => g.id === selectedId) ||
      TOOL_GUIDES.find((g) => g.id === selectedId) ||
      filtered[0] ||
      TOOL_GUIDES[0]
    );
  }, [filtered, selectedId]);

  const selectGuide = (id: string) => {
    setSelectedId(id);
    setSearchParams({ tool: id });
  };

  const renderSetupBadge = (level: string) => {
    if (level === 'No API Key Needed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/10 border border-[#059669]/30 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#059669] dark:text-[#34D399]">
          <KeyRound size={11} /> No API Key Needed
        </span>
      );
    }
    if (level === 'Optional Gemini Key') {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF3C7]/60 dark:bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#B45309] dark:text-[#FCD34D]">
          <Sparkles size={11} /> Optional Gemini Key
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-[#EFF6FF] dark:bg-[#3B82F6]/10 border border-[#3B82F6]/30 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#1D4ED8] dark:text-[#93C5FD]">
        <UserCheck size={11} /> Sign-In Required
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              Documentation &amp; Playbooks · {TOOL_GUIDES.length} Guides
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">How to Use TECHNOVA Tools</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Step-by-step quickstarts, tips, safety notes, and setup requirements for every tool across security, learning, building, work, and civic utilities.
            </p>
          </div>
          <Link
            to="/eduverse"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] whitespace-nowrap shrink-0"
          >
            <BookOpen size={14} />
            <span>Open EduVerse →</span>
          </Link>
        </div>

        {/* Search & Category Bar */}
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any tool (e.g. JAMB, flashcards, scanner, CyberVerse, invoices, Vault, Docker)..."
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] pl-10 pr-4 text-xs sm:text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GUIDE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                  category === cat
                    ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                    : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8] hover:border-[#059669]/40'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Guide Index */}
          <aside className="lg:col-span-4 space-y-2 max-h-[680px] overflow-y-auto pr-1">
            {filtered.map((g) => {
              const isSel = g.id === active.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => selectGuide(g.id)}
                  className={`w-full text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                    isSel
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5]/70 dark:bg-[#10B981]/10'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] hover:border-[#059669]/40'
                  }`}
                >
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#059669] dark:text-[#10B981]">
                    {g.category}
                  </div>
                  <div className="text-xs font-bold mt-0.5 leading-snug">{g.name}</div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1 line-clamp-2">{g.summary}</div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-center text-xs text-[#64748B]">
                No guides match "{query}".
              </div>
            )}
          </aside>

          {/* Right Detailed Playbook */}
          <section className="lg:col-span-8">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#1E252E] pb-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
                      {active.category}
                    </span>
                    {renderSetupBadge(active.setupLevel)}
                  </div>
                  <h2 className="font-heading text-xl sm:text-2xl font-bold">{active.name}</h2>
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">{active.summary}</p>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    <strong>Best for:</strong> {active.audience}
                  </div>
                </div>
                <Link
                  to={active.route}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] shrink-0"
                >
                  <span>Open Tool</span>
                  <ArrowRight size={14} />
                </Link>
              </div>

              {/* Step-by-step Quickstart */}
              <div className="space-y-3">
                <h3 className="font-heading text-sm font-bold flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-[#059669] dark:text-[#10B981]" />
                  <span>Step-by-Step Quickstart</span>
                </h3>
                <ol className="space-y-2.5">
                  {active.steps.map((step, i) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 text-xs sm:text-sm leading-relaxed"
                    >
                      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#059669] dark:bg-[#10B981] font-mono text-[11px] font-bold text-white dark:text-[#06150E]">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Tips & Safety Grid */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#059669]/25 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 p-4 space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5 text-[#059669] dark:text-[#34D399]">
                    <Lightbulb size={14} />
                    <span>Pro Tips</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1] list-disc pl-4 leading-relaxed">
                    {active.tips.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#F59E0B]/30 bg-[#FEF3C7]/40 dark:bg-[#F59E0B]/10 p-4 space-y-2">
                  <div className="text-xs font-bold flex items-center gap-1.5 text-[#B45309] dark:text-[#FCD34D]">
                    <ShieldAlert size={14} />
                    <span>Important Notes &amp; Safety</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1] list-disc pl-4 leading-relaxed">
                    {active.safetyNotes.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ToolGuidesPage;
