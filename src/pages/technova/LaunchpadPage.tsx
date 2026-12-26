import React, { useState } from 'react';
import { Briefcase, Copy, Plus, Trash2, Check } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { useAppStore } from '../../store/appStore';

interface InvoiceItem {
  id: string;
  customer: string;
  phone: string;
  item: string;
  amountNgn: number;
  status: 'pending' | 'confirmed-by-merchant';
  createdAt: string;
}

export const LaunchpadPage: React.FC = () => {
  const [customer, setCustomer] = useState('');
  const [phone, setPhone] = useState('');
  const [item, setItem] = useState('');
  const [amount, setAmount] = useState('');
  const [copied, setCopied] = useState(false);
  const { addNotification, triggerHaptic } = useAppStore();

  const [invoices, setInvoices] = useState<InvoiceItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_launchpad_invoices') || '[]');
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

  const handleAdd = (e: React.FormEvent) => {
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

  const toggleStatus = (id: string) => {
    triggerHaptic();
    saveInvoices(
      invoices.map((inv) =>
        inv.id === id
          ? { ...inv, status: inv.status === 'pending' ? 'confirmed-by-merchant' : 'pending' }
          : inv
      )
    );
  };

  const removeInvoice = (id: string) => {
    triggerHaptic();
    saveInvoices(invoices.filter((inv) => inv.id !== id));
  };

  const copyWhatsAppSummary = () => {
    triggerHaptic();
    const lines = invoices.slice(0, 5).map(
      (i) => `• ${i.id}: ${i.item} — ₦${i.amountNgn.toLocaleString('en-NG')} (${i.status})`
    );
    navigator.clipboard?.writeText(`TECHNOVA Business Launchpad Summary:\n${lines.join('\n')}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalPending = invoices
    .filter((i) => i.status === 'pending')
    .reduce((sum, i) => sum + i.amountNgn, 0);
  const totalConfirmed = invoices
    .filter((i) => i.status === 'confirmed-by-merchant')
    .reduce((sum, i) => sum + i.amountNgn, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6">
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            <Briefcase size={15} />
            Business Launchpad MVP
          </div>
          <h1 className="font-heading text-2xl font-bold">Naira-First Invoices &amp; Ledger</h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
            Record NGN (₦) invoices and customer orders. Keep entries pending until you confirm settled funds inside your bank app.
          </p>
        </section>

        {/* Financial Ledger Summary */}
        <section className="grid gap-3 grid-cols-2">
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 sm:p-5">
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Pending Invoices</div>
            <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#B45309] dark:text-[#F59E0B]">
              ₦{totalPending.toLocaleString('en-NG')}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 sm:p-5">
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Merchant-Verified Total</div>
            <div className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
              ₦{totalConfirmed.toLocaleString('en-NG')}
            </div>
          </div>
        </section>

        {/* Add Invoice Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
        >
          <div className="font-heading text-sm font-bold">New Customer Invoice</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Customer name"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Nigerian phone (+234 80...)"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm font-mono outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
            <input
              value={item}
              onChange={(e) => setItem(e.target.value)}
              placeholder="Product or service description"
              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount (NGN)"
                className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm font-mono outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              />
              <button
                type="submit"
                disabled={!customer.trim() || !item.trim() || !amount}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
              >
                <Plus size={16} /> Add
              </button>
            </div>
          </div>
        </form>

        {/* Invoices List */}
        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center space-y-1.5">
            <div className="font-heading text-base font-bold">No invoices recorded yet</div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Add your first customer invoice above to track Naira cash flow and generate WhatsApp summaries.
            </p>
          </div>
        ) : (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-bold">Recorded Invoices ({invoices.length})</h2>
              <button
                type="button"
                onClick={copyWhatsAppSummary}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold cursor-pointer"
              >
                {copied ? <Check size={14} className="text-[#059669]" /> : <Copy size={14} />}
                <span>{copied ? 'Copied for WhatsApp' : 'Copy WhatsApp Summary'}</span>
              </button>
            </div>

            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
              {invoices.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold truncate">
                      {inv.id} · {inv.customer}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      {inv.item} · {inv.phone} · {inv.createdAt}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold tabular-nums">
                      ₦{inv.amountNgn.toLocaleString('en-NG')}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleStatus(inv.id)}
                      className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold cursor-pointer ${
                        inv.status === 'confirmed-by-merchant'
                          ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                          : 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#F59E0B]'
                      }`}
                    >
                      {inv.status === 'confirmed-by-merchant' ? 'Settled' : 'Pending'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeInvoice(inv.id)}
                      aria-label="Delete invoice"
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default LaunchpadPage;
