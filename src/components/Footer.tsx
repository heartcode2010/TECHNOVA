import React from 'react';
import { Link, useLocation } from 'react-router-dom';

interface FooterProps {
  variant?: 'default' | 'protected';
}

export const Footer: React.FC<FooterProps> = ({ variant = 'default' }) => {
  const { pathname } = useLocation();
  const isProtected =
    variant === 'protected' || pathname.startsWith('/scanner') || pathname.startsWith('/academy');

  if (isProtected) {
    return (
      <footer className="border-t border-[#222228] bg-[#09090b] px-4 pt-6 pb-20 md:pb-6 text-xs text-[#7c7777] sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="font-display font-bold tracking-wider text-[#d4cfcf]">TECHNOVA</span>{' '}
            <span>— Protected HEARTCODE Vulnerability Scanner &amp; Cyber Academy boundaries preserved.</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/scanner" className="hover:text-white">
              Vulnerability Scanner
            </Link>
            <Link to="/academy" className="hover:text-white">
              Cyber Academy
            </Link>
            <Link to="/scamshield" className="hover:text-white">
              ScamShield
            </Link>
            <Link to="/opportunities" className="hover:text-white">
              Opportunity Radar
            </Link>
          </div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-[#E2E8F0] dark:border-[#1B222C] bg-[#FFFFFF] dark:bg-[#0D1015] px-4 pt-6 pb-20 md:pb-6 text-xs text-[#64748B] dark:text-[#94A3B8] sm:px-6 lg:px-8 transition-colors">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-heading font-bold tracking-wider text-[#0F172A] dark:text-[#F8FAFC]">
            TECHNOVA
          </span>{' '}
          <span>· Learn · Protect · Build · Earn · Innovate</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link to="/scamshield" className="hover:text-[#059669] dark:hover:text-[#10B981]">
            ScamShield
          </Link>
          <Link to="/scanner" className="hover:text-[#059669] dark:hover:text-[#10B981]">
            Scanner
          </Link>
          <Link to="/academy" className="hover:text-[#059669] dark:hover:text-[#10B981]">
            Cyber Academy
          </Link>
          <Link to="/studio" className="hover:text-[#059669] dark:hover:text-[#10B981]">
            Build Studio
          </Link>
          <Link to="/eduverse" className="hover:text-[#059669] dark:hover:text-[#10B981]">
            EduVerse
          </Link>
          <Link to="/settings" className="hover:text-[#059669] dark:hover:text-[#10B981]">
            Settings
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
