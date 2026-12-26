import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  BarChart3,
  CheckCircle2,
  XCircle,
  Eye,
  X,
  Landmark,
  Sliders,
  Users,
  Megaphone,
  Wallet,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

interface AdminAnalytics {
  totalUsers: number;
  dau: number;
  paidSubscribers: number;
  freeToPaidPercent: number;
  cancelledSubs: number;
  grossRevenueNgn: number;
  refundsNgn: number;
  paymentFeesNgn: number;
  operatingCostsNgn: number;
  netRevenueNgn: number;
  pendingReviewNgn: number;
  rejectionRatePercent: number;
  aiCreditsPurchased: number;
  aiCreditsConsumed: number;
  marketplaceOrdersCount: number;
  affiliateConversionsCount: number;
  affiliateCommissionsNgn: number;
  organizationsCount: number;
  revenueByPurpose: Array<{ purpose_type: string; count: number; revenue: number }>;
}

interface AdminPayment {
  id: string;
  payment_reference: string;
  user_email: string;
  user_name: string;
  purpose_type: string;
  target_label: string;
  payable_amount_ngn: number;
  sender_reference?: string | null;
  receipt_filename?: string | null;
  status: string;
  admin_notes?: string | null;
  created_at: string;
}

interface ReceivingMethodRow {
  id: string;
  provider: string;
  account_number: string;
  account_holder: string;
  instructions: string;
  active: number;
}

interface AdminPlanRow {
  id: string;
  name: string;
  monthly_price_ngn: number;
  yearly_price_ngn: number;
  monthly_credits: number;
}

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  role: string;
  subscription_tier: string;
  ai_credits_balance: number;
  wallet_balance_ngn: number;
  affiliate_earnings_ngn: number;
  marketplace_earnings_ngn: number;
}

interface WithdrawalRow {
  id: string;
  user_name: string;
  user_email: string;
  source_account: string;
  amount_ngn: number;
  destination_provider: string;
  destination_account: string;
  destination_name: string;
  status: string;
}

interface AdminProductRow {
  id: string;
  title: string;
  seller_name: string;
  price_ngn: number;
  status: string;
  sales_count: number;
}

type AdminTab = 'analytics' | 'payments' | 'accounts' | 'pricing' | 'withdrawals' | 'users' | 'operations';

