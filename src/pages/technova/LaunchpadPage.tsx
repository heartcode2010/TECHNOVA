import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Copy,
  Plus,
  Trash2,
  Check,
  Download,
  Printer,
  Receipt,
  Repeat,
  TrendingUp,
  MessageSquare,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import { useAppStore } from '../../store/appStore';
import { downloadCsv } from '../../utils/platformState';

type LaunchTab = 'invoices' | 'expenses' | 'retainers';

interface InvoiceItem {
  id: string;
  customer: string;
  phone: string;
  item: string;
  amountNgn: number;
  status: 'pending' | 'confirmed-by-merchant';
  createdAt: string;
  monthKey?: string;
}

interface ExpenseItem {
  id: string;
  category: string;
  vendor: string;
  note: string;
  amountNgn: number;
  date: string;
  monthKey: string;
}

interface RetainerItem {
  id: string;
  customer: string;
  phone: string;
  service: string;
  amountNgn: number;
  billingDay: number;
}

const EXPENSE_CATEGORIES = ['Software & Hosting', 'Internet & Data', 'Power & Fuel', 'Hardware', 'Subcontractor', 'Marketing', 'Other'];

function currentMonthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const LaunchpadPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<LaunchTab>('invoices');

  // Invoices
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [item, setItem] = useState('');
  const [amount, setAmount] = useState('');
  const [copied, setCopied] = useState(false);
  const [remindedId, setRemindedId] = useState<string | null>(null);

  // Expenses
  const [expCategory, setExpCategory] = useState('Internet & Data');
  const [expVendor, setExpVendor] = useState('');
  const [expNote, setExpNote] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Retainers
  const [retCustomer, setRetCustomer] = useState('');
  const [retPhone, setRetPhone] = useState('');
  const [retService, setRetService] = useState('');
  const [retAmount, setRetAmount] = useState('');
  const [retDay, setRetDay] = useState('1');
  const [notice, setNotice] = useState('');

  const { addNotification, triggerHaptic } = useAppStore();

  const [invoices, setInvoices] = useState<InvoiceItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_launchpad_invoices') || '[]');
    } catch {
      return [];
    }
  });

  const [expenses, setExpenses] = useState<ExpenseItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_launchpad_expenses') || '[]');
    } catch {
      return [];
    }
  });

  const [retainers, setRetainers] = useState<RetainerItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_launchpad_retainers') || '[]');
    } catch {
      return [];
    }
  });

  const saveInvoices = (next: InvoiceItem[]) => {
    setInvoices(next);
    try {
      localStorage.setItem('technova_launchpad_invoices', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const saveExpenses = (next: ExpenseItem[]) => {
    setExpenses(next);
    try {
      localStorage.setItem('technova_launchpad_expenses', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const saveRetainers = (next: RetainerItem[]) => {
    setRetainers(next);
    try {
      localStorage.setItem('technova_launchpad_retainers', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!customer.trim() || !item.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    triggerHaptic();
    const entry: InvoiceItem = {
      id: `INV-${Date.now().toString().slice(-6)}`,
      customer: customer.trim(),
      phone: phone.trim() || 'Not provided',
      item: item.trim(),
      amountNgn: numeric,
      status: 'pending',
      createdAt: new Date().toLocaleDateString(),
      monthKey: currentMonthKey(),
    };
    saveInvoices([entry, ...invoices]);
    addNotification({
      title: `Invoice ${entry.id} recorded`,
      detail: `${entry.customer} · ₦${entry.amountNgn.toLocaleString('en-NG')} (${entry.item})`,
      category: 'business',
      route: '/launchpad',
    });
    setCustomer('');
    setPhone('');
    setItem('');
    setAmount('');
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(expAmount);
    if (!expVendor.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    triggerHaptic();
    const entry: ExpenseItem = {
      id: `EXP-${Date.now().toString().slice(-6)}`,
      category: expCategory,
      vendor: expVendor.trim(),
      note: expNote.trim(),
      amountNgn: numeric,
      date: new Date().toLocaleDateString(),
      monthKey: currentMonthKey(),
    };
    saveExpenses([entry, ...expenses]);
    setExpVendor('');
    setExpNote('');
    setExpAmount('');
  };

  const handleAddRetainer = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(retAmount);
    if (!retCustomer.trim() || !retService.trim() || !Number.isFinite(numeric) || numeric <= 0) return;
    triggerHaptic();
    const entry: RetainerItem = {
      id: `RET-${Date.now().toString().slice(-5)}`,
      customer: retCustomer.trim(),
      phone: retPhone.trim() || 'Not provided',
      service: retService.trim(),
      amountNgn: numeric,
      billingDay: Math.min(28, Math.max(1, Number(retDay) || 1)),
    };
    saveRetainers([entry, ...retainers]);
    setRetCustomer('');
    setRetPhone('');
    setRetService('');
    setRetAmount('');
  };

  const generateFromRetainer = (ret: RetainerItem) => {
    const entry: InvoiceItem = {
      id: `INV-${Date.now().toString().slice(-6)}`,
      customer: ret.customer,
      phone: ret.phone,
      item: `${ret.service} (Monthly Retainer)`,
      amountNgn: ret.amountNgn,
      status: 'pending',
      createdAt: new Date().toLocaleDateString(),
      monthKey: currentMonthKey(),
    };
    saveInvoices([entry, ...invoices]);
    setNotice(`Generated invoice ${entry.id} for ${ret.customer}.`);
    setActiveTab('invoices');
    setTimeout(() => setNotice(''), 3000);
  };

  const copyOverdueReminder = (inv: InvoiceItem) => {
    const text = `Hello ${inv.customer}, hope your week is going well! Quick friendly reminder regarding invoice ${inv.id} for "${inv.item}" — ₦${inv.amountNgn.toLocaleString('en-NG')} (currently pending). Kindly confirm once transfer is settled so I can update your receipt. Thank you!`;
    navigator.clipboard?.writeText(text);
    setRemindedId(inv.id);
    setTimeout(() => setRemindedId(null), 2200);
  };

  const totalPending = invoices.filter((i) => i.status === 'pending').reduce((s, i) => s + i.amountNgn, 0);
  const totalConfirmed = invoices.filter((i) => i.status === 'confirmed-by-merchant').reduce((s, i) => s + i.amountNgn, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amountNgn, 0);
  const netProfit = totalConfirmed - totalExpenses;

  const monthlySeries = useMemo(() => {
    const map = new Map<string, { month: string; revenue: number; expenses: number }>();
    const mk = currentMonthKey();
    map.set(mk, { month: mk, revenue: 0, expenses: 0 });
    for (const inv of invoices) {
      if (inv.status !== 'confirmed-by-merchant') continue;
      const key = inv.monthKey || mk;
      const cur = map.get(key) || { month: key, revenue: 0, expenses: 0 };
      cur.revenue += inv.amountNgn;
      map.set(key, cur);
    }
    for (const exp of expenses) {
      const key = exp.monthKey || mk;
      const cur = map.get(key) || { month: key, revenue: 0, expenses: 0 };
      cur.expenses += exp.amountNgn;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
  }, [invoices, expenses]);

  const maxBar = Math.max(1, ...monthlySeries.flatMap((m) => [m.revenue, m.expenses]));

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7] dark:bg-[#080B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 space-y-6 pb-24 md:pb-12">
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            <Briefcase size={15} />
            Business Launchpad
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
            Naira Ledger, Expenses &amp; Retainers
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
            Track settled invoices, log expenses, monitor monthly profit/loss, and spin up recurring retainer bills in one tap.
          </p>
        </section>

        {/* Financial Summary KPIs */}
        <section className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 shadow-sm">
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Pending Invoices</div>
            <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#B45309] dark:text-[#F59E0B]">
              ₦{totalPending.toLocaleString('en-NG')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 shadow-sm">
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Settled Revenue</div>
            <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
              ₦{totalConfirmed.toLocaleString('en-NG')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 shadow-sm">
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Logged Expenses</div>
            <div className="mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums text-[#DC2626] dark:text-[#F87171]">
              ₦{totalExpenses.toLocaleString('en-NG')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 shadow-sm">
            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Net Profit / Loss</div>
            <div className={`mt-1 font-mono text-lg sm:text-xl font-bold tabular-nums ${netProfit >= 0 ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#DC2626] dark:text-[#F87171]'}`}>
              {netProfit < 0 ? '-' : ''}₦{Math.abs(netProfit).toLocaleString('en-NG')}
            </div>
          </div>
        </section>

        {notice && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 px-4 py-3 text-xs font-medium text-[#059669] dark:text-[#34D399]">
            {notice}
          </div>
        )}

        <TechTabs
          tabs={[
            { id: 'invoices', label: 'Invoices & Reminders', icon: Receipt },
            { id: 'expenses', label: 'Expenses & P/L', icon: TrendingUp },
            { id: 'retainers', label: 'Recurring Retainers', icon: Repeat },
          ]}
          activeId={activeTab}
          onChange={setActiveTab}
          ariaLabel="Launchpad sections"
        />

        {/* TAB 1: INVOICES */}
        {activeTab === 'invoices' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddInvoice}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-sm"
            >
              <div className="font-heading text-sm font-bold">New Customer Invoice</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Customer name" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]" />
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Nigerian phone (+234 80...)" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm font-mono outline-none focus:border-[#059669]" />
                <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Product or service description" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]" />
                <div className="flex gap-2">
                  <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (NGN)" className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm font-mono outline-none focus:border-[#059669]" />
                  <button type="submit" disabled={!customer.trim() || !item.trim() || !amount} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer">
                    <Plus size={16} /> Add
                  </button>
                </div>
              </div>
            </form>

            {invoices.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B]">
                No invoices recorded yet. Add one above or generate directly from a recurring retainer.
              </div>
            ) : (
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-heading text-sm font-bold">Recorded Invoices ({invoices.length})</h2>
                  <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `technova-invoices-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Invoice ID', 'Customer', 'Phone', 'Item', 'Amount (NGN)', 'Status', 'Created'],
                          invoices.map((i) => [i.id, i.customer, i.phone, i.item, i.amountNgn, i.status, i.createdAt])
                        )
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3 text-xs font-semibold cursor-pointer"
                    >
                      <Download size={13} /> CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3 text-xs font-semibold cursor-pointer"
                    >
                      <Printer size={13} /> Print
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const lines = invoices.slice(0, 5).map((i) => `• ${i.id}: ${i.item} — ₦${i.amountNgn.toLocaleString('en-NG')} (${i.status})`);
                        navigator.clipboard?.writeText(`TECHNOVA Summary:\n${lines.join('\n')}`);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3 text-xs font-semibold cursor-pointer"
                    >
                      {copied ? <Check size={13} className="text-[#059669]" /> : <Copy size={13} />}
                      <span>{copied ? 'Copied' : 'WhatsApp'}</span>
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden shadow-sm">
                  {invoices.map((inv) => (
                    <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-semibold truncate">{inv.id} · {inv.customer}</div>
                        <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {inv.item} · {inv.phone} · {inv.createdAt}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold tabular-nums">₦{inv.amountNgn.toLocaleString('en-NG')}</span>
                        {inv.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => copyOverdueReminder(inv)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-semibold text-[#475569] dark:text-[#CBD5E1] cursor-pointer print:hidden"
                          >
                            <MessageSquare size={12} />
                            <span>{remindedId === inv.id ? 'Copied!' : 'Remind'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            saveInvoices(
                              invoices.map((row) =>
                                row.id === inv.id
                                  ? { ...row, status: row.status === 'pending' ? 'confirmed-by-merchant' : 'pending' }
                                  : row
                              )
                            )
                          }
                          className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold cursor-pointer ${
                            inv.status === 'confirmed-by-merchant'
                              ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                              : 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B]'
                          }`}
                        >
                          {inv.status === 'confirmed-by-merchant' ? 'Settled' : 'Pending'}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveInvoices(invoices.filter((r) => r.id !== inv.id))}
                          aria-label="Delete invoice"
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer print:hidden"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* TAB 2: EXPENSES & PROFIT/LOSS CHART */}
        {activeTab === 'expenses' && (
          <div className="space-y-5">
            {/* Clean Monthly Revenue vs Expense Chart */}
            <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-sm font-bold">Monthly Revenue vs Expenses</h2>
                <div className="flex items-center gap-4 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#10B981]" /> Settled Revenue
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" /> Expenses
                  </span>
                </div>
              </div>
              <div className="flex items-end gap-4 h-36 pt-2">
                {monthlySeries.map((m) => (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <div className="w-full max-w-[76px] flex items-end justify-center gap-1.5 flex-1">
                      <div
                        title={`Revenue: ₦${m.revenue.toLocaleString('en-NG')}`}
                        className="flex-1 rounded-t-md bg-[#10B981] transition-all"
                        style={{ height: `${Math.max(4, Math.round((m.revenue / maxBar) * 100))}%` }}
                      />
                      <div
                        title={`Expenses: ₦${m.expenses.toLocaleString('en-NG')}`}
                        className="flex-1 rounded-t-md bg-[#F59E0B] transition-all"
                        style={{ height: `${Math.max(4, Math.round((m.expenses / maxBar) * 100))}%` }}
                      />
                    </div>
                    <span className="font-mono text-[10px] text-[#64748B]">{m.month}</span>
                  </div>
                ))}
              </div>
            </section>

            <form
              onSubmit={handleAddExpense}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-sm"
            >
              <div className="font-heading text-sm font-bold">Log Business Expense</div>
              <div className="grid gap-3 sm:grid-cols-4">
                <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                  {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input value={expVendor} onChange={(e) => setExpVendor(e.target.value)} placeholder="Vendor / item" className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={expNote} onChange={(e) => setExpNote(e.target.value)} placeholder="Optional note" className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <div className="flex gap-2">
                  <input type="number" min="1" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} placeholder="NGN" className="flex-1 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs" />
                  <button type="submit" className="min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                    Add
                  </button>
                </div>
              </div>
            </form>

            {expenses.length > 0 && (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden shadow-sm">
                <div className="px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#1E252E] flex items-center justify-between">
                  <span className="text-sm font-bold">Expenses ({expenses.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `technova-expenses-${new Date().toISOString().slice(0, 10)}.csv`,
                        ['ID', 'Category', 'Vendor', 'Note', 'Amount (NGN)', 'Date'],
                        expenses.map((e) => [e.id, e.category, e.vendor, e.note, e.amountNgn, e.date])
                      )
                    }
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-semibold cursor-pointer"
                  >
                    <Download size={12} /> CSV
                  </button>
                </div>
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {expenses.map((ex) => (
                    <div key={ex.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold">{ex.vendor} · {ex.category}</div>
                        <div className="text-[#64748B]">{ex.date}{ex.note ? ` · ${ex.note}` : ''}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-[#DC2626] dark:text-[#F87171]">
                          -₦{ex.amountNgn.toLocaleString('en-NG')}
                        </span>
                        <button type="button" aria-label="Delete expense" onClick={() => saveExpenses(expenses.filter((x) => x.id !== ex.id))} className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: RECURRING RETAINERS */}
        {activeTab === 'retainers' && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddRetainer}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-sm"
            >
              <div className="font-heading text-sm font-bold">New Monthly Retainer Template</div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input value={retCustomer} onChange={(e) => setRetCustomer(e.target.value)} placeholder="Client name" className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={retPhone} onChange={(e) => setRetPhone(e.target.value)} placeholder="Phone (+234)" className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs" />
                <input value={retService} onChange={(e) => setRetService(e.target.value)} placeholder="Monthly service" className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input type="number" min="1" value={retAmount} onChange={(e) => setRetAmount(e.target.value)} placeholder="NGN / month" className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs" />
                <div className="flex gap-2">
                  <input type="number" min="1" max="28" value={retDay} onChange={(e) => setRetDay(e.target.value)} title="Day of month" className="w-16 min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 font-mono text-xs text-center" />
                  <button type="submit" className="flex-1 min-h-[42px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                    Save
                  </button>
                </div>
              </div>
            </form>

            {retainers.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B]">
                Save recurring website maintenance, social media, or tutoring retainers here to issue invoices in one click.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {retainers.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-heading text-sm font-bold">{r.customer}</div>
                        <div className="text-xs text-[#64748B]">{r.service} · Day {r.billingDay} monthly</div>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#059669] dark:text-[#10B981]">
                        ₦{r.amountNgn.toLocaleString('en-NG')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => generateFromRetainer(r)}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-3.5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                      >
                        <Repeat size={13} /> Generate Invoice
                      </button>
                      <button type="button" aria-label="Delete retainer" onClick={() => saveRetainers(retainers.filter((x) => x.id !== r.id))} className="text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default LaunchpadPage;
