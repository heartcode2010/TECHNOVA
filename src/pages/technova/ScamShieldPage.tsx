import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, HelpCircle, CheckCircle2, RotateCcw, ArrowUpRight } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';
import { useAppStore } from '../../store/appStore';
import { recordActivityEvent, saveHandoff } from '../../utils/platformState';
import scamBanner from '../../assets/images/scamshield_editorial_banner_1796769602642.jpg';

interface ScamIndicator {
  id: string;
  label: string;
  severity: 'high' | 'medium' | 'low';
  evidence: string;
  explanation: string;
}

interface ScamCheckResult {
  checkedAt: string;
  inputType: string;
  riskBand: 'high-indicators' | 'moderate-indicators' | 'no-known-indicators';
  indicators: ScamIndicator[];
  knownFacts: string[];
  unknowns: string[];
  nextSteps: string[];
  disclaimer: string;
}

export const ScamShieldPage: React.FC = () => {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScamCheckResult | null>(null);
  const [bannerFailed, setBannerFailed] = useState(false);
  const { lowDataMode, addNotification, triggerHaptic } = useAppStore();
  const navigate = useNavigate();

  const [history, setHistory] = useState<Array<{ snippet: string; riskBand: string; at: string }>>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_scamshield_history') || '[]');
    } catch {
      return [];
    }
  });

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    triggerHaptic();
    setLoading(true);
    setError(null);
    try {
      const res = await api.post('/technova/scamshield/check', { input });
      if (res.data?.success && res.data.result) {
        const r = res.data.result as ScamCheckResult;
        setResult(r);
        const nextHistory = [
          { snippet: input.trim().slice(0, 80), riskBand: r.riskBand, at: r.checkedAt },
          ...history,
        ].slice(0, 10);
        setHistory(nextHistory);
        try {
          localStorage.setItem('technova_scamshield_history', JSON.stringify(nextHistory));
        } catch {
          // ignore
        }
        addNotification({
          title:
            r.riskBand === 'high-indicators'
              ? 'High-risk scam indicators flagged'
              : r.riskBand === 'moderate-indicators'
              ? 'Moderate risk indicators found'
              : 'ScamShield check completed',
          detail: `${r.indicators.length} indicator(s) matched for "${input.trim().slice(0, 48)}..."`,
          category: 'security',
          route: '/scamshield',
        });
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } }; message?: string };
      setError(errObj.response?.data?.message || errObj.message || 'Check failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6">
        {/* Editorial Banner / Intro */}
        <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
          {!lowDataMode && !bannerFailed && (
            <div className="relative h-36 sm:h-44 w-full bg-[#102A22]">
              <img
                src={scamBanner}
                alt="ScamShield digital safety verification editorial banner"
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E]/85 via-[#090B0E]/35 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#34D399]">
                  <ShieldCheck size={15} />
                  ScamShield Nigeria
                </div>
                <h1 className="font-heading text-lg sm:text-xl font-bold mt-0.5">
                  Evidence-Led Fraud &amp; Link Checker
                </h1>
              </div>
            </div>
          )}

          {(lowDataMode || bannerFailed) && (
            <div className="px-5 pt-5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
                <ShieldCheck size={15} />
                ScamShield Nigeria
              </div>
              <h1 className="font-heading text-xl font-bold mt-1">Evidence-Led Fraud &amp; Link Checker</h1>
            </div>
          )}

          <div className="p-5 space-y-4">
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Paste a suspicious link, SMS, WhatsApp message, job/grant pitch, or payment alert. Never paste your passwords, OTPs, BVN, PINs, or wallet seed phrases.
            </p>

            <form onSubmit={handleCheck} className="space-y-3">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={4}
                placeholder="Paste any suspicious URL, bank SMS alert, WhatsApp DM, or grant claim here..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              />

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {input && (
                  <button
                    type="button"
                    onClick={() => {
                      setInput('');
                      setResult(null);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw size={13} /> Clear
                  </button>
                )}
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
                >
                  {loading ? 'Analyzing…' : 'Check Evidence'}
                </button>
              </div>
              {error && <div className="text-xs font-medium text-[#B91C1C] dark:text-[#EF4444]">{error}</div>}
            </form>
          </div>
        </section>

        {/* Results */}
        {result && (
          <section className="space-y-4">
            <div
              className={`rounded-2xl border p-5 space-y-2 ${
                result.riskBand === 'high-indicators'
                  ? 'border-[#FCA5A5] dark:border-[#EF4444]/40 bg-[#FEF2F2] dark:bg-[#EF4444]/10'
                  : result.riskBand === 'moderate-indicators'
                  ? 'border-[#FCD34D] dark:border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#F59E0B]/10'
                  : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]'
              }`}
            >
              <div className="flex items-center gap-2 font-heading text-base font-bold">
                {result.riskBand === 'no-known-indicators' ? (
                  <CheckCircle2 size={18} className="text-[#059669] dark:text-[#10B981]" />
                ) : (
                  <AlertTriangle
                    size={18}
                    className={
                      result.riskBand === 'high-indicators'
                        ? 'text-[#B91C1C] dark:text-[#EF4444]'
                        : 'text-[#B45309] dark:text-[#F59E0B]'
                    }
                  />
                )}
                <span>
                  {result.riskBand === 'high-indicators'
                    ? 'High-Risk Fraud Indicators Matched'
                    : result.riskBand === 'moderate-indicators'
                    ? 'Moderate Risk Indicators Matched'
                    : 'No Known Fraud Indicators Matched (Caution Still Required)'}
                </span>
              </div>
              <p className="text-xs text-[#475569] dark:text-[#D1D5DB] leading-relaxed">{result.disclaimer}</p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    saveHandoff('trustcheck_prefill', { query: input.trim().slice(0, 140) });
                    recordActivityEvent({
                      category: 'security',
                      title: 'ScamShield finding sent to TrustCheck',
                      detail: `${result.indicators.length} indicator(s) forwarded for infrastructure check`,
                      route: '/guardian?tab=trustcheck',
                      severity: result.riskBand === 'high-indicators' ? 'warning' : 'info',
                    });
                    navigate('/guardian?tab=trustcheck');
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold hover:border-[#059669]/50 cursor-pointer"
                >
                  <span>Verify in TrustCheck</span>
                  <ArrowUpRight size={13} />
                </button>
                {result.riskBand === 'high-indicators' && (
                  <button
                    type="button"
                    onClick={() => {
                      saveHandoff('sos_prefill', {
                        title: 'Suspicious fraud / phishing attempt',
                        asset: input.trim().slice(0, 100),
                        summary: `ScamShield matched ${result.indicators.length} high-risk indicator(s).`,
                      });
                      navigate('/guardian?tab=sos');
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#B91C1C] px-3.5 text-xs font-semibold text-white cursor-pointer"
                  >
                    <span>Open SOS Containment</span>
                  </button>
                )}
              </div>
            </div>

            {result.indicators.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="font-heading text-sm font-bold">Matched Evidence ({result.indicators.length})</h2>
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
                  {result.indicators.map((ind) => (
                    <div key={ind.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold">{ind.label}</span>
                        <span
                          className={`font-mono text-[11px] font-semibold uppercase ${
                            ind.severity === 'high'
                              ? 'text-[#B91C1C] dark:text-[#EF4444]'
                              : 'text-[#B45309] dark:text-[#F59E0B]'
                          }`}
                        >
                          {ind.severity}
                        </span>
                      </div>
                      <div className="font-mono text-xs text-[#B45309] dark:text-[#F59E0B] break-all">
                        Matched: {ind.evidence}
                      </div>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{ind.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-2.5">
                <div className="flex items-center gap-1.5 font-heading text-sm font-bold text-[#059669] dark:text-[#10B981]">
                  <HelpCircle size={15} /> Known vs Unknown
                </div>
                <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                  {result.knownFacts.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                  {result.unknowns.map((u) => (
                    <li key={u} className="text-[#B45309] dark:text-[#F59E0B]">
                      {u}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-2.5">
                <div className="font-heading text-sm font-bold">Recommended Next Steps</div>
                <ul className="list-disc pl-4 space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                  {result.nextSteps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Recent Local Checks */}
        {history.length > 0 && (
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 sm:p-5 space-y-3">
            <h2 className="font-heading text-sm font-bold">Recent Local Checks</h2>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
              {history.map((h, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setInput(h.snippet)}
                  className="w-full text-left flex min-h-[44px] items-center justify-between gap-3 py-2 text-xs hover:text-[#059669] dark:hover:text-[#10B981] cursor-pointer"
                >
                  <span className="truncate text-[#475569] dark:text-[#94A3B8]">{h.snippet}</span>
                  <span className="font-mono text-[11px] shrink-0 text-[#64748B]">{h.riskBand}</span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default ScamShieldPage;
