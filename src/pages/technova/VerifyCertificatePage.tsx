import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Award, CheckCircle2, XCircle, Search } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';

interface VerifiedCert {
  verification_code: string;
  recipient_name: string;
  offering_title: string;
  score: number;
  issued_at: string;
  revoked: number;
}

export const VerifyCertificatePage: React.FC = () => {
  const { code: routeCode } = useParams();
  const [codeInput, setCodeInput] = useState(routeCode || '');
  const [loading, setLoading] = useState(false);
  const [cert, setCert] = useState<VerifiedCert | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lookup = async (target: string) => {
    const clean = target.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setCert(null);
    try {
      const res = await api.get(`/public/certificates/${encodeURIComponent(clean)}`);
      setCert(res.data?.certificate || null);
    } catch {
      setError('No issued TECHNOVA certificate matches that verification code.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeCode) void lookup(routeCode);
  }, [routeCode]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-10 space-y-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#059669] dark:text-[#10B981]">
            <Award size={15} />
            Certificate Registry
          </div>
          <h1 className="font-heading text-2xl font-bold">Verify a TECHNOVA Certificate</h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Confirm authentic TECHNOVA assessment issuance. Certificates reflect completed internal assessments only and do not claim external regulatory accreditation.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookup(codeInput);
          }}
          className="flex gap-2"
        >
          <input
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Enter code e.g. CERT-TN-XXXX"
            className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-sm font-mono uppercase outline-none focus:border-[#059669]"
          />
          <button
            type="submit"
            disabled={loading || !codeInput.trim()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
          >
            <Search size={14} /> Verify
          </button>
        </form>

        {cert && (
          <div className="rounded-2xl border border-[#059669]/40 bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-3">
            <div className="flex items-center gap-2 font-heading text-base font-bold text-[#059669] dark:text-[#10B981]">
              <CheckCircle2 size={18} />
              <span>{cert.revoked ? 'Certificate Revoked' : 'Authentic TECHNOVA Certificate'}</span>
            </div>
            <div className="grid gap-2 text-xs">
              <div><strong>Recipient:</strong> {cert.recipient_name}</div>
              <div><strong>Assessment:</strong> {cert.offering_title}</div>
              <div><strong>Score Achieved:</strong> <span className="font-mono">{cert.score}%</span></div>
              <div><strong>Issued On:</strong> {new Date(cert.issued_at).toLocaleDateString()}</div>
              <div><strong>Verification Code:</strong> <span className="font-mono">{cert.verification_code}</span></div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-4 text-xs text-[#B91C1C] dark:text-[#EF4444]">
            <XCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        <div className="text-xs text-[#64748B]">
          <Link to="/education" className="text-[#059669] dark:text-[#10B981] font-semibold hover:underline">
            ← Back to Education &amp; Assessments
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default VerifyCertificatePage;
