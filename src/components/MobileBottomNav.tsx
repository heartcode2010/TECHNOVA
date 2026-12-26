import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Home,
  ShieldCheck,
  Code2,
  GraduationCap,
  LayoutGrid,
  X,
  Search,
  Sun,
  Moon,
  ChevronRight,
  User,
} from 'lucide-react';
import { useAppStore } from '../store/appStore';
import { useAuthStore } from '../store/authStore';
import { NAV_GROUPS, NAV_ITEMS } from '../data/navCatalog';

export const MobileBottomNav: React.FC = () => {
  const { pathname } = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const { theme, toggleTheme, notifications, triggerHaptic } = useAppStore();
  const { user } = useAuthStore();

  useEffect(() => {
    setSheetOpen(false);
    setFilterText('');
  }, [pathname]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sheetOpen]);

  // Do not render mobile app bottom bar on public website (/site/*) or certificate verifier (/verify*)
  if (pathname.startsWith('/site') || pathname.startsWith('/verify')) {
    return null;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const isProtected = pathname.startsWith('/scanner') || pathname.startsWith('/academy');

  const primaryTabs = [
    { to: '/', label: 'Overview', icon: Home, match: (p: string) => p === '/' },
    {
      to: '/scamshield',
      label: 'Security',
      icon: ShieldCheck,
      match: (p: string) => ['/scamshield', '/scanner', '/cyberverse', '/guardian'].some((r) => p.startsWith(r)),
    },
    {
      to: '/studio',
      label: 'Build',
      icon: Code2,
      match: (p: string) => ['/studio', '/techlabs', '/arena', '/dev-forge', '/vault'].some((r) => p.startsWith(r)),
    },
    {
      to: '/eduverse',
      label: 'Learn',
      icon: GraduationCap,
      match: (p: string) => ['/eduverse', '/academy', '/campus', '/education'].some((r) => p.startsWith(r)),
    },
  ];

  const filteredItems = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.desc.toLowerCase().includes(q) ||
        it.keywords.some((kw) => kw.includes(q))
    );
  }, [filterText]);

  return (
    <>
      <nav
        aria-label="Mobile primary navigation"
        className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t pb-safe transition-colors ${
          isProtected
            ? 'border-[#23232a] bg-[#0d0d11]/95 backdrop-blur text-[#9b9595]'
            : 'border-[#E2E8F0] dark:border-[#1B222C] bg-[#FFFFFF]/95 dark:bg-[#0D1015]/95 backdrop-blur-md text-[#64748B] dark:text-[#94A3B8]'
        }`}
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.match(pathname);
            const activeColor = isProtected
              ? pathname.startsWith('/scanner')
                ? 'text-[#ff5c72]'
                : 'text-[#00ffcc]'
              : 'text-[#059669] dark:text-[#10B981]';

            return (
              <Link
                key={tab.to}
                to={tab.to}
                onClick={() => triggerHaptic()}
                className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium active:scale-95 transition-transform ${
                  active ? `${activeColor} font-semibold` : ''
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.25 : 1.75} />
                <span className="leading-none">{tab.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => {
              triggerHaptic();
              setSheetOpen(true);
            }}
            aria-label="Open All Apps Directory"
            className={`relative flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[11px] font-medium active:scale-95 transition-transform cursor-pointer ${
              sheetOpen ? 'text-[#059669] dark:text-[#10B981] font-semibold' : ''
            }`}
          >
            <LayoutGrid size={18} strokeWidth={1.85} />
            <span className="leading-none">All Apps</span>
            {unreadCount > 0 && (
              <span className="absolute top-2 right-[26%] h-1.5 w-1.5 rounded-full bg-[#EF4444]" />
            )}
          </button>
        </div>
      </nav>

      {/* Searchable Mobile Command Directory Sheet */}
      {sheetOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div
            className="absolute inset-0 bg-[#090B0E]/70 backdrop-blur-[2px]"
            onClick={() => setSheetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="TECHNOVA App Directory"
            className="animate-sheet-up relative w-full h-[86vh] flex flex-col rounded-t-2xl border-t border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#0D1015] text-[#0F172A] dark:text-[#F8FAFC] shadow-2xl pb-safe"
          >
            <div className="px-4 pt-3 pb-3 border-b border-[#E2E8F0] dark:border-[#1E252E] space-y-3 shrink-0">
              <div className="mx-auto h-1 w-10 rounded-full bg-[#CBD5E1] dark:bg-[#2A3441]" />
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-heading text-sm font-bold">TECHNOVA Directory</div>
                  <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                    {user ? `${user.full_name} · ${user.ai_credits_balance}cr` : 'All workspaces ready'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic();
                      toggleTheme();
                    }}
                    aria-label="Toggle color theme"
                    className="flex h-10 px-2.5 items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] text-xs font-medium cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                    <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheetOpen(false)}
                    aria-label="Close directory"
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
                  >
                    <X size={19} />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#131820] px-3 h-10">
                <Search size={14} className="text-[#64748B]" />
                <input
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter tools (e.g. Vault, CBT, Pidgin, Freelance)..."
                  className="flex-1 bg-transparent text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {NAV_GROUPS.map((grp) => {
                const items = filteredItems.filter((it) => it.group === grp.id);
                if (items.length === 0) return null;
                return (
                  <div key={grp.id} className="space-y-1.5">
                    <div className="px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-[#64748B]">
                      {grp.label}
                    </div>
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#1A2029] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC]/60 dark:bg-[#11151B]">
                      {items.map((it) => (
                        <Link
                          key={it.id}
                          to={it.to}
                          onClick={() => triggerHaptic()}
                          className="flex min-h-[50px] items-center justify-between gap-3 px-3.5 py-2.5 active:bg-[#E2E8F0]/40 dark:active:bg-[#1C222B]"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{it.label}</div>
                            <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">{it.desc}</div>
                          </div>
                          <ChevronRight size={15} className="shrink-0 text-[#94A3B8]" />
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
              <Link
                to="/account"
                className="flex min-h-[48px] items-center justify-between rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold"
              >
                <span className="flex items-center gap-2">
                  <User size={15} />
                  <span>{user ? user.email : 'Sign In / Manage Account'}</span>
                </span>
                <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default MobileBottomNav;
