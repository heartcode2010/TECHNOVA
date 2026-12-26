import React from 'react';
import { Link } from 'react-router-dom';
import { BellOff, CheckCheck, Trash2, ChevronRight, ShieldCheck } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { useAppStore } from '../../store/appStore';

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    quietHours,
    setQuietHours,
    markAllNotificationsRead,
    clearNotifications,
    triggerHaptic,
  } = useAppStore();

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-xl font-bold">Notification Centre</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Real local activity from ScamShield, FixIt, Business Launchpad, and Opportunity Radar.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  markAllNotificationsRead();
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold cursor-pointer"
              >
                <CheckCheck size={14} className="text-[#059669] dark:text-[#10B981]" />
                <span>Mark all read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic();
                  clearNotifications();
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Quiet Hours Control */}
        <label className="flex min-h-[56px] items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 py-3 cursor-pointer">
          <div className="flex items-center gap-3">
            <BellOff size={18} className="text-[#475569] dark:text-[#94A3B8]" />
            <div>
              <div className="text-sm font-semibold">Quiet Hours</div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Mute non-critical alerts between 22:00 and 07:00 WAT
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={quietHours}
            onChange={(e) => {
              triggerHaptic();
              setQuietHours(e.target.checked);
            }}
            className="h-5 w-5 accent-[#059669]"
          />
        </label>

        {notifications.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-10 text-center space-y-3">
            <ShieldCheck size={28} className="mx-auto text-[#059669] dark:text-[#10B981]" />
            <div className="font-heading text-base font-bold">No activity alerts</div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] max-w-sm mx-auto">
              Checks from ScamShield, FixIt cases, and new Launchpad invoices will appear here automatically.
            </p>
            <Link
              to="/scamshield"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E]"
            >
              Open ScamShield
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
            {notifications.map((n) => (
              <Link
                key={n.id}
                to={n.route || '/'}
                onClick={() => triggerHaptic()}
                className="flex min-h-[64px] items-center justify-between gap-3 px-4 py-3.5 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-[#059669] dark:bg-[#10B981]" />}
                    <span className="text-sm font-semibold truncate">{n.title}</span>
                    <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                      · {n.createdAt}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] line-clamp-2">{n.detail}</p>
                </div>
                <ChevronRight size={16} className="shrink-0 text-[#94A3B8]" />
              </Link>
            ))}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default NotificationsPage;
