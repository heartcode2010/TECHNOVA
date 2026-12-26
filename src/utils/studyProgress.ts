// Site-wide Daily Study Streak, XP Goal & SM-2 Spaced-Repetition Scheduler
// Persists locally with zero external API keys and broadcasts live updates via DOM event.

export interface DailyProgressState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null; // YYYY-MM-DD local date
  dailyGoalXp: number;
  todayDate: string;
  todayXp: number;
  totalXp: number;
  recentLog: Array<{ ts: string; label: string; xp: number; module: string }>;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsCardState {
  reps: number;
  intervalDays: number;
  ease: number;
  dueAt: number; // epoch ms
  lapses: number;
  lastRatedAt: number;
}

const PROGRESS_KEY = 'technova_daily_progress_v1';
const SRS_PREFIX = 'tn_srs_';
export const PROGRESS_EVENT = 'technova:progress-updated';

function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(`${dateA}T00:00:00`).getTime();
  const b = new Date(`${dateB}T00:00:00`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function emitProgressUpdate() {
  try {
    window.dispatchEvent(new CustomEvent(PROGRESS_EVENT));
  } catch {
    // ignore SSR/missing window
  }
}

export function loadDailyProgress(): DailyProgressState {
  const today = localDateKey();
  const fallback: DailyProgressState = {
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    dailyGoalXp: 60,
    todayDate: today,
    todayXp: 0,
    totalXp: 0,
    recentLog: [],
  };

  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DailyProgressState>;
    const last = parsed.lastActiveDate || null;
    const diff = last ? daysBetween(last, today) : 0;
    const streakBroken = last !== null && diff > 1;
    return {
      currentStreak: streakBroken ? 0 : Number(parsed.currentStreak || 0),
      longestStreak: Number(parsed.longestStreak || 0),
      lastActiveDate: last,
      dailyGoalXp: Math.max(20, Number(parsed.dailyGoalXp || 60)),
      todayDate: today,
      todayXp: parsed.todayDate === today ? Number(parsed.todayXp || 0) : 0,
      totalXp: Number(parsed.totalXp || 0),
      recentLog: Array.isArray(parsed.recentLog) ? parsed.recentLog.slice(0, 12) : [],
    };
  } catch {
    return fallback;
  }
}

function saveDailyProgress(state: DailyProgressState) {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(state));
  } catch {
    // quota fallback
  }
  emitProgressUpdate();
}

export function setDailyGoalXp(goal: number): DailyProgressState {
  const state = loadDailyProgress();
  state.dailyGoalXp = Math.max(20, Math.min(500, Math.round(goal)));
  saveDailyProgress(state);
  return state;
}

export function logStudyXp(xp: number, label: string, module = 'EduVerse'): DailyProgressState {
  const state = loadDailyProgress();
  const today = localDateKey();
  const earned = Math.max(1, Math.round(xp));

  if (state.lastActiveDate === today) {
    // already active today; streak holds
  } else if (state.lastActiveDate && daysBetween(state.lastActiveDate, today) === 1) {
    state.currentStreak += 1;
  } else {
    state.currentStreak = 1;
  }

  state.lastActiveDate = today;
  state.todayDate = today;
  state.todayXp += earned;
  state.totalXp += earned;
  state.longestStreak = Math.max(state.longestStreak, state.currentStreak);
  state.recentLog = [
    { ts: new Date().toISOString(), label, xp: earned, module },
    ...state.recentLog,
  ].slice(0, 12);

  saveDailyProgress(state);
  return state;
}

// ================= SM-2 SPACED REPETITION =================

export function loadSrsDeck(deckId: string): Record<string, SrsCardState> {
  try {
    const raw = window.localStorage.getItem(`${SRS_PREFIX}${deckId}`);
    return raw ? (JSON.parse(raw) as Record<string, SrsCardState>) : {};
  } catch {
    return {};
  }
}

export function saveSrsDeck(deckId: string, deck: Record<string, SrsCardState>) {
  try {
    window.localStorage.setItem(`${SRS_PREFIX}${deckId}`, JSON.stringify(deck));
  } catch {
    // quota fallback
  }
  emitProgressUpdate();
}

export function computeNextSrsState(prev: SrsCardState | undefined, rating: SrsRating): SrsCardState {
  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const baseEase = prev?.ease ?? 2.5;
  const baseReps = prev?.reps ?? 0;
  const baseLapses = prev?.lapses ?? 0;

  if (rating === 'again') {
    return {
      reps: 0,
      intervalDays: 0,
      ease: Math.max(1.3, Number((baseEase - 0.2).toFixed(2))),
      dueAt: now + 5 * 60 * 1000, // due again in 5 min (today)
      lapses: baseLapses + 1,
      lastRatedAt: now,
    };
  }

  if (rating === 'hard') {
    const interval = baseReps <= 0 ? 1 : Math.max(1, Math.round((prev?.intervalDays || 1) * 1.2));
    return {
      reps: baseReps + 1,
      intervalDays: interval,
      ease: Math.max(1.3, Number((baseEase - 0.12).toFixed(2))),
      dueAt: now + interval * DAY,
      lapses: baseLapses,
      lastRatedAt: now,
    };
  }

  if (rating === 'good') {
    const interval =
      baseReps <= 0 ? 3 : baseReps === 1 ? 6 : Math.max(7, Math.round((prev?.intervalDays || 3) * baseEase));
    return {
      reps: baseReps + 1,
      intervalDays: interval,
      ease: Number(baseEase.toFixed(2)),
      dueAt: now + interval * DAY,
      lapses: baseLapses,
      lastRatedAt: now,
    };
  }

  // easy
  const interval =
    baseReps <= 0 ? 7 : Math.max(10, Math.round((prev?.intervalDays || 4) * (baseEase + 0.3)));
  return {
    reps: baseReps + 1,
    intervalDays: interval,
    ease: Math.min(3.0, Number((baseEase + 0.15).toFixed(2))),
    dueAt: now + interval * DAY,
    lapses: baseLapses,
    lastRatedAt: now,
  };
}

export function isCardDue(state: SrsCardState | undefined): boolean {
  if (!state) return true; // unseen card is due now
  return state.dueAt <= Date.now();
}

export function formatDueLabel(state: SrsCardState | undefined): string {
  if (!state) return 'New · Due now';
  const diffMs = state.dueAt - Date.now();
  if (diffMs <= 0) return 'Due today';
  const hours = Math.round(diffMs / (1000 * 60 * 60));
  if (hours < 24) return hours <= 1 ? 'Due <1h' : `Due in ${hours}h`;
  const days = Math.round(hours / 24);
  return `In ${days}d`;
}

export function countAllDueCardsAcrossDecks(): { dueCount: number; trackedCards: number; deckCount: number } {
  let dueCount = 0;
  let trackedCards = 0;
  let deckCount = 0;
  const now = Date.now();
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (!k || !k.startsWith(SRS_PREFIX)) continue;
      deckCount += 1;
      const deck = JSON.parse(window.localStorage.getItem(k) || '{}') as Record<string, SrsCardState>;
      for (const card of Object.values(deck)) {
        trackedCards += 1;
        if (card.dueAt <= now) dueCount += 1;
      }
    }
  } catch {
    // ignore storage errors
  }
  return { dueCount, trackedCards, deckCount };
}
