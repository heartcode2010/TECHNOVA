import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  Shield,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Sparkles,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type EduTab = 'cbt' | 'quizverse' | 'campus' | 'cyberrange' | 'skillincome';

interface CbtQuestion {
  id: string;
  board: string;
  subject: string;
  topic: string;
  question: string;
  options: string[];
}

interface CampusRecord {
  id: string;
  school_name: string;
  class_name: string;
  student_name: string;
  admission_no: string;
  subject: string;
  attendance_present: number;
  attendance_total: number;
  ca_score: number;
  exam_score: number;
  fee_status: string;
}

const CYBER_RANGE_LABS = [
  {
    id: 'cr-xss',
    title: 'Lab 1 · Neutralize Stored XSS in Comment Display',
    scenario: 'A forum renders user bios with `{ __html: bio }`. Fix the vulnerability conceptually.',
    choices: [
      'Encode `<` and `>` as HTML entities and bind plain text safely without raw HTML injection',
      'Block only the word "alert" on the frontend form',
      'Store the bio inside base64 without escaping on output',
    ],
    correct: 0,
    remediation: 'Context-aware output encoding and strict CSP neutralize injected HTML/script payloads reliably.',
  },
  {
    id: 'cr-cors',
    title: 'Lab 2 · Tighten Misconfigured Cross-Origin Policy',
    scenario: 'An authenticated billing endpoint returns `Access-Control-Allow-Origin: *` alongside `Access-Control-Allow-Credentials: true`. What is required?',
    choices: [
      'Allowlist only explicit trusted HTTPS frontend origins instead of reflecting arbitrary origins',
      'Move the API to HTTP port 80',
      'Disable TLS verification in the client app',
    ],
    correct: 0,
    remediation: 'Never combine wildcard or reflected origins with credentials; validate against an explicit allowlist.',
  },
];

