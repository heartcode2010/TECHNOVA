import React, { useState } from 'react';
import { X, Copy, Check, Upload, ShieldAlert, Clock, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { useAppStore } from '../store/appStore';

export interface ReceivingMethod {
  id: string;
  provider: string;
  account_number: string;
  account_holder: string;
  instructions: string;
}

export interface PaymentRequestRecord {
  id: string;
  payment_reference: string;
  purpose_type: string;
  target_id: string;
  target_label: string;
  billing_cycle?: string | null;
  promo_code?: string | null;
  gross_amount_ngn: number;
  discount_ngn: number;
  payable_amount_ngn: number;
  receiving_method_id?: string | null;
  sender_reference?: string | null;
  receipt_filename?: string | null;
  status: string;
  admin_notes?: string | null;
  created_at: string;
}

interface ManualPaymentModalProps {
  open: boolean;
  payment: PaymentRequestRecord | null;
  methods: ReceivingMethod[];
  onClose: () => void;
  onSubmitted: () => void;
}

export const ManualPaymentModal: React.FC<ManualPaymentModalProps> = ({
  open,
  payment,
  methods,
  onClose,
  onSubmitted,
}) => {
  const { triggerHaptic } = useAppStore();
  const [selectedMethodId, setSelectedMethodId] = useState<string>('');
  const [senderRef, setSenderRef] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string>('');
  const [receiptName, setReceiptName] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedDone, setSubmittedDone] = useState(false);

  if (!open || !payment) return null;

  const activeMethodId = selectedMethodId || methods[0]?.id || '';

  const copyText = (key: string, text: string) => {
    triggerHaptic();
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3.5 * 1024 * 1024) {
      setError('Receipt must be 3.5MB or smaller (PNG, JPEG, WEBP, or PDF).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptDataUrl(reader.result);
        setReceiptName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!activeMethodId) {
      setError('Select the receiving account used for your transfer.');
      return;
    }
    if (!senderRef.trim()) {
      setError('Enter the sender bank/wallet transaction reference or narration.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/commerce/payments/${payment.id}/submit`, {
        receivingMethodId: activeMethodId,
        senderReference: senderRef.trim(),
        receiptDataUrl: receiptDataUrl || undefined,
      });
      triggerHaptic();
      setSubmittedDone(true);
      onSubmitted();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to submit payment claim. Please try again.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] p-0 sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manual Bank Transfer Checkout"
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] text-[#0F172A] dark:text-[#F8FAFC] shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-5 py-4">
          <div>
            <h2 className="font-heading text-base font-bold">Manual Transfer Checkout</h2>
            <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">{payment.payment_reference}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#161C24] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {submittedDone ? (
            <div className="space-y-4 text-center py-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]">
                <CheckCircle2 size={24} />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-heading text-lg font-bold">Payment Claim Under Review</h3>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  Reference <span className="font-mono font-semibold text-[#0F172A] dark:text-white">{payment.payment_reference}</span> has been queued for manual administrator verification. Your entitlement will activate immediately once confirmed against our receiving account.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              {/* Amount & Order Summary */}
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Item</span>
                  <span className="text-xs font-semibold text-right">{payment.target_label}</span>
                </div>
                {payment.discount_ngn > 0 && (
                  <div className="flex items-center justify-between gap-2 text-xs text-[#059669] dark:text-[#10B981]">
                    <span>Promo ({payment.promo_code})</span>
                    <span className="font-mono tabular-nums">-₦{payment.discount_ngn.toLocaleString('en-NG')}</span>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                  <span className="text-xs font-semibold">Exact Amount to Transfer</span>
                  <span className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                    ₦{payment.payable_amount_ngn.toLocaleString('en-NG')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Include reference in transfer narration</span>
                  <button
                    type="button"
                    onClick={() => copyText('ref', payment.payment_reference)}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer"
                  >
                    {copiedId === 'ref' ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedId === 'ref' ? 'Copied' : 'Copy Ref'}</span>
                  </button>
                </div>
              </div>

              {/* Authenticated Receiving Accounts */}
              <div className="space-y-2">
                <div className="text-xs font-semibold">1. Transfer to an official receiving account</div>
                {methods.length === 0 ? (
                  <p className="text-xs text-[#B91C1C]">No active receiving accounts configured. Contact support.</p>
                ) : (
                  <div className="space-y-2">
                    {methods.map((m) => {
                      const selected = activeMethodId === m.id;
                      return (
                        <div
                          key={m.id}
                          onClick={() => setSelectedMethodId(m.id)}
                          className={`rounded-xl border p-3.5 transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5]/60 dark:bg-[#10B981]/10'
                              : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold">{m.provider}</div>
                              <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{m.account_holder}</div>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold tabular-nums">{m.account_number}</span>
                              <button
                                type="button"
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  copyText(m.id, m.account_number);
                                }}
                                aria-label={`Copy ${m.provider} account number`}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#090B0E] cursor-pointer"
                              >
                                {copiedId === m.id ? <Check size={13} className="text-[#059669]" /> : <Copy size={13} />}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Security Warning */}
              <div className="flex items-start gap-2.5 rounded-xl border border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#F59E0B]/10 p-3 text-[11px] text-[#92400E] dark:text-[#FCD34D]">
                <ShieldAlert size={15} className="shrink-0 mt-0.5" />
                <span>Never enter or share your banking PIN, card CVV, OTP, or BVN. Only submit your transfer reference and optional receipt image/PDF.</span>
              </div>

              {/* Submission Form */}
              <form onSubmit={handleSubmit} className="space-y-3.5">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold">2. Bank / Wallet Transaction Reference</span>
                  <input
                    value={senderRef}
                    onChange={(e) => setSenderRef(e.target.value)}
                    required
                    placeholder="e.g. OPAY-240912-9910 or Session ID"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 font-mono text-xs outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold">3. Payment Receipt (Optional PNG, JPG, WEBP, PDF ≤ 3.5MB)</span>
                  <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#D1D5DB] dark:border-[#374151] bg-[#F8FAFC] dark:bg-[#090B0E] p-3">
                    <Upload size={16} className="shrink-0 text-[#059669] dark:text-[#10B981]" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,application/pdf"
                      onChange={handleFileChange}
                      className="w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#059669]/10 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-[#059669] dark:file:text-[#10B981] cursor-pointer"
                    />
                  </div>
                  {receiptName && <p className="text-[11px] text-[#059669] dark:text-[#10B981]">Attached: {receiptName}</p>}
                </label>

                {error && (
                  <p className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                    {error}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                  <Clock size={13} className="shrink-0" />
                  <span>Receipts assist verification, but access is only unlocked after administrator confirmation.</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || methods.length === 0}
                  className="w-full min-h-[46px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Submitting Payment Claim...' : 'I Have Made This Transfer'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ManualPaymentModal;
