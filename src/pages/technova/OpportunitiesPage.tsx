import React, { useEffect, useMemo, useState } from 'react';
import { Radar, ExternalLink, Bookmark, Search } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';
import { useAppStore } from '../../store/appStore';

interface Opportunity {
  id: string;
  title: string;
  organization: string;
  category: string;
  eligibility: string;
  location: string;
  value: string;
  sourceUrl: string;
  verifiedDate: string;
  deadline: string;
  status: string;
}

export const OpportunitiesPage: React.FC = () => {
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'all' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const { addNotification, triggerHaptic } = useAppStore();

  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_saved_opps') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    api
      .get('/technova/opportunities')
      .then((res) => setItems(res.data?.opportunities || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const toggleSave = (opp: Opportunity) => {
    triggerHaptic();
    const isAlreadySaved = savedIds.includes(opp.id);
    const next = isAlreadySaved ? savedIds.filter((x) => x !== opp.id) : [...savedIds, opp.id];
    setSavedIds(next);
    try {
      localStorage.setItem('technova_saved_opps', JSON.stringify(next));
    } catch {
      // ignore
    }
    if (!isAlreadySaved) {
      addNotification({
        title: 'Opportunity saved',
        detail: `${opp.title} (${opp.organization}) saved to your tracker.`,
        category: 'opportunity',
        route: '/opportunities',
      });
    }
  };

  const filtered = useMemo(() => {
    return items.filter((opp) => {
      if (filterMode === 'saved' && !savedIds.includes(opp.id)) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const hay = `${opp.title} ${opp.organization} ${opp.category} ${opp.location} ${opp.eligibility}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filterMode, savedIds, query]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 space-y-6">
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            <Radar size={15} />
            Opportunity Radar
          </div>
          <h1 className="font-heading text-2xl font-bold">Verified, Source-Linked Opportunities</h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
            Every listing displays its official source URL, verification date, and eligibility notes. Always confirm active intake dates on the official portal.
          </p>
        </section>

        {/* Search + Segmented Filter */}
        <section className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 min-h-[44px]">
            <Search size={16} className="text-[#94A3B8] shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fellowships, grants, tech training..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-1">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              All ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('saved')}
              className={`min-h-[36px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                filterMode === 'saved'
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              Saved ({savedIds.length})
            </button>
          </div>
        </section>

        {loading ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B]">
            Loading verified listings…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center space-y-2">
            <div className="font-heading text-base font-bold">No matching opportunities</div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {filterMode === 'saved'
                ? 'Save listings from All Opportunities to build your application checklist.'
                : 'Try clearing your search filter.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((opp) => {
              const saved = savedIds.includes(opp.id);
              return (
                <article
                  key={opp.id}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-semibold text-[#059669] dark:text-[#10B981] uppercase">
                        {opp.category}
                      </span>
                      <span>Checked {opp.verifiedDate}</span>
                    </div>

                    <h2 className="font-heading text-base font-bold leading-snug">{opp.title}</h2>
                    <div className="text-xs font-medium text-[#475569] dark:text-[#D1D5DB]">
                      {opp.organization} · {opp.location}
                    </div>

                    <div className="space-y-1 pt-1 text-xs text-[#475569] dark:text-[#94A3B8]">
                      <div>
                        <strong className="text-[#0F172A] dark:text-[#F8FAFC]">Eligibility:</strong> {opp.eligibility}
                      </div>
                      <div>
                        <strong className="text-[#0F172A] dark:text-[#F8FAFC]">Value:</strong> {opp.value}
                      </div>
                      <div className="text-[#B45309] dark:text-[#F59E0B] font-medium">
                        Deadline: {opp.deadline} · {opp.status}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3">
                    <a
                      href={opp.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline"
                    >
                      <span>Official Source</span>
                      <ExternalLink size={13} />
                    </a>

                    <button
                      type="button"
                      onClick={() => toggleSave(opp)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold cursor-pointer transition-colors ${
                        saved
                          ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981] border border-[#059669]/30'
                          : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      <Bookmark size={13} />
                      <span>{saved ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default OpportunitiesPage;