export const AdminPage: React.FC = () => {
  const { user, refreshMe } = useAuthStore();
  const [tab, setTab] = useState<AdminTab>('payments');

  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [methods, setMethods] = useState<ReceivingMethodRow[]>([]);
  const [plans, setPlans] = useState<AdminPlanRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [products, setProducts] = useState<AdminProductRow[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; actor_email: string; created_at: string }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; contact_email: string; topic: string; message: string; created_at: string }>>([]);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // New Receiving Method Form
  const [newProvider, setNewProvider] = useState('');
  const [newAcctNum, setNewAcctNum] = useState('');
  const [newAcctHolder, setNewAcctHolder] = useState('ANIEBIETABASI ENOBONG ETUKUDO');

  // New Promo Form
  const [promoCode, setPromoCode] = useState('');
  const [promoPct, setPromoPct] = useState('15');

  // Announcement Form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  // Authenticated Receipt Preview
  const [receiptBlobUrl, setReceiptBlobUrl] = useState<string | null>(null);
  const [receiptTitle, setReceiptTitle] = useState('');

  const loadAdmin = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      const [ov, an] = await Promise.all([api.get('/admin/overview'), api.get('/admin/analytics')]);
      setPayments(ov.data.payments || []);
      setMethods(ov.data.receivingMethods || []);
      setPlans(ov.data.plans || []);
      setUsers(ov.data.users || []);
      setWithdrawals(ov.data.withdrawals || []);
      setProducts(ov.data.products || []);
      setSettings(ov.data.settings || {});
      setAuditLogs(ov.data.auditLogs || []);
      setTickets(ov.data.supportTickets || []);
      setAnalytics(an.data.metrics || null);
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Unable to load administrator data.'
      );
    }
  }, [user]);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  const handlePaymentDecision = async (id: string, decision: 'approve' | 'reject' | 'refund') => {
    setErr('');
    setMsg('');
    const adminNotes =
      decision === 'approve'
        ? 'Verified against receiving account'
        : window.prompt(`Optional reason for ${decision}:`) || `${decision} by admin`;

    try {
      await api.post(`/admin/payments/${id}/decision`, { decision, adminNotes });
      setMsg(`Payment marked as ${decision === 'approve' ? 'confirmed' : decision}.`);
      await loadAdmin();
      await refreshMe();
    } catch (error: unknown) {
      setErr(
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Payment update failed.'
      );
    }
  };

  const viewReceipt = async (filename: string, ref: string) => {
    try {
      const res = await api.get(`/commerce/receipts/${encodeURIComponent(filename)}`, { responseType: 'blob' });
      if (receiptBlobUrl) URL.revokeObjectURL(receiptBlobUrl);
      setReceiptBlobUrl(URL.createObjectURL(res.data as Blob));
      setReceiptTitle(ref);
    } catch {
      setErr('Failed to fetch authenticated receipt file.');
    }
  };

  const toggleMethod = async (m: ReceivingMethodRow) => {
    await api.patch(`/admin/receiving-methods/${m.id}`, { active: m.active ? false : true });
    await loadAdmin();
  };

  const addMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/receiving-methods', {
      provider: newProvider,
      accountNumber: newAcctNum,
      accountHolder: newAcctHolder,
    });
    setNewProvider('');
    setNewAcctNum('');
    setMsg('Added new receiving account.');
    await loadAdmin();
  };

  const updatePlan = async (p: AdminPlanRow) => {
    const m = window.prompt(`${p.name} Monthly Price (NGN):`, String(p.monthly_price_ngn));
    if (m === null) return;
    const y = window.prompt(`${p.name} Yearly Price (NGN):`, String(p.yearly_price_ngn));
    if (y === null) return;
    const c = window.prompt(`${p.name} Monthly Credits:`, String(p.monthly_credits));
    if (c === null) return;
    await api.patch(`/admin/plans/${p.id}`, {
      monthlyPriceNgn: Number(m),
      yearlyPriceNgn: Number(y),
      monthlyCredits: Number(c),
    });
    setMsg(`Updated ${p.name} plan pricing.`);
    await loadAdmin();
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.patch('/admin/settings', { settings });
    setMsg('Saved platform configuration settings.');
    await loadAdmin();
  };

  const adjustCredits = async (userId: string) => {
    const val = window.prompt('Enter AI credit adjustment (+50 or -10):');
    if (!val) return;
    const delta = Number(val);
    if (!Number.isFinite(delta) || delta === 0) return;
    await api.post('/admin/credits/adjust', { userId, delta, reason: 'Admin manual credit adjustment' });
    setMsg('Adjusted user AI credits.');
    await loadAdmin();
  };

  const decideWithdrawal = async (id: string, decision: 'paid' | 'rejected') => {
    await api.post(`/admin/withdrawals/${id}/decision`, { decision });
    setMsg(`Withdrawal marked ${decision}.`);
    await loadAdmin();
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
        <Header />
        <main className="flex-1 mx-auto max-w-xl px-4 py-12 text-center space-y-4">
          <Shield size={32} className="mx-auto text-[#B91C1C]" />
          <h1 className="font-heading text-xl font-bold">Administrator Access Required</h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Sign in with an Administrator account on the Account page to verify payments, configure bank accounts, and view revenue analytics.
          </p>
          <Link
            to="/account"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] px-5 text-xs font-semibold text-white"
          >
            Go to Account
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold">Administrator Control Centre</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Verify manual Nigerian bank transfers, manage receiving accounts, configure NGN pricing &amp; audit real business metrics.
            </p>
          </div>
        </div>

        <TechTabs
          tabs={[
            { id: 'payments', label: 'Payments', count: payments.filter((p) => p.status === 'under_review').length, icon: CheckCircle2 },
            { id: 'analytics', label: 'Analytics & Revenue', icon: BarChart3 },
            { id: 'accounts', label: 'Receiving Accounts', icon: Landmark },
            { id: 'pricing', label: 'Plans & Credits', icon: Sliders },
            { id: 'withdrawals', label: 'Withdrawals', count: withdrawals.filter((w) => w.status === 'pending').length, icon: Wallet },
            { id: 'users', label: 'Users & Products', count: users.length, icon: Users },
            { id: 'operations', label: 'Announcements & Logs', icon: Megaphone },
          ]}
          activeId={tab}
          onChange={(id) => setTab(id as AdminTab)}
          ariaLabel="Admin control centre sections"
        />

        {msg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3 text-xs text-[#059669] dark:text-[#10B981]">
            {msg}
          </div>
        )}
        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
            {err}
          </div>
        )}

        {/* TAB 1: ANALYTICS */}
        {tab === 'analytics' && analytics && (
          <section className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Gross Revenue', val: `₦${analytics.grossRevenueNgn.toLocaleString('en-NG')}` },
                { label: 'Refunds', val: `₦${analytics.refundsNgn.toLocaleString('en-NG')}` },
                { label: 'Operating + Fees', val: `₦${(analytics.operatingCostsNgn + analytics.paymentFeesNgn).toLocaleString('en-NG')}` },
                { label: 'Net Revenue', val: `₦${analytics.netRevenueNgn.toLocaleString('en-NG')}` },
                { label: 'Total Users / 24h DAU', val: `${analytics.totalUsers} / ${analytics.dau}` },
                { label: 'Paid Subscribers', val: `${analytics.paidSubscribers} (${analytics.freeToPaidPercent}%)` },
                { label: 'Pending Transfer Queue', val: `₦${analytics.pendingReviewNgn.toLocaleString('en-NG')}` },
                { label: 'Payment Rejection Rate', val: `${analytics.rejectionRatePercent}%` },
                { label: 'AI Credits Issued / Used', val: `${analytics.aiCreditsPurchased} / ${analytics.aiCreditsConsumed}` },
                { label: 'Affiliate Commissions', val: `₦${analytics.affiliateCommissionsNgn.toLocaleString('en-NG')}` },
                { label: 'Cancelled Subs', val: String(analytics.cancelledSubs) },
                { label: 'Organizations', val: String(analytics.organizationsCount) },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4"
                >
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{kpi.label}</div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums">{kpi.val}</div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <h2 className="font-heading text-sm font-bold">Confirmed Revenue by Service Line</h2>
              {analytics.revenueByPurpose.length === 0 ? (
                <p className="text-xs text-[#64748B]">No confirmed payments recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] text-xs">
                  {analytics.revenueByPurpose.map((r) => (
                    <div key={r.purpose_type} className="py-2 flex items-center justify-between">
                      <span className="font-medium capitalize">{r.purpose_type} ({r.count} orders)</span>
                      <span className="font-mono font-bold">₦{r.revenue.toLocaleString('en-NG')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: MANUAL PAYMENT VERIFICATION QUEUE */}
        {tab === 'payments' && (
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E252E] font-heading text-sm font-bold">
              Manual Transfer Verification Queue
            </div>
            {payments.length === 0 ? (
              <div className="p-6 text-xs text-[#64748B]">No checkout records yet.</div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                {payments.map((p) => (
                  <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold">
                        {p.user_name} ({p.user_email}) — {p.target_label}
                      </div>
                      <div className="font-mono text-[11px] text-[#64748B]">
                        {p.payment_reference} · ₦{p.payable_amount_ngn.toLocaleString('en-NG')} · Status: {p.status}
                        {p.sender_reference ? ` · Sender Ref: ${p.sender_reference}` : ''}
                      </div>
                      {p.admin_notes && <div className="text-[11px] text-[#475569]">Note: {p.admin_notes}</div>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {p.receipt_filename && (
                        <button
                          type="button"
                          onClick={() => void viewReceipt(p.receipt_filename!, p.payment_reference)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 font-medium cursor-pointer"
                        >
                          <Eye size={13} />
                          <span>Receipt</span>
                        </button>
                      )}

                      {['awaiting_payment', 'payment_submitted', 'under_review'].includes(p.status) && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handlePaymentDecision(p.id, 'approve')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#059669] dark:bg-[#10B981] px-3 font-semibold text-white dark:text-[#06150E] cursor-pointer"
                          >
                            <CheckCircle2 size={13} />
                            <span>Confirm &amp; Activate</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePaymentDecision(p.id, 'reject')}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#B91C1C]/40 px-3 font-semibold text-[#B91C1C] cursor-pointer"
                          >
                            <XCircle size={13} />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {p.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => void handlePaymentDecision(p.id, 'refund')}
                          className="min-h-[36px] rounded-lg border border-[#F59E0B]/40 px-3 font-semibold text-[#B45309] cursor-pointer"
                        >
                          Refund to Wallet
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: RECEIVING BANK / WALLET ACCOUNTS */}
        {tab === 'accounts' && (
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
              {methods.map((m) => (
                <div key={m.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold">
                      {m.provider} · <span className="font-mono">{m.account_number}</span>
                    </div>
                    <div className="text-[#64748B]">{m.account_holder}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleMethod(m)}
                    className={`min-h-[36px] rounded-lg px-3 font-semibold cursor-pointer ${
                      m.active
                        ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                        : 'bg-[#FEF2F2] text-[#B91C1C]'
                    }`}
                  >
                    {m.active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>

            <form
              onSubmit={addMethod}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
            >
              <div className="font-heading text-sm font-bold">Add Receiving Bank / Wallet</div>
              <input
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                required
                placeholder="Provider (e.g. Kuda, Access Bank)"
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              />
              <input
                value={newAcctNum}
                onChange={(e) => setNewAcctNum(e.target.value)}
                required
                placeholder="Account Number"
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
              />
              <input
                value={newAcctHolder}
                onChange={(e) => setNewAcctHolder(e.target.value)}
                required
                placeholder="Account Holder Legal Name"
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Add Receiving Method
              </button>
            </form>
          </section>
        )}

        {/* TAB 4: PRICING, CREDITS, PROMOS & SETTINGS */}
        {tab === 'pricing' && (
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-4">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                <div className="px-5 py-3.5 font-heading text-sm font-bold">Subscription Tiers</div>
                {plans.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold">{p.name}</div>
                      <div className="font-mono text-[#64748B]">
                        ₦{p.monthly_price_ngn.toLocaleString('en-NG')}/mo · ₦{p.yearly_price_ngn.toLocaleString('en-NG')}/yr · {p.monthly_credits} credits
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void updatePlan(p)}
                      className="min-h-[36px] rounded-lg border border-[#E2E8F0] px-3 font-semibold cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api.post('/admin/promotions', { code: promoCode, discountPercent: Number(promoPct) });
                  setPromoCode('');
                  setMsg('Promotional discount saved.');
                }}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
              >
                <div className="font-heading text-sm font-bold">Create Promo Code</div>
                <div className="flex gap-2">
                  <input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    required
                    placeholder="CODE (e.g. SCHOOL25)"
                    className="flex-1 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={promoPct}
                    onChange={(e) => setPromoPct(e.target.value)}
                    className="w-24 min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            </div>

            <form
              onSubmit={saveSettings}
              className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
            >
              <div className="font-heading text-sm font-bold">Global Rates, Commissions &amp; Costs</div>
              {[
                { key: 'affiliate_commission_percent', label: 'Affiliate Commission (%)' },
                { key: 'marketplace_commission_percent', label: 'Marketplace Commission (%)' },
                { key: 'min_withdrawal_ngn', label: 'Minimum Withdrawal (NGN)' },
                { key: 'ai_cost_scanner_explain', label: 'Scanner AI Explain Cost (Credits)' },
                { key: 'ai_cost_academy_tutor', label: 'Academy AI Tutor Cost (Credits)' },
                { key: 'operating_cost_monthly_ngn', label: 'Monthly Operating Costs (NGN)' },
              ].map((item) => (
                <label key={item.key} className="flex items-center justify-between gap-3 text-xs">
                  <span>{item.label}</span>
                  <input
                    value={settings[item.key] || ''}
                    onChange={(e) => setSettings((s) => ({ ...s, [item.key]: e.target.value }))}
                    className="w-32 min-h-[38px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs text-right"
                  />
                </label>
              ))}
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Save Global Configuration
              </button>
            </form>
          </section>
        )}

        {/* TAB 5: WITHDRAWALS PAYOUTS */}
        {tab === 'withdrawals' && (
          <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
            {withdrawals.length === 0 ? (
              <div className="p-6 text-xs text-[#64748B]">No withdrawal requests submitted yet.</div>
            ) : (
              withdrawals.map((w) => (
                <div key={w.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold">
                      {w.user_name} — ₦{w.amount_ngn.toLocaleString('en-NG')} ({w.source_account})
                    </div>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      {w.destination_provider} · {w.destination_account} · {w.destination_name} · {w.status}
                    </div>
                  </div>
                  {w.status === 'pending' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void decideWithdrawal(w.id, 'paid')}
                        className="min-h-[36px] rounded-lg bg-[#059669] px-3 font-semibold text-white cursor-pointer"
                      >
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        onClick={() => void decideWithdrawal(w.id, 'rejected')}
                        className="min-h-[36px] rounded-lg border border-[#B91C1C]/40 px-3 font-semibold text-[#B91C1C] cursor-pointer"
                      >
                        Reject &amp; Return
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        )}

        {/* TAB 6: USERS & MARKETPLACE MODERATION */}
        {tab === 'users' && (
          <section className="space-y-5">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] dark:border-[#1E252E] text-[11px] text-[#64748B]">
                  <tr>
                    <th className="px-4 py-2.5">User</th>
                    <th className="px-4 py-2.5">Role / Tier</th>
                    <th className="px-4 py-2.5 text-right">AI Credits</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold">{u.full_name}</div>
                        <div className="text-[11px] text-[#64748B]">{u.email}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {u.role} · {u.subscription_tier}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono">{u.ai_credits_balance}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void adjustCredits(u.id)}
                          className="rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                        >
                          Adjust Credits
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
              <div className="px-5 py-3 font-heading text-sm font-bold">Marketplace Product Moderation</div>
              {products.map((p) => (
                <div key={p.id} className="px-5 py-3 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold">{p.title}</span> by {p.seller_name} · ₦
                    {p.price_ngn.toLocaleString('en-NG')} ({p.status})
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/admin/marketplace/products/${p.id}`, {
                        status: p.status === 'published' ? 'hidden' : 'published',
                      });
                      await loadAdmin();
                    }}
                    className="rounded-lg border border-[#E2E8F0] px-3 py-1 font-semibold cursor-pointer"
                  >
                    {p.status === 'published' ? 'Hide' : 'Publish'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 7: ANNOUNCEMENTS, TICKETS & AUDIT LOGS */}
        {tab === 'operations' && (
          <section className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.post('/admin/announcements', { title: annTitle, body: annBody });
                setAnnTitle('');
                setAnnBody('');
                setMsg('Announcement published to users.');
                await loadAdmin();
              }}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
            >
              <div className="font-heading text-sm font-bold">Broadcast Platform Announcement</div>
              <input
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                required
                placeholder="Announcement headline"
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              />
              <textarea
                rows={3}
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                required
                placeholder="Message to show on user dashboards and website..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl bg-[#059669] text-xs font-semibold text-white cursor-pointer"
              >
                Publish Announcement
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-2">
                <div className="font-heading text-sm font-bold">Support Tickets ({tickets.length})</div>
                {tickets.slice(0, 6).map((t) => (
                  <div key={t.id} className="text-xs border-t border-[#E2E8F0] dark:border-[#1E252E] pt-2">
                    <span className="font-semibold">{t.topic}</span> · {t.contact_email}
                    <p className="text-[#64748B]">{t.message}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-2">
                <div className="font-heading text-sm font-bold">Recent Audit Logs</div>
                <div className="max-h-60 overflow-y-auto divide-y divide-[#E2E8F0] dark:divide-[#1E252E] text-[11px] font-mono">
                  {auditLogs.slice(0, 20).map((a) => (
                    <div key={a.id} className="py-1.5 flex justify-between gap-2">
                      <span>
                        {a.action} · {a.actor_email || 'system'}
                      </span>
                      <span className="text-[#64748B]">{new Date(a.created_at).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {receiptBlobUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold">Receipt · {receiptTitle}</span>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(receiptBlobUrl);
                  setReceiptBlobUrl(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <img src={receiptBlobUrl} alt={`Receipt ${receiptTitle}`} className="max-h-[75vh] w-full object-contain rounded-lg" />
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default AdminPage;
