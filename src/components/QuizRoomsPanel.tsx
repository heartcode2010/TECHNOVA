import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Play,
  Radio,
  Trophy,
  Users,
} from 'lucide-react';
import api from '../services/api';
import { logStudyXp } from '../utils/studyProgress';

interface RoomPlayer {
  rank: number;
  id: string;
  name: string;
  correctCount: number;
  answeredCount: number;
  score: number;
  finished: boolean;
  accuracy: number;
}

interface RoomQuestion {
  id: string;
  subject: string;
  topic: string;
  question: string;
  options: string[];
}

interface RoomSnapshot {
  id: string;
  code: string;
  title: string;
  hostName: string;
  examBoard: string;
  subjects: string[];
  durationSec: number;
  status: 'lobby' | 'active' | 'finished';
  totalQuestions: number;
  players: RoomPlayer[];
  questions?: RoomQuestion[];
  revealSolutions?: Array<{
    id: string;
    subject: string;
    topic: string;
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

interface OpenRoomSummary {
  code: string;
  title: string;
  hostName: string;
  examBoard: string;
  subjects: string[];
  status: string;
  playerCount: number;
}

interface QuizRoomsPanelProps {
  availableSubjects: string[];
  defaultName?: string;
  initialRoomCode?: string;
}

export const QuizRoomsPanel: React.FC<QuizRoomsPanelProps> = ({
  availableSubjects,
  defaultName = '',
  initialRoomCode = '',
}) => {
  const [displayName, setDisplayName] = useState(defaultName || '');
  const [roomTitle, setRoomTitle] = useState('');
  const [board, setBoard] = useState<'ALL' | 'JAMB' | 'WAEC'>('ALL');
  const [pickedSubjects, setPickedSubjects] = useState<string[]>(['Use of English', 'Mathematics']);
  const [questionCount, setQuestionCount] = useState(8);
  const [joinCodeInput, setJoinCodeInput] = useState(initialRoomCode.toUpperCase());

  const [openRooms, setOpenRooms] = useState<OpenRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [playerToken, setPlayerToken] = useState<string>('');
  const [isHost, setIsHost] = useState(false);

  const [qIdx, setQIdx] = useState(0);
  const [localFeedback, setLocalFeedback] = useState<{
    questionId: string;
    picked: number;
    isCorrect: boolean;
    correctIndex: number;
    explanation: string;
  } | null>(null);
  const [answeredLocal, setAnsweredLocal] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);

  const fetchOpenRooms = () => {
    api
      .get('/eco/eduverse/rooms')
      .then((r) => setOpenRooms(r.data?.rooms || []))
      .catch(() => {});
  };

  useEffect(() => {
    fetchOpenRooms();
  }, []);

  // Subscribe to real-time SSE updates for active room
  useEffect(() => {
    if (!activeRoom?.code) return;
    const url = `/api/eco/eduverse/rooms/${encodeURIComponent(activeRoom.code)}/stream`;
    const es = new EventSource(url);

    es.onopen = () => setLiveConnected(true);
    es.addEventListener('room_update', (event) => {
      try {
        const snapshot = JSON.parse((event as MessageEvent).data) as RoomSnapshot;
        setActiveRoom(snapshot);
        setLiveConnected(true);
      } catch {
        // ignore parse glitch
      }
    });
    es.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [activeRoom?.code]);

  const toggleSub = (sub: string) => {
    setPickedSubjects((prev) =>
      prev.includes(sub)
        ? prev.length > 1
          ? prev.filter((s) => s !== sub)
          : prev
        : prev.length < 4
        ? [...prev, sub]
        : prev
    );
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const hostName = displayName.trim() || 'Study Host';
      const res = await api.post('/eco/eduverse/rooms', {
        hostName,
        title: roomTitle.trim() || `${hostName}'s Quiz Battle`,
        examBoard: board,
        subjects: pickedSubjects,
        questionCount,
        durationSec: questionCount * 45,
      });
      setPlayerToken(res.data.playerToken);
      setIsHost(true);
      setActiveRoom(res.data.room);
      setQIdx(0);
      setAnsweredLocal({});
      setLocalFeedback(null);
      fetchOpenRooms();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to create study room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (codeOverride?: string) => {
    const code = (codeOverride || joinCodeInput).trim().toUpperCase();
    if (!code) return setErr('Enter a 6-character room code.');
    if (!displayName.trim()) return setErr('Enter your display name first.');
    setErr('');
    setBusy(true);
    try {
      const savedToken = window.localStorage.getItem(`tn_room_tok_${code}`) || '';
      const res = await api.post(`/eco/eduverse/rooms/${encodeURIComponent(code)}/join`, {
        playerName: displayName.trim(),
        playerToken: savedToken || undefined,
      });
      const tok = res.data.playerToken;
      window.localStorage.setItem(`tn_room_tok_${code}`, tok);
      setPlayerToken(tok);
      setIsHost(Boolean(res.data.isHost));
      setActiveRoom(res.data.room);
      setQIdx(0);
      setAnsweredLocal({});
      setLocalFeedback(null);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartRoom = async () => {
    if (!activeRoom) return;
    setErr('');
    try {
      const res = await api.post(`/eco/eduverse/rooms/${encodeURIComponent(activeRoom.code)}/start`);
      setActiveRoom(res.data.room);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Could not start match.');
    }
  };

  const handleAnswer = async (questionId: string, choiceIndex: number) => {
    if (!activeRoom || !playerToken || answeredLocal[questionId]) return;
    setErr('');
    try {
      const isLast = activeRoom.questions ? qIdx >= activeRoom.questions.length - 1 : false;
      const res = await api.post(`/eco/eduverse/rooms/${encodeURIComponent(activeRoom.code)}/answer`, {
        playerToken,
        questionId,
        choiceIndex,
        finish: isLast,
      });
      setAnsweredLocal((p) => ({ ...p, [questionId]: true }));
      if (res.data.feedback) {
        setLocalFeedback({
          questionId,
          picked: choiceIndex,
          ...res.data.feedback,
        });
        logStudyXp(res.data.feedback.isCorrect ? 12 : 4, `Study Room ${activeRoom.code}`, 'Quiz Rooms');
      }
      if (res.data.room) setActiveRoom(res.data.room);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Failed to record answer.');
    }
  };

  const copyInvite = () => {
    if (!activeRoom) return;
    const shareUrl = `${window.location.origin}/eduverse?tab=rooms&room=${activeRoom.code}`;
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (activeRoom) {
    const qs = activeRoom.questions || [];
    const currentQ = qs[qIdx];

    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
                <Radio size={12} className={liveConnected ? 'animate-pulse' : 'opacity-40'} />
                <span>{liveConnected ? 'Live Synced Room' : 'Reconnecting...'} · {activeRoom.status}</span>
              </div>
              <h2 className="font-heading text-xl font-bold mt-0.5">{activeRoom.title}</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {activeRoom.subjects.join(' · ')} · {activeRoom.totalQuestions} questions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl border border-[#059669]/40 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 px-3.5 py-2 font-mono text-sm font-bold tracking-[0.2em] text-[#059669] dark:text-[#34D399]">
                {activeRoom.code}
              </div>
              <button
                type="button"
                onClick={copyInvite}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer hover:border-[#059669]/50"
              >
                <Copy size={13} />
                <span>{copied ? 'Link Copied!' : 'Copy Invite'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveRoom(null);
                  fetchOpenRooms();
                }}
                className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer"
              >
                Leave
              </button>
            </div>
          </div>

          {/* Live Leaderboard */}
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
              <Trophy size={12} className="text-[#F59E0B]" />
              <span>Live Leaderboard ({activeRoom.players.length} joined)</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {activeRoom.players.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="truncate">
                    <span className="font-mono font-bold text-[#059669] dark:text-[#10B981] mr-1.5">#{p.rank}</span>
                    <span className="font-semibold">{p.name}</span>
                    <span className="text-[10px] text-[#64748B] ml-1.5">
                      {p.answeredCount}/{activeRoom.totalQuestions} {p.finished ? '· Done' : ''}
                    </span>
                  </div>
                  <div className="font-mono font-bold tabular-nums">{p.score} pts</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle size={14} />
            <span>{err}</span>
          </div>
        )}

        {/* Lobby State */}
        {activeRoom.status === 'lobby' && (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-center space-y-3">
            <Users size={28} className="mx-auto text-[#059669] dark:text-[#10B981]" />
            <div className="font-heading text-base font-bold">Waiting for classmates in Lobby</div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
              Share code <strong className="font-mono text-[#059669] dark:text-[#34D399]">{activeRoom.code}</strong> or click <em>Copy Invite</em> so friends join live before starting.
            </p>
            <button
              type="button"
              onClick={handleStartRoom}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-xs font-bold text-white dark:text-[#06150E] cursor-pointer"
            >
              <Play size={14} fill="currentColor" />
              <span>{isHost ? 'Start Live Battle Now' : 'Start Battle'}</span>
            </button>
          </div>
        )}

        {/* Active Battle State */}
        {activeRoom.status === 'active' && currentQ && (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-[#059669] dark:text-[#10B981]">
              <span>Question {qIdx + 1} / {qs.length} · {currentQ.subject}</span>
              <span>{currentQ.topic}</span>
            </div>
            <div className="text-base font-medium leading-relaxed">{currentQ.question}</div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {currentQ.options.map((opt, oi) => {
                const locked = Boolean(answeredLocal[currentQ.id]);
                const fb = localFeedback?.questionId === currentQ.id ? localFeedback : null;
                const isCorrectOpt = fb && fb.correctIndex === oi;
                const isWrongPick = fb && fb.picked === oi && !fb.isCorrect;

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={locked}
                    onClick={() => handleAnswer(currentQ.id, oi)}
                    className={`min-h-[46px] rounded-xl border px-4 py-2 text-left text-xs cursor-pointer transition-colors ${
                      isCorrectOpt
                        ? 'border-[#059669] bg-[#ECFDF5] dark:bg-[#10B981]/20 font-semibold text-[#059669] dark:text-[#34D399]'
                        : isWrongPick
                        ? 'border-[#EF4444] bg-[#FEF2F2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5]'
                        : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] hover:border-[#059669]/50'
                    }`}
                  >
                    <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + oi)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>

            {localFeedback?.questionId === currentQ.id && (
              <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 p-3.5 text-xs space-y-2">
                <div className={`font-bold flex items-center gap-1.5 ${localFeedback.isCorrect ? 'text-[#059669] dark:text-[#34D399]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'}`}>
                  {localFeedback.isCorrect ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                  <span>{localFeedback.isCorrect ? 'Correct! +100 pts' : `Correct option: ${String.fromCharCode(65 + localFeedback.correctIndex)}`}</span>
                </div>
                <p className="text-[#334155] dark:text-[#CBD5E1]">{localFeedback.explanation}</p>
                {qIdx < qs.length - 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQIdx((i) => i + 1);
                      setLocalFeedback(null);
                    }}
                    className="rounded-lg bg-[#059669] dark:bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    Next Question →
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Finished Summary */}
        {activeRoom.status === 'finished' && (
          <div className="rounded-2xl border border-[#059669]/40 bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
            <div className="font-heading text-lg font-bold flex items-center gap-2 text-[#059669] dark:text-[#34D399]">
              <Trophy size={18} />
              <span>Battle Complete! Winner: {activeRoom.players[0]?.name || '—'}</span>
            </div>
            {activeRoom.revealSolutions && (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] max-h-[340px] overflow-y-auto pr-1 text-xs">
                {activeRoom.revealSolutions.map((q, i) => (
                  <div key={q.id} className="py-2.5 space-y-1">
                    <div className="font-semibold">Q{i + 1} · {q.subject}: {q.question}</div>
                    <div className="text-[#059669] dark:text-[#34D399]">
                      Ans: {String.fromCharCode(65 + q.correctIndex)}. {q.options[q.correctIndex]}
                    </div>
                    <div className="text-[#64748B] dark:text-[#94A3B8]">{q.explanation}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Create Room */}
      <form
        onSubmit={handleCreateRoom}
        className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4"
      >
        <div>
          <h2 className="font-heading text-base font-bold">Host a Live Study Battle</h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Create a shareable 6-character room code synced in real time via server-authoritative scoring.
          </p>
        </div>

        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-2.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
            {err}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your display name"
            className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
          />
          <input
            value={roomTitle}
            onChange={(e) => setRoomTitle(e.target.value)}
            placeholder="Room title (optional)"
            className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(['ALL', 'JAMB', 'WAEC'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBoard(b)}
              className={`rounded-lg px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                board === b
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
              }`}
            >
              {b === 'ALL' ? 'Mixed Pool' : b}
            </button>
          ))}
          <select
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2.5 py-1 text-[11px] font-mono"
          >
            <option value={5}>5 Questions</option>
            <option value={8}>8 Questions</option>
            <option value={12}>12 Questions</option>
            <option value={16}>16 Questions</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold">Pick up to 4 Subjects ({pickedSubjects.join(', ')})</div>
          <div className="flex flex-wrap gap-1.5 max-h-[130px] overflow-y-auto pr-1">
            {availableSubjects.map((sub) => {
              const sel = pickedSubjects.includes(sub);
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => toggleSub(sub)}
                  className={`rounded-md border px-2 py-1 text-[10px] font-medium cursor-pointer ${
                    sel
                      ? 'border-[#059669] dark:border-[#10B981] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-bold text-white dark:text-[#06150E] cursor-pointer"
        >
          <Users size={15} />
          <span>{busy ? 'Creating...' : 'Create Shareable Room'}</span>
        </button>
      </form>

      {/* Join & Open Rooms */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
          <h2 className="font-heading text-base font-bold">Join by Room Code</h2>
          <div className="flex gap-2">
            <input
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="e.g. X7K9PA"
              maxLength={6}
              className="flex-1 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-sm tracking-widest uppercase"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => handleJoinRoom()}
              className="min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-bold text-white dark:text-[#06150E] cursor-pointer"
            >
              Join
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold">Recent Open Rooms ({openRooms.length})</h3>
            <button type="button" onClick={fetchOpenRooms} className="text-[11px] font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer">
              Refresh
            </button>
          </div>
          {openRooms.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              No active study battles yet. Host one on the left and share the code!
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] max-h-[220px] overflow-y-auto">
              {openRooms.map((r) => (
                <div key={r.code} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="truncate">
                    <div className="font-semibold truncate">{r.title}</div>
                    <div className="text-[10px] text-[#64748B] font-mono">
                      {r.code} · {r.playerCount} player(s) · {r.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJoinRoom(r.code)}
                    className="rounded-lg border border-[#059669]/40 px-3 py-1 text-[11px] font-semibold text-[#059669] dark:text-[#34D399] cursor-pointer shrink-0"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuizRoomsPanel;
