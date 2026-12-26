import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ShieldAlert,
  GraduationCap,
  Briefcase,
  ChevronRight,
  Bell,
} from 'lucide-react';
import api from '../services/api';
import { useAppStore } from '../store/appStore';

interface TimelineItem {
  id: string;
  category: 'security' | 'learning' | 'work' | 'system';
  title: string;
  detail: string;
  route: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
  createdAt: string;
  source: string;
}

interface UnifiedTimelineCardProps {
  compact?: boolean;
  limit?: number;
  showFilters?: boolean;
  title?: string;
}

function relativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return iso;
  const diffMin = Math.floor((Date.now() - ms) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString();
}

export const UnifiedTimelineCard: React.FC<UnifiedTimelineCardProps> = ({
  compact = false,
  limit = 6,
  showFilters = false,
  title = 'Recent Activity',
}) => {
  const [events, setEvents] = useState<TimelineItem[]>([]);
  const [category, setCategory] = useState<'all' | 'security' | 'learning' | 'work' | 'system'>('all');
  const [loading, setLoading] = useState(true);
  const { notifications } = useAppStore();

  useEffect(() => {
    setLoading(true);
    api
      .get('/eco/platform/timeline', { params: { category } })
      .then((res) => {
        setEvents((res.data?.events || []) as TimelineItem[]);
      })
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  }, [category]);

  // Merge local notifications seamlessly when category matches
  const merged: TimelineItem[] = [
    ...events,
    ...notifications
      .filter((n) => {
        if (category === 'all') return true;
        if (category === 'security') return n.category === 'security';
        if (category === 'learning') return n.category === 'academy';
        if (category === 'work') return n.category === 'business' || n.category === 'opportunity';
        return false;
      })
      .map((n) => ({
        id: `local-${n.id}`,
        category: (n.category === 'security'
          ? 'security'
          : n.category === 'academy'
          ? 'learning'
          : n.category === 'business' || n.category === 'opportunity'
          ? 'work'
          : 'system') as TimelineItem['category'],
        title: n.title,
        detail: n.detail,
        route: n.route || '/',
        severity: 'info' as const,
        createdAt: n.createdAt,
        source: 'This Device',
      })),
  ].slice(0, limit);

  const iconFor = (cat: TimelineItem['category'], sev: TimelineItem['severity']) => {
    const tone =
      sev === 'danger'
        ? 'bg-[#FEF2F2] dark:bg-[#EF4444]/15 text-[#DC2626] dark:text-[#F87171]'
        : sev === 'warning'
        ? 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]'
        : sev === 'success'
        ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]'
        : 'bg-[#F1F5F9] dark:bg-[#1A212B] text-[#475569] dark:text-[#94A3B8]';

    const Icon =
      cat === 'security'
        ? ShieldAlert
        : cat === 'learning'
        ? GraduationCap
        : cat === 'work'
        ? Briefcase
        : Bell;
    return (
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon size={16} />
      </span>
    );
  };

  return (
    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#E2E8F0]/80 dark:border-[#1E252E]">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
            <Activity size={16} />
          </span>
          <h2 className="font-heading text-sm sm:text-base font-bold tracking-tight">{title}</h2>
        </div>

        {compact && (
          <Link
            to="/notifications"
            className="text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline whitespace-nowrap"
          >
            View timeline →
          </Link>
        )}
      </div>

      {showFilters && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-5 py-3 border-b border-[#E2E8F0]/60 dark:border-[#1E252E] bg-[#F8FAFC]/60 dark:bg-[#0D1015]/50">
          {(['all', 'security', 'learning', 'work', 'system'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold capitalize whitespace-nowrap cursor-pointer transition-colors ${
                category === cat
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-[#E2E8F0]/60 dark:hover:bg-[#18202A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">Loading timeline...</div>
      ) : merged.length === 0 ? (
        <div className="p-6 text-center space-y-1.5">
          <div className="font-heading text-sm font-semibold">All calm here</div>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Scam checks, uptime alerts, study room wins, and freelance updates will flow right here automatically.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E2E8F0]/70 dark:divide-[#1E252E]">
          {merged.map((ev) => (
            <Link
              key={ev.id}
              to={ev.route}
              className="group flex items-center gap-3.5 px-5 py-3.5 hover:bg-[#F8FAFC] dark:hover:bg-[#151B24] transition-colors"
            >
              {iconFor(ev.category, ev.severity)}
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate group-hover:text-[#059669] dark:group-hover:text-[#10B981] transition-colors">
                  {ev.title}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                  {ev.source} · {relativeTime(ev.createdAt)} · {ev.detail}
                </div>
              </div>
              <ChevronRight size={15} className="shrink-0 text-[#CBD5E1] dark:text-[#475569] group-hover:translate-x-0.5 transition-transform" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default UnifiedTimelineCard;
