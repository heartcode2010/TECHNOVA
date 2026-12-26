import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Clock,
  Video,
  Layers,
  HelpCircle,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import ManualPaymentModal, { PaymentRequestRecord, ReceivingMethod } from '../../components/ManualPaymentModal';
import VideoLectureShelf from '../../components/VideoLectureShelf';
import FlashcardDeck from '../../components/FlashcardDeck';
import { COURSE_FLASHCARDS, COURSE_VIDEO_LESSONS } from '../../data/learningMedia';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface EducationOffering {
  id: string;
  title: string;
  kind: string;
  verse: string;
  description: string;
  price_ngn: number;
  passing_score: number;
}

interface Enrollment {
  id: string;
  offering_id: string;
  status: string;
  best_score?: number | null;
  passed: number;
}

interface Certificate {
  id: string;
  verification_code: string;
  offering_id: string;
  offering_title: string;
  score: number;
  issued_at: string;
}

interface AssessmentQuestion {
  id: string;
  prompt: string;
  options: string[];
}

interface ReviewItem {
  id: string;
  prompt: string;
  options: string[];
  picked: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation?: string;
}

interface SyllabusGuide {
  duration: string;
  level: string;
  modules: Array<{ title: string; takeaway: string }>;
  deepLink?: { label: string; to: string };
}

const COURSE_SYLLABI: Record<string, SyllabusGuide> = {
  'edu-cyber-foundations': {
    duration: '45 mins · 6 Graded Qs',
    level: 'Foundational',
    modules: [
      { title: '1. Bank Alert & Social Engineering Defence', takeaway: 'Always confirm settled balances inside your own bank app or POS log—never trust forwarded SMS screenshots or urgent OTP calls.' },
      { title: '2. Browser & Cookie Hardening', takeaway: 'Content-Security-Policy (CSP) stops unauthorized scripts; HttpOnly + Secure + SameSite cookies defend session tokens.' },
      { title: '3. Identity & Phishing Verification', takeaway: 'Use unique passphrases + MFA and inspect the registered root domain—TLS padlocks alone do not prove site legitimacy.' },
    ],
    deepLink: { label: 'Open Cyber Academy Modules →', to: '/academy' },
  },
  'edu-appsec-bootcamp': {
    duration: '90 mins · 6 Graded Qs',
    level: 'Intermediate',
    modules: [
      { title: '1. Injection & SSRF Controls', takeaway: 'Bind SQL parameters via prepared statements; resolve DNS and reject private/loopback/169.254.169.254 IPs before server-side fetches.' },
      { title: '2. Authorization & CORS Allowlists', takeaway: 'Enforce ownership checks (`WHERE id = ? AND user_id = ?`) on every record route and strictly allowlist credentialed CORS origins.' },
      { title: '3. Secret Hygiene & Security Headers', takeaway: 'Keep live API/payment keys strictly in server environment variables and set `X-Content-Type-Options: nosniff` + CSP.' },
    ],
    deepLink: { label: 'Practice in 8-Lab Cyber Range →', to: '/eduverse?tab=cyberrange' },
  },
  'edu-cbt-waec-prep': {
    duration: 'Full Track · 25 JAMB / 44 WAEC Subjects',
    level: 'All SS1–UTME Candidates',
    modules: [
      { title: '1. Core Subjects Mastery', takeaway: 'Use of English / English Language, General Mathematics, and Civic Education with concord, idioms, logs, indices, and rule of law.' },
      { title: '2. Sciences, Arts & Business', takeaway: 'Full syllabus notes, formulas, videos, flashcards, and worked Q&A across Physics, Chemistry, Biology, Literature, Government, Economics, and Accounts.' },
      { title: '3. WAEC Trade & Entrepreneurship', takeaway: 'All 10 practical trade tracks including Solar PV, Hardware/GSM Repairs, Fashion, Catering, Horticulture, and Printing.' },
    ],
    deepLink: { label: 'Open Full JAMB/WAEC Study Guide →', to: '/eduverse?tab=cbt' },
  },
  'edu-fullstack-web': {
    duration: '60 mins · 6 Graded Qs',
    level: 'Foundational–Intermediate',
    modules: [
      { title: '1. RESTful API & HTTP Semantics', takeaway: 'Return semantic status codes (201 Created, 400, 401, 403, 404) and keep PUT updates cleanly idempotent.' },
      { title: '2. React & TypeScript Safety', takeaway: 'Enable `strict: true` to catch null/type errors early and key dynamic lists by stable unique IDs.' },
      { title: '3. Database & Container Persistence', takeaway: 'Index hot lookup columns (`user_id`) and mount persistent Docker volumes (`/app/data`) for SQLite databases.' },
    ],
    deepLink: { label: 'Build in TechLabs Sandbox →', to: '/studio?tab=techlabs' },
  },
  'edu-sme-digital-ops': {
    duration: '45 mins · 6 Graded Qs',
    level: 'Entrepreneurs & SMEs',
    modules: [
      { title: '1. Pricing, Margin & Working Capital', takeaway: 'Gross Margin = Profit ÷ Selling Price; Working Capital = Current Assets − Current Liabilities.' },
      { title: '2. CAC & Bookkeeping Hygiene', takeaway: 'Register directly on `pre.cac.gov.ng`, separate business banking, and issue numbered invoices.' },
      { title: '3. Fraud-Resistant Commerce', takeaway: 'Know FCCPC consumer protections and avoid unverified upfront transfers to personal accounts.' },
    ],
    deepLink: { label: 'Check Official CivicTech Portals →', to: '/pulse?tab=civictech' },
  },
};

