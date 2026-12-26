import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Sun, Moon, Download } from 'lucide-react';
import BrandLogo from '../../components/BrandLogo';
import { useAppStore } from '../../store/appStore';

const SITE_LINKS = [
  { to: '/site', label: 'Overview', exact: true },
  { to: '/site/ecosystem', label: 'Ecosystem' },
  { to: '/site/features', label: 'Features' },
  { to: '/site/pricing', label: 'Pricing' },
  { to: '/site/download', label: 'Download' },
  { to: '/site/support', label: 'Support' },
];

export const WebsiteLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, toggleTheme } = useAppStore();

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      {/* Official Brand Website Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF]/95 dark:bg-[#11151B]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <Link to="/site" className="no-underline shrink-0">
            <BrandLogo variant="combined" size="sm" />
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {SITE_LINKS.map((link) => {
              const active = link.exact ? pathname === link.to : pathname.startsWith(link.to);
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`text-sm font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[#059669] dark:text-[#10B981] font-semibold'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <Link
              to="/"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap"
            >
              <span>Open App</span>
              <ArrowUpRight size={14} />
            </Link>
            <Link
              to="/site/download"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] whitespace-nowrap"
            >
              <Download size={14} />
              <span>Get TECHNOVA</span>
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle website navigation"
            className="lg:hidden flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] cursor-pointer"
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 py-4 space-y-2">
            {SITE_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-[#F8FAFC] dark:hover:bg-[#151B24]"
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] text-sm font-semibold"
              >
                Launch TECHNOVA App
              </Link>
              <Link
                to="/site/download"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#059669] dark:bg-[#10B981] text-sm font-semibold text-white dark:text-[#06150E]"
              >
                Download App
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Official Website Footer */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="space-y-3">
              <BrandLogo variant="combined" size="sm" />
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                The Nigeria-first digital problem-solving ecosystem. Learn, protect your devices and business, build products, and earn credibly.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="font-heading text-xs font-bold uppercase tracking-wider">Platform</div>
              <div className="flex flex-col gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <Link to="/site/about" className="hover:text-[#059669]">About TECHNOVA</Link>
                <Link to="/site/ecosystem" className="hover:text-[#059669]">Explore Verses</Link>
                <Link to="/site/features" className="hover:text-[#059669]">Capabilities</Link>
                <Link to="/site/pricing" className="hover:text-[#059669]">Plans &amp; Pricing</Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="font-heading text-xs font-bold uppercase tracking-wider">Product &amp; Access</div>
              <div className="flex flex-col gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <Link to="/site/download" className="hover:text-[#059669]">Download Mobile App</Link>
                <Link to="/" className="hover:text-[#059669]">Web Application</Link>
                <Link to="/verify" className="hover:text-[#059669]">Verify a Certificate</Link>
                <Link to="/site/support" className="hover:text-[#059669]">Help &amp; Support</Link>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="font-heading text-xs font-bold uppercase tracking-wider">Trust &amp; Legal</div>
              <div className="flex flex-col gap-2 text-xs text-[#475569] dark:text-[#94A3B8]">
                <Link to="/site/legal?tab=privacy" className="hover:text-[#059669]">Privacy Policy</Link>
                <Link to="/site/legal?tab=terms" className="hover:text-[#059669]">Terms of Service</Link>
                <Link to="/site/legal?tab=refund" className="hover:text-[#059669]">Payment &amp; Refund Policy</Link>
                <Link to="/site/legal?tab=acceptable" className="hover:text-[#059669]">Acceptable Use Policy</Link>
                <Link to="/site/legal?tab=cookies" className="hover:text-[#059669]">Cookie Notice</Link>
              </div>
            </div>
          </div>

          <div className="mt-10 border-t border-[#E2E8F0] dark:border-[#1E252E] pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span>© {new Date().getFullYear()} TECHNOVA. Built for Nigerian builders, learners, and small businesses.</span>
            <span>All financial ledgers and manual payment confirmations operate server-side.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default WebsiteLayout;
