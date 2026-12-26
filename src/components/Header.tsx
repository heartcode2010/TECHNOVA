import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronLeft,
  Search,
  Sun,
  Moon,
  User,
  Menu,
  X,
  ShieldAlert,
  GraduationCap,
  ShieldCheck,
  Shield,
  Home,
  Activity,
  LifeBuoy,
  BadgeCheck,
  Rocket,
  Code2,
  Trophy,
  Users,
  KeyRound,
  Lock,
  BookOpen,
  Building2,
  Briefcase,
  ShoppingBag,
  Compass,
  CreditCard,
  Sparkles,
  FileText,
  Mic,
  Cpu,
  Wrench,
  Radio,
  Settings,
  Globe,
  HelpCircle,
  MessageCircleQuestion,
} from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useAuthStore } from '../store/authStore';
import BrandLogo from './BrandLogo';
import CommandPalette from './CommandPalette';
import FocusTimerDock from './FocusTimerDock';
import { NAV_GROUPS, NAV_ITEMS, type NavItem } from '../data/navCatalog';
import { useLocale, LanguageSwitcher } from '../utils/i18n';

interface HeaderProps {
  variant?: 'default' | 'protected';
}

const ROUTE_TITLES: Array<{ match: string; title: string; isRootTab?: boolean }> = [
  { match: '/scanner', title: 'CyberVerse Scanner', isRootTab: true },
  { match: '/academy', title: 'Cyber Academy', isRootTab: true },
  { match: '/cyberverse', title: 'CyberVerse OSINT' },
  { match: '/scamshield', title: 'ScamShield', isRootTab: true },
  { match: '/billing', title: 'Billing & Wallet' },
  { match: '/wallet', title: 'Unified Wallet' },
  { match: '/marketplace', title: 'Marketplace' },
  { match: '/affiliates', title: 'Affiliate Network' },
  { match: '/education', title: 'Courses & Certificates' },
  { match: '/organizations', title: 'Organizations' },
  { match: '/admin', title: 'Admin Console' },
  { match: '/verify', title: 'Verify Certificate' },
  { match: '/fixit', title: 'FixIt Support' },
  { match: '/opportunities', title: 'Opportunity Radar' },
  { match: '/launchpad', title: 'Business Launchpad' },
  { match: '/portfolio', title: 'Portfolio' },
  { match: '/studio', title: 'Build Studio & Arena', isRootTab: true },
  { match: '/techlabs', title: 'TechLabs Sandbox' },
  { match: '/arena', title: 'Arena Challenges' },
  { match: '/work', title: 'Freelance & MicroWorks' },
  { match: '/eduverse', title: 'EduVerse & Campus', isRootTab: true },
  { match: '/campus', title: 'Campus School Ops' },
  { match: '/guardian', title: 'Guardian, SOS & Trust' },
  { match: '/pulse', title: 'Pulse, Net & CivicTech' },
  { match: '/creator-studio', title: 'Nexora, Docs & Voice' },
  { match: '/dev-forge', title: 'API Hub, Vault & Web3' },
  { match: '/vault', title: 'Digital Vault' },
  { match: '/qa', title: 'Community Q&A' },
  { match: '/guides', title: 'Tool User Guides' },
  { match: '/notifications', title: 'Notifications' },
  { match: '/account', title: 'Account' },
  { match: '/settings', title: 'Settings' },
  { match: '/onboarding', title: 'Get Started' },
  { match: '/', title: 'Command Overview', isRootTab: true },
];

