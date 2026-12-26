import React from 'react';
import { Link } from 'react-router-dom';
import WebsiteLayout from './WebsiteLayout';
import scamBanner from '../../assets/images/scamshield_editorial_banner_1796769602642.jpg';

export const WebsiteFeaturesPage: React.FC = () => {
  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-12">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
            Platform Capabilities
          </div>
          <h1 className="font-heading text-3xl font-extrabold">Built for daily security, learning, and revenue</h1>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] grid md:grid-cols-12">
          <div className="md:col-span-5 bg-[#102A22]">
            <img
              src={scamBanner}
              alt="TECHNOVA ScamShield verification banner"
              referrerPolicy="no-referrer"
              className="h-full min-h-[220px] w-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 space-y-3">
            <h2 className="font-heading text-xl font-bold">
              Multilingual Security Intelligence + Evidence-Led Scam Defence
            </h2>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Non-technical founders and everyday smartphone users can inspect websites and get plain-language explanations of risks and fixes in English, Nigerian Pidgin, or Ibibio—alongside ScamShield checks that never treat missing warnings as proof of safety.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/scamshield" className="text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline">
                Try ScamShield →
              </Link>
              <Link to="/scanner" className="text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline">
                Open Vulnerability Scanner →
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {[
            {
              title: 'Unified AI Credit Economy',
              detail:
                'Every account starts with monthly starter AI credits. Costs are disclosed upfront before running an AI Explainer or AI Tutor operation, with atomic backend tracking preventing duplicate deductions.',
              to: '/billing',
            },
            {
              title: 'Verified Digital Marketplace & 20% Affiliate Network',
              detail:
                'Creators and developers publish legitimate tools, source-code bundles, e-books, and exam study kits. Referrers earn a configurable 20% commission strictly after verified payment confirmation.',
              to: '/marketplace',
            },
            {
              title: 'Institutional Schools & Enterprise Workspaces',
              detail:
                'Secondary schools, universities, academies, and businesses manage student/staff seats, role assignments, and learning analytics in shared organization workspaces.',
              to: '/organizations',
            },
            {
              title: 'Genuine Verifiable Certificates',
              detail:
                'Passing paid or free assessments generates an auditable certificate code verifiable by employers or schools at /verify.',
              to: '/education',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-2.5"
            >
              <h3 className="font-heading text-lg font-bold">{f.title}</h3>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">{f.detail}</p>
              <Link to={f.to} className="inline-block text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline">
                Launch feature →
              </Link>
            </div>
          ))}
        </div>
      </div>
    </WebsiteLayout>
  );
};

export default WebsiteFeaturesPage;
