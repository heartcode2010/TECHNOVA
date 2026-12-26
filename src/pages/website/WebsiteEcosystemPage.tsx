import React from 'react';
import { Link } from 'react-router-dom';
import WebsiteLayout from './WebsiteLayout';

const VERSES = [
  {
    name: 'CyberVerse (Vulnerability Scanner)',
    status: 'Live Now',
    route: '/scanner',
    desc: 'Protected flagship scanner running 45+ passive checks across TLS, HTTP security headers, cookies, secret exposure, and DOM XSS sinks with English, Nigerian Pidgin, and Ibibio AI risk explanations.',
  },
  {
    name: 'Cyber Academy',
    status: 'Live Now',
    route: '/academy',
    desc: 'Interactive security education hub featuring live threat feeds, Training Center, AI Cyber Tutor, Phishing Lab, Cyber Challenges, SME Toolkit, and XP/level progression.',
  },
  {
    name: 'Build Studio, TechLabs & Arena',
    status: 'Live Now',
    route: '/studio',
    desc: 'Build-to-Launch workspace, isolated HTML/CSS/JS sandbox, timed coding & cybersecurity Arena challenges with server-graded leaderboards, and Community Projects.',
  },
  {
    name: 'Freelance Exchange, MicroWorks & Library',
    status: 'Live Now',
    route: '/work',
    desc: 'Publish scoped client jobs, submit bids, track milestone payment-partner status & disputes, run MicroWorks QA tasks, and download SME toolkits.',
  },
  {
    name: 'EduVerse CBT & Campus',
    status: 'Live Now',
    route: '/eduverse',
    desc: 'Timed multi-subject WAEC/JAMB CBT simulator, QuizVerse creator studio, Campus school attendance & grading ledger, Cyber Range labs, and Skill-to-Income roadmaps.',
  },
  {
    name: 'Website Guardian, SOS & TrustCheck',
    status: 'Live Now',
    route: '/guardian',
    desc: 'Real-time website uptime & TLS certificate expiry monitor, digital emergency containment workflows, and evidence-led domain TrustCheck.',
  },
  {
    name: 'Pulse, PriceWatch, Net & Power',
    status: 'Live Now',
    route: '/pulse',
    desc: 'Nigeria-first Naira price benchmarks, live browser latency ping, inverter sizing tools, official .gov.ng CivicTech guides, Local Tech Directory, and Open Innovation Exchange.',
  },
  {
    name: 'Nexora, AI Document Studio & LocalVoice',
    status: 'Live Now',
    route: '/creator-studio',
    desc: 'Creator script & brand builder, downloadable CVs & proposals, multilingual guidance in English, Pidgin, Ibibio, Yoruba, Igbo, and Hausa, plus DeviceCare.',
  },
  {
    name: 'API Hub, Digital Vault & Web3 Forge',
    status: 'Live Now',
    route: '/dev-forge',
    desc: 'Hashed developer API keys, browser-side AES-256-GCM encrypted document vault, and clearly labeled educational Web3 testnet sandbox.',
  },
];

export const WebsiteEcosystemPage: React.FC = () => {
  return (
    <WebsiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div className="max-w-3xl space-y-2">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
            TECHNOVA Verses
          </div>
          <h1 className="font-heading text-3xl font-extrabold">Explore the Ecosystem</h1>
          <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
            Each Verse operates independently while sharing one account, AI credit balance, financial ledger, and verification identity.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {VERSES.map((v) => (
            <div
              key={v.name}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-base font-bold">{v.name}</h2>
                  <span className="font-mono text-[11px] font-semibold text-[#059669] dark:text-[#10B981]">
                    {v.status}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">{v.desc}</p>
              </div>
              <Link
                to={v.route}
                className="text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline"
              >
                Open Workspace →
              </Link>
            </div>
          ))}
        </div>
      </div>
    </WebsiteLayout>
  );
};

export default WebsiteEcosystemPage;
