import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, Users, Wallet, ShieldCheck, ArrowUpRight } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';

interface ReferralSignup {
  id: string;
  full_name: string;
  subscription_tier: string;
  created_at: string;
}

interface AffiliateConversion {
  id: string;
  gross_amount_ngn: number;
  commission_rate: number;
  commission_ngn: number;
  status: string;
  created_at: string;
}

interface WithdrawalRecord {
  id: string;
  source_account: string;
  amount_ngn: number;
  destination_provider: string;
  destination_account: string;
  destination_name: string;
  status: string;
  admin_notes?: string | null;
  created_at: string;
}

export const AffiliatesPage: React.FC = () => {
  const { user, refreshMe } = useAuthStore();
  const { triggerHaptic } = useAppStore();

  const [affiliateRate, setAffiliateRate] = useState(20);
  const [minWithdraw, setMinWithdraw] = useState(2000);
  const [referrals, setReferrals] = useState<ReferralSignup[]>([]);
  const [conversions, setConversions] = useState<AffiliateConversion[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);

  const [copied, setCopied] = useState(false);
  const [sponsorCode, setSponsorCode] = useState('');
  const [sourceAccount, setSourceAccount] = useState<'affiliate_earnings' | 'marketplace_earnings'>('affiliate_earnings');
  const [amountNgn, setAmountNgn] = useState('2000');
  const [provider, setProvider] = useState('OPay');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const ov = await api.get('/commerce/overview');
      setAffiliateRate(ov.data?.affiliateRatePercent ?? 20);
      setMinWithdraw(ov.data?.minWithdrawalNgn ?? 2000);
      setReferrals(ov.data?.referrals || []);
      setConversions(ov.data?.affiliateConversions || []);
      setWithdrawals(ov.data?.withdrawals || []);
    } catch {
      // handled silently
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const referralUrl = user ? `${window.location.origin}/account?ref=${user.referral_code}` : '';

  const copyReferral = () => {
    if (!referralUrl) return;
    triggerHaptic();
    navigator.clipboard?.writeText(referralUrl).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleApplySponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.post('/affiliates/apply-code', { referralCode: sponsorCode });
      setSponsorCode('');
      setMsg('Referral attribution linked successfully.');
      await refreshMe();
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Could not apply referral code.'
      );
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      await api.post('/affiliates/withdrawals', {
        sourceAccount,
        amountNgn: Number(amountNgn),
        provider,
        accountNumber,
        accountName,
      });
      setMsg('Withdrawal request submitted for administrator review and manual payout.');
      setAccountNumber('');
      await refreshMe();
      await loadData();
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to submit withdrawal request.'
      );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold">TECHNOVA Affiliate Network</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Earn a configurable {affiliateRate}% commission on verified paid subscriptions, credit packs, marketplace orders &amp; certifications.
            </p>
          </div>
          {!user && (
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E]"
            >
              Sign In to Access Affiliate Link
            </Link>
          )}
        </div>

        {user && (
          <>
            {/* Referral Link + Commission Summary */}
            <section className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-heading text-sm font-bold">Your Unique Referral Link</span>
                  <span className="font-mono text-xs font-bold text-[#059669] dark:text-[#10B981]">
                    {user.referral_code}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-2.5">
                  <input
                    readOnly
                    value={referralUrl}
                    aria-label="Affiliate referral URL"
                    className="flex-1 bg-transparent font-mono text-xs outline-none min-w-0"
                  />
                  <button
                    type="button"
                    onClick={copyReferral}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#059669] dark:bg-[#10B981] px-3 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>

                <div className="flex items-start gap-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  <ShieldCheck size={14} className="shrink-0 mt-0.5 text-[#059669] dark:text-[#10B981]" />
                  <span>
                    Integrity policy: Commissions credit only after an administrator verifies the referred customer&apos;s payment. Refunds reverse the associated commission; self-referrals are blocked.
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Affiliate Balance</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                    ₦{user.affiliate_earnings_ngn.toLocaleString('en-NG')}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-1">{conversions.length} verified payouts</div>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Marketplace Sales</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                    ₦{user.marketplace_earnings_ngn.toLocaleString('en-NG')}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-1">{referrals.length} referred signups</div>
                </div>
              </div>
            </section>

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

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Withdrawal Form + Sponsor Attribution */}
              <div className="lg:col-span-5 space-y-5">
                <form
                  onSubmit={handleWithdraw}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3.5"
                >
                  <div className="flex items-center gap-2 font-heading text-sm font-bold">
                    <Wallet size={16} className="text-[#059669] dark:text-[#10B981]" />
                    <span>Request Payout Withdrawal</span>
                  </div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Minimum payout threshold: ₦{minWithdraw.toLocaleString('en-NG')}. Requests enter the administrator payout queue.
                  </p>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Earnings Source</span>
                    <select
                      value={sourceAccount}
                      onChange={(e) =>
                        setSourceAccount(e.target.value as 'affiliate_earnings' | 'marketplace_earnings')
                      }
                      className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                    >
                      <option value="affiliate_earnings">
                        Affiliate Earnings (₦{user.affiliate_earnings_ngn.toLocaleString('en-NG')})
                      </option>
                      <option value="marketplace_earnings">
                        Marketplace Earnings (₦{user.marketplace_earnings_ngn.toLocaleString('en-NG')})
                      </option>
                    </select>
                  </label>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Amount (NGN)</span>
                      <input
                        type="number"
                        min={minWithdraw}
                        value={amountNgn}
                        onChange={(e) => setAmountNgn(e.target.value)}
                        required
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium">Bank / Wallet</span>
                      <input
                        value={provider}
                        onChange={(e) => setProvider(e.target.value)}
                        required
                        placeholder="OPay / GTBank"
                        className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Account Number</span>
                    <input
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      required
                      minLength={10}
                      placeholder="10-digit account number"
                      className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium">Account Name</span>
                    <input
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      required
                      placeholder="Beneficiary legal name"
                      className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                    />
                  </label>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    <span>Submit Withdrawal Request</span>
                    <ArrowUpRight size={14} />
                  </button>
                </form>

                {!user.referred_by_user_id && (
                  <form
                    onSubmit={handleApplySponsor}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                  >
                    <div className="font-heading text-sm font-bold">Referred by a Partner?</div>
                    <div className="flex gap-2">
                      <input
                        value={sponsorCode}
                        onChange={(e) => setSponsorCode(e.target.value.toUpperCase())}
                        required
                        placeholder="TN-XXXXXX"
                        className="flex-1 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-xl border border-[#059669] px-3.5 text-xs font-semibold text-[#059669] cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Conversions & Withdrawals History */}
              <div className="lg:col-span-7 space-y-5">
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E252E] flex items-center justify-between">
                    <span className="font-heading text-sm font-bold">Verified Commission Conversions</span>
                    <Users size={15} className="text-[#64748B]" />
                  </div>
                  {conversions.length === 0 ? (
                    <div className="p-5 text-xs text-[#64748B]">
                      No verified affiliate commissions yet. Commissions appear here once a referred user&apos;s payment is confirmed.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                      {conversions.map((c) => (
                        <div key={c.id} className="px-5 py-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-medium">
                              {c.commission_rate}% on ₦{c.gross_amount_ngn.toLocaleString('en-NG')} purchase
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              Status: {c.status} · {new Date(c.created_at).toLocaleDateString()}
                            </div>
                          </div>
                          <span className="font-mono font-bold text-[#059669] dark:text-[#10B981]">
                            +₦{c.commission_ngn.toLocaleString('en-NG')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E252E] font-heading text-sm font-bold">
                    Withdrawal History
                  </div>
                  {withdrawals.length === 0 ? (
                    <div className="p-5 text-xs text-[#64748B]">No withdrawal requests submitted yet.</div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                      {withdrawals.map((w) => (
                        <div key={w.id} className="px-5 py-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-semibold">
                              {w.destination_provider} · {w.destination_account} ({w.destination_name})
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              {w.source_account.replace('_', ' ')} · {w.status}
                              {w.admin_notes ? ` · ${w.admin_notes}` : ''}
                            </div>
                          </div>
                          <span className="font-mono font-bold">₦{w.amount_ngn.toLocaleString('en-NG')}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default AffiliatesPage;