export const EducationPage: React.FC = () => {
  const { user } = useAuthStore();
  const [offerings, setOfferings] = useState<EducationOffering[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [activeMediaModal, setActiveMediaModal] = useState<{
    id: string;
    title: string;
    kind: 'videos' | 'flashcards';
  } | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Manual Checkout Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [activePayment, setActivePayment] = useState<PaymentRequestRecord | null>(null);
  const [methods, setMethods] = useState<ReceivingMethod[]>([]);

  // Exam Assessment Modal
  const [examOffering, setExamOffering] = useState<{ id: string; title: string; questions: AssessmentQuestion[] } | null>(
    null
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [examResult, setExamResult] = useState<{
    score: number;
    passed: boolean;
    passingScore?: number;
    code?: string;
    review?: ReviewItem[];
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const pub = await api.get('/public/catalog');
      setOfferings(pub.data?.education || []);
      if (user) {
        const ov = await api.get('/commerce/overview');
        setEnrollments(ov.data?.enrollments || []);
        setCertificates(ov.data?.certificates || []);
      }
    } catch {
      // handled silently
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleEnrollOrPay = async (offering: EducationOffering) => {
    setErr('');
    setMsg('');
    if (!user) {
      setErr('Sign in on the Account page to enroll in courses and take certified assessments.');
      return;
    }
    try {
      const res = await api.post('/commerce/checkout', {
        purposeType: 'education',
        targetId: offering.id,
      });
      if (res.data?.freeEnrolled) {
        setMsg(`Enrolled in "${offering.title}". You can now open the assessment.`);
        await loadData();
        return;
      }
      setActivePayment(res.data.payment);
      setMethods(res.data.methods || []);
      setModalOpen(true);
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to enroll right now.'
      );
    }
  };

  const openAssessment = async (offeringId: string) => {
    setErr('');
    setExamResult(null);
    setAnswers({});
    try {
      const res = await api.get(`/education/assessments/${offeringId}`);
      setExamOffering({
        id: res.data.offering.id,
        title: res.data.offering.title,
        questions: res.data.offering.questions || [],
      });
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not load assessment.'
      );
    }
  };

  const submitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examOffering) return;
    try {
      const res = await api.post(`/education/assessments/${examOffering.id}/submit`, { answers });
      setExamResult({
        score: res.data.score,
        passed: res.data.passed,
        passingScore: res.data.passingScore,
        code: res.data.certificate?.verification_code,
        review: res.data.review || [],
      });
      await loadData();
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not grade assessment.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6 pb-20 md:pb-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              Certified Learning Tracks
            </div>
            <h1 className="font-heading text-2xl font-bold">Education, Video Lectures, Flashcards &amp; Certificates</h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
              Watch curated lectures, drill flashcards, study module notes, and earn server-graded verifiable TECHNOVA certificates.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/guides?tool=education"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold"
            >
              <HelpCircle size={14} className="text-[#059669] dark:text-[#10B981]" />
              <span>Tool Guide</span>
            </Link>
            <Link
              to="/eduverse?tab=cbt"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E]"
            >
              <BookOpen size={14} />
              <span>JAMB / WAEC Full Bank</span>
            </Link>
            <Link
              to="/verify"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 text-xs font-semibold"
            >
              <Award size={14} className="text-[#059669] dark:text-[#10B981]" />
              <span>Public Verifier</span>
            </Link>
          </div>
        </div>

        {msg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#10B981]">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
            {err}
          </div>
        )}

        {/* Courses & Exam Packs */}
        <section className="grid gap-5 md:grid-cols-2">
          {offerings.map((ed) => {
            const enr = enrollments.find((e) => e.offering_id === ed.id);
            const canTakeExam = ed.price_ngn === 0 || Boolean(enr);
            const guide = COURSE_SYLLABI[ed.id];
            const isOpen = expandedIds[ed.id] ?? true;
            const vids = COURSE_VIDEO_LESSONS[ed.id] || [];
            const cards = COURSE_FLASHCARDS[ed.id] || [];

            return (
              <div
                key={ed.id}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                    <span>
                      {ed.kind.toUpperCase()} · {ed.verse}
                    </span>
                    <span className="text-[#059669] dark:text-[#10B981] font-semibold">
                      Pass ≥ {ed.passing_score}%
                    </span>
                  </div>
                  <h2 className="font-heading text-base font-bold leading-snug">{ed.title}</h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{ed.description}</p>

                  {/* Video Lectures & Flashcard Quick Actions */}
                  {(vids.length > 0 || cards.length > 0) && (
                    <div className="grid grid-cols-2 gap-2">
                      {vids.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveMediaModal({ id: ed.id, title: ed.title, kind: 'videos' })}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-[11px] font-semibold cursor-pointer hover:border-[#059669]/50"
                        >
                          <Video size={13} className="text-[#059669] dark:text-[#10B981]" />
                          <span>Videos ({vids.length})</span>
                        </button>
                      )}
                      {cards.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveMediaModal({ id: ed.id, title: ed.title, kind: 'flashcards' })}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-[11px] font-semibold cursor-pointer hover:border-[#059669]/50"
                        >
                          <Layers size={13} className="text-[#059669] dark:text-[#10B981]" />
                          <span>Flashcards ({cards.length})</span>
                        </button>
                      )}
                    </div>
                  )}

                  {guide && (
                    <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setExpandedIds((p) => ({ ...p, [ed.id]: !isOpen }))}
                        className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={13} className="text-[#059669] dark:text-[#10B981]" />
                          <span>Study Syllabus · {guide.duration}</span>
                        </span>
                        {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>

                      {isOpen && (
                        <div className="space-y-2 pt-1 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                          {guide.modules.map((mod) => (
                            <div key={mod.title} className="text-[11px] space-y-0.5">
                              <div className="font-semibold text-[#0F172A] dark:text-[#E2E8F0]">{mod.title}</div>
                              <p className="text-[#475569] dark:text-[#94A3B8] leading-relaxed">{mod.takeaway}</p>
                            </div>
                          ))}
                          {guide.deepLink && (
                            <Link
                              to={guide.deepLink.to}
                              className="inline-block pt-1 text-[11px] font-semibold text-[#059669] dark:text-[#10B981] hover:underline"
                            >
                              {guide.deepLink.label}
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                      {ed.price_ngn === 0 ? 'Free' : `₦${ed.price_ngn.toLocaleString('en-NG')}`}
                    </span>
                    {enr?.best_score !== undefined && enr?.best_score !== null && (
                      <span className="font-mono text-xs text-[#64748B]">Best Score: {enr.best_score}%</span>
                    )}
                  </div>

                  {canTakeExam && user ? (
                    <button
                      type="button"
                      onClick={() => void openAssessment(ed.id)}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                    >
                      <BookOpen size={14} />
                      <span>Start Graded Assessment</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleEnrollOrPay(ed)}
                      className="w-full min-h-[42px] rounded-xl border border-[#059669] dark:border-[#10B981] text-xs font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer"
                    >
                      {ed.price_ngn === 0 ? 'Enroll Free & Open Exam' : 'Unlock Course & Exam'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Earned Certificates */}
        {user && (
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
            <h2 className="font-heading text-base font-bold">Your Issued Certificates</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Certificates are issued strictly when you pass a server-graded TECHNOVA assessment. Each code can be verified publicly at /verify.
            </p>
            {certificates.length === 0 ? (
              <div className="text-xs text-[#64748B]">No certificates issued yet. Pass any assessment above to earn your first credential.</div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {certificates.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-heading text-sm font-bold">{c.offering_title}</div>
                      <div className="font-mono text-xs text-[#059669] dark:text-[#10B981] mt-0.5">
                        {c.verification_code} · Score: {c.score}%
                      </div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        Issued {new Date(c.issued_at).toLocaleDateString()}
                      </div>
                    </div>
                    <Link
                      to={`/verify/${c.verification_code}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FFFFFF] dark:bg-[#11151B] border border-[#E2E8F0] dark:border-[#1E252E] px-3 py-2 text-xs font-semibold"
                    >
                      <span>Verify</span>
                      <ExternalLink size={12} />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Course Videos / Flashcards Modal */}
      {activeMediaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E252E] pb-3 gap-3">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#059669] dark:text-[#10B981]">
                  {activeMediaModal.kind === 'videos' ? 'Video Lectures' : 'Interactive Flashcards'}
                </div>
                <h2 className="font-heading text-base font-bold leading-snug">{activeMediaModal.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveMediaModal(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] cursor-pointer shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            {activeMediaModal.kind === 'videos' ? (
              <VideoLectureShelf
                heading="Course Video Playlist"
                lessons={COURSE_VIDEO_LESSONS[activeMediaModal.id] || []}
                compact
              />
            ) : (
              <FlashcardDeck
                deckId={`course-${activeMediaModal.id}`}
                title="High-Yield Exam Flashcards"
                cards={COURSE_FLASHCARDS[activeMediaModal.id] || []}
              />
            )}
          </div>
        </div>
      )}

      {/* Assessment Modal */}
      {examOffering && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E252E] pb-3">
              <h2 className="font-heading text-base font-bold">{examOffering.title}</h2>
              <button
                type="button"
                onClick={() => setExamOffering(null)}
                className="flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {examResult ? (
              <div className="space-y-4 py-2">
                <div className="text-center space-y-2">
                  <CheckCircle2
                    size={36}
                    className={`mx-auto ${examResult.passed ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#F59E0B]'}`}
                  />
                  <div className="font-heading text-xl font-bold">
                    Score: {examResult.score}% — {examResult.passed ? 'Passed!' : 'Keep Studying & Retry'}
                  </div>
                  {examResult.code && (
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                      Verifiable Certificate Code:{' '}
                      <Link to={`/verify/${examResult.code}`} className="font-mono font-bold text-[#059669] underline">
                        {examResult.code}
                      </Link>
                    </p>
                  )}
                </div>

                {examResult.review && examResult.review.length > 0 && (
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] border-t border-[#E2E8F0] dark:border-[#1E252E] pt-2">
                    {examResult.review.map((r, i) => (
                      <div key={r.id} className="py-3 text-xs space-y-1">
                        <div className={`font-semibold ${r.isCorrect ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'}`}>
                          Q{i + 1} — {r.isCorrect ? 'Correct' : 'Incorrect'}: {r.prompt}
                        </div>
                        <div className="text-[#334155] dark:text-[#CBD5E1]">
                          Correct Answer: <strong>{r.options[r.correctIndex]}</strong>
                        </div>
                        {r.explanation && (
                          <p className="text-[#64748B] dark:text-[#94A3B8] leading-relaxed">{r.explanation}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setExamOffering(null)}
                    className="min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitAssessment} className="space-y-4">
                {examOffering.questions.map((q, idx) => (
                  <div key={q.id} className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-3.5">
                    <div className="text-xs font-semibold leading-relaxed">
                      {idx + 1}. {q.prompt}
                    </div>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={opt}
                          className="flex items-start gap-2.5 text-xs cursor-pointer rounded-lg p-1.5 hover:bg-[#F8FAFC] dark:hover:bg-[#090B0E]"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={answers[q.id] === optIdx}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            required
                            className="mt-0.5"
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  Submit Answers for Server Grading
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <ManualPaymentModal
        open={modalOpen}
        payment={activePayment}
        methods={methods}
        onClose={() => setModalOpen(false)}
        onSubmitted={() => void loadData()}
      />

      <Footer />
    </div>
  );
};

export default EducationPage;