export const Header: React.FC<HeaderProps> = ({ variant = 'default' }) => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { theme, toggleTheme, account, notifications, triggerHaptic } = useAppStore();
  const { user } = useAuthStore();
  const { t } = useLocale();
  const unreadCount = notifications.filter((n) => !n.read).length;

  const getNavIcon = (id: string) => {
    switch (id) {
      case 'home': return Home;
      case 'notifications': return Bell;
      case 'scanner': return ShieldAlert;
      case 'cyberverse': return Compass;
      case 'scamshield': return ShieldCheck;
      case 'guardian': return Activity;
      case 'sos': return LifeBuoy;
      case 'trustcheck': return BadgeCheck;
      case 'studio': return Rocket;
      case 'techlabs': return Code2;
      case 'arena': return Trophy;
      case 'community-projects': return Users;
      case 'apihub': return KeyRound;
      case 'vault': return Lock;
      case 'web3': return Cpu;
      case 'academy': return GraduationCap;
      case 'eduverse': return BookOpen;
      case 'quizverse': return Sparkles;
      case 'campus': return Building2;
      case 'cyberrange': return Shield;
      case 'skillincome': return Briefcase;
      case 'education': return GraduationCap;
      case 'work': return Briefcase;
      case 'microworks': return BadgeCheck;
      case 'resources': return FileText;
      case 'marketplace': return ShoppingBag;
      case 'launchpad': return Rocket;
      case 'opportunities': return Compass;
      case 'portfolio': return User;
      case 'billing': return CreditCard;
      case 'affiliates': return Users;
      case 'nexora': return Sparkles;
      case 'docs': return FileText;
      case 'localvoice': return Mic;
      case 'devicecare': return Cpu;
      case 'fixit': return Wrench;
      case 'pulse': return Radio;
      case 'netpulse': return Activity;
      case 'civictech': return Globe;
      case 'qa': return MessageCircleQuestion;
      case 'organizations': return Building2;
      case 'account': return User;
      case 'settings': return Settings;
      case 'guides': return HelpCircle;
      case 'site': return Globe;
      default: return Compass;
    }
  };

  const isProtected =
    variant === 'protected' || pathname.startsWith('/scanner') || pathname.startsWith('/academy');

  // Keyboard shortcut Ctrl+K / Cmd+K & custom trigger for instant Command Switcher
  useEffect(() => {
    if (isProtected) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    const onOpenTrigger = () => setCmdOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('technova:open-command-palette', onOpenTrigger);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('technova:open-command-palette', onOpenTrigger);
    };
  }, [isProtected]);

  // Apply desktop sidebar offset only on active TECHNOVA workspace routes (never protected Scanner/Academy)
  useEffect(() => {
    if (isProtected) {
      document.body.classList.remove('lg:pl-[248px]');
      return;
    }
    document.body.classList.add('lg:pl-[248px]');
    return () => {
      document.body.classList.remove('lg:pl-[248px]');
    };
  }, [isProtected]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname, search]);

  const currentMeta =
    ROUTE_TITLES.find((r) => (r.match === '/' ? pathname === '/' : pathname.startsWith(r.match))) ||
    ROUTE_TITLES[ROUTE_TITLES.length - 1];

  // Preserve protected dark cyber navigation bar on Scanner & Cyber Academy
  if (isProtected) {
    return (
      <header className="sticky top-0 z-40 border-b border-[#23232a] bg-[#0a0a0b]/95 backdrop-blur pt-safe">
        <div className="mx-auto flex h-[52px] md:h-14 max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8 gap-4">
          <Link to="/" className="flex items-center gap-2.5 text-white no-underline shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00c896]/50 bg-[#00c896]/15 font-display text-xs font-bold text-[#00ffcc]">
              TN
            </div>
            <span className="font-display text-xs font-bold tracking-[0.18em] text-white whitespace-nowrap">
              TECHNOVA
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6">
            {[
              { to: '/', label: 'TECHNOVA One' },
              { to: '/scanner', label: 'Scanner' },
              { to: '/academy', label: 'Cyber Academy' },
              { to: '/scamshield', label: 'ScamShield' },
              { to: '/opportunities', label: 'Opportunities' },
            ].map((item) => {
              const active = item.to === '/' ? pathname === '/' : pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`text-xs font-medium whitespace-nowrap transition-colors ${
                    active ? 'text-[#00ffcc]' : 'text-[#a39e9e] hover:text-white'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative flex h-11 w-11 items-center justify-center rounded-lg text-[#a39e9e] hover:text-white transition-colors"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#e02840]" />
              )}
            </Link>
            <Link
              to="/account"
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[#2c2c34] bg-[#141418] px-3 py-2 text-xs font-medium text-[#e8e2e2] hover:border-[#00c896]/50 whitespace-nowrap"
            >
              <User size={14} />
              <span>{user ? user.full_name.split(' ')[0] : account.signedIn ? account.fullName.split(' ')[0] : 'Account'}</span>
            </Link>
          </div>
        </div>
      </header>
    );
  }

  const displayName = user ? user.full_name.split(' ')[0] : account.signedIn ? account.fullName.split(' ')[0] : 'Sign In';

  const isNavItemActive = (item: NavItem) => {
    const [targetPath, targetQuery] = item.to.split('?');
    if (targetPath === '/') return pathname === '/';
    if (!pathname.startsWith(targetPath)) return false;
    if (targetQuery) {
      return search.includes(targetQuery);
    }
    // Base route active only when no ?tab= matches a sibling item
    const siblingHasTab = NAV_ITEMS.some((other) => {
      if (other.id === item.id) return false;
      const [op, oq] = other.to.split('?');
      return op === targetPath && Boolean(oq) && search.includes(oq);
    });
    return !siblingHasTab;
  };

  const renderSidebarBody = () => (
    <div className="flex h-full flex-col bg-[#FFFFFF] dark:bg-[#0D1015] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-[#E2E8F0] dark:border-[#1B222C] px-4 shrink-0">
        <Link to="/" className="no-underline whitespace-nowrap shrink-0">
          <BrandLogo variant="combined" size="sm" />
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          aria-label="Close navigation rail"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      {/* Instant Quick Jump Trigger */}
      <div className="p-3 border-b border-[#E2E8F0] dark:border-[#1B222C] shrink-0">
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setCmdOpen(true);
          }}
          className="w-full flex h-9 items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-3 text-xs text-[#64748B] dark:text-[#94A3B8] hover:border-[#059669]/50 dark:hover:border-[#10B981]/50 cursor-pointer transition-colors"
        >
          <span className="flex items-center gap-2 truncate">
            <Search size={13} />
            <span>Search tools...</span>
          </span>
          <kbd className="font-mono text-[10px] text-[#94A3B8] shrink-0">⌘K</kbd>
        </button>
      </div>

      {/* Categorized Modules Navigation */}
      <nav aria-label="Primary workspace directory" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {NAV_GROUPS.map((grp) => {
          const items = NAV_ITEMS.filter((i) => i.group === grp.id);
          return (
            <div key={grp.id} className="space-y-1">
              <div className="px-2.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#64748B] dark:text-[#64748B]">
                {grp.label}
              </div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = isNavItemActive(item);
                  const ItemIcon = getNavIcon(item.id);
                  return (
                    <Link
                      key={item.id}
                      to={item.to}
                      onClick={() => triggerHaptic()}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981] font-semibold'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#151B24] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ItemIcon
                          size={14}
                          className={`shrink-0 transition-colors ${
                            active
                              ? 'text-[#059669] dark:text-[#10B981]'
                              : 'text-[#94A3B8] group-hover:text-[#059669] dark:group-hover:text-[#10B981]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.protectedFlagship && (
                        <span className="font-mono text-[9px] text-[#0891B2] dark:text-[#22D3EE] shrink-0">
                          CORE
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}

        {user?.role === 'admin' && (
          <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#1B222C]">
            <Link
              to="/admin"
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:bg-[#ECFDF5] dark:hover:bg-[#10B981]/10"
            >
              <Shield size={14} />
              <span>Admin Control Centre</span>
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom Rail Footer */}
      <div className="border-t border-[#E2E8F0] dark:border-[#1B222C] p-3 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <LanguageSwitcher compact />
          <button
            type="button"
            onClick={() => {
              triggerHaptic();
              toggleTheme();
            }}
            aria-label="Toggle color mode"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
        <Link
          to="/account"
          className="flex items-center gap-2 min-w-0 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#059669] dark:hover:text-[#10B981]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/15 font-mono text-[11px] font-bold text-[#059669] dark:text-[#10B981]">
            {user ? user.full_name.charAt(0).toUpperCase() : 'TN'}
          </span>
          <span className="truncate">{displayName}</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Fixed Desktop Sidebar Rail */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-[248px] border-r border-[#E2E8F0] dark:border-[#1B222C]">
        {renderSidebarBody()}
      </aside>

      {/* Tablet Slide-Over Drawer (<lg) */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#090B0E]/65 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] h-full shadow-2xl border-r border-[#E2E8F0] dark:border-[#1B222C]">
            {renderSidebarBody()}
          </aside>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] dark:border-[#1B222C] bg-[#FFFFFF]/90 dark:bg-[#0D1015]/90 backdrop-blur-md pt-safe transition-colors">
        {/* Mobile Header (52px) */}
        <div className="flex md:hidden h-[52px] items-center justify-between px-2">
          <div className="flex items-center min-w-[44px]">
            {!currentMeta.isRootTab ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  navigate(-1);
                }}
                aria-label="Go back"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-[#0F172A] dark:text-[#F8FAFC] active:scale-95 transition-transform"
              >
                <ChevronLeft size={21} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  setDrawerOpen(true);
                }}
                aria-label="Open workspace navigation"
                className="flex h-11 w-11 items-center justify-center rounded-lg text-[#0F172A] dark:text-[#F8FAFC] active:scale-95 transition-transform"
              >
                <Menu size={20} />
              </button>
            )}
          </div>

          <div className="truncate px-2 text-center font-heading text-sm font-bold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            {currentMeta.title}
          </div>

          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setCmdOpen(true);
              }}
              aria-label="Quick search tools"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white"
            >
              <Search size={18} />
            </button>
            <Link
              to="/account"
              onClick={() => triggerHaptic()}
              aria-label="Account"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[#64748B] dark:text-[#94A3B8]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#E2E8F0] dark:border-[#242D38] bg-[#F8FAFC] dark:bg-[#141920] font-mono text-[11px] font-bold text-[#059669] dark:text-[#10B981]">
                {user ? user.full_name.charAt(0).toUpperCase() : <User size={14} />}
              </span>
            </Link>
          </div>
        </div>

        {/* Desktop & Tablet Top Bar (Strictly 3 zones, single-row, clean typography) */}
        <div className="hidden md:flex h-14 items-center justify-between gap-8 px-6">
          {/* Zone 1: Menu Trigger (tablet) + Active Module Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Toggle workspace drawer"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8] cursor-pointer"
            >
              <Menu size={16} />
            </button>
            <Link to="/" className="lg:hidden no-underline whitespace-nowrap shrink-0">
              <BrandLogo variant="wordmark" size="sm" />
            </Link>
            <span className="hidden lg:inline font-heading text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
              {currentMeta.title}
            </span>
          </div>

          {/* Zone 2: Clean 5-Pillar Horizontal Switcher (single-line text links) */}
          <nav aria-label="Workspace pillars" className="flex items-center gap-6">
            {[
              { to: '/', label: t('navOverview'), match: (p: string) => p === '/' },
              { to: '/scamshield', label: t('navSecurity'), match: (p: string) => ['/scamshield', '/cyberverse', '/guardian', '/sos'].some((r) => p.startsWith(r)) },
              { to: '/studio', label: t('navBuild'), match: (p: string) => ['/studio', '/techlabs', '/arena', '/dev-forge', '/vault', '/web3'].some((r) => p.startsWith(r)) },
              { to: '/eduverse', label: t('navLearn'), match: (p: string) => ['/eduverse', '/campus', '/education'].some((r) => p.startsWith(r)) },
              { to: '/work', label: t('navWork'), match: (p: string) => ['/work', '/marketplace', '/launchpad', '/opportunities', '/billing'].some((r) => p.startsWith(r)) },
            ].map((pillar) => {
              const active = pillar.match(pathname);
              return (
                <Link
                  key={pillar.to}
                  to={pillar.to}
                  className={`py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'border-[#059669] dark:border-[#10B981] text-[#0F172A] dark:text-[#F8FAFC]'
                      : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {pillar.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Quick Actions & Account CTA */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-3 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search size={13} />
              <span>Quick Jump</span>
              <kbd className="font-mono text-[10px] opacity-70">⌘K</kbd>
            </button>

            <FocusTimerDock />

            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white transition-colors"
            >
              <Bell size={15} />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
              )}
            </Link>

            <Link
              to="/account"
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#059669] dark:bg-[#10B981] px-3.5 text-xs font-semibold text-white dark:text-[#06150E] hover:opacity-95 whitespace-nowrap shrink-0 transition-opacity"
            >
              <ShieldCheck size={14} />
              <span>
                {displayName}
                {user ? ` · ${user.ai_credits_balance}cr` : ''}
              </span>
            </Link>
          </div>
        </div>
      </header>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </>
  );
};

export default Header;
