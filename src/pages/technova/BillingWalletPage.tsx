import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  Coins,
  Check,
  Wallet,
  Sparkles,
  Tag,
  Clock,
  Eye,
  X,
  AlertTriangle,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import ManualPaymentModal, { PaymentRequestRecord, ReceivingMethod } from '../../components/ManualPaymentModal';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface Plan {
  id: string;
  name: string;
  tagline: string;
  monthly_price_ngn: number;
  yearly_price_ngn: number;
  monthly_credits: number;
  features_json: string;
}

interface CreditPack {
  id: string;
  name: string;
  credits: number;
  price_ngn: number;
}

interface LedgerEntry {
  id: string;
  account_type: string;
  direction: string;
  amount: number;
  verse: string;
  reference: string;
  description: string;
  created_at: string;
}

export const BillingWalletPage: React.FC = () => {
  const { user, refreshMe } = useAuthStore();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [creditPackages, setCreditPackages] = useState<CreditPack[]>([]);
  const [aiCosts, setAiCosts] = useState<{ scannerExplain: number; academyTutor: number }>({
    scannerExplain: 2,
    academyTutor: 1,
  });
  const [payments, setPayments] = useState<PaymentRequestRecord[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [promoCode, setPromoCode] = useState('');
  const [activeTab, setActiveTab] = useState<'plans' | 'credits' | 'ledger'>('plans');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Checkout Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [activePayment, setActivePayment] = useState<PaymentRequestRecord | null>(null);
  const [methods, setMethods] = useState<ReceivingMethod[]>([]);

  // Receipt Preview Blob State
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [receiptTitle, setReceiptTitle] = useState('');

  const loadData = useCallback(async () => {
    try {
      const pub = await api.get('/public/catalog');
      setPlans(pub.data?.plans || []);
      setCreditPackages(pub.data?.creditPackages || []);
      if (pub.data?.aiCosts) setAiCosts(pub.data.aiCosts);

      if (user) {
        const ov = await api.get('/commerce/overview');
        setPayments(ov.data?.payments || []);
        setLedger(ov.data?.ledger || []);
        const rec = await api.get('/commerce/receiving-methods');
        setMethods(rec.data?.methods || []);
      }
    } catch {
      // handled gracefully
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (receiptUrl) URL.revokeObjectURL(receiptUrl);
    };
  }, [receiptUrl]);

  const startCheckout = async (purposeType: 'subscription' | 'credits', targetId: string) => {
    setErrorMsg('');
    setStatusMsg('');
    if (!user) {
      setErrorMsg('Please sign in first on the Account page to create a checkout reference.');
      return;
    }
    try {
      const res = await api.post('/commerce/checkout', {
        purposeType,
        targetId,
        billingCycle,
        promoCode: promoCode.trim() || undefined,
      });
      setActivePayment(res.data.payment);
      setMethods(res.data.methods || []);
      setModalOpen(true);
      await loadData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not create payment checkout.';
      setErrorMsg(msg);
    }
  };

  const resumePaymentModal = async (p: PaymentRequestRecord) => {
    if (methods.length === 0) {
      try {
        const rec = await api.get('/commerce/receiving-methods');
        setMethods(rec.data?.methods || []);
      } catch {
        // ignore
      }
    }
    setActivePayment(p);
    setModalOpen(true);
  };

  const handleCancelSubscription = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.post('/commerce/subscription/cancel');
      await refreshMe();
      setStatusMsg('Subscription cancellation scheduled. Benefits continue until the end of your current period.');
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to cancel subscription.'
      );
    }
  };

  const handleDowngrade = async (targetTier: 'free' | 'plus') => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await api.post('/commerce/subscription/downgrade', { targetTier });
      await refreshMe();
      setStatusMsg(`Downgrade to ${targetTier.toUpperCase()} scheduled for next renewal.`);
    } catch (err: unknown) {
      setErrorMsg(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to schedule downgrade.'
      );
    }
  };

  const viewReceipt = async (filename: string, refCode: string) => {
    try {
      const res = await api.get(`/commerce/receipts/${encodeURIComponent(filename)}`, { responseType: 'blob' });
      if (receiptUrl) URL.revokeObjectURL(receiptUrl);
      const url = URL.createObjectURL(res.data as Blob);
      setReceiptUrl(url);
      setReceiptTitle(refCode);
    } catch {
      setErrorMsg('Unable to load receipt preview.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold">Billing, AI Credits &amp; Unified Wallet</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Transparent NGN pricing, manual Nigerian bank transfer verification, and separated ledger accounts.
            </p>
          </div>
          {!user && (
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E]"
            >
              Sign In to Subscribe
            </Link>
          )}
        </div>

        {/* Separated Balances Summary */}
        {user && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>Current Plan</span>
                <CreditCard size={14} />
              </div>
              <div className="mt-1.5 font-heading text-xl font-bold uppercase text-[#059669] dark:text-[#10B981]">
                {user.subscription_tier}
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                Status: {user.subscription_status}
                {user.pending_downgrade_tier ? ` · Next: ${user.pending_downgrade_tier.toUpperCase()}` : ''}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>AI Credits Balance</span>
                <Sparkles size={14} />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums">{user.ai_credits_balance}</div>
              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                {user.ai_credits_balance <= 5 ? 'Low credits — top up soon' : 'Shared across Verse tools'}
              </div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>Wallet Balance</span>
                <Wallet size={14} />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums">
                ₦{user.wallet_balance_ngn.toLocaleString('en-NG')}
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Refunds &amp; credits</div>
            </div>

            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span>Creator &amp; Affiliate Earnings</span>
                <Coins size={14} />
              </div>
              <div className="mt-1.5 font-mono text-xl font-bold tabular-nums">
                ₦{(user.marketplace_earnings_ngn + user.affiliate_earnings_ngn).toLocaleString('en-NG')}
              </div>
              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                <Link to="/affiliates" className="text-[#059669] dark:text-[#10B981] font-medium">
                  Withdraw earnings →
                </Link>
              </div>
            </div>
          </section>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#10B981]">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
            {errorMsg}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <TechTabs
              tabs={[
                { id: 'plans', label: 'Subscription Plans', icon: CreditCard },
                { id: 'credits', label: 'AI Credit Packs', icon: Coins },
                { id: 'ledger', label: 'Payments & Ledger', icon: Wallet, count: payments.length },
              ]}
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as 'plans' | 'credits' | 'ledger')}
              ariaLabel="Billing and Wallet sections"
            />
          </div>

          <div className="flex items-center gap-2">
            <Tag size={14} className="text-[#64748B]" />
            <input
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Promo code (e.g. LAUNCH20)"
              className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3 font-mono text-xs outline-none focus:border-[#059669]"
            />
          </div>
        </div>

        {/* Plans Tab */}
        {activeTab === 'plans' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-1">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                    billingCycle === 'monthly'
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'text-[#64748B]'
                  }`}
                >
                  Monthly Billing
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('yearly')}
                  className={`min-h-[38px] rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                    billingCycle === 'yearly'
                      ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                      : 'text-[#64748B]'
                  }`}
                >
                  Yearly Billing
                </button>
              </div>

              {user && user.subscription_tier !== 'free' && (
                <div className="flex items-center gap-2">
                  {user.subscription_tier === 'pro' && (
                    <button
                      type="button"
                      onClick={() => void handleDowngrade('plus')}
                      className="min-h-[38px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-medium cursor-pointer"
                    >
                      Schedule Downgrade to Plus
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCancelSubscription()}
                    className="min-h-[38px] rounded-xl border border-[#B91C1C]/30 px-3 text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] cursor-pointer"
                  >
                    Cancel Auto-Renewal
                  </button>
                </div>
              )}
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {plans.map((plan) => {
                const price = billingCycle === 'yearly' ? plan.yearly_price_ngn : plan.monthly_price_ngn;
                const features = JSON.parse(plan.features_json || '[]') as string[];
                const isCurrent = user?.subscription_tier === plan.id;

                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl border p-6 flex flex-col justify-between space-y-5 bg-[#FFFFFF] dark:bg-[#11151B] ${
                      plan.id === 'plus'
                        ? 'border-[#059669] dark:border-[#10B981]'
                        : 'border-[#E2E8F0] dark:border-[#1E252E]'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-heading text-lg font-bold">{plan.name}</h2>
                        {isCurrent && (
                          <span className="text-[11px] font-semibold text-[#059669] dark:text-[#10B981]">
                            Current Tier
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{plan.tagline}</p>

                      <div className="pt-1">
                        <span className="font-mono text-2xl font-bold tabular-nums">
                          {price === 0 ? '₦0' : `₦${price.toLocaleString('en-NG')}`}
                        </span>
                        <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {price === 0 ? ' forever' : billingCycle === 'yearly' ? ' / year' : ' / month'}
                        </span>
                      </div>

                      <div className="text-xs font-medium text-[#059669] dark:text-[#10B981]">
                        {plan.monthly_credits} AI credits included per cycle
                      </div>

                      <ul className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E] text-xs text-[#475569] dark:text-[#94A3B8]">
                        {features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check size={14} className="shrink-0 mt-0.5 text-[#059669] dark:text-[#10B981]" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {plan.id === 'free' ? (
                      <div className="min-h-[44px] flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] text-xs font-semibold text-[#64748B]">
                        Included Default Access
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void startCheckout('subscription', plan.id)}
                        className="w-full min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] hover:opacity-95 cursor-pointer"
                      >
                        {isCurrent ? `Renew ${plan.name}` : `Subscribe to ${plan.name}`}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* AI Credit Packs Tab */}
        {activeTab === 'credits' && (
          <section className="space-y-5">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 text-xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold">Transparent AI Credit Rates</div>
                <p className="text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  Costs are shown upfront before metered AI execution and recorded with duplicate-deduction protection.
                </p>
              </div>
              <div className="flex items-center gap-4 font-mono text-xs">
                <span>Vulnerability AI Explain: {aiCosts.scannerExplain} credits</span>
                <span>Cyber Academy Tutor: {aiCosts.academyTutor} credit</span>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {creditPackages.map((pkg) => (
                <div
                  key={pkg.id}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col justify-between space-y-4"
                >
                  <div>
                    <div className="font-heading text-base font-bold">{pkg.name}</div>
                    <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                      {pkg.credits} Credits
                    </div>
                    <div className="mt-1 font-mono text-sm font-semibold tabular-nums">
                      ₦{pkg.price_ngn.toLocaleString('en-NG')}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void startCheckout('credits', pkg.id)}
                    className="w-full min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    Buy Credit Pack
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Payments & Ledger Tab */}
        {activeTab === 'ledger' && (
          <section className="space-y-6">
            {!user ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-center text-xs text-[#64748B]">
                Sign in to inspect your payment verification history and wallet ledger.
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E252E] font-heading text-sm font-bold">
                    Manual Payment Verification Queue
                  </div>
                  {payments.length === 0 ? (
                    <div className="p-6 text-xs text-[#64748B]">No payment requests created yet.</div>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                      {payments.map((p) => (
                        <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="space-y-1">
                            <div className="font-semibold">
                              {p.target_label}{' '}
                              <span className="font-mono text-[#64748B]">({p.payment_reference})</span>
                            </div>
                            <div className="text-[#64748B] dark:text-[#94A3B8]">
                              Amount: <span className="font-mono font-semibold">₦{p.payable_amount_ngn.toLocaleString('en-NG')}</span> ·{' '}
                              {new Date(p.created_at).toLocaleString()}
                              {p.sender_reference ? ` · Ref: ${p.sender_reference}` : ''}
                            </div>
                            {p.admin_notes && (
                              <div className="text-[11px] text-[#475569] dark:text-[#94A3B8]">Note: {p.admin_notes}</div>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`font-semibold px-2.5 py-1 rounded-lg text-[11px] ${
                                p.status === 'confirmed'
                                  ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                                  : p.status === 'rejected'
                                  ? 'bg-[#FEF2F2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5]'
                                  : 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 text-[#92400E] dark:text-[#FCD34D]'
                              }`}
                            >
                              {p.status.replace('_', ' ')}
                            </span>

                            {['awaiting_payment', 'rejected'].includes(p.status) && (
                              <button
                                type="button"
                                onClick={() => void resumePaymentModal(p)}
                                className="inline-flex items-center gap-1 min-h-[34px] rounded-lg bg-[#059669] dark:bg-[#10B981] px-3 text-[11px] font-semibold text-white dark:text-[#06150E] cursor-pointer"
                              >
                                <Clock size={12} />
                                <span>Submit Transfer</span>
                              </button>
                            )}

                            {p.receipt_filename && (
                              <button
                                type="button"
                                onClick={() => void viewReceipt(p.receipt_filename!, p.payment_reference)}
                                className="inline-flex items-center gap-1 min-h-[34px] rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-medium cursor-pointer"
                              >
                                <Eye size={12} />
                                <span>Receipt</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E252E] font-heading text-sm font-bold">
                    Ledger Transactions (Credits, NGN Wallet &amp; Earnings)
                  </div>
                  {ledger.length === 0 ? (
                    <div className="p-6 text-xs text-[#64748B]">No ledger entries recorded yet.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E2E8F0] dark:border-[#1E252E] text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          <tr>
                            <th className="px-4 py-2.5">Account</th>
                            <th className="px-4 py-2.5">Description</th>
                            <th className="px-4 py-2.5 text-right">Amount</th>
                            <th className="px-4 py-2.5">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                          {ledger.map((l) => (
                            <tr key={l.id}>
                              <td className="px-4 py-2.5 font-mono text-[11px]">{l.account_type}</td>
                              <td className="px-4 py-2.5">{l.description}</td>
                              <td
                                className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                                  l.direction === 'credit'
                                    ? 'text-[#059669] dark:text-[#10B981]'
                                    : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                                }`}
                              >
                                {l.direction === 'credit' ? '+' : '-'}
                                {l.account_type === 'ai_credits'
                                  ? `${l.amount} cr`
                                  : `₦${l.amount.toLocaleString('en-NG')}`}
                              </td>
                              <td className="px-4 py-2.5 text-[11px] text-[#64748B]">
                                {new Date(l.created_at).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {user?.subscription_status === 'grace_period' && (
          <div className="flex items-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#F59E0B]/10 p-3.5 text-xs text-[#92400E] dark:text-[#FCD34D]">
            <AlertTriangle size={16} />
            <span>Your subscription is currently in a grace period. Renew to avoid automatic downgrade to Free.</span>
          </div>
        )}
      </main>

      <ManualPaymentModal
        open={modalOpen}
        payment={activePayment}
        methods={methods}
        onClose={() => setModalOpen(false)}
        onSubmitted={() => {
          void loadData();
          void refreshMe();
        }}
      />

      {receiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold">Receipt · {receiptTitle}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(receiptUrl);
                  setReceiptUrl(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <img src={receiptUrl} alt={`Receipt ${receiptTitle}`} className="max-h-[70vh] w-full object-contain rounded-lg" />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default BillingWalletPage;
