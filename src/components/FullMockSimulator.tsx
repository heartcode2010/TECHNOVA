import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  GraduationCap,
  Printer,
  RotateCcw,
} from 'lucide-react';
import api from '../services/api';
import { logStudyXp } from '../utils/studyProgress';

interface MockQuestion {
  id: string;
  board: string;
  subject: string;
  topic: string;
  yearTag?: string;
  question: string;
  options: string[];
}

interface MockResult {
  score: number;
  total: number;
  percentage: number;
  bySubject: Record<string, { correct: number; total: number }>;
  byTopic?: Record<string, { subject: string; correct: number; total: number }>;
  review: Array<{
    id: string;
    subject: string;
    topic: string;
    question?: string;
    options?: string[];
    picked?: number;
    correctIndex?: number;
    isCorrect: boolean;
    explanation: string;
  }>;
}

interface FullMockSimulatorProps {
  availableSubjects: string[];
  defaultBoard?: 'JAMB' | 'WAEC';
  candidateName?: string;
  onAttemptGraded?: () => void;
}

export const FullMockSimulator: React.FC<FullMockSimulatorProps> = ({
  availableSubjects,
  defaultBoard = 'JAMB',
  candidateName = 'Candidate',
  onAttemptGraded,
}) => {
  const [board, setBoard] = useState<'JAMB' | 'WAEC'>(defaultBoard);
  const [pickedSubjects, setPickedSubjects] = useState<string[]>([
    'Use of English',
    'Mathematics',
    'Physics',
    'Chemistry',
  ]);
  const [perSubject, setPerSubject] = useState<number>(8);
  const [durationMin, setDurationMin] = useState<number>(30);

  const [sessionId, setSessionId] = useState<string>('');
  const [questions, setQuestions] = useState<MockQuestion[]>([]);
  const [activeSubject, setActiveSubject] = useState<string>('');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [remainingSec, setRemainingSec] = useState(0);
  const [started, setStarted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<MockResult | null>(null);
  const [err, setErr] = useState('');

  const elapsedRef = useRef(0);

  const toggleSub = (sub: string) => {
    setPickedSubjects((prev) => {
      if (prev.includes(sub)) {
        return prev.length > 1 ? prev.filter((s) => s !== sub) : prev;
      }
      if (prev.length >= 4) return [...prev.slice(1), sub];
      return [...prev, sub];
    });
  };

  const submitMock = useCallback(async () => {
    if (submitting || result || !questions.length) return;
    setSubmitting(true);
    setErr('');
    try {
      const res = await api.post('/eco/eduverse/cbt/grade', {
        examBoard: board,
        questionIds: questions.map((q) => q.id),
        subjects: pickedSubjects,
        answers,
        durationSec: Math.max(10, elapsedRef.current),
        participantName: candidateName,
      });
      setResult(res.data);
      setStarted(false);
      const earnedXp = Math.max(15, Number(res.data.score || 0) * 5 + 15);
      logStudyXp(earnedXp, `${board} Mock (${res.data.percentage}%)`, 'Mock Simulator');
      onAttemptGraded?.();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to submit mock exam.');
    } finally {
      setSubmitting(false);
    }
  }, [submitting, result, questions, board, pickedSubjects, answers, candidateName, onAttemptGraded]);

  // Countdown timer with auto-submit on zero
  useEffect(() => {
    if (!started || result) return;
    const t = window.setInterval(() => {
      elapsedRef.current += 1;
      setRemainingSec((s) => {
        if (s <= 1) {
          window.clearInterval(t);
          void submitMock();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [started, result, submitMock]);

  const startMock = async () => {
    setErr('');
    try {
      const res = await api.post('/eco/eduverse/mock', {
        board,
        subjects: pickedSubjects,
        perSubject,
        durationMin,
      });
      const qs: MockQuestion[] = res.data.questions || [];
      setSessionId(res.data.mockId || `MOCK-${Date.now()}`);
      setQuestions(qs);
      setActiveSubject(res.data.subjects?.[0] || qs[0]?.subject || '');
      setCurrentIdx(0);
      setAnswers({});
      setFlagged({});
      setResult(null);
      elapsedRef.current = 0;
      setRemainingSec(Number(res.data.durationMin || durationMin) * 60);
      setStarted(true);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to initialize mock simulator.');
    }
  };

  const subjectList = useMemo(
    () => Array.from(new Set(questions.map((q) => q.subject))),
    [questions]
  );

  const activeQ = questions[currentIdx];
  const answeredCount = questions.filter((q) => typeof answers[q.id] === 'number').length;

  // Keep active subject tab synced when stepping across questions
  useEffect(() => {
    if (activeQ && activeQ.subject !== activeSubject) {
      setActiveSubject(activeQ.subject);
    }
  }, [activeQ, activeSubject]);

  // Keyboard shortcuts: A-D select option, N/ArrowRight next, P/ArrowLeft prev, F flag
  useEffect(() => {
    if (!started || result || !activeQ) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (['a', 'b', 'c', 'd'].includes(key)) {
        const oi = key.charCodeAt(0) - 97;
        if (oi < activeQ.options.length) {
          setAnswers((prev) => ({ ...prev, [activeQ.id]: oi }));
        }
      } else if (key === 'n' || e.key === 'ArrowRight') {
        setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
      } else if (key === 'p' || e.key === 'ArrowLeft') {
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (key === 'f') {
        setFlagged((prev) => ({ ...prev, [activeQ.id]: !prev[activeQ.id] }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, result, activeQ, questions.length]);

  const estimatedUtme = result ? Math.round((result.percentage / 100) * 400) : 0;

  if (!started && !result) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
              Full-Length Exam Hall Mode
            </div>
            <h2 className="font-heading text-xl font-bold flex items-center gap-2 mt-0.5">
              <GraduationCap size={20} className="text-[#059669] dark:text-[#10B981]" />
              <span>JAMB / WAEC Mock Simulator</span>
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1 max-w-2xl">
              Single-question CBT exam hall with 4-subject paper tabs, keyboard shortcuts (<span className="font-mono">A–D</span> pick, <span className="font-mono">N/P</span> navigate, <span className="font-mono">F</span> flag), auto-submit countdown timer, estimated UTME /400 score, and printable result slip.
            </p>
          </div>
          <div className="flex gap-1.5">
            {(['JAMB', 'WAEC'] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBoard(b)}
                className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold cursor-pointer ${
                  board === b
                    ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                    : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        </div>

        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{err}</span>
          </div>
        )}

        <div className="space-y-2">
          <div className="text-xs font-semibold">
            Select up to 4 Mock Subjects ({pickedSubjects.length}/4):{' '}
            <span className="font-normal text-[#059669] dark:text-[#10B981]">{pickedSubjects.join(' · ')}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-[160px] overflow-y-auto pr-1">
            {availableSubjects.map((sub) => {
              const sel = pickedSubjects.includes(sub);
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => toggleSub(sub)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                    sel
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#CBD5E1] hover:border-[#059669]/50'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">Questions per Subject</div>
            <div className="flex gap-1.5">
              {[5, 8, 12, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPerSubject(n)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                    perSubject === n
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border border-[#E2E8F0] dark:border-[#1E252E]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#64748B]">Countdown Duration</div>
            <div className="flex gap-1.5">
              {[15, 30, 60, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDurationMin(m)}
                  className={`flex-1 rounded-lg py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                    durationMin === m
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border border-[#E2E8F0] dark:border-[#1E252E]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={startMock}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-sm font-bold text-white dark:text-[#06150E] cursor-pointer hover:opacity-95"
        >
          <GraduationCap size={16} />
          <span>Enter Exam Hall &amp; Start Timer</span>
        </button>
      </div>
    );
  }

  if (result) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-5 print:border-0">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E252E] pb-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
              TECHNOVA Mock Result Slip · {sessionId}
            </div>
            <h2 className="font-heading text-2xl font-bold mt-1">
              {board === 'JAMB' ? `Est. UTME Score: ${estimatedUtme} / 400` : `WAEC Mock: ${result.percentage}%`}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
              Candidate: <strong>{candidateName}</strong> · Raw Score: {result.score}/{result.total} ({result.percentage}%)
            </p>
          </div>

          <div className="flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer hover:border-[#059669]/50"
            >
              <Printer size={14} />
              <span>Print Result Slip</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setStarted(false);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>New Mock Exam</span>
            </button>
          </div>
        </div>

        {/* Per-Subject Breakdown */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(result.bySubject).map(([sub, st]) => {
            const pct = Math.round((st.correct / Math.max(1, st.total)) * 100);
            const scaled100 = Math.round((st.correct / Math.max(1, st.total)) * 100);
            return (
              <div
                key={sub}
                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 space-y-1"
              >
                <div className="text-xs font-semibold truncate">{sub}</div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                  {scaled100}/100
                </div>
                <div className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                  {st.correct}/{st.total} correct ({pct}%)
                </div>
              </div>
            );
          })}
        </div>

        {/* Detailed Review */}
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] max-h-[440px] overflow-y-auto pr-1">
          {result.review.map((r, i) => (
            <div key={r.id} className="py-3 text-xs space-y-1">
              <div className={`font-semibold flex items-center gap-1.5 ${r.isCorrect ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'}`}>
                {r.isCorrect ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                <span>
                  Q{i + 1} · {r.subject} ({r.topic})
                </span>
              </div>
              {r.question && <div className="text-[#0F172A] dark:text-[#F8FAFC]">{r.question}</div>}
              {r.options && typeof r.correctIndex === 'number' && (
                <div className="text-[#475569] dark:text-[#94A3B8]">
                  Answer: <strong>{String.fromCharCode(65 + r.correctIndex)}. {r.options[r.correctIndex]}</strong>
                  {typeof r.picked === 'number' && r.picked >= 0 && !r.isCorrect && (
                    <span className="ml-2">· Your choice: {String.fromCharCode(65 + r.picked)}</span>
                  )}
                </div>
              )}
              <p className="text-[#64748B] dark:text-[#94A3B8]">{r.explanation}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const mm = Math.floor(remainingSec / 60);
  const ss = String(remainingSec % 60).padStart(2, '0');
  const urgent = remainingSec <= 120;

  return (
    <div className="space-y-4">
      {/* Exam Top Bar */}
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {subjectList.map((sub) => {
              const firstIdx = questions.findIndex((q) => q.subject === sub);
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => firstIdx >= 0 && setCurrentIdx(firstIdx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    activeSubject === sub
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>

          <div className={`inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums px-3 py-1 rounded-lg border ${
            urgent
              ? 'border-[#EF4444]/40 bg-[#FEF2F2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5]'
              : 'border-[#059669]/30 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 text-[#059669] dark:text-[#34D399]'
          }`}>
            <Clock size={14} />
            <span>{mm}:{ss}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8]">
          <span>Session {sessionId} · {answeredCount}/{questions.length} answered</span>
          <span>Shortcuts: A–D answer · N/→ next · P/← prev · F flag</span>
        </div>
      </div>

      {/* Single Focused Question Card */}
      {activeQ && (
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs font-semibold text-[#059669] dark:text-[#10B981]">
              Question {currentIdx + 1} of {questions.length} · {activeQ.subject} · {activeQ.topic}
            </span>
            <button
              type="button"
              onClick={() => setFlagged((p) => ({ ...p, [activeQ.id]: !p[activeQ.id] }))}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border cursor-pointer ${
                flagged[activeQ.id]
                  ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]'
                  : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
              }`}
            >
              <Flag size={12} />
              <span>{flagged[activeQ.id] ? 'Flagged' : 'Flag (F)'}</span>
            </button>
          </div>

          <div className="text-base font-medium leading-relaxed">{activeQ.question}</div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {activeQ.options.map((opt, oi) => {
              const selected = answers[activeQ.id] === oi;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setAnswers((p) => ({ ...p, [activeQ.id]: oi }))}
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-xs sm:text-sm cursor-pointer transition-colors ${
                    selected
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/15 font-semibold'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] hover:border-[#059669]/50'
                  }`}
                >
                  <span className={`h-6 w-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                    selected
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border border-[#CBD5E1] dark:border-[#242D38] text-[#64748B]'
                  }`}>
                    {String.fromCharCode(65 + oi)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={currentIdx === questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={submitMock}
              disabled={submitting}
              className="inline-flex min-h-[40px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-bold text-white dark:text-[#06150E] cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Grading...' : `Submit Exam (${answeredCount}/${questions.length})`}
            </button>
          </div>
        </div>
      )}

      {/* Question Palette */}
      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-2">
        <div className="text-[10px] font-mono uppercase tracking-wider text-[#64748B]">Question Palette</div>
        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const isCurr = idx === currentIdx;
            const isFlag = Boolean(flagged[q.id]);
            const done = typeof answers[q.id] === 'number';
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`h-8 w-8 rounded-md font-mono text-[11px] font-semibold border cursor-pointer ${
                  isCurr
                    ? 'ring-2 ring-[#059669] dark:ring-[#10B981] border-[#059669]'
                    : ''
                } ${
                  isFlag
                    ? 'border-[#F59E0B] bg-[#F59E0B]/20 text-[#B45309] dark:text-[#FBBF24]'
                    : done
                    ? 'border-[#059669] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                    : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default FullMockSimulator;
