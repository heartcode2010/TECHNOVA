import React from 'react';
import { BellOff, CheckCheck, Trash2 } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import UnifiedTimelineCard from '../../components/UnifiedTimelineCard';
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
    <div className="min-h-screen flex flex-col bg-[#F6F8F7] dark:bg-[#080B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6 pb-24 md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">Activity &amp; Alerts</h1>
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8]">
              One chronological feed covering Guardian alerts, ScamShield checks, Study Rooms, SOS cases, and Freelance briefs.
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold cursor-pointer"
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
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Clear local</span>
              </button>
            )}
          </div>
        </div>

        {/* Quiet Hours Control */}
        <label className="flex min-h-[60px] items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-5 py-3.5 shadow-sm cursor-pointer">
          <div className="flex items-center gap-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F9] dark:bg-[#1A212B] text-[#475569] dark:text-[#CBD5E1]">
              <BellOff size={17} />
            </span>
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

        {/* Full Filterable Unified Activity Timeline */}
        <UnifiedTimelineCard showFilters limit={40} title="Unified Activity Timeline" />
      </main>

      <Footer />
    </div>
  );
};

export default NotificationsPage;
