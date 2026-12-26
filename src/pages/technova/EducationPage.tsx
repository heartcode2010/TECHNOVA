import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, CheckCircle2, X, ExternalLink } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import ManualPaymentModal, { PaymentRequestRecord, ReceivingMethod } from '../../components/ManualPaymentModal';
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

export const EducationPage: React.FC = () => {
  const { user } = useAuthStore();
  const [offerings, setOfferings] = useState<EducationOffering[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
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
  const [examResult, setExamResult] = useState<{ score: number; passed: boolean; code?: string } | null>(null);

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
        code: res.data.certificate?.verification_code,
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

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold">Education, CBT &amp; Verifiable Certificates</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Server-graded tracks across cybersecurity, Nigerian SME digital operations, and full-stack software engineering.
            </p>
          </div>
          <Link
            to="/verify"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 text-xs font-semibold"
          >
            <Award size={14} className="text-[#059669] dark:text-[#10B981]" />
            <span>Public Certificate Verifier</span>
          </Link>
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
        <section className="grid gap-4 md:grid-cols-3">
          {offerings.map((ed) => {
            const enr = enrollments.find((e) => e.offering_id === ed.id);
            const canTakeExam = ed.price_ngn === 0 || Boolean(enr);
            return (
              <div
                key={ed.id}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    {ed.kind.toUpperCase()} · {ed.verse} · Pass ≥ {ed.passing_score}%
                  </div>
                  <h2 className="font-heading text-base font-bold">{ed.title}</h2>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{ed.description}</p>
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
                      {ed.price_ngn === 0 ? 'Enroll Free' : 'Unlock Course & Exam'}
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

      {/* Assessment Modal */}
      {examOffering && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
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
              <div className="space-y-4 py-3 text-center">
                <CheckCircle2
                  size={34}
                  className={`mx-auto ${examResult.passed ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#F59E0B]'}`}
                />
                <div className="font-heading text-xl font-bold">
                  Score: {examResult.score}% — {examResult.passed ? 'Passed!' : 'Keep Practicing'}
                </div>
                {examResult.code && (
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    Verifiable Certificate Code:{' '}
                    <Link to={`/verify/${examResult.code}`} className="font-mono font-bold text-[#059669] underline">
                      {examResult.code}
                    </Link>
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setExamOffering(null)}
                  className="min-h-[42px] rounded-xl bg-[#059669] px-6 text-xs font-semibold text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submitAssessment} className="space-y-4">
                {examOffering.questions.map((q, idx) => (
                  <div key={q.id} className="space-y-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-3.5">
                    <div className="text-xs font-semibold">
                      {idx + 1}. {q.prompt}
                    </div>
                    <div className="space-y-1.5">
                      {q.options.map((opt, optIdx) => (
                        <label
                          key={opt}
                          className="flex items-center gap-2.5 text-xs cursor-pointer rounded-lg p-1.5 hover:bg-[#F8FAFC] dark:hover:bg-[#090B0E]"
                        >
                          <input
                            type="radio"
                            name={q.id}
                            checked={answers[q.id] === optIdx}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                            required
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
