import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import WebsiteLayout from './WebsiteLayout';
import api from '../../services/api';

interface PlanRow {
  id: string;
  name: string;
  tagline: string;
  monthly_price_ngn: number;
  yearly_price_ngn: number;
  monthly_credits: number;
  daily_scan_limit: number;
  features_json: string;
}

export const WebsitePricingPage: React.FC = () => {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');

  useEffect(() => {
    api
      .get('/public/catalog')
      .then((res) => setPlans(res.data?.plans || []))
      .catch(() => setPlans([]));
  }, []);

  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
              Transparent Naira Pricing
            </div>
            <h1 className="font-heading text-3xl font-extrabold">Simple plans that grow with your work</h1>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
              Start free with core tools and 25 monthly AI credits. Upgrade cleanly inside your signed-in workspace when you need higher limits or seller privileges.
            </p>
          </div>

          <div className="inline-grid grid-cols-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-1">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold cursor-pointer ${
                cycle === 'monthly'
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={`min-h-[40px] rounded-lg px-4 text-xs font-semibold cursor-pointer ${
                cycle === 'yearly'
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              Yearly (2 Months Free)
            </button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((p) => {
            const price = cycle === 'yearly' ? p.yearly_price_ngn : p.monthly_price_ngn;
            const features: string[] = (() => {
              try {
                return JSON.parse(p.features_json);
              } catch {
                return [];
              }
            })();

            return (
              <div
                key={p.id}
                className={`rounded-2xl border p-6 flex flex-col justify-between gap-6 ${
                  p.id === 'plus'
                    ? 'border-[#059669] dark:border-[#10B981] bg-[#FFFFFF] dark:bg-[#11151B]'
                    : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="font-heading text-lg font-bold">{p.name}</div>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">{p.tagline}</p>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-extrabold tabular-nums">
                      ₦{price.toLocaleString('en-NG')}
                    </span>
                    <span className="text-xs text-[#64748B]">/{cycle === 'yearly' ? 'year' : 'month'}</span>
                  </div>

                  <div className="text-xs font-mono text-[#059669] dark:text-[#10B981]">
                    {p.monthly_credits} AI credits/mo · {p.daily_scan_limit} scans/day
                  </div>

                  <ul className="space-y-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                    {features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check size={14} className="shrink-0 mt-0.5 text-[#059669] dark:text-[#10B981]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={`/billing?plan=${p.id}&cycle=${cycle}`}
                  className={`flex min-h-[44px] items-center justify-center rounded-xl text-xs font-semibold ${
                    p.id === 'free'
                      ? 'border border-[#E2E8F0] dark:border-[#1E252E]'
                      : 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  }`}
                >
                  {p.id === 'free' ? 'Start Free in App' : `Select ${p.name}`}
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </WebsiteLayout>
  );
};

export default WebsitePricingPage;
