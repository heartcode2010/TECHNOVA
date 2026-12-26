import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Activity,
  LifeBuoy,
  BadgeCheck,
  AlertCircle,
  CheckCircle2,
  Globe,
  ShieldAlert,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type GuardianTab = 'guardian' | 'sos' | 'trustcheck';

interface MonitorItem {
  id: string;
  label: string;
  target_url: string;
  last_status: string;
  last_http_code: number | null;
  last_latency_ms: number | null;
  tls_days_left: number | null;
  tls_issuer: string | null;
  last_checked_at: string | null;
}

interface SosIncident {
  id: string;
  incident_type: string;
  severity: string;
  title: string;
  summary: string;
  affected_asset: string;
  status: string;
  containment_steps_json: string;
  created_at: string;
}

export const GuardianPage: React.FC<{ initialTab?: GuardianTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();

  const tabFromUrl = (searchParams.get('tab') as GuardianTab | null) || initialTab || 'guardian';
  const [activeTab, setActiveTab] = useState<GuardianTab>(
    ['guardian', 'sos', 'trustcheck'].includes(tabFromUrl) ? tabFromUrl : 'guardian'
  );

  // Website Guardian
  const [monitors, setMonitors] = useState<MonitorItem[]>([]);
  const [urlInput, setUrlInput] = useState('');
  const [labelInput, setLabelInput] = useState('');
  const [saveMonitor, setSaveMonitor] = useState(true);
  const [probeLoading, setProbeLoading] = useState(false);
  const [latestProbe, setLatestProbe] = useState<{
    normalizedUrl: string;
    ok: boolean;
    httpStatus: number | null;
    latencyMs: number | null;
    tlsDaysLeft: number | null;
    tlsIssuer: string | null;
    contentHash: string | null;
    errorMessage: string | null;
  } | null>(null);

  // TECHNOVA SOS
  const [incidents, setIncidents] = useState<SosIncident[]>([]);
  const [sosType, setSosType] = useState('account_compromise');
  const [sosSeverity, setSosSeverity] = useState('high');
  const [sosTitle, setSosTitle] = useState('');
  const [sosAsset, setSosAsset] = useState('');
  const [sosSummary, setSosSummary] = useState('');

  // TrustCheck
  const [trustQuery, setTrustQuery] = useState('');
  const [trustLoading, setTrustLoading] = useState(false);
  const [trustResult, setTrustResult] = useState<{
    query: string;
    observedFacts: {
      hostname: string;
      httpsReachable: boolean;
      httpStatus: number | null;
      tlsDaysLeft: number | null;
      tlsIssuer: string | null;
      mxRecords: string[];
    } | null;
    infraError: string | null;
    communityReports: Array<{ id: string; subject: string; value_text: string; created_at: string }>;
    limitations: string;
  } | null>(null);

  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const loadGuardianData = () => {
    api
      .get('/eco/guardian/monitors')
      .then((r) => setMonitors(r.data.monitors || []))
      .catch(() => {});
    if (user) {
      api
        .get('/eco/sos/incidents')
        .then((r) => setIncidents(r.data.incidents || []))
        .catch(() => {});
    }
  };

  useEffect(() => {
    loadGuardianData();
  }, [user]);

  useEffect(() => {
    const q = searchParams.get('tab') as GuardianTab | null;
    if (q && ['guardian', 'sos', 'trustcheck'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: GuardianTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
    setMsg('');
  };

  const handleRunProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setProbeLoading(true);
    try {
      const res = await api.post('/eco/guardian/check', {
        targetUrl: urlInput,
        label: labelInput || urlInput,
        saveMonitor,
      });
      setLatestProbe(res.data.probe);
      if (saveMonitor) loadGuardianData();
      setMsg('Website uptime and TLS probe completed.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to probe target URL.');
    } finally {
      setProbeLoading(false);
    }
  };

  const handleCreateSos = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.post('/eco/sos/incidents', {
        incidentType: sosType,
        severity: sosSeverity,
        title: sosTitle,
        affectedAsset: sosAsset,
        summary: sosSummary,
      });
      setIncidents((prev) => [res.data.incident, ...prev]);
      setSosTitle('');
      setSosSummary('');
      setMsg('Incident containment timeline opened.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in to save private incident logs.');
    }
  };

  const toggleSosStep = async (inc: SosIncident, stepId: string) => {
    const steps = JSON.parse(inc.containment_steps_json || '[]') as Array<{ id: string; label: string; done: boolean }>;
    const nextSteps = steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s));
    const allDone = nextSteps.every((s) => s.done);
    try {
      const res = await api.patch(`/eco/sos/incidents/${inc.id}`, {
        steps: nextSteps,
        status: allDone ? 'contained' : 'active_containment',
      });
      setIncidents((prev) => prev.map((row) => (row.id === inc.id ? res.data.incident : row)));
    } catch {
      // ignore error
    }
  };

  const handleTrustCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setTrustLoading(true);
    try {
      const res = await api.post('/eco/trustcheck', { query: trustQuery });
      setTrustResult(res.data);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to complete TrustCheck lookup.');
    } finally {
      setTrustLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              Monitor · Respond · Verify
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">Website Guardian, TECHNOVA SOS &amp; TrustCheck</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Monitor live HTTP availability and SSL certificate expiry, run guided digital incident containment, and separate technical facts from community reports.
            </p>
          </div>
          <Link
            to="/scanner"
            className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap shrink-0"
          >
            Deep Vulnerability Scan →
          </Link>
        </div>

        <TechTabs
          tabs={[
            { id: 'guardian', label: 'Website Guardian', icon: Activity },
            { id: 'sos', label: 'TECHNOVA SOS', icon: LifeBuoy },
            { id: 'trustcheck', label: 'TrustCheck Verifier', icon: BadgeCheck },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="Guardian and SOS sections"
        />

        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle size={15} />
            <span>{err}</span>
          </div>
        )}
        {msg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#34D399] flex items-center gap-2">
            <CheckCircle2 size={15} />
            <span>{msg}</span>
          </div>
        )}

        {/* WEBSITE GUARDIAN */}
        {activeTab === 'guardian' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleRunProbe}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Live Uptime, Latency &amp; TLS Expiry Probe</h2>
              <input
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                placeholder="Friendly monitor label (e.g. Company Storefront)"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
              />
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs sm:text-sm"
              />
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={saveMonitor} onChange={(e) => setSaveMonitor(e.target.checked)} />
                <span>Save to my Website Guardian watchlist</span>
              </label>
              <button
                type="submit"
                disabled={probeLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                <Globe size={14} />
                <span>{probeLoading ? 'Probing Server & TLS...' : 'Run Live Check'}</span>
              </button>

              {latestProbe && (
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-4 space-y-1.5 text-xs">
                  <div className="font-semibold">
                    {latestProbe.normalizedUrl} ·{' '}
                    <span className={latestProbe.ok ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#B91C1C]'}>
                      {latestProbe.ok ? 'ONLINE' : 'ISSUE DETECTED'}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-[11px] text-[#475569] dark:text-[#94A3B8]">
                    HTTP {latestProbe.httpStatus ?? 'N/A'} · Latency {latestProbe.latencyMs ?? '—'} ms · TLS Expiry{' '}
                    {latestProbe.tlsDaysLeft !== null ? `${latestProbe.tlsDaysLeft} days` : 'N/A'}
                  </div>
                  {latestProbe.tlsIssuer && <div className="text-[11px]">Issuer: {latestProbe.tlsIssuer}</div>}
                  {latestProbe.errorMessage && <div className="text-[#B91C1C]">{latestProbe.errorMessage}</div>}
                </div>
              )}
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E252E] px-5 py-3.5 text-sm font-bold">
                Monitored Websites ({monitors.length})
              </div>
              {monitors.length === 0 ? (
                <div className="p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No monitored endpoints saved yet. Probe any public domain on the left to record real response times and SSL days remaining.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {monitors.map((m) => (
                    <div key={m.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{m.label}</div>
                        <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">{m.target_url}</div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className={m.last_status === 'online' ? 'text-[#059669] dark:text-[#10B981] font-bold' : 'text-[#B91C1C] font-bold'}>
                          HTTP {m.last_http_code ?? '—'} · {m.last_latency_ms ?? '—'}ms
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          TLS: {m.tls_days_left !== null ? `${m.tls_days_left}d left` : 'No TLS'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TECHNOVA SOS */}
        {activeTab === 'sos' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateSos}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <div className="flex items-center gap-2 text-[#B91C1C] dark:text-[#FCA5A5]">
                <ShieldAlert size={17} />
                <h2 className="font-heading text-base font-bold">Open Digital Emergency Response</h2>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Never enter bank PINs, OTPs, or passwords here. Use SOS to log affected accounts, preserve evidence, and follow containment steps.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select value={sosType} onChange={(e) => setSosType(e.target.value)} className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                  <option value="account_compromise">Hacked WhatsApp / Email</option>
                  <option value="website_defacement">Compromised Website</option>
                  <option value="suspicious_transfer">Fraudulent Transfer Alert</option>
                  <option value="malware_ransomware">Device Malware Suspicion</option>
                </select>
                <select value={sosSeverity} onChange={(e) => setSosSeverity(e.target.value)} className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                  <option value="critical">Critical Priority</option>
                  <option value="high">High Priority</option>
                  <option value="medium">Standard Containment</option>
                </select>
              </div>
              <input value={sosTitle} onChange={(e) => setSosTitle(e.target.value)} placeholder="Incident summary (e.g. Unauthorized login attempt)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <input value={sosAsset} onChange={(e) => setSosAsset(e.target.value)} placeholder="Affected domain, handle, or bank channel (no secrets)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <textarea rows={3} value={sosSummary} onChange={(e) => setSosSummary(e.target.value)} placeholder="Timeline of what occurred..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
              <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#B91C1C] px-5 text-xs font-semibold text-white cursor-pointer">
                Start Containment Checklist
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {!user ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs space-y-2">
                  <p className="font-semibold">Immediate Safety Rule</p>
                  <p className="text-[#475569] dark:text-[#94A3B8]">
                    Sign in to persist incident timelines privately. If an active breach is happening now, immediately disconnect infected devices from Wi-Fi and call your bank’s official fraud line.
                  </p>
                  <Link to="/account" className="inline-flex font-semibold text-[#059669] dark:text-[#10B981]">
                    Sign in to SOS Console →
                  </Link>
                </div>
              ) : incidents.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No active SOS incidents recorded. Open one on the left if you need structured containment steps.
                </div>
              ) : (
                incidents.map((inc) => {
                  const steps = JSON.parse(inc.containment_steps_json || '[]') as Array<{ id: string; label: string; done: boolean }>;
                  return (
                    <div key={inc.id} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-heading text-sm font-bold">{inc.title}</div>
                          <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                            {inc.incident_type} · {inc.severity} · {inc.status}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{inc.summary}</p>
                      <div className="space-y-1.5 border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3">
                        {steps.map((st) => (
                          <label key={st.id} className="flex items-start gap-2 text-xs cursor-pointer">
                            <input type="checkbox" checked={st.done} onChange={() => toggleSosStep(inc, st.id)} />
                            <span className={st.done ? 'line-through text-[#94A3B8]' : ''}>{st.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TRUSTCHECK */}
        {activeTab === 'trustcheck' && (
          <div className="space-y-4">
            <form
              onSubmit={handleTrustCheck}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col sm:flex-row gap-3"
            >
              <input
                value={trustQuery}
                onChange={(e) => setTrustQuery(e.target.value)}
                placeholder="Enter a domain (e.g. example.com) or business name to check observed evidence..."
                className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
              />
              <button
                type="submit"
                disabled={trustLoading}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer whitespace-nowrap shrink-0"
              >
                {trustLoading ? 'Inspecting Evidence...' : 'Run TrustCheck'}
              </button>
            </form>

            {trustResult && (
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
                <div className="text-xs font-mono text-[#B45309] dark:text-[#F59E0B]">{trustResult.limitations}</div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-4 space-y-2 text-xs">
                    <div className="font-heading text-sm font-bold">Observed Technical Facts</div>
                    {trustResult.observedFacts ? (
                      <div className="space-y-1 font-mono text-[11px]">
                        <div>Host: {trustResult.observedFacts.hostname}</div>
                        <div>HTTPS Status: {trustResult.observedFacts.httpStatus ?? 'N/A'}</div>
                        <div>TLS Cert Days Left: {trustResult.observedFacts.tlsDaysLeft ?? 'N/A'}</div>
                        <div>TLS Issuer: {trustResult.observedFacts.tlsIssuer || 'Unknown'}</div>
                        <div>Mail MX: {trustResult.observedFacts.mxRecords.join(', ') || 'None detected'}</div>
                      </div>
                    ) : (
                      <div className="text-[#64748B] dark:text-[#94A3B8]">
                        {trustResult.infraError || 'No public hostname detected in query — provide a domain name for DNS/TLS evidence.'}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-4 space-y-2 text-xs">
                    <div className="font-heading text-sm font-bold">
                      Community Reports ({trustResult.communityReports.length})
                    </div>
                    {trustResult.communityReports.length === 0 ? (
                      <p className="text-[#64748B] dark:text-[#94A3B8]">
                        No community reports logged for &quot;{trustResult.query}&quot;. Note: zero reports does NOT imply vendor verification.
                      </p>
                    ) : (
                      trustResult.communityReports.map((rep) => (
                        <div key={rep.id} className="border-t border-[#E2E8F0] dark:border-[#1E252E] pt-2">
                          <div className="font-semibold">{rep.subject}</div>
                          <p className="text-[#475569] dark:text-[#94A3B8]">{rep.value_text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default GuardianPage;
