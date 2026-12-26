import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, XCircle, Printer, ArrowLeft } from 'lucide-react';
import api from '../../services/api';
import BrandLogo from '../../components/BrandLogo';

interface StatusMonitor {
  id: string;
  label: string;
  status: string;
  httpCode: number | null;
  latencyMs: number | null;
  tlsDaysLeft: number | null;
  lastCheckedAt: string | null;
  uptimePct: number;
  recentChecks: Array<{ ok: number; latency_ms: number | null; http_status: number | null; checked_at: string }>;
}

interface StatusPagePayload {
  slug: string;
  title: string;
  description: string;
  updatedAt: string;
  overallStatus: 'operational' | 'degraded' | 'outage' | 'no_monitors';
  monitors: StatusMonitor[];
}

export const StatusPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [data, setData] = useState<StatusPagePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/eco/status-pages/public/${encodeURIComponent(slug || '')}`)
      .then((r) => setData(r.data.page || null))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <div className="min-h-screen bg-[#F6F8F7] dark:bg-[#080B0E] text-[#0F172A] dark:text-[#F8FAFC] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between gap-3 print:hidden">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B] hover:text-[#059669]">
            <ArrowLeft size={14} /> <BrandLogo variant="wordmark" size="sm" />
          </Link>
          {data && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold cursor-pointer"
            >
              <Printer size={14} /> Print Report
            </button>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-12 text-center text-sm text-[#64748B]">
            Checking live service status...
          </div>
        ) : !data ? (
          <div className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-12 text-center space-y-3">
            <h1 className="font-heading text-xl font-bold">Status page not found</h1>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              This status page may be private or does not exist yet.
            </p>
            <Link to="/guardian" className="inline-flex min-h-[42px] items-center rounded-xl bg-[#059669] px-5 text-xs font-semibold text-white">
              Open Website Guardian
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            <header className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 sm:p-8 shadow-sm space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">{data.title}</h1>
                  {data.description && (
                    <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#94A3B8] max-w-xl">{data.description}</p>
                  )}
                </div>

                <div
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold ${
                    data.overallStatus === 'operational'
                      ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]'
                      : data.overallStatus === 'outage'
                      ? 'bg-[#FEF2F2] dark:bg-[#EF4444]/15 text-[#B91C1C] dark:text-[#FCA5A5]'
                      : 'bg-[#FFFBEB] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]'
                  }`}
                >
                  {data.overallStatus === 'operational' ? (
                    <CheckCircle2 size={16} />
                  ) : data.overallStatus === 'outage' ? (
                    <XCircle size={16} />
                  ) : (
                    <AlertTriangle size={16} />
                  )}
                  <span>
                    {data.overallStatus === 'operational'
                      ? 'All Systems Operational'
                      : data.overallStatus === 'outage'
                      ? 'Major Service Outage'
                      : data.overallStatus === 'degraded'
                      ? 'Partial Degradation'
                      : 'No Monitors Published'}
                  </span>
                </div>
              </div>
              <div className="font-mono text-[11px] text-[#94A3B8]">
                Last updated {new Date(data.updatedAt).toLocaleString()} · Powered by Website Guardian
              </div>
            </header>

            <section className="rounded-3xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] shadow-sm divide-y divide-[#E2E8F0] dark:divide-[#1E252E] overflow-hidden">
              {data.monitors.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#64748B]">
                  No monitored services have been attached to this page yet.
                </div>
              ) : (
                data.monitors.map((m) => (
                  <div key={m.id} className="p-5 sm:p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-heading text-base font-bold">{m.label}</div>
                        <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          HTTP {m.httpCode ?? '—'} · {m.latencyMs ?? '—'}ms · TLS{' '}
                          {m.tlsDaysLeft !== null ? `${m.tlsDaysLeft}d left` : 'N/A'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                          {m.uptimePct}%
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">uptime</div>
                      </div>
                    </div>

                    {/* Recent Check Sparkline Bars */}
                    <div className="flex items-end gap-1 h-7">
                      {(m.recentChecks.length > 0 ? m.recentChecks : Array.from({ length: 12 }, () => ({ ok: m.status === 'online' ? 1 : 0, latency_ms: null, http_status: null, checked_at: '' }))).map(
                        (c, i) => (
                          <div
                            key={i}
                            title={c.checked_at ? `${new Date(c.checked_at).toLocaleString()} · ${c.latency_ms ?? '—'}ms` : 'Status snapshot'}
                            className={`flex-1 rounded-sm ${
                              Number(c.ok) === 1
                                ? 'bg-[#10B981] h-full opacity-90'
                                : 'bg-[#EF4444] h-3/4'
                            }`}
                          />
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export default StatusPage;
