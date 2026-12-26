import React from 'react';
import { Link } from 'react-router-dom';
import WebsiteLayout from './WebsiteLayout';
import { ShieldCheck, Target, Compass } from 'lucide-react';

export const WebsiteAboutPage: React.FC = () => {
  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-10">
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
            About TECHNOVA
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold">
            Built to turn Nigerian digital ambition into verifiable outcomes.
          </h1>
          <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed">
            Too many talented people across Nigeria learn skills without proof, fall prey to avoidable online fraud, or manage small businesses manually across scattered chat threads. TECHNOVA unifies digital protection, practical training, business tooling, and commercial monetization in one cohesive ecosystem.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Target,
              title: 'Practical First',
              body: 'Every Verse exists to solve a concrete problem: blocking a scam, diagnosing a site vulnerability, issuing a real Naira invoice, or proving technical competence.',
            },
            {
              icon: ShieldCheck,
              title: 'Radical Honesty',
              body: 'We never fabricate certificates, verification claims, or payment confirmations. Paid subscriptions and products activate strictly after real payment verification.',
            },
            {
              icon: Compass,
              title: 'Low-Data Resilient',
              body: 'Designed for real Nigerian mobile networks, intermittent power, and everyday Android devices without bloated visual clutter.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-2.5"
              >
                <Icon size={20} className="text-[#059669] dark:text-[#10B981]" />
                <h2 className="font-heading text-base font-bold">{item.title}</h2>
                <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-heading text-lg font-bold">Explore every live TECHNOVA workspace</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Browse security scanners, learning academies, freelance milestones, civic pulse tools, and developer suites.
            </p>
          </div>
          <Link
            to="/site/ecosystem"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E]"
          >
            Explore the Ecosystem
          </Link>
        </div>
      </div>
    </WebsiteLayout>
  );
};

export default WebsiteAboutPage;
