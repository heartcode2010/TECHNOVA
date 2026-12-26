import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import WebsiteLayout from './WebsiteLayout';

type LegalTab = 'privacy' | 'terms' | 'refund' | 'acceptable' | 'cookies';

const LEGAL_COPY: Record<LegalTab, { title: string; sections: Array<{ h: string; p: string }> }> = {
  privacy: {
    title: 'Privacy Policy',
    sections: [
      {
        h: '1. Data We Collect',
        p: 'TECHNOVA collects only account details you explicitly provide (name, email, Nigerian phone format, state), workspace activity, and payment verification references/receipts you submit.',
      },
      {
        h: '2. What We Never Collect',
        p: 'TECHNOVA never requests or stores your banking passwords, ATM PINs, OTP codes, BVN/NIN numbers, card CVVs, or wallet seed phrases.',
      },
      {
        h: '3. Data Use & Controls',
        p: 'Your data operates authentication, entitlement accounting, certificate issuance, and support responses. We do not sell user PII to third parties.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    sections: [
      {
        h: '1. Authorized Use Only',
        p: 'The CyberVerse Vulnerability Scanner may only be used on domains or source code you own or have explicit authorization to test. Internal/private network addresses are blocked.',
      },
      {
        h: '2. Marketplace & Affiliate Integrity',
        p: 'Sellers may only list original, legal digital tools, templates, and educational assets. Self-referrals and unverified commission claims are prohibited.',
      },
      {
        h: '3. Certificates',
        p: 'Certificates reflect successful completion of TECHNOVA internal assessments and do not represent unobtained government or third-party accreditation.',
      },
    ],
  },
  refund: {
    title: 'Payment & Refund Policy',
    sections: [
      {
        h: '1. Manual Payment Verification',
        p: 'During our initial commercial release, paid plans, AI credit packages, and marketplace orders are activated only after an administrator verifies receipt against active Nigerian receiving channels.',
      },
      {
        h: '2. Refunds & Disputes',
        p: 'Duplicate transfers or verified marketplace delivery disputes may be refunded by an administrator back to your TECHNOVA wallet or reversed cleanly with an immutable ledger audit entry.',
      },
    ],
  },
  acceptable: {
    title: 'Acceptable Use Policy',
    sections: [
      {
        h: 'Prohibited Content & Behavior',
        p: 'Pirated software, cracked tools, stolen datasets, phishing kits, malware, abusive scraping, and fraudulent payment screenshots are strictly prohibited and result in immediate account suspension.',
      },
    ],
  },
  cookies: {
    title: 'Cookie & Local Storage Policy',
    sections: [
      {
        h: 'Essential Client Storage',
        p: 'TECHNOVA uses local storage strictly for UI theme preferences, Low-Data mode, and offline draft resilience. Financial balances, subscriptions, and payment verification state are governed strictly by the backend database.',
      },
    ],
  },
};

export const WebsiteLegalPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const initialTab = (params.get('tab') as LegalTab) || 'privacy';
  const [tab, setTab] = useState<LegalTab>(LEGAL_COPY[initialTab] ? initialTab : 'privacy');

  useEffect(() => {
    const t = params.get('tab') as LegalTab;
    if (t && LEGAL_COPY[t]) setTab(t);
  }, [params]);

  const doc = LEGAL_COPY[tab];

  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
            Trust &amp; Governance
          </div>
          <h1 className="font-heading text-3xl font-extrabold">Legal &amp; Policy Documentation</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(Object.keys(LEGAL_COPY) as LegalTab[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTab(k);
                setParams({ tab: k });
              }}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold cursor-pointer ${
                tab === k
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]'
              }`}
            >
              {LEGAL_COPY[k].title}
            </button>
          ))}
        </div>

        <article className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 sm:p-8 space-y-5">
          <h2 className="font-heading text-xl font-bold">{doc.title}</h2>
          {doc.sections.map((sec) => (
            <div key={sec.h} className="space-y-1.5">
              <h3 className="font-heading text-sm font-bold">{sec.h}</h3>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">{sec.p}</p>
            </div>
          ))}
        </article>
      </div>
    </WebsiteLayout>
  );
};

export default WebsiteLegalPage;
