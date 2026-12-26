import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Lightbulb,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import type { FlashcardItem } from '../data/learningMedia';
import {
  computeNextSrsState,
  formatDueLabel,
  isCardDue,
  loadSrsDeck,
  logStudyXp,
  saveSrsDeck,
  type SrsCardState,
  type SrsRating,
} from '../utils/studyProgress';

interface FlashcardDeckProps {
  deckId: string;
  title: string;
  cards: FlashcardItem[];
  compact?: boolean;
}

type MasteryFilter = 'all' | 'due' | 'mastered';

export const FlashcardDeck: React.FC<FlashcardDeckProps> = ({ deckId, title, cards, compact = false }) => {
  const [srsMap, setSrsMap] = useState<Record<string, SrsCardState>>(() => loadSrsDeck(deckId));
  const [filter, setFilter] = useState<MasteryFilter>('all');
  const [order, setOrder] = useState<string[]>(() => cards.map((c) => c.id));
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setSrsMap(loadSrsDeck(deckId));
    setOrder(cards.map((c) => c.id));
    setIdx(0);
    setFlipped(false);
    setShowHint(false);
    setFilter('all');
    setToast('');
  }, [deckId, cards]);

  const cardMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const dueCount = useMemo(() => cards.filter((c) => isCardDue(srsMap[c.id])).length, [cards, srsMap]);
  const masteredCount = useMemo(
    () => cards.filter((c) => (srsMap[c.id]?.intervalDays || 0) >= 3 && !isCardDue(srsMap[c.id])).length,
    [cards, srsMap]
  );

  const visibleCards = useMemo(() => {
    const ordered = order.map((id) => cardMap.get(id)).filter((c): c is FlashcardItem => Boolean(c));
    if (filter === 'due') return ordered.filter((c) => isCardDue(srsMap[c.id]));
    if (filter === 'mastered') {
      return ordered.filter((c) => (srsMap[c.id]?.intervalDays || 0) >= 3 && !isCardDue(srsMap[c.id]));
    }
    return ordered;
  }, [order, cardMap, filter, srsMap]);

  const safeIdx = visibleCards.length > 0 ? Math.min(idx, visibleCards.length - 1) : 0;
  const active = visibleCards[safeIdx];
  const pct = cards.length > 0 ? Math.round((masteredCount / cards.length) * 100) : 0;

  const rateCard = useCallback(
    (cardId: string, rating: SrsRating) => {
      const nextCard = computeNextSrsState(srsMap[cardId], rating);
      const nextDeck = { ...srsMap, [cardId]: nextCard };
      setSrsMap(nextDeck);
      saveSrsDeck(deckId, nextDeck);

      const xpAward = rating === 'again' ? 3 : rating === 'hard' ? 5 : rating === 'good' ? 8 : 10;
      logStudyXp(xpAward, `Flashcard (${rating}): ${title}`, 'Flashcards');
      setToast(`+${xpAward} XP · Next review ${formatDueLabel(nextCard)}`);
      window.setTimeout(() => setToast(''), 2400);

      setFlipped(false);
      setShowHint(false);
      if (visibleCards.length > 1) {
        setIdx((i) => (i + 1) % visibleCards.length);
      }
    },
    [srsMap, deckId, title, visibleCards.length]
  );

  const handleShuffle = () => {
    const copy = [...order];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    setOrder(copy);
    setIdx(0);
    setFlipped(false);
    setShowHint(false);
  };

  const handleReset = () => {
    setSrsMap({});
    saveSrsDeck(deckId, {});
    setOrder(cards.map((c) => c.id));
    setIdx(0);
    setFlipped(false);
    setShowHint(false);
    setFilter('all');
    setToast('Spaced-repetition schedule reset.');
  };

  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!active) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight') {
        setFlipped(false);
        setShowHint(false);
        setIdx((i) => (i + 1) % Math.max(1, visibleCards.length));
      } else if (e.key === 'ArrowLeft') {
        setFlipped(false);
        setShowHint(false);
        setIdx((i) => (i - 1 + visibleCards.length) % Math.max(1, visibleCards.length));
      } else if (flipped && ['1', '2', '3', '4'].includes(e.key)) {
        const map: Record<string, SrsRating> = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
        rateCard(active.id, map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, visibleCards.length, compact, flipped, rateCard]);

  if (!cards.length) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
        No flashcards available for this deck yet.
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] ${compact ? 'p-4' : 'p-5'} space-y-4`}>
      {/* Header & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-base font-bold flex items-center gap-2">
            <Layers size={16} className="text-[#059669] dark:text-[#10B981]" />
            <span>{title}</span>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#B45309] dark:text-[#FBBF24] bg-[#FEF3C7]/60 dark:bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-md px-1.5 py-0.5">
              {dueCount} due
            </span>
          </h3>
          <p className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5 tabular-nums">
            Scheduled Mastery: {masteredCount} / {cards.length} ({pct}%) {!compact && '· Space=flip · 1–4=rate'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-semibold cursor-pointer hover:border-[#059669]/50"
          >
            <Shuffle size={12} />
            <span>Shuffle</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-semibold cursor-pointer hover:border-[#059669]/50"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Mastery Bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E252E]">
        <div
          className="h-full rounded-full bg-[#059669] dark:bg-[#10B981] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'all', label: `All (${cards.length})` },
            { id: 'due', label: `Due Now (${dueCount})` },
            { id: 'mastered', label: `Scheduled 3d+ (${masteredCount})` },
          ] as const).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setIdx(0);
                setFlipped(false);
                setShowHint(false);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                filter === f.id
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {toast && (
          <span className="font-mono text-[10px] font-semibold text-[#059669] dark:text-[#34D399]">
            {toast}
          </span>
        )}
      </div>

      {/* Flip Card */}
      {!active ? (
        <div className="rounded-2xl border border-dashed border-[#059669]/40 p-8 text-center space-y-2">
          <CheckCircle2 size={28} className="mx-auto text-[#059669] dark:text-[#10B981]" />
          <div className="text-sm font-bold">
            {filter === 'due' ? 'All caught up! Zero cards due right now.' : 'No cards in this filter yet.'}
          </div>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="text-xs font-semibold text-[#059669] dark:text-[#10B981] underline cursor-pointer"
          >
            Browse all {cards.length} cards
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className={`w-full text-left rounded-2xl border p-6 sm:p-8 min-h-[210px] flex flex-col justify-between transition-all cursor-pointer ${
              flipped
                ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5]/60 dark:bg-[#10B981]/10'
                : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] hover:border-[#059669]/50'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
              <span className="font-semibold uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
                {flipped ? 'Answer / Explanation' : `Prompt · ${active.tag}`}
              </span>
              <span className="inline-flex items-center gap-2 text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Clock size={10} />
                  {formatDueLabel(srsMap[active.id])}
                </span>
                <span>·</span>
                <span>
                  {safeIdx + 1} / {visibleCards.length}
                </span>
              </span>
            </div>

            <div className="py-4 text-sm sm:text-base font-medium leading-relaxed text-[#0F172A] dark:text-[#F8FAFC]">
              {flipped ? active.back : active.front}
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              <span>
                {flipped
                  ? 'Rate recall below to schedule next review & earn XP'
                  : 'Tap card to flip & reveal answer'}
              </span>
              {(srsMap[active.id]?.reps || 0) > 0 && (
                <span className="font-mono text-[10px] text-[#059669] dark:text-[#10B981]">
                  {srsMap[active.id].reps}× reviewed
                </span>
              )}
            </div>
          </button>

          {active.hint && !flipped && (
            <div>
              <button
                type="button"
                onClick={() => setShowHint((h) => !h)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] dark:text-[#FBBF24] cursor-pointer"
              >
                <Lightbulb size={12} />
                <span>{showHint ? 'Hide Hint' : 'Show Hint'}</span>
              </button>
              {showHint && (
                <p className="mt-1.5 rounded-xl border border-[#F59E0B]/30 bg-[#FEF3C7]/40 dark:bg-[#F59E0B]/10 p-2.5 text-[11px] text-[#92400E] dark:text-[#FCD34D]">
                  {active.hint}
                </p>
              )}
            </div>
          )}

          {/* Spaced-Repetition Rating Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([
              { id: 'again', label: 'Again', sub: 'Today (5m)', cls: 'border-[#EF4444]/40 text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#EF4444]/10' },
              { id: 'hard', label: 'Hard', sub: '1 day', cls: 'border-[#F59E0B]/40 text-[#B45309] dark:text-[#FBBF24] hover:bg-[#F59E0B]/10' },
              { id: 'good', label: 'Good', sub: '3+ days', cls: 'border-[#059669]/50 text-[#059669] dark:text-[#34D399] hover:bg-[#10B981]/10' },
              { id: 'easy', label: 'Easy', sub: '7+ days', cls: 'border-[#059669] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E] font-bold hover:opacity-95' },
            ] as const).map((btn, i) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => rateCard(active.id, btn.id)}
                className={`min-h-[44px] rounded-xl border px-3 py-1.5 text-center transition-colors cursor-pointer ${btn.cls}`}
              >
                <div className="text-xs font-semibold leading-tight">
                  {!compact && <span className="font-mono text-[10px] opacity-70 mr-1">{i + 1}</span>}
                  {btn.label}
                </div>
                <div className="font-mono text-[10px] opacity-80">{btn.sub}</div>
              </button>
            ))}
          </div>

          {/* Nav Controls */}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setShowHint(false);
                setIdx((i) => (i - 1 + visibleCards.length) % visibleCards.length);
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer hover:border-[#059669]/50"
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setShowHint(false);
                setIdx((i) => (i + 1) % visibleCards.length);
              }}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer hover:border-[#059669]/50"
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FlashcardDeck;
