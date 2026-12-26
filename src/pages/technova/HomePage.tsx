import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  GraduationCap,
  ArrowRight,
  ArrowUpRight,
  Search,
  Lock,
  Globe,
  Megaphone,
  Layers,
  Code2,
  Briefcase,
  Radio,
  Bookmark,
  Activity,
  LifeBuoy,
  Sparkles,
  Wrench,
  BookOpen,
  Wallet,
  Compass,
  FileText,
  Users,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import PWAInstallButton from '../../components/PWAInstallButton';
import TechTabs, { type TechTabItem } from '../../components/TechTabs';
import StudyStreakBanner from '../../components/StudyStreakBanner';
import UnifiedTimelineCard from '../../components/UnifiedTimelineCard';
import { NAV_ITEMS, type NavGroupId } from '../../data/navCatalog';
import api from '../../services/api';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { useAcademyStore } from '../../store/academyStore';
import { useLocale, LanguageSwitcher } from '../../utils/i18n';
import { useBookmarks } from '../../utils/platformState';

import heroWorkspaceImg from '../../assets/images/technova_hero_seamless_1798324429219.jpg';
import pillarSecurityImg from '../../assets/images/pillar_security_shield_1798324415795.jpg';
import pillarBuildImg from '../../assets/images/pillar_build_forge_1798324416097.jpg';
import pillarLearnImg from '../../assets/images/pillar_learn_campus_1798324416357.jpg';
import pillarWorkImg from '../../assets/images/pillar_work_growth_1798324416417.jpg';

type HomeCategoryTab = 'all' | 'security' | 'build' | 'learn' | 'work' | 'signals';

const CATEGORY_TABS: Array<TechTabItem<HomeCategoryTab>> = [
  { id: 'all', label: 'All Tools', icon: Layers },
  { id: 'security', label: 'Security', icon: ShieldCheck },
  { id: 'build', label: 'Build & Dev', icon: Code2 },
  { id: 'learn', label: 'Learn & Campus', icon: GraduationCap },
  { id: 'work', label: 'Work & SME', icon: Briefcase },
  { id: 'signals', label: 'AI & Civic', icon: Radio },
];

const GROUP_META: Record<string, { icon: React.ComponentType<{ size?: number; className?: string }>; tone: string }> = {
  security: {
    icon: ShieldCheck,
    tone: 'bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#34D399]',
  },
  build: {
    icon: Code2,
    tone: 'bg-[#F0F9FF] dark:bg-[#0EA5E9]/12 text-[#0284C7] dark:text-[#38BDF8]',
  },
  learn: {
    icon: GraduationCap,
    tone: 'bg-[#FFFBEB] dark:bg-[#F59E0B]/12 text-[#B45309] dark:text-[#FBBF24]',
  },
  work: {
    icon: Wallet,
    tone: 'bg-[#ECFDF5] dark:bg-[#14B8A6]/12 text-[#0F766E] dark:text-[#2DD4BF]',
  },
  signals: {
    icon: Sparkles,
    tone: 'bg-[#F1F5F9] dark:bg-[#334155]/35 text-[#475569] dark:text-[#CBD5E1]',
  },
};

function iconByName(name?: string) {
  switch (name) {
    case 'ShieldCheck':
      return ShieldCheck;
    case 'GraduationCap':
      return GraduationCap;
    case 'Activity':
      return Activity;
    case 'Briefcase':
      return Briefcase;
    case 'Code2':
      return Code2;
    case 'LifeBuoy':
      return LifeBuoy;
    case 'Wrench':
      return Wrench;
    case 'BookOpen':
      return BookOpen;
    case 'FileText':
      return FileText;
    case 'Users':
      return Users;
    default:
      return Compass;
  }
}

