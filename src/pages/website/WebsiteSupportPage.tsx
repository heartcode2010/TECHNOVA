import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Send } from 'lucide-react';
import WebsiteLayout from './WebsiteLayout';
import api from '../../services/api';

const FAQS = [
  {
    q: 'How are Naira payments verified on TECHNOVA?',
    a: 'When you initiate a purchase inside the signed-in app, you receive a unique payment reference and transfer instructions. After sending your bank/wallet reference and optional receipt, an administrator manually verifies the credit and activates your plan, credits, or order.',
  },
  {
    q: 'Does TECHNOVA ask for my banking PIN, OTP, or BVN?',
    a: 'No. TECHNOVA never asks for or stores bank passwords, ATM PINs, OTP codes, full card security codes, or cryptocurrency seed phrases.',
  },
  {
    q: 'What happens if I run out of AI credits?',
    a: 'Free and paid tiers receive monthly AI credits, and you can top up anytime with one-off credit packages. Credit cost is always displayed before running an AI Explainer or Tutor action.',
  },
  {
    q: 'How do employers verify TECHNOVA certificates?',
    a: 'Every genuine completed assessment issues a unique CERT-TN verification code checkable publicly on our Certificate Verification page.',
  },
];

export const WebsiteSupportPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Account & Login');
  const [message, setMessage] = useState('');
  const [sentTicketId, setSentTicketId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.post('/public/support', { email, topic, message });
      setSentTicketId(res.data?.ticketId || 'SUBMITTED');
      setMessage('');
    } catch (err: unknown) {
      const eObj = err as { response?: { data?: { message?: string } }; message?: string };
      setError(eObj.response?.data?.message || eObj.message || 'Unable to send support ticket.');
    }
  };

  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-10">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
            Help &amp; Support
          </div>
          <h1 className="font-heading text-3xl font-extrabold">Answers, Payment Help &amp; Issue Reporting</h1>
        </div>

        <div className="grid gap-8 md:grid-cols-12">
          <div className="md:col-span-6 space-y-4">
            <h2 className="font-heading text-lg font-bold">Frequently Asked Questions</h2>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
              {FAQS.map((item) => (
                <div key={item.q} className="p-5 space-y-1.5">
                  <div className="font-heading text-sm font-bold">{item.q}</div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{item.a}</p>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 flex items-center justify-between text-xs">
              <span>Need to verify a TECHNOVA certificate?</span>
              <Link to="/verify" className="font-semibold text-[#059669] dark:text-[#10B981] hover:underline">
                Open Verifier →
              </Link>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="md:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-4 h-fit"
          >
            <h2 className="font-heading text-lg font-bold">Contact Support / Report a Problem</h2>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Your Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Topic</span>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]"
              >
                <option>Account &amp; Login</option>
                <option>Payment Verification Assistance</option>
                <option>Vulnerability Scanner / Cyber Academy</option>
                <option>Marketplace Dispute / Report Listing</option>
                <option>Institutional &amp; School Onboarding</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Details</span>
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Include payment reference or screen details if relevant (never share passwords or PINs)..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 text-sm outline-none focus:border-[#059669]"
              />
            </label>

            {sentTicketId && (
              <div className="flex items-center gap-2 rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3 text-xs font-semibold text-[#059669] dark:text-[#10B981]">
                <CheckCircle2 size={15} />
                <span>Support ticket saved ({sentTicketId.slice(0, 8)}). An admin will review it in the Operations Console.</span>
              </div>
            )}
            {error && <div className="text-xs text-[#B91C1C] dark:text-[#EF4444]">{error}</div>}

            <button
              type="submit"
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
            >
              <Send size={15} />
              <span>Send Support Request</span>
            </button>
          </form>
        </div>
      </div>
    </WebsiteLayout>
  );
};

export default WebsiteSupportPage;