export const EduversePage: React.FC<{ initialTab?: EduTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();

  const tabFromUrl = (searchParams.get('tab') as EduTab | null) || initialTab || 'cbt';
  const [activeTab, setActiveTab] = useState<EduTab>(
    ['cbt', 'quizverse', 'campus', 'cyberrange', 'skillincome'].includes(tabFromUrl) ? tabFromUrl : 'cbt'
  );

  // CBT Simulator
  const [subjects, setSubjects] = useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Use of English', 'Mathematics']);
  const [bank, setBank] = useState<CbtQuestion[]>([]);
  const [examBoard, setExamBoard] = useState<'JAMB' | 'WAEC'>('JAMB');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [cbtSeconds, setCbtSeconds] = useState(0);
  const [cbtResult, setCbtResult] = useState<{
    score: number;
    total: number;
    percentage: number;
    bySubject: Record<string, { correct: number; total: number }>;
    review: Array<{ id: string; subject: string; topic: string; isCorrect: boolean; explanation: string }>;
  } | null>(null);

  // QuizVerse Creator
  const [customQuizzes, setCustomQuizzes] = useState<Array<{ id: string; title: string; subject: string; creator_name: string }>>([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizSubject, setQuizSubject] = useState('Computer Studies');
  const [qPrompt, setQPrompt] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);

  // Campus School Records
  const [campusRecords, setCampusRecords] = useState<CampusRecord[]>([]);
  const [schoolName, setSchoolName] = useState('');
  const [className, setClassName] = useState('SS3 Science');
  const [studentName, setStudentName] = useState('');
  const [campusSubject, setCampusSubject] = useState('Mathematics');
  const [attPresent, setAttPresent] = useState('18');
  const [attTotal, setAttTotal] = useState('20');
  const [caScore, setCaScore] = useState('32');
  const [examScore, setExamScore] = useState('52');
  const [feeStatus, setFeeStatus] = useState('paid');

  // Cyber Range
  const [crChoice, setCrChoice] = useState<Record<string, number>>({});
  const [crChecked, setCrChecked] = useState<Record<string, boolean>>({});

  // Skill-to-Income Engine
  const [currentSkill, setCurrentSkill] = useState('Beginner web developer');
  const [weeklyHours, setWeeklyHours] = useState('12');
  const [goalTrack, setGoalTrack] = useState('Paid freelance & junior developer readiness');
  const [roadmapOutput, setRoadmapOutput] = useState('');
  const [roadmapLoading, setRoadmapLoading] = useState(false);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .get('/eco/eduverse/cbt')
      .then((r) => {
        setSubjects(r.data.subjects || []);
        setBank(r.data.bank || []);
        setCustomQuizzes(r.data.customQuizzes || []);
      })
      .catch(() => {});

    if (user) {
      api
        .get('/eco/campus/records')
        .then((r) => setCampusRecords(r.data.records || []))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (activeTab !== 'cbt' || cbtResult) return;
    const t = window.setInterval(() => setCbtSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeTab, cbtResult]);

  const activeQuestions = useMemo(() => {
    return bank.filter((q) => (selectedSubjects.length ? selectedSubjects.includes(q.subject) : true));
  }, [bank, selectedSubjects]);

  useEffect(() => {
    const q = searchParams.get('tab') as EduTab | null;
    if (q && ['cbt', 'quizverse', 'campus', 'cyberrange', 'skillincome'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: EduTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
    setMsg('');
  };

  const toggleSubject = (sub: string) => {
    setCbtResult(null);
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? (prev.length > 1 ? prev.filter((s) => s !== sub) : prev) : [...prev, sub]
    );
  };

  const handleGradeCbt = async () => {
    setErr('');
    try {
      const res = await api.post('/eco/eduverse/cbt/grade', {
        examBoard,
        subjects: selectedSubjects,
        answers,
        durationSec: cbtSeconds || 30,
      });
      setCbtResult(res.data);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to grade CBT exam.');
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.post('/eco/eduverse/quizzes', {
        title: quizTitle,
        subject: quizSubject,
        questions: [
          {
            id: `cq-${Date.now()}`,
            subject: quizSubject,
            topic: 'Custom Bank',
            question: qPrompt,
            options: [optA, optB, optC, optD].filter(Boolean),
            correctIndex: correctIdx,
            explanation: 'Instructor-verified custom assessment item.',
          },
        ],
      });
      setCustomQuizzes((prev) => [res.data.quiz, ...prev]);
      setQuizTitle('');
      setQPrompt('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setMsg('Custom quiz published to QuizVerse.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to publish custom quizzes.');
    }
  };

  const handleAddCampusRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.post('/eco/campus/records', {
        schoolName,
        className,
        studentName,
        subject: campusSubject,
        attendancePresent: Number(attPresent),
        attendanceTotal: Number(attTotal),
        caScore: Number(caScore),
        examScore: Number(examScore),
        feeStatus,
      });
      setCampusRecords((prev) => [res.data.record, ...prev]);
      setStudentName('');
      setMsg('Student record saved to Campus ledger.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to save Campus record.');
    }
  };

  const handleGenerateSkillRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoadmapLoading(true);
    setErr('');
    try {
      const res = await api.post('/eco/ai/assist', {
        mode: 'skill_to_income',
        input: `Starting point: ${currentSkill}\nWeekly study hours: ${weeklyHours}\nGoal: ${goalTrack}\nBuild a practical 4-week milestone plan using Cyber Academy, TechLabs, Arena, Portfolio, and Freelance Exchange.`,
      });
      setRoadmapOutput(res.data.output || '');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to generate Skill-to-Income roadmap.');
    } finally {
      setRoadmapLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              EduVerse · QuizVerse · Campus
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">EduVerse, WAEC/JAMB CBT &amp; Campus</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Timed multi-subject WAEC/JAMB practice, custom QuizVerse creator studio, school attendance &amp; grades, safe Cyber Range drills, and Skill-to-Income roadmaps.
            </p>
          </div>
          <Link
            to="/academy"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap shrink-0"
          >
            Open Cyber Academy →
          </Link>
        </div>

        <TechTabs
          tabs={[
            { id: 'cbt', label: 'WAEC / JAMB CBT', icon: BookOpen },
            { id: 'quizverse', label: 'QuizVerse Creator', icon: Plus },
            { id: 'campus', label: 'Campus School Ops', icon: Building2 },
            { id: 'cyberrange', label: 'Cyber Range', icon: Shield },
            { id: 'skillincome', label: 'Skill-to-Income', icon: TrendingUp },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="EduVerse and Campus sections"
        />

        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle size={15} />
            <span>{err}</span>
          </div>
        )}
        {msg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#34D399] flex items-center gap-2">
            <CheckCircle2 size={15} />
            <span>{msg}</span>
          </div>
        )}

        {/* TAB 1: WAEC / JAMB CBT SIMULATOR */}
        {activeTab === 'cbt' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {(['JAMB', 'WAEC'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setExamBoard(b)}
                      className={`min-h-[44px] rounded-xl px-4 text-xs font-semibold cursor-pointer ${
                        examBoard === b
                          ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                          : 'border border-[#E2E8F0] dark:border-[#1E252E]'
                      }`}
                    >
                      {b} Mode
                    </button>
                  ))}
                </div>
                <div className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                  <Clock size={14} />
                  <span>
                    Elapsed: {Math.floor(cbtSeconds / 60)}m {cbtSeconds % 60}s · {activeQuestions.length} questions
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {subjects.map((sub) => {
                  const selected = selectedSubjects.includes(sub);
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => toggleSubject(sub)}
                      className={`min-h-[40px] rounded-xl px-3 text-xs font-medium cursor-pointer ${
                        selected
                          ? 'border border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/10 text-[#059669] dark:text-[#10B981]'
                          : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8]'
                      }`}
                    >
                      {sub}
                    </button>
                  );
                })}
              </div>
            </div>

            {!cbtResult ? (
              <div className="space-y-4">
                {activeQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                  >
                    <div className="text-[11px] font-mono text-[#059669] dark:text-[#10B981]">
                      Q{idx + 1} · {q.subject} · {q.topic}
                    </div>
                    <div className="text-sm font-medium">{q.question}</div>
                    <div className="grid sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={opt}
                          className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs cursor-pointer ${
                            answers[q.id] === optIdx
                              ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/10 font-semibold'
                              : 'border-[#E2E8F0] dark:border-[#1E252E]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={answers[q.id] === optIdx}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleGradeCbt}
                  className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  Submit &amp; Auto-Grade Exam
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-heading text-xl font-bold tabular-nums">
                      Score: {cbtResult.score} / {cbtResult.total} ({cbtResult.percentage}%)
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {Object.entries(cbtResult.bySubject)
                        .map(([sub, st]) => `${sub}: ${st.correct}/${st.total}`)
                        .join(' · ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCbtResult(null);
                      setAnswers({});
                      setCbtSeconds(0);
                    }}
                    className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer"
                  >
                    Retake Practice
                  </button>
                </div>

                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {cbtResult.review.map((r, i) => (
                    <div key={r.id} className="py-3 text-xs space-y-1">
                      <div className={`font-semibold ${r.isCorrect ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'}`}>
                        Q{i + 1} · {r.subject} — {r.isCorrect ? 'Correct' : 'Incorrect'}
                      </div>
                      <p className="text-[#475569] dark:text-[#94A3B8]">{r.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: QUIZVERSE CREATOR */}
        {activeTab === 'quizverse' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateQuiz}
              className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
            >
              <h2 className="font-heading text-base font-bold">Publish a QuizVerse Question Pack</h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Quiz title"
                  className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                />
                <input
                  value={quizSubject}
                  onChange={(e) => setQuizSubject(e.target.value)}
                  placeholder="Subject"
                  className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                />
              </div>
              <textarea
                rows={2}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Question prompt..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              </div>
              <select
                value={correctIdx}
                onChange={(e) => setCorrectIdx(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              >
                <option value={0}>Correct Option: A</option>
                <option value={1}>Correct Option: B</option>
                <option value={2}>Correct Option: C</option>
                <option value={3}>Correct Option: D</option>
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Publish Quiz
              </button>
            </form>

            <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Community Quiz Packs</h2>
              {customQuizzes.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Publish a reusable subject quiz on the left. Teachers and trainers can organize custom question banks by topic.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {customQuizzes.map((qz) => (
                    <div key={qz.id} className="py-3 text-xs flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{qz.title}</div>
                        <div className="text-[#64748B] dark:text-[#94A3B8]">{qz.subject} · {qz.creator_name}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: CAMPUS SCHOOL MANAGEMENT */}
        {activeTab === 'campus' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAddCampusRecord}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Campus Attendance, Results &amp; Fees</h2>
              {!user && (
                <p className="text-xs text-[#B45309] dark:text-[#F59E0B]">
                  Sign in via Account to persist private student attendance and exam ledgers.
                </p>
              )}
              <input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School / Training Centre Name" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Class (SS3)" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={campusSubject} onChange={(e) => setCampusSubject(e.target.value)} placeholder="Subject" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              </div>
              <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Student Full Name" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <div className="grid grid-cols-4 gap-2">
                <input type="number" value={attPresent} onChange={(e) => setAttPresent(e.target.value)} placeholder="Pres." className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
                <input type="number" value={attTotal} onChange={(e) => setAttTotal(e.target.value)} placeholder="Days" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
                <input type="number" max={40} value={caScore} onChange={(e) => setCaScore(e.target.value)} placeholder="CA /40" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
                <input type="number" max={60} value={examScore} onChange={(e) => setExamScore(e.target.value)} placeholder="Exam /60" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
              </div>
              <select value={feeStatus} onChange={(e) => setFeeStatus(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                <option value="paid">Term Fees: Paid</option>
                <option value="partial">Term Fees: Partial</option>
                <option value="pending">Term Fees: Pending</option>
              </select>
              <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                Save Student Record
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E252E] px-5 py-3.5 text-sm font-bold">
                Registered Campus Records ({campusRecords.length})
              </div>
              {campusRecords.length === 0 ? (
                <div className="p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No campus records added yet. Add student attendance, CA/Exam marks, and fee status on the left.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {campusRecords.map((rec) => (
                    <div key={rec.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold">
                          {rec.student_name} · {rec.class_name}
                        </div>
                        <div className="text-[#64748B] dark:text-[#94A3B8]">
                          {rec.school_name} · {rec.subject} · Attendance {rec.attendance_present}/{rec.attendance_total} · Fees: {rec.fee_status}
                        </div>
                      </div>
                      <div className="font-mono font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                        {rec.ca_score + rec.exam_score}/100
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CYBER RANGE SAFE LABS */}
        {activeTab === 'cyberrange' && (
          <div className="grid gap-4 md:grid-cols-2">
            {CYBER_RANGE_LABS.map((lab) => {
              const picked = crChoice[lab.id];
              const checked = crChecked[lab.id];
              const isOk = picked === lab.correct;
              return (
                <div
                  key={lab.id}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                >
                  <h2 className="font-heading text-base font-bold">{lab.title}</h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{lab.scenario}</p>
                  <div className="space-y-2">
                    {lab.choices.map((ch, i) => (
                      <label key={ch} className="flex items-start gap-2.5 text-xs cursor-pointer">
                        <input
                          type="radio"
                          name={lab.id}
                          checked={picked === i}
                          onChange={() => {
                            setCrChoice((p) => ({ ...p, [lab.id]: i }));
                            setCrChecked((p) => ({ ...p, [lab.id]: false }));
                          }}
                        />
                        <span>{ch}</span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCrChecked((p) => ({ ...p, [lab.id]: true }))}
                    className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    Verify Defense Fix
                  </button>
                  {checked && (
                    <div className={`rounded-xl p-3 text-xs ${isOk ? 'bg-[#ECFDF5] dark:bg-[#10B981]/10 text-[#059669] dark:text-[#34D399]' : 'bg-[#FEF2F2] dark:bg-[#EF4444]/10 text-[#B91C1C] dark:text-[#FCA5A5]'}`}>
                      {isOk ? `Verified Fix: ${lab.remediation}` : 'Review the secure defense pattern and try again.'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 5: SKILL-TO-INCOME ENGINE */}
        {activeTab === 'skillincome' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleGenerateSkillRoadmap}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Skill-to-Income Pathway Planner</h2>
              <input value={currentSkill} onChange={(e) => setCurrentSkill(e.target.value)} placeholder="Current experience level" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <input type="number" min="2" max="60" value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} placeholder="Available hours / week" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm font-mono" />
              <input value={goalTrack} onChange={(e) => setGoalTrack(e.target.value)} placeholder="Target outcome (e.g. Junior Security Analyst / Freelance Builder)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <button
                type="submit"
                disabled={roadmapLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                <Sparkles size={14} />
                <span>{roadmapLoading ? 'Building Roadmap...' : 'Build 4-Week Milestone Plan'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <h2 className="font-heading text-base font-bold">Personalized Actionable Plan</h2>
              {roadmapOutput ? (
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed">
                  {roadmapOutput}
                </pre>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Enter your current background and weekly availability to build a concrete milestone roadmap linking Cyber Academy, TechLabs, Arena, and Work opportunities.
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default EduversePage;