export const HomePage: React.FC = () => {
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; body: string }>>([]);
  const [activeCategory, setActiveCategory] = useState<HomeCategoryTab>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedPillars, setFailedPillars] = useState<Record<string, boolean>>({});

  const { account, onboardingCompleted, lowDataMode, triggerHaptic } = useAppStore();
  const { user } = useAuthStore();
  const { progress, loadFromLocalStorage } = useAcademyStore();
  const { t } = useLocale();
  const { bookmarks, isPinned, togglePin } = useBookmarks(Boolean(user));

  useEffect(() => {
    loadFromLocalStorage();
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

  const pillars = [
    {
      id: 'security',
      to: '/scamshield',
      title: t('pillarSecurityTitle'),
      desc: t('pillarSecurityDesc'),
      meta: 'Guardian · SOS · Scanner',
      img: pillarSecurityImg,
      icon: ShieldCheck,
      accent: 'text-[#10B981] bg-[#059669]/20 border-[#10B981]/30',
      fallbackBg: 'from-[#0D211B] via-[#102A22] to-[#090B0E]',
    },
    {
      id: 'build',
      to: '/studio',
      title: t('pillarBuildTitle'),
      desc: t('pillarBuildDesc'),
      meta: 'TechLabs · Arena · Vault',
      img: pillarBuildImg,
      icon: Code2,
      accent: 'text-[#38BDF8] bg-[#0284C7]/20 border-[#38BDF8]/30',
      fallbackBg: 'from-[#0E1E2B] via-[#112536] to-[#090B0E]',
    },
    {
      id: 'learn',
      to: '/eduverse',
      title: t('pillarLearnTitle'),
      desc: t('pillarLearnDesc'),
      meta: '69 Exam Subjects · Study Rooms',
      img: pillarLearnImg,
      icon: GraduationCap,
      accent: 'text-[#F59E0B] bg-[#D97706]/20 border-[#F59E0B]/30',
      fallbackBg: 'from-[#231B0E] via-[#2B2010] to-[#090B0E]',
    },
    {
      id: 'work',
      to: '/work',
      title: t('pillarWorkTitle'),
      desc: t('pillarWorkDesc'),
      meta: 'Freelance · Invoices · Grants',
      img: pillarWorkImg,
      icon: Briefcase,
      accent: 'text-[#2DD4BF] bg-[#0D9488]/20 border-[#2DD4BF]/30',
      fallbackBg: 'from-[#0F2221] via-[#122B29] to-[#090B0E]',
    },
  ];

  const pipelines = [
    {
      to: '/guardian',
      title: 'Site alert → SOS Incident',
      desc: 'Jump straight from a downtime probe into guided emergency containment.',
      icon: LifeBuoy,
      tone: 'bg-[#FEF2F2] dark:bg-[#EF4444]/12 text-[#DC2626] dark:text-[#F87171]',
    },
    {
      to: '/scamshield',
      title: 'Scam flag → TrustCheck report',
      desc: 'Share suspicious links directly so the community stays informed.',
      icon: ShieldAlert,
      tone: 'bg-[#FFFBEB] dark:bg-[#F59E0B]/12 text-[#B45309] dark:text-[#FBBF24]',
    },
    {
      to: '/studio?tab=techlabs',
      title: 'Prototype → Freelance brief',
      desc: 'Turn a saved sandbox demo into a scoped client brief or portfolio piece.',
      icon: Code2,
      tone: 'bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#34D399]',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7] dark:bg-[#080B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-8 pb-24 md:pb-12">
        {/* Admin Announcement Banner */}
        {announcements.length > 0 && (
          <section className="rounded-2xl border border-[#059669]/25 bg-[#ECFDF5]/80 dark:bg-[#10B981]/10 px-4 py-3 flex items-center gap-3 text-xs">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#059669]/15 text-[#059669] dark:text-[#34D399]">
              <Megaphone size={14} />
            </span>
            <div className="truncate">
              <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">{announcements[0].title}: </span>
              <span className="text-[#475569] dark:text-[#CBD5E1]">{announcements[0].body}</span>
            </div>
          </section>
        )}

        {/* Inviting Editorial Hero Sanctuary */}
        <section className="relative overflow-hidden rounded-3xl border border-[#E2E8F0] dark:border-[#1B222C] bg-[#0D1614] text-white shadow-lg">
          {!lowDataMode && !heroImgFailed && (
            <img
              src={heroWorkspaceImg}
              alt="Inviting modern studio desk at golden dusk"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="absolute inset-0 h-full w-full object-cover object-right opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#091210]/95 via-[#0B1714]/82 to-[#091210]/30" />
          <div className="relative p-6 sm:p-9 lg:p-11 flex flex-col justify-between gap-7">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-3 max-w-xl">
                <div className="text-xs font-medium tracking-wide text-[#6EE7B7]">
                  {activeState}, Nigeria · NGN (₦) · {user ? `${user.subscription_tier.toUpperCase()} workspace` : 'All-in-one platform'}
                </div>
                <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-balance text-white">
                  {firstName ? `${t('welcomeUser')}, ${firstName}` : t('welcomeGuest')}
                </h1>
                <p className="text-sm sm:text-[15px] text-[#D1FAE5]/85 leading-relaxed max-w-lg">
                  {t('heroSubtitle')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="rounded-xl bg-[#0B1412]/70 backdrop-blur-md p-0.5 border border-white/10">
                  <LanguageSwitcher compact />
                </div>
                <PWAInstallButton />
                {!onboardingCompleted && (
                  <Link
                    to="/onboarding"
                    onClick={() => triggerHaptic()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 backdrop-blur-md px-3.5 text-xs font-semibold text-white hover:bg-white/15 whitespace-nowrap transition-colors"
                  >
                    <Compass size={14} className="text-[#6EE7B7]" />
                    <span>Tour</span>
                  </Link>
                )}
              </div>
            </div>

            {/* Instant Search + Tactile Hero Actions */}
            <div className="flex flex-col md:flex-row md:items-center gap-3 max-w-3xl">
              <button
                type="button"
                onClick={openCommandPalette}
                className="flex-1 flex min-h-[48px] items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md px-4 text-xs sm:text-sm text-white/85 hover:bg-white/15 hover:border-[#6EE7B7]/60 cursor-pointer transition-all"
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Search size={16} className="text-[#6EE7B7] shrink-0" />
                  <span className="truncate">{t('searchPlaceholder')}</span>
                </span>
                <kbd className="hidden sm:inline-block font-mono text-[10px] border border-white/20 rounded-md px-1.5 py-0.5 text-white/75 shrink-0">
                  ⌘K
                </kbd>
              </button>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  to="/scamshield"
                  onClick={() => triggerHaptic()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#10B981] px-5 text-xs sm:text-sm font-semibold text-[#052118] hover:bg-[#34D399] shadow-md whitespace-nowrap transition-colors"
                >
                  <ShieldCheck size={16} />
                  <span>{t('scanCta')}</span>
                </Link>
                <Link
                  to="/scanner"
                  onClick={() => triggerHaptic()}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border border-white/20 bg-white/10 backdrop-blur-md px-4 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 whitespace-nowrap transition-colors"
                >
                  <ShieldAlert size={16} className="text-[#FCA5A5]" />
                  <span>{t('scamCta')}</span>
                </Link>
              </div>
            </div>

            {/* Clean inline workspace snapshot inside hero base */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 border-t border-white/10 text-xs text-white/80">
              <Link to="/billing" className="hover:text-[#6EE7B7] transition-colors">
                AI Credits <strong className="ml-1 font-mono text-white">{user ? user.ai_credits_balance : '—'}</strong>
              </Link>
              <Link to="/academy" className="hover:text-[#6EE7B7] transition-colors">
                Academy XP <strong className="ml-1 font-mono text-white">{progress.totalXP}</strong> · Lv {progress.level}
              </Link>
              <Link to="/scamshield" className="hover:text-[#6EE7B7] transition-colors">
                Scam Checks <strong className="ml-1 font-mono text-white">{metrics.scamChecks}</strong>
              </Link>
              <Link to="/launchpad" className="hover:text-[#6EE7B7] transition-colors">
                Invoiced <strong className="ml-1 font-mono text-white">₦{metrics.invoiceTotalNgn.toLocaleString('en-NG')}</strong>
              </Link>
            </div>
          </div>
        </section>

        {/* Pinned Shortcuts Shelf */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bookmark size={16} className="text-[#059669] dark:text-[#10B981]" />
              <h2 className="font-heading text-base font-bold tracking-tight">{t('pinnedTitle')}</h2>
            </div>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">{t('pinnedHint')}</span>
          </div>

          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            {bookmarks.slice(0, 8).map((pin) => {
              const Icon = iconByName(pin.icon);
              return (
                <div
                  key={pin.itemId}
                  className="tn-card-lift group relative rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 shadow-sm hover:border-[#059669]/50"
                >
                  <Link to={pin.route} onClick={() => triggerHaptic()} className="flex items-center gap-3 min-w-0 pr-6">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#34D399]">
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-heading text-xs sm:text-sm font-bold truncate group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors">
                        {pin.title}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{t('openTool')} →</div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Unpin ${pin.title}`}
                    onClick={() => togglePin({ itemId: pin.itemId, title: pin.title, route: pin.route, icon: pin.icon })}
                    className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-[#059669] dark:text-[#10B981] opacity-60 hover:opacity-100 hover:bg-[#ECFDF5] dark:hover:bg-[#10B981]/15 cursor-pointer"
                  >
                    <Bookmark size={13} fill="currentColor" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4-Pillar Editorial Discovery Grid */}
        <section className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-heading text-lg sm:text-xl font-bold tracking-tight">{t('explorePillars')}</h2>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">4 integrated worlds</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {pillars.map((p) => {
              const Icon = p.icon;
              const imgBroken = lowDataMode || failedPillars[p.id];
              return (
                <Link
                  key={p.id}
                  to={p.to}
                  onClick={() => triggerHaptic()}
                  className="tn-card-lift group overflow-hidden rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] shadow-sm hover:border-[#059669]/40 flex flex-col"
                >
                  <div className={`relative h-44 w-full overflow-hidden bg-gradient-to-br ${p.fallbackBg}`}>
                    {!imgBroken && (
                      <img
                        src={p.img}
                        alt={p.title}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedPillars((prev) => ({ ...prev, [p.id]: true }))}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090B0E]/75 via-[#090B0E]/15 to-transparent" />
                    <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-3">
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border backdrop-blur-md ${p.accent}`}
                      >
                        <Icon size={20} />
                      </span>
                      <span className="text-xs font-medium text-white/90">{p.meta}</span>
                    </div>
                  </div>
                  <div className="p-5 flex items-start justify-between gap-4 flex-1">
                    <div className="space-y-1">
                      <h3 className="font-heading text-lg font-bold tracking-tight group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors">
                        {p.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                        {p.desc}
                      </p>
                    </div>
                    <span className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#18202A] text-[#475569] dark:text-[#CBD5E1] group-hover:bg-[#059669] group-hover:text-white transition-colors">
                      <ArrowRight size={16} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Split Workspace Pulse: Unified Activity Timeline + Study Streak & Smart Workflows */}
        <section className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-7">
            <UnifiedTimelineCard compact limit={6} title={t('recentActivity')} />
          </div>

          <div className="lg:col-span-5 space-y-5">
            <StudyStreakBanner compact showQuickLinks />

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E2E8F0]/80 dark:border-[#1E252E]">
                <h2 className="font-heading text-sm sm:text-base font-bold tracking-tight">{t('quickPipelines')}</h2>
              </div>
              <div className="divide-y divide-[#E2E8F0]/70 dark:divide-[#1E252E]">
                {pipelines.map((pl) => {
                  const Icon = pl.icon;
                  return (
                    <Link
                      key={pl.to}
                      to={pl.to}
                      onClick={() => triggerHaptic()}
                      className="group flex items-start gap-3.5 px-5 py-3.5 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${pl.tone}`}>
                        <Icon size={16} />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs sm:text-sm font-semibold group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors">
                          {pl.title}
                        </div>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">{pl.desc}</p>
                      </div>
                      <ArrowUpRight size={14} className="shrink-0 mt-1 text-[#94A3B8]" />
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Flagship Core Modules */}
        <section className="grid gap-4 md:grid-cols-2">
          <Link
            to="/scanner"
            onClick={() => triggerHaptic()}
            className="tn-card-lift group rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 shadow-sm hover:border-[#EF4444]/40 flex items-start gap-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FEF2F2] dark:bg-[#EF4444]/12 text-[#DC2626] dark:text-[#F87171]">
              <ShieldAlert size={22} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-base font-bold truncate">CyberVerse Vulnerability Scanner</h3>
                <ArrowRight size={16} className="shrink-0 text-[#94A3B8] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                45+ passive checks, TLS &amp; header audits, plus EN, Pidgin &amp; Ibibio AI remediation guidance.
              </p>
            </div>
          </Link>

          <Link
            to="/academy"
            onClick={() => triggerHaptic()}
            className="tn-card-lift group rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 shadow-sm hover:border-[#06B6D4]/40 flex items-start gap-4"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#ECFEFF] dark:bg-[#06B6D4]/12 text-[#0891B2] dark:text-[#22D3EE]">
              <GraduationCap size={22} />
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-base font-bold truncate">Cyber Academy</h3>
                <ArrowRight size={16} className="shrink-0 text-[#94A3B8] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                17 hands-on security labs, Phishing Lab drills, live threat feed, and interactive AI Tutor.
              </p>
            </div>
          </Link>
        </section>

        {/* Interactive Workspace Module Explorer with Pin Controls */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-lg font-bold tracking-tight">Explore All Tools</h2>
            <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {visibleModules.length} live modules · tap bookmark to pin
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

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleModules.map((item) => {
              const gm = GROUP_META[item.group] || GROUP_META.signals;
              const Icon = gm.icon;
              const pinned = isPinned(item.id);
              return (
                <div
                  key={item.id}
                  className="tn-card-lift group relative rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 shadow-sm hover:border-[#059669]/45 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start gap-3 pr-8">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${gm.tone}`}>
                      <Icon size={16} />
                    </span>
                    <Link to={item.to} onClick={() => triggerHaptic()} className="min-w-0 flex-1 space-y-1">
                      <div className="font-heading text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors truncate">
                        {item.label}
                      </div>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed line-clamp-2">
                        {item.desc}
                      </p>
                    </Link>
                  </div>

                  <button
                    type="button"
                    aria-label={pinned ? `Unpin ${item.label}` : `Pin ${item.label}`}
                    onClick={() => {
                      triggerHaptic();
                      togglePin({
                        itemId: item.id,
                        title: item.label,
                        route: item.to,
                        icon: item.group === 'security' ? 'ShieldCheck' : item.group === 'build' ? 'Code2' : item.group === 'learn' ? 'GraduationCap' : item.group === 'work' ? 'Briefcase' : 'Compass',
                      });
                    }}
                    className={`absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer transition-colors ${
                      pinned
                        ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                        : 'text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#18202A] hover:text-[#059669]'
                    }`}
                  >
                    <Bookmark size={14} fill={pinned ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Privacy Vault & Public Portal Strip */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
              <Lock size={18} />
            </span>
            <div>
              <div className="font-heading text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Offline-ready &amp; privacy first
              </div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Manage encrypted vault records, offline study packs, 2FA security, and full JSON backups anytime.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/settings"
              onClick={() => triggerHaptic()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap transition-colors"
            >
              <span>Offline &amp; Backup</span>
            </Link>
            <Link
              to="/site"
              onClick={() => triggerHaptic()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap transition-colors"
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
