import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  GraduationCap,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Search,
  Lock,
  Globe,
  Megaphone,
  Layers,
  Code2,
  Briefcase,
  Radio,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PWAInstallButton from '../../components/PWAInstallButton';
import TechTabs, { type TechTabItem } from '../../components/TechTabs';
import { NAV_ITEMS, type NavGroupId } from '../../data/navCatalog';
import api from '../../services/api';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { useAcademyStore } from '../../store/academyStore';

type HomeCategoryTab = 'all' | 'security' | 'build' | 'learn' | 'work' | 'signals';

const CATEGORY_TABS: Array<TechTabItem<HomeCategoryTab>> = [
  { id: 'all', label: 'All Systems', icon: Layers },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'build', label: 'Build & Dev', icon: Code2 },
  { id: 'learn', label: 'Learn & Campus', icon: GraduationCap },
  { id: 'work', label: 'Work & SME', icon: Briefcase },
  { id: 'signals', label: 'AI & Civic', icon: Radio },
];

export const HomePage: React.FC = () => {
  const [health, setHealth] = useState<{ aiConfigured?: boolean } | null>(null);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; body: string }>>([]);
  const [activeCategory, setActiveCategory] = useState<HomeCategoryTab>('all');

  const { account, onboardingCompleted, lowDataMode, triggerHaptic } = useAppStore();
  const { user } = useAuthStore();
  const { progress, loadFromLocalStorage } = useAcademyStore();

  useEffect(() => {
    loadFromLocalStorage();
    api
      .get('/health')
      .then((res) => setHealth(res.data))
      .catch(() => setHealth(null));
    api
      .get('/public/catalog')
      .then((res) => setAnnouncements(res.data?.announcements || []))
      .catch(() => {});
  }, [loadFromLocalStorage]);

  const metrics = useMemo(() => {
    let scamChecks = 0;
    let invoiceTotalNgn = 0;
    try {
      scamChecks = JSON.parse(localStorage.getItem('technova_scamshield_history') || '[]').length;
      const invoices = JSON.parse(localStorage.getItem('technova_launchpad_invoices') || '[]') as Array<{
        amountNgn?: number;
      }>;
      invoiceTotalNgn = invoices.reduce((s, i) => s + (Number(i.amountNgn) || 0), 0);
    } catch {
      // ignore local storage read errors
    }
    return { scamChecks, invoiceTotalNgn };
  }, []);

  const visibleModules = useMemo(() => {
    const ecosystemItems = NAV_ITEMS.filter(
      (item) => item.group !== 'workspace' && item.group !== 'account' && !item.protectedFlagship
    );
    if (activeCategory === 'all') return ecosystemItems;
    return ecosystemItems.filter((item) => item.group === (activeCategory as NavGroupId));
  }, [activeCategory]);

  const firstName = user ? user.full_name.split(' ')[0] : account.signedIn ? account.fullName.split(' ')[0] : null;
  const activeState = user?.state || account.state;

  const openCommandPalette = () => {
    triggerHaptic();
    window.dispatchEvent(new CustomEvent('technova:open-command-palette'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6">
        {/* Live Announcements Strip (Admin-published) */}
        {announcements.length > 0 && (
          <section className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/70 dark:bg-[#10B981]/10 px-4 py-2.5 flex items-center gap-3 text-xs">
            <Megaphone size={15} className="shrink-0 text-[#059669] dark:text-[#10B981]" />
            <div className="truncate">
              <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{announcements[0].title}: </span>
              <span className="text-[#475569] dark:text-[#94A3B8]">{announcements[0].body}</span>
            </div>
          </section>
        )}

        {/* Command Overview Header */}
        <section className="tech-grid-surface rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#0D1015] p-5 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5 max-w-2xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#64748B] dark:text-[#94A3B8]">
                {activeState}, Nigeria · NGN (₦) ·{' '}
                <span className="text-[#059669] dark:text-[#10B981]">
                  {user ? `${user.subscription_tier.toUpperCase()} TIER` : 'UNIFIED WORKSPACE'}
                </span>
              </div>
              <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
                {firstName ? `Welcome back, ${firstName}` : 'TECHNOVA Command Workspace'}
              </h1>
              <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Security operations, verified exam &amp; skill labs, developer sandboxes, and Nigerian SME billing in one continuous workflow.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <PWAInstallButton />
              {!onboardingCompleted && (
                <Link
                  to="/onboarding"
                  onClick={() => triggerHaptic()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-3.5 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#059669]/50 whitespace-nowrap shrink-0 transition-colors"
                >
                  <Compass size={15} className="text-[#059669] dark:text-[#10B981]" />
                  <span>Setup Tour</span>
                </Link>
              )}
            </div>
          </div>

          {/* Instant Launcher Bar + High-Intent Actions */}
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <button
              type="button"
              onClick={openCommandPalette}
              className="flex-1 flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-[#CBD5E1] dark:border-[#242D38] bg-[#F8FAFC] dark:bg-[#11151B] px-3.5 text-xs text-[#64748B] dark:text-[#94A3B8] hover:border-[#059669] dark:hover:border-[#10B981] cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-2.5 truncate">
                <Search size={15} className="text-[#059669] dark:text-[#10B981] shrink-0" />
                <span className="truncate">Search 35+ tools or jump straight to a workflow...</span>
              </span>
              <kbd className="hidden sm:inline-block font-mono text-[10px] border border-[#E2E8F0] dark:border-[#242D38] rounded px-1.5 py-0.5 text-[#64748B] dark:text-[#94A3B8] shrink-0">
                ⌘K
              </kbd>
            </button>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/scamshield"
                onClick={() => triggerHaptic()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] hover:opacity-95 whitespace-nowrap shrink-0 transition-opacity"
              >
                <ShieldCheck size={15} />
                <span>ScamShield Check</span>
              </Link>
              <Link
                to="/scanner"
                onClick={() => triggerHaptic()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#CBD5E1] dark:border-[#242D38] bg-[#FFFFFF] dark:bg-[#131820] px-4 text-xs font-semibold text-[#0F172A] dark:text-[#F8FAFC] hover:border-[#059669]/50 whitespace-nowrap shrink-0 transition-colors"
              >
                <ShieldAlert size={15} className="text-[#EF4444]" />
                <span>CyberVerse Scanner</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 4-Column Architectural KPI Strip */}
        <section
          aria-label="Workspace telemetry"
          className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0] dark:divide-[#1E252E] overflow-hidden"
        >
          <Link
            to="/billing"
            className="p-4 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              AI Credits
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold tabular-nums">
                {user ? user.ai_credits_balance : '—'}
              </span>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {user ? user.subscription_tier : 'Sign in'}
              </span>
            </div>
          </Link>

          <Link
            to="/academy"
            className="p-4 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              Academy XP
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-mono text-xl font-bold tabular-nums">{progress.totalXP}</span>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Lv {progress.level}</span>
            </div>
          </Link>

          <Link
            to="/scamshield"
            className="p-4 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              Scam Checks
            </div>
            <div className="mt-1.5 font-mono text-xl font-bold tabular-nums">{metrics.scamChecks}</div>
          </Link>

          <Link
            to="/launchpad"
            className="p-4 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
          >
            <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8]">
              Invoiced Volume
            </div>
            <div className="mt-1.5 font-mono text-xl font-bold tabular-nums">
              ₦{metrics.invoiceTotalNgn.toLocaleString('en-NG')}
            </div>
          </Link>
        </section>

        {/* Protected Core Flagships */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-sm font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
              Protected Core Flagships
            </h2>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">HEARTCODE Preserved UI</span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Link
              to="/scanner"
              onClick={() => triggerHaptic()}
              className="group rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 hover:border-[#EF4444]/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FEF2F2] dark:bg-[#EF4444]/10 text-[#DC2626] dark:text-[#F87171]">
                    <ShieldAlert size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-sm font-bold truncate">CyberVerse Vulnerability Scanner</div>
                    <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      45+ checks · EN / Pidgin / Ibibio AI
                    </div>
                  </div>
                </div>
                <ArrowRight size={16} className="shrink-0 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-3 text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Inspect public website headers, TLS, exposed keys, and DOM XSS sinks with strict SSRF boundaries and multilingual AI remediation.
              </p>
            </Link>

            <Link
              to="/academy"
              onClick={() => triggerHaptic()}
              className="group rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 hover:border-[#06B6D4]/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#ECFEFF] dark:bg-[#06B6D4]/10 text-[#0891B2] dark:text-[#22D3EE]">
                    <GraduationCap size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="font-heading text-sm font-bold truncate">Cyber Academy</div>
                    <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      17 learning modules · Phishing Lab &amp; Tutor
                    </div>
                  </div>
                </div>
                <ArrowRight size={16} className="shrink-0 text-[#64748B] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="mt-3 text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                Complete live cybersecurity curriculum modules, drill phishing triage, monitor real threat feeds, and train with the AI Cyber Tutor.
              </p>
            </Link>
          </div>
        </section>

        {/* Interactive Workspace Module Directory with Precision Tabs */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-sm font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
              Workspace Directory
            </h2>
            <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {visibleModules.length} live modules
            </span>
          </div>

          <TechTabs
            tabs={CATEGORY_TABS}
            activeId={activeCategory}
            onChange={(tab) => {
              triggerHaptic();
              setActiveCategory(tab);
            }}
            ariaLabel="Filter workspace modules"
          />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleModules.map((item) => (
              <Link
                key={item.id}
                to={item.to}
                onClick={() => triggerHaptic()}
                className="group rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 flex flex-col justify-between gap-2.5 hover:border-[#059669]/50 dark:hover:border-[#10B981]/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-heading text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors">
                    {item.label}
                  </div>
                  <ArrowUpRight
                    size={15}
                    className="shrink-0 text-[#94A3B8] group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors"
                  />
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed line-clamp-2">
                  {item.desc}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* System Status & Vault Strip */}
        <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <div className="font-heading text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              System Runtime &amp; Encrypted Records
            </div>
            <p>
              AI Engine:{' '}
              <span className="font-mono font-medium text-[#059669] dark:text-[#10B981]">
                {health?.aiConfigured ? 'Gemini AI active server-side' : 'Keyless mode active — set GEMINI_API_KEY env var to enable AI features'}
              </span>
              {lowDataMode ? ' · Low-Data mode active' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/vault"
              onClick={() => triggerHaptic()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap shrink-0 transition-colors"
            >
              <Lock size={14} className="text-[#059669] dark:text-[#10B981]" />
              <span>Digital Vault</span>
            </Link>
            <Link
              to="/site"
              onClick={() => triggerHaptic()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap shrink-0 transition-colors"
            >
              <Globe size={14} className="text-[#059669] dark:text-[#10B981]" />
              <span>Public Portal</span>
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default HomePage;
