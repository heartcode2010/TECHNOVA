import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, Layers, Target, Trophy } from 'lucide-react';
import {
  PROGRESS_EVENT,
  countAllDueCardsAcrossDecks,
  loadDailyProgress,
  setDailyGoalXp,
  type DailyProgressState,
} from '../utils/studyProgress';

interface StudyStreakBannerProps {
  compact?: boolean;
  showQuickLinks?: boolean;
}

const GOAL_OPTIONS = [30, 60, 120, 200];

export const StudyStreakBanner: React.FC<StudyStreakBannerProps> = ({
  compact = false,
  showQuickLinks = false,
}) => {
  const [progress, setProgress] = useState<DailyProgressState>(() => loadDailyProgress());
  const [srsSummary, setSrsSummary] = useState(() => countAllDueCardsAcrossDecks());
  const [editingGoal, setEditingGoal] = useState(false);

  useEffect(() => {
    const sync = () => {
      setProgress(loadDailyProgress());
      setSrsSummary(countAllDueCardsAcrossDecks());
    };
    window.addEventListener(PROGRESS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PROGRESS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const pct = Math.min(100, Math.round((progress.todayXp / Math.max(1, progress.dailyGoalXp)) * 100));
  const goalMet = progress.todayXp >= progress.dailyGoalXp;

  return (
    <div
      className={`rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] ${
        compact ? 'p-4' : 'p-5'
      } space-y-3`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#FEF3C7] dark:bg-[#F59E0B]/15 text-[#D97706] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
              <Flame size={18} />
            </div>
            <div>
              <div className="font-mono text-sm font-bold tabular-nums leading-tight">
                {progress.currentStreak} day{progress.currentStreak === 1 ? '' : 's'}
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Streak · Best {progress.longestStreak}d
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-[#E2E8F0] dark:bg-[#1E252E] hidden sm:block" />

          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981] flex items-center justify-center shrink-0">
              <Target size={17} />
            </div>
            <div>
              <div className="font-mono text-sm font-bold tabular-nums leading-tight">
                {progress.todayXp} / {progress.dailyGoalXp} XP
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                {goalMet ? 'Daily goal hit ✓' : `${Math.max(0, progress.dailyGoalXp - progress.todayXp)} XP to goal`}
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-[#E2E8F0] dark:bg-[#1E252E] hidden sm:block" />

          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#F1F5F9] dark:bg-[#1E252E] text-[#475569] dark:text-[#CBD5E1] flex items-center justify-center shrink-0">
              <Layers size={16} />
            </div>
            <div>
              <div className="font-mono text-sm font-bold tabular-nums leading-tight">
                {srsSummary.dueCount} due
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                {srsSummary.trackedCards > 0 ? `${srsSummary.deckCount} deck(s)` : 'Spaced repetition'}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editingGoal ? (
            <button
              type="button"
              onClick={() => setEditingGoal(true)}
              className="rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 py-1.5 text-[11px] font-semibold hover:border-[#059669]/50 cursor-pointer"
            >
              Goal: {progress.dailyGoalXp} XP
            </button>
          ) : (
            <div className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-1">
              {GOAL_OPTIONS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setDailyGoalXp(g);
                    setEditingGoal(false);
                  }}
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold cursor-pointer ${
                    progress.dailyGoalXp === g
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'text-[#64748B] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {showQuickLinks && (
            <Link
              to="/eduverse?tab=rooms"
              className="inline-flex items-center gap-1 rounded-lg bg-[#059669] dark:bg-[#10B981] px-3 py-1.5 text-[11px] font-semibold text-white dark:text-[#06150E]"
            >
              <Trophy size={12} />
              <span>Study Rooms</span>
            </Link>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E252E]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            goalMet ? 'bg-[#10B981]' : 'bg-[#059669] dark:bg-[#10B981]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export default StudyStreakBanner;
