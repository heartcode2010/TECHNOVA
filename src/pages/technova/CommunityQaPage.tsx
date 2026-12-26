import React, { useEffect, useState } from 'react';
import {
  MessageCircleQuestion,
  ThumbsUp,
  CheckCircle2,
  Plus,
  Search,
  Bookmark,
  ArrowLeft,
  Send,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { saveOfflinePack } from '../../utils/platformState';

const CATEGORIES = ['All', 'Exams & Study', 'Coding & TechLabs', 'Cybersecurity', 'Business & Freelance', 'Tech Repair'];

interface QaQuestion {
  id: string;
  authorUserId?: string | null;
  authorName: string;
  category: string;
  title: string;
  body: string;
  tags: string[];
  upvotes: number;
  acceptedAnswerId: string | null;
  answerCount?: number;
  createdAt: string;
}

interface QaAnswer {
  id: string;
  questionId: string;
  authorName: string;
  body: string;
  upvotes: number;
  isAccepted: boolean;
  createdAt: string;
}

export const CommunityQaPage: React.FC = () => {
  const { user } = useAuthStore();
  const [questions, setQuestions] = useState<QaQuestion[]>([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<QaQuestion | null>(null);
  const [answers, setAnswers] = useState<QaAnswer[]>([]);
  const [showAsk, setShowAsk] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState('Exams & Study');
  const [newBody, setNewBody] = useState('');
  const [newTags, setNewTags] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadList = () => {
    api
      .get('/eco/community/qa', { params: { category, q: search } })
      .then((r) => setQuestions(r.data.questions || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadList();
  }, [category]);

  const openThread = async (q: QaQuestion) => {
    setErr('');
    setMsg('');
    try {
      const r = await api.get(`/eco/community/qa/${q.id}`);
      setSelected(r.data.question);
      setAnswers(r.data.answers || []);
    } catch {
      setErr('Unable to load discussion.');
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    try {
      const r = await api.post('/eco/community/qa', {
        title: newTitle,
        category: newCat,
        body: newBody,
        tags: newTags,
      });
      setNewTitle('');
      setNewBody('');
      setNewTags('');
      setShowAsk(false);
      setQuestions((prev) => [r.data.question, ...prev]);
      openThread(r.data.question);
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Unable to post question.');
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setErr('');
    try {
      const r = await api.post(`/eco/community/qa/${selected.id}/answers`, { body: replyBody });
      setAnswers((prev) => [...prev, r.data.answer]);
      setReplyBody('');
      setMsg('Answer posted.');
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Unable to post answer.');
    }
  };

  const handleVote = async (targetType: 'question' | 'answer', targetId: string) => {
    try {
      const r = await api.post('/eco/community/qa/vote', { targetType, targetId });
      if (r.data.alreadyVoted) return;
      if (targetType === 'question') {
        setQuestions((prev) => prev.map((q) => (q.id === targetId ? { ...q, upvotes: r.data.upvotes } : q)));
        if (selected?.id === targetId) setSelected({ ...selected, upvotes: r.data.upvotes });
      } else {
        setAnswers((prev) => prev.map((a) => (a.id === targetId ? { ...a, upvotes: r.data.upvotes } : a)));
      }
    } catch {
      // ignore
    }
  };

  const handleAccept = async (ansId: string) => {
    if (!selected) return;
    try {
      await api.post(`/eco/community/qa/${selected.id}/accept/${ansId}`);
      setSelected({ ...selected, acceptedAnswerId: ansId });
      setAnswers((prev) => prev.map((a) => ({ ...a, isAccepted: a.id === ansId })));
      setMsg('Marked as accepted fix.');
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Only the question author can accept an answer.');
    }
  };

  const saveFixOffline = (q: QaQuestion, accepted?: QaAnswer) => {
    try {
      saveOfflinePack({
        id: `qa-${q.id}`,
        title: `Fix: ${q.title.slice(0, 60)}`,
        category: 'guides',
        payload: { question: q, acceptedAnswer: accepted || null },
      });
      setMsg('Saved this fix to your Offline Packs (Settings).');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save offline.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7] dark:bg-[#080B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 space-y-6 pb-24 md:pb-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              <MessageCircleQuestion size={15} />
              Community Fixes &amp; Q&amp;A
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">Ask, Solve &amp; Save Fixes Offline</h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
              Practical answers for WAEC/JAMB, coding bugs, cyber safety, and freelancing — save accepted fixes for offline reading.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelected(null);
              setShowAsk((v) => !v);
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
          >
            <Plus size={15} />
            <span>Ask Question</span>
          </button>
        </div>

        {err && <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C]">{err}</div>}
        {msg && <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3 text-xs text-[#059669]">{msg}</div>}

        {showAsk && (
          <form onSubmit={handleAsk} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-sm">
            <h2 className="font-heading text-sm font-bold">Post a New Question</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required placeholder="Clear, searchable question title..." className="sm:col-span-2 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <textarea rows={3} value={newBody} onChange={(e) => setNewBody(e.target.value)} required placeholder="Describe what you tried and where you got stuck (never share passwords or keys)..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input value={newTags} onChange={(e) => setNewTags(e.target.value)} placeholder="Tags (comma-separated: react, physics)" className="min-h-[40px] flex-1 min-w-[200px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <button type="submit" className="min-h-[40px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                Publish
              </button>
            </div>
          </form>
        )}

        {selected ? (
          <div className="space-y-5">
            <button type="button" onClick={() => setSelected(null)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#059669] cursor-pointer">
              <ArrowLeft size={14} /> Back to all questions
            </button>

            <article className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 max-w-3xl">
                  <div className="text-[11px] font-medium text-[#059669] dark:text-[#10B981]">
                    {selected.category} · Asked by {selected.authorName}
                  </div>
                  <h2 className="font-heading text-xl font-bold">{selected.title}</h2>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => handleVote('question', selected.id)} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer">
                    <ThumbsUp size={13} /> {selected.upvotes}
                  </button>
                  <button
                    type="button"
                    onClick={() => saveFixOffline(selected, answers.find((a) => a.isAccepted) || answers[0])}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer"
                  >
                    <Bookmark size={13} /> Save Offline
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] whitespace-pre-line leading-relaxed">{selected.body}</p>
            </article>

            <div className="space-y-3">
              <h3 className="font-heading text-sm font-bold">{answers.length} Answer(s)</h3>
              {answers.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-2xl border p-5 space-y-3 shadow-sm ${
                    a.isAccepted
                      ? 'border-[#059669]/40 bg-[#ECFDF5]/45 dark:bg-[#10B981]/8'
                      : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold">
                      {a.isAccepted && <CheckCircle2 size={15} className="text-[#059669] dark:text-[#10B981]" />}
                      <span>{a.authorName}</span>
                      {a.isAccepted && <span className="font-mono text-[10px] text-[#059669] dark:text-[#34D399]">ACCEPTED FIX</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => handleVote('answer', a.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 py-1 text-[11px] font-semibold cursor-pointer">
                        <ThumbsUp size={12} /> {a.upvotes}
                      </button>
                      {user && (user.id === selected.authorUserId || user.role === 'admin') && !a.isAccepted && (
                        <button type="button" onClick={() => handleAccept(a.id)} className="text-[11px] font-semibold text-[#059669] hover:underline cursor-pointer">
                          Accept Fix
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-[#334155] dark:text-[#E2E8F0] whitespace-pre-line leading-relaxed">{a.body}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleReply} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-sm">
              <div className="font-heading text-sm font-bold">Share a Helpful Solution</div>
              <textarea rows={3} value={replyBody} onChange={(e) => setReplyBody(e.target.value)} required placeholder="Write a clear, step-by-step fix or explanation..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
              <button type="submit" className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                <Send size={13} /> Post Answer
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  loadList();
                }}
                className="flex-1 flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5"
              >
                <Search size={15} className="text-[#94A3B8]" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search errors, exam topics, or tags..." className="flex-1 min-h-[42px] bg-transparent text-xs outline-none" />
              </form>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    category === c
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'bg-[#FFFFFF] dark:bg-[#11151B] border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden shadow-sm">
              {questions.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">No matching questions yet. Start the conversation above!</div>
              ) : (
                questions.map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => openThread(q)}
                    className="w-full text-left p-5 flex items-start justify-between gap-4 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        <span className="font-semibold text-[#059669] dark:text-[#10B981]">{q.category}</span>
                        <span>· {q.authorName}</span>
                        {q.acceptedAnswerId && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[#059669] dark:text-[#34D399]">
                            · <CheckCircle2 size={11} /> Solved
                          </span>
                        )}
                      </div>
                      <h2 className="font-heading text-sm sm:text-base font-bold leading-snug">{q.title}</h2>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] line-clamp-1">{q.body}</p>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[11px] text-[#64748B] tabular-nums space-y-0.5">
                      <div className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">▲ {q.upvotes}</div>
                      <div>{q.answerCount ?? 0} ans</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CommunityQaPage;
