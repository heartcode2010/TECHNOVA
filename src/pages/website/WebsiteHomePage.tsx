import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  GraduationCap,
  Briefcase,
  Store,
  Award,
  Download,
  ArrowRight,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import WebsiteLayout from './WebsiteLayout';
import PWAInstallButton from '../../components/PWAInstallButton';
import heroArtwork from '../../assets/images/technova_onboarding_hero_1796769602323.jpg';

export const WebsiteHomePage: React.FC = () => {
  const downloadDestination = typeof window !== 'undefined' ? `${window.location.origin}/site/download` : 'https://technova.ng/site/download';

  return (
    <WebsiteLayout>
      {/* Editorial Hero */}
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#059669] dark:text-[#10B981]">
              Nigeria-First Digital Operating Ecosystem
            </div>
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08]">
              Learn. Protect. Build. Earn inside one trusted platform.
            </h1>
            <p className="text-base sm:text-lg text-[#475569] dark:text-[#94A3B8] leading-relaxed max-w-2xl">
              TECHNOVA connects digital fraud defence, passive website security auditing, practical cybersecurity training, verified grants, Naira business ledgers, and creator commerce into one unified system built for Nigerian realities.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/site/download"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-sm font-semibold text-white dark:text-[#06150E] hover:opacity-95"
              >
                <Download size={17} />
                <span>Download TECHNOVA</span>
              </Link>
              <PWAInstallButton label="Install Directly Now" />
              <Link
                to="/"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-5 text-sm font-semibold hover:border-[#059669]/50"
              >
                <span>Open Web Workspace</span>
                <ArrowRight size={16} />
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#E2E8F0] dark:border-[#1E252E] max-w-xl">
              <div>
                <div className="font-heading text-xl font-bold">45+ Checks</div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Passive web security + EN/Pidgin/Ibibio AI</div>
              </div>
              <div>
                <div className="font-heading text-xl font-bold">17 Modules</div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Cyber Academy labs &amp; verifiable certs</div>
              </div>
              <div>
                <div className="font-heading text-xl font-bold">₦ Naira-First</div>
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Invoices, Plus/Pro plans &amp; Marketplace</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
              <img
                src={heroArtwork}
                alt="TECHNOVA ecosystem overview visual"
                referrerPolicy="no-referrer"
                className="h-72 sm:h-80 w-full object-cover"
              />
              <div className="p-5 flex items-center justify-between gap-4 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                <div className="space-y-1">
                  <div className="font-heading text-sm font-bold">TECHNOVA Mobile App v1.0</div>
                  <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Low-data PWA live today · Play Store &amp; App Store releases queued
                  </div>
                </div>
                <Link
                  to="/site/download"
                  className="shrink-0 text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline"
                >
                  Install →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Value Pillars */}
      <section className="border-y border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
              Why TECHNOVA Exists
            </div>
            <h2 className="font-heading text-3xl font-bold">Solving fragmented opportunity from the ground up</h2>
            <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
              Instead of forcing learners, freelancers, and small traders across disconnected tools, TECHNOVA connects diagnosis, skill training, verified evidence, and Naira earnings.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: ShieldAlert,
                title: 'CyberVerse & ScamShield',
                desc: 'Inspect public websites with 45+ passive checks explained in English, Nigerian Pidgin, or Ibibio—and evaluate suspicious bank alerts or links before acting.',
              },
              {
                icon: GraduationCap,
                title: 'Cyber Academy & Assessments',
                desc: 'Train with 17 interactive security modules, AI Cyber Tutor, and timed assessments backed by genuine, publicly verifiable certificate codes.',
              },
              {
                icon: Store,
                title: 'Marketplace & Affiliates',
                desc: 'Buy and sell legitimate code packs, e-books, and templates with Naira pricing, buyer reviews, and a transparent 20% verified affiliate network.',
              },
              {
                icon: Briefcase,
                title: 'Business Launchpad',
                desc: 'Track NGN customer invoices, pending vs settled confirmations, and generate WhatsApp-ready summaries without spreadsheets.',
              },
              {
                icon: Building2,
                title: 'Schools & Institutions',
                desc: 'Dedicated organization workspaces for secondary schools, universities, training academies, and SMEs with seat management and progress tracking.',
              },
              {
                icon: Award,
                title: 'Unified AI Credits & Ledger',
                desc: 'Transparent monthly free credits, paid credit packages, and clean ledger accounting separating wallet funds, creator sales, and affiliate payouts.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-6 space-y-3"
                >
                  <Icon size={22} className="text-[#059669] dark:text-[#10B981]" />
                  <h3 className="font-heading text-base font-bold">{card.title}</h3>
                  <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">{card.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Conversion Download CTA + QR */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 sm:p-10 grid gap-8 md:grid-cols-12 items-center">
          <div className="md:col-span-8 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#059669] dark:text-[#10B981]">
              Ready On Android, iOS Safari &amp; Desktop
            </div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold">
              Install TECHNOVA on your phone in seconds
            </h2>
            <ul className="space-y-2 text-sm text-[#475569] dark:text-[#94A3B8]">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#059669] dark:text-[#10B981]" />
                Lightweight mobile experience with Low-Data mode built for 3G/4G networks
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#059669] dark:text-[#10B981]" />
                Free entry tier with 25 monthly AI credits and 5 daily Vulnerability Scanner checks
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-[#059669] dark:text-[#10B981]" />
                Manual Naira payment checkout activated cleanly by administrator verification
              </li>
            </ul>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/site/download"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-sm font-semibold text-white dark:text-[#06150E]"
              >
                <Download size={16} />
                <span>Go to Download Page</span>
              </Link>
              <Link
                to="/site/pricing"
                className="inline-flex min-h-[48px] items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-5 text-sm font-semibold"
              >
                Compare Plans in NGN
              </Link>
            </div>
          </div>

          <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-6 text-center space-y-3">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={downloadDestination} size={132} />
            </div>
            <div className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
              Scan with your phone camera to open the TECHNOVA installation page
            </div>
          </div>
        </div>
      </section>
    </WebsiteLayout>
  );
};

export default WebsiteHomePage;
