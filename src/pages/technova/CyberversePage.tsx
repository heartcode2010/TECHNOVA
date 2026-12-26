import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Radar,
  ShieldAlert,
  ShieldCheck,
  Network,
  Globe,
  Crosshair,
  Sparkles,
  PlugZap,
  Play,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Search,
  Lock,
  ExternalLink,
  RefreshCw,
  Clock,
  GraduationCap,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import CyberverseGraph, { type CyberverseEdge, type CyberverseEntity } from '../../components/CyberverseGraph';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type TabId = 'investigations' | 'osint_graph' | 'asm' | 'pentest' | 'ai_reports' | 'providers';

interface ProviderStatus {
  id: string;
  name: string;
  category: 'infrastructure' | 'threat_intel' | 'web_intel' | 'additional';
  envKeys: string[];
  keylessAvailable: boolean;
  pricingAndPermissions: string;
  docsUrl: string;
  capabilities: string[];
  configured: boolean;
  missingEnvKeys: string[];
  operationalMode: 'active_keyless' | 'active_authenticated' | 'requires_credentials';
}

interface OsintModuleMeta {
  id: string;
  name: string;
  category: string;
  description: string;
  emits: string[];
}

interface PentestCheckMeta {
  id: string;
  name: string;
  category: string;
  description: string;
}

interface InvestigationSummary {
  id: string;
  title: string;
  target_input: string;
  target_type: string;
  authorized_owner: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress_percent: number;
  current_step: string;
  entity_count: number;
  finding_count: number;
  error_message?: string;
  ai_analysis_json?: string;
  created_at: string;
  completed_at?: string;
}

interface ModuleLogRow {
  id: string;
  module_id: string;
  module_name: string;
  status: string;
  items_found: number;
  detail: string;
  duration_ms: number;
}

interface AssetSnapshot {
  id: string;
  investigation_id: string;
  summary_json: string;
  diff_json: string | null;
  created_at: string;
}

interface AsmAsset {
  id: string;
  domain_or_ip: string;
  asset_type: string;
  authorization_ref: string;
  subdomains_count: number;
  ips_count: number;
  ports_count: number;
  misconfigs_count: number;
  updated_at: string;
  snapshots: AssetSnapshot[];
}

interface Engagement {
  id: string;
  name: string;
  allowlisted_targets_json: string;
  authorized_by: string;
  authorization_reference: string;
  rules_of_engagement: string;
  window_start: string;
  window_end: string;
  status: string;
  created_at: string;
}

interface PentestRun {
  id: string;
  engagement_id: string;
  target_url: string;
  status: string;
  summary_json: string;
  findings_json: string;
  created_at: string;
}

interface AiReport {
  executiveSummary: string;
  riskRating: 'Low' | 'Moderate' | 'High' | 'Critical';
  correlations: string[];
  prioritizedRisks: Array<{
    title: string;
    severity: string;
    evidence: string;
    remediation: string;
  }>;
  limitations: string[];
}

export const CyberversePage: React.FC = () => {
  const { user } = useAuthStore();
  const [activeTab, setActiveTab] = useState<TabId>('investigations');

  // Public provider & module registry
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [modules, setModules] = useState<OsintModuleMeta[]>([]);
  const [pentestChecks, setPentestChecks] = useState<PentestCheckMeta[]>([]);
  const [aiAnalystCostCredits, setAiAnalystCostCredits] = useState<number>(2);

  // Investigations state
  const [investigations, setInvestigations] = useState<InvestigationSummary[]>([]);
  const [selectedInvId, setSelectedInvId] = useState<string>('');
  const [activeInvDetail, setActiveInvDetail] = useState<{
    investigation: InvestigationSummary;
    entities: CyberverseEntity[];
    edges: CyberverseEdge[];
    moduleLogs: ModuleLogRow[];
  } | null>(null);

  // New investigation form
  const [invTitle, setInvTitle] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [authorizedOwner, setAuthorizedOwner] = useState('');
  const [selectedModules, setSelectedModules] = useState<string[]>([]);
  const [invSubmitting, setInvSubmitting] = useState(false);
  const [invError, setInvError] = useState('');

  // Findings filter
  const [entitySearch, setEntitySearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');

  // ASM state
  const [assets, setAssets] = useState<AsmAsset[]>([]);

  // Authorized Pen-Test state
  const [engagements, setEngagements] = useState<Engagement[]>([]);
  const [pentestRuns, setPentestRuns] = useState<PentestRun[]>([]);
  const [engName, setEngName] = useState('');
  const [engTargets, setEngTargets] = useState('');
  const [engAuthBy, setEngAuthBy] = useState('');
  const [engAuthRef, setEngAuthRef] = useState('');
  const [engRules, setEngRules] = useState('Non-destructive HTTP, TLS, CORS & Cookie hygiene checks only.');
  const [engAttested, setEngAttested] = useState(false);
  const [engSubmitting, setEngSubmitting] = useState(false);
  const [engError, setEngError] = useState('');

  const [runEngId, setRunEngId] = useState('');
  const [runTargetUrl, setRunTargetUrl] = useState('');
  const [selectedChecks, setSelectedChecks] = useState<string[]>([]);
  const [pentestRunning, setPentestRunning] = useState(false);
  const [pentestError, setPentestError] = useState('');

  // AI Analyst
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // Provider category filter
  const [providerCat, setProviderCat] = useState<string>('all');
  const [providerQuery, setProviderQuery] = useState('');
  const [showCommercialProviders, setShowCommercialProviders] = useState(false);

  const loadRegistry = useCallback(async () => {
    try {
      const res = await api.get('/cyberverse/providers');
      if (res.data?.success) {
        const mods: OsintModuleMeta[] = res.data.modules || [];
        const checks: PentestCheckMeta[] = res.data.pentestChecks || [];
        setProviders(res.data.providers || []);
        setModules(mods);
        setPentestChecks(checks);
        setAiAnalystCostCredits(Number(res.data.aiAnalystCostCredits ?? 2));
        setSelectedModules((prev) => (prev.length === 0 ? mods.map((m) => m.id) : prev));
        setSelectedChecks((prev) => (prev.length === 0 ? checks.map((c) => c.id) : prev));
      }
    } catch {
      // handled gracefully
    }
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    try {
      const [invRes, assetRes, engRes] = await Promise.all([
        api.get('/cyberverse/investigations'),
        api.get('/cyberverse/assets'),
        api.get('/cyberverse/engagements'),
      ]);
      const list: InvestigationSummary[] = invRes.data?.investigations || [];
      setInvestigations(list);
      if (list.length > 0 && !selectedInvId) {
        setSelectedInvId(list[0].id);
      }
      setAssets(assetRes.data?.assets || []);
      const engs: Engagement[] = engRes.data?.engagements || [];
      setEngagements(engs);
      if (engs.length > 0 && !runEngId) {
        setRunEngId(engs[0].id);
      }
      setPentestRuns(engRes.data?.runs || []);
    } catch {
      // ignore if session expired
    }
  }, [user, selectedInvId, runEngId]);

  const loadInvestigationDetail = useCallback(async (id: string) => {
    if (!user || !id) return;
    try {
      const res = await api.get(`/cyberverse/investigations/${id}`);
      if (res.data?.success) {
        setActiveInvDetail({
          investigation: res.data.investigation,
          entities: res.data.entities || [],
          edges: res.data.edges || [],
          moduleLogs: res.data.moduleLogs || [],
        });
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    void loadRegistry();
  }, [loadRegistry]);

  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (selectedInvId && user) {
      void loadInvestigationDetail(selectedInvId);
    }
  }, [selectedInvId, user, loadInvestigationDetail]);

  // Poll while selected investigation is queued or running
  useEffect(() => {
    const status = activeInvDetail?.investigation?.status;
    if (!user || !selectedInvId || (status !== 'queued' && status !== 'running')) return;
    const timer = setInterval(() => {
      void loadInvestigationDetail(selectedInvId);
      void loadWorkspaceData();
    }, 1500);
    return () => clearInterval(timer);
  }, [activeInvDetail?.investigation?.status, selectedInvId, user, loadInvestigationDetail, loadWorkspaceData]);

  const handleLaunchInvestigation = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    if (!invTitle.trim() || !targetInput.trim() || !authorizedOwner.trim()) {
      setInvError('Provide an investigation title, public domain/IP/URL/email, and authorized owner attestation.');
      return;
    }
    setInvSubmitting(true);
    try {
      const res = await api.post('/cyberverse/investigations', {
        title: invTitle.trim(),
        targetInput: targetInput.trim(),
        authorizedOwner: authorizedOwner.trim(),
        selectedModules,
      });
      const created: InvestigationSummary = res.data.investigation;
      setInvestigations((prev) => [created, ...prev]);
      setSelectedInvId(created.id);
      setActiveInvDetail({
        investigation: created,
        entities: [],
        edges: [],
        moduleLogs: [],
      });
      setInvTitle('');
      setTargetInput('');
      setActiveTab('osint_graph');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to launch investigation.';
      setInvError(msg);
    } finally {
      setInvSubmitting(false);
    }
  };

  const handleCreateEngagement = async (e: React.FormEvent) => {
    e.preventDefault();
    setEngError('');
    setEngSubmitting(true);
    try {
      const res = await api.post('/cyberverse/engagements', {
        name: engName.trim(),
        allowlistedTargets: engTargets,
        authorizedBy: engAuthBy.trim(),
        authorizationReference: engAuthRef.trim(),
        rulesOfEngagement: engRules.trim(),
        attestationAccepted: engAttested,
      });
      const created: Engagement = res.data.engagement;
      setEngagements((prev) => [created, ...prev]);
      setRunEngId(created.id);
      setEngName('');
      setEngTargets('');
      setEngAuthRef('');
      setEngAttested(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to create authorized engagement.';
      setEngError(msg);
    } finally {
      setEngSubmitting(false);
    }
  };

  const handleRunPentest = async (e: React.FormEvent) => {
    e.preventDefault();
    setPentestError('');
    setPentestRunning(true);
    try {
      await api.post('/cyberverse/pentest/run', {
        engagementId: runEngId,
        targetUrl: runTargetUrl.trim(),
        checksSelected: selectedChecks,
      });
      await loadWorkspaceData();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Assessment failed.';
      setPentestError(msg);
    } finally {
      setPentestRunning(false);
    }
  };

  const handleRunAiAnalysis = async () => {
    if (!selectedInvId) return;
    setAiError('');
    setAiLoading(true);
    try {
      await api.post(`/cyberverse/investigations/${selectedInvId}/analyze`);
      await loadInvestigationDetail(selectedInvId);
      await useAuthStore.getState().refreshMe();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'AI Analyst could not analyze this investigation.';
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadJsonReport = () => {
    if (!activeInvDetail) return;
    const blob = new Blob([JSON.stringify(activeInvDetail, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeInvDetail.investigation.id}-cyberverse-evidence.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const parsedAiReport: AiReport | null = useMemo(() => {
    const raw = activeInvDetail?.investigation?.ai_analysis_json;
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AiReport;
    } catch {
      return null;
    }
  }, [activeInvDetail]);

  const filteredEntities = useMemo(() => {
    if (!activeInvDetail) return [];
    const q = entitySearch.trim().toLowerCase();
    return activeInvDetail.entities.filter((ent) => {
      if (severityFilter !== 'ALL' && ent.severity !== severityFilter) return false;
      if (
        q &&
        !ent.value.toLowerCase().includes(q) &&
        !ent.event_type.toLowerCase().includes(q) &&
        !ent.source_module.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeInvDetail, entitySearch, severityFilter]);

  const filteredProviders = useMemo(() => {
    const q = providerQuery.trim().toLowerCase();
    return providers.filter((p) => {
      if (providerCat !== 'all' && p.category !== providerCat) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.capabilities.join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [providers, providerCat, providerQuery]);

  const activeProviderCount = useMemo(
    () => providers.filter((p) => p.operationalMode !== 'requires_credentials').length,
    [providers]
  );

  const activeProvidersList = useMemo(
    () => filteredProviders.filter((p) => p.operationalMode !== 'requires_credentials'),
    [filteredProviders]
  );

  const commercialExtensionsList = useMemo(
    () => filteredProviders.filter((p) => p.operationalMode === 'requires_credentials'),
    [filteredProviders]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0D12] text-[#F8FAFC]">
      <div className="print:hidden">
        <Header />
      </div>

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-12">
        {/* Top Command Header & Protected Flagship Links */}
        <section className="rounded-xl border border-[#1C2430] bg-[#121720] p-4 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#10B981]">
                <Radar size={14} />
                <span>TECHNOVA CyberVerse · OSINT &amp; Authorised Pen-Testing</span>
              </div>
              <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-white">
                Security Investigation &amp; Attack-Surface Workbench
              </h1>
              <p className="text-xs sm:text-sm text-[#94A3B8] max-w-3xl">
                Modular OSINT entity correlation, attack-surface snapshots, and scope-locked non-destructive assessments built independently around the protected HEARTCODE Vulnerability Scanner and Cyber Academy.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 print:hidden">
              <Link
                to="/scanner"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#e02840]/40 bg-[#1B1317] px-3.5 py-2 text-xs font-semibold text-[#ff5c72] hover:border-[#e02840] transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldAlert size={15} />
                <span>Open Protected Scanner</span>
                <ChevronRight size={14} />
              </Link>
              <Link
                to="/academy"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#00f5ff]/35 bg-[#0F1B22] px-3.5 py-2 text-xs font-semibold text-[#00f5ff] hover:border-[#00f5ff] transition-colors whitespace-nowrap shrink-0"
              >
                <GraduationCap size={15} />
                <span>Cyber Academy</span>
              </Link>
            </div>
          </div>

          {/* Crisp Summary Telemetry Bar */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-[#1C2430]">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Investigations</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">{investigations.length}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Tracked Assets (ASM)</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">{assets.length}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Authorized Scopes</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-white">{engagements.length}</div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Active Live Engines</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#10B981]">
                {activeProviderCount}{' '}
                <span className="text-[11px] font-normal text-[#94A3B8]">
                  live keyless{providers.length > activeProviderCount ? ` · +${providers.length - activeProviderCount} env` : ''}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Auth Gate Notice when signed out */}
        {!user && (
          <section className="rounded-xl border border-[#F59E0B]/30 bg-[#18140E] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
            <div className="flex items-start gap-3">
              <Lock size={18} className="shrink-0 mt-0.5 text-[#FBBF24]" />
              <div className="text-xs sm:text-sm text-[#FDE68A]">
                <strong className="font-semibold text-white">Sign in required to save and run persistent investigations.</strong>{' '}
                All {activeProviderCount} live keyless engines are ready; sign in to execute OSINT workflows and scope-locked tests.
              </div>
            </div>
            <Link
              to="/account"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#06150E] hover:opacity-95 whitespace-nowrap"
            >
              <span>Sign In / Register</span>
              <ChevronRight size={14} />
            </Link>
          </section>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#1C2430] print:hidden">
          {[
            { id: 'investigations', label: 'Investigations', icon: Radar },
            { id: 'osint_graph', label: 'OSINT & Graph', icon: Network },
            { id: 'asm', label: 'Attack Surface (ASM)', icon: Globe },
            { id: 'pentest', label: 'Auth Pen-Test', icon: Crosshair },
            { id: 'ai_reports', label: 'AI Analyst & Reports', icon: Sparkles },
            { id: 'providers', label: `Live Intel (${activeProviderCount})`, icon: PlugZap },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as TabId)}
                className={`inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center gap-2 rounded-t-lg border-b-2 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#10B981] bg-[#121720] text-[#10B981]'
                    : 'border-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                <Icon size={15} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: INVESTIGATIONS */}
        {activeTab === 'investigations' && (
          <section className="grid gap-6 lg:grid-cols-12">
            {/* Create Investigation Form */}
            <form
              onSubmit={handleLaunchInvestigation}
              className="lg:col-span-7 rounded-xl border border-[#1C2430] bg-[#121720] p-5 space-y-4"
            >
              <div>
                <h2 className="font-heading text-base font-bold text-white">Launch Authorized OSINT Investigation</h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Executes DNS, Certificate Transparency, HackerTarget, Wayback CDX, RDAP, RIPEstat, TLS, Shodan InternetDB, URLhaus, Spamhaus ZEN, CISA KEV, OTX &amp; GreyNoise checks against public targets. Internal/private IPs are blocked.
                </p>
              </div>

              {invError && (
                <div className="rounded-lg border border-[#EF4444]/40 bg-[#7F1D1D]/25 px-3.5 py-2.5 text-xs text-[#FCA5A5] flex items-start gap-2">
                  <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                  <span>{invError}</span>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Investigation Title</label>
                  <input
                    type="text"
                    value={invTitle}
                    onChange={(e) => setInvTitle(e.target.value)}
                    placeholder="Investigation title"
                    required
                    className="w-full h-11 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-3 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                    Public Target (Domain, IP, URL, or Email)
                  </label>
                  <input
                    type="text"
                    value={targetInput}
                    onChange={(e) => setTargetInput(e.target.value)}
                    placeholder="domain.com or 1.1.1.1"
                    required
                    className="w-full h-11 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-3 font-mono text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
                  Authorized Owner / Client Reference
                </label>
                <input
                  type="text"
                  value={authorizedOwner}
                  onChange={(e) => setAuthorizedOwner(e.target.value)}
                  placeholder="Organization name or signed authorization reference"
                  required
                  className="w-full h-11 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-3 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#10B981]"
                />
              </div>

              {/* Module Matrix */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#CBD5E1]">Intelligence Modules ({selectedModules.length} selected)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedModules(
                        selectedModules.length === modules.length ? [] : modules.map((m) => m.id)
                      )
                    }
                    className="min-h-[36px] px-2 text-[#10B981] hover:underline cursor-pointer"
                  >
                    {selectedModules.length === modules.length ? 'Clear all' : 'Select all'}
                  </button>
                </div>
                <div className="divide-y divide-[#1C2430] rounded-lg border border-[#1C2430] bg-[#0A0D12] max-h-64 overflow-y-auto">
                  {modules.map((mod) => {
                    const checked = selectedModules.includes(mod.id);
                    return (
                      <label
                        key={mod.id}
                        className={`flex items-start gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                          checked ? 'bg-[#064E3B]/15' : 'hover:bg-[#121720]/60'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedModules((prev) =>
                              checked ? prev.filter((id) => id !== mod.id) : [...prev, mod.id]
                            )
                          }
                          className="mt-1 accent-[#10B981]"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white leading-snug">{mod.name}</div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-tight">{mod.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={invSubmitting || !user}
                className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-[#06150E] hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                <Play size={16} />
                <span>{invSubmitting ? 'Initializing Investigation...' : 'Start OSINT Investigation'}</span>
              </button>
            </form>

            {/* Investigation History */}
            <div className="lg:col-span-5 rounded-xl border border-[#1C2430] bg-[#121720] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-[#1C2430] pb-3">
                <h2 className="font-heading text-base font-bold text-white">Investigation History</h2>
                <button
                  type="button"
                  onClick={() => void loadWorkspaceData()}
                  aria-label="Refresh investigations"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#1C2430] text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <RefreshCw size={14} />
                </button>
              </div>

              {investigations.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#94A3B8]">
                  {user
                    ? 'No investigations launched yet. Define a public target on the left to begin.'
                    : 'Sign in to view your saved investigation history.'}
                </div>
              ) : (
                <div className="divide-y divide-[#1C2430] max-h-[460px] overflow-y-auto">
                  {investigations.map((inv) => {
                    const active = selectedInvId === inv.id;
                    return (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => {
                          setSelectedInvId(inv.id);
                          setActiveTab('osint_graph');
                        }}
                        className={`w-full min-h-[44px] text-left py-3 px-2.5 transition-colors cursor-pointer ${
                          active ? 'bg-[#064E3B]/20 border-l-2 border-[#10B981]' : 'hover:bg-[#0A0D12]/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-heading text-sm font-semibold text-white truncate">{inv.title}</span>
                          <span
                            className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase shrink-0 ${
                              inv.status === 'completed'
                                ? 'text-[#6EE7B7]'
                                : inv.status === 'failed'
                                ? 'text-[#FCA5A5]'
                                : 'text-[#FCD34D]'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                inv.status === 'completed'
                                  ? 'bg-[#10B981]'
                                  : inv.status === 'failed'
                                  ? 'bg-[#EF4444]'
                                  : 'bg-[#F59E0B]'
                              }`}
                            />
                            {inv.status}
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-xs text-[#38BDF8] truncate">{inv.target_input}</div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#94A3B8] font-mono tabular-nums">
                          <span>
                            {inv.entity_count} entities · {inv.finding_count} signals
                          </span>
                          <span>{inv.created_at.slice(0, 10)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: OSINT & GRAPH */}
        {activeTab === 'osint_graph' && (
          <section className="space-y-5">
            {!activeInvDetail ? (
              <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-8 text-center text-sm text-[#94A3B8]">
                Select or launch an investigation in the <strong>Investigations</strong> tab to explore entity graphs and collected telemetry.
              </div>
            ) : (
              <>
                {/* Investigation Status Bar */}
                <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-[#94A3B8]">{activeInvDetail.investigation.id}</span>
                        <span className="font-heading text-base font-bold text-white">
                          {activeInvDetail.investigation.title}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-xs text-[#38BDF8]">
                        Target: {activeInvDetail.investigation.target_input} · Authorized by:{' '}
                        {activeInvDetail.investigation.authorized_owner}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={selectedInvId}
                        onChange={(e) => setSelectedInvId(e.target.value)}
                        aria-label="Switch active investigation"
                        className="h-10 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-2.5 text-xs text-white"
                      >
                        {investigations.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.title} ({i.target_input})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveTab('ai_reports')}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 text-xs font-semibold text-[#06150E] cursor-pointer whitespace-nowrap"
                      >
                        <Sparkles size={14} />
                        <span>AI Analyst &amp; Report</span>
                      </button>
                    </div>
                  </div>

                  {/* Progress Indicator */}
                  {(activeInvDetail.investigation.status === 'queued' ||
                    activeInvDetail.investigation.status === 'running') && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-[#FCD34D]">
                        <span className="flex items-center gap-1.5">
                          <Clock size={13} />
                          <span>{activeInvDetail.investigation.current_step}</span>
                        </span>
                        <span className="font-mono tabular-nums">{activeInvDetail.investigation.progress_percent}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#0A0D12] overflow-hidden">
                        <div
                          className="h-full bg-[#10B981] transition-all duration-300"
                          style={{ width: `${activeInvDetail.investigation.progress_percent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {activeInvDetail.investigation.status === 'failed' && activeInvDetail.investigation.error_message && (
                    <div className="rounded-lg border border-[#EF4444]/40 bg-[#7F1D1D]/25 px-3 py-2 text-xs text-[#FCA5A5]">
                      {activeInvDetail.investigation.error_message}
                    </div>
                  )}
                </div>

                {/* Interactive Correlation Graph */}
                <CyberverseGraph entities={activeInvDetail.entities} edges={activeInvDetail.edges} />

                {/* Searchable Collected Entities */}
                <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="font-heading text-sm font-bold text-white">
                      Collected Entities &amp; Evidence (<span className="tabular-nums">{filteredEntities.length}</span>)
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search size={13} className="absolute left-3 top-3.5 text-[#64748B]" />
                        <input
                          type="text"
                          value={entitySearch}
                          onChange={(e) => setEntitySearch(e.target.value)}
                          placeholder="Search IPs, CVEs, headers..."
                          className="h-10 w-52 rounded-lg border border-[#1C2430] bg-[#0A0D12] pl-8 pr-3 text-xs text-white placeholder-[#64748B]"
                        />
                      </div>
                      <select
                        value={severityFilter}
                        onChange={(e) => setSeverityFilter(e.target.value)}
                        aria-label="Filter by severity"
                        className="h-10 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-2.5 text-xs text-white"
                      >
                        <option value="ALL">All Severities</option>
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                        <option value="info">Informational</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#1C2430] text-[11px] uppercase tracking-wider text-[#94A3B8]">
                          <th className="py-2 pr-3">Entity Type</th>
                          <th className="py-2 pr-3">Observed Value</th>
                          <th className="py-2 pr-3">Severity</th>
                          <th className="py-2 pr-3">Confidence</th>
                          <th className="py-2">Module</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1C2430]">
                        {filteredEntities.slice(0, 100).map((ent) => (
                          <tr key={ent.id} className="hover:bg-[#0A0D12]/60">
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-[#38BDF8] whitespace-nowrap">
                              {ent.event_type}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-xs text-white break-all">{ent.value}</td>
                            <td className="py-2.5 pr-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase ${
                                  ent.severity === 'high' || ent.severity === 'critical'
                                    ? 'text-[#FCA5A5]'
                                    : ent.severity === 'medium'
                                    ? 'text-[#FCD34D]'
                                    : ent.severity === 'low'
                                    ? 'text-[#CBD5E1]'
                                    : 'text-[#94A3B8]'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    ent.severity === 'high' || ent.severity === 'critical'
                                      ? 'bg-[#EF4444]'
                                      : ent.severity === 'medium'
                                      ? 'bg-[#F59E0B]'
                                      : 'bg-[#64748B]'
                                  }`}
                                />
                                {ent.severity}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-[#6EE7B7] whitespace-nowrap">
                              {ent.confidence}
                            </td>
                            <td className="py-2.5 font-mono text-[11px] text-[#94A3B8] whitespace-nowrap">
                              {ent.source_module}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Module Execution Audit Log */}
                <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-4 space-y-3">
                  <h3 className="font-heading text-sm font-bold text-white">Module &amp; Provider Execution Log</h3>
                  <div className="divide-y divide-[#1C2430] border-t border-[#1C2430]">
                    {activeInvDetail.moduleLogs.map((log) => (
                      <div key={log.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider shrink-0 ${
                                log.status === 'completed'
                                  ? 'text-[#6EE7B7]'
                                  : log.status === 'failed'
                                  ? 'text-[#FCA5A5]'
                                  : 'text-[#94A3B8]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  log.status === 'completed'
                                    ? 'bg-[#10B981]'
                                    : log.status === 'failed'
                                    ? 'bg-[#EF4444]'
                                    : 'bg-[#64748B]'
                                }`}
                              />
                              {log.status}
                            </span>
                            <span className="font-semibold text-white truncate">{log.module_name}</span>
                          </div>
                          <p className="text-[11px] text-[#94A3B8] leading-snug">{log.detail}</p>
                        </div>
                        <div className="font-mono text-[11px] tabular-nums text-[#64748B] shrink-0">
                          {log.items_found} items · {log.duration_ms}ms
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 3: ATTACK-SURFACE MANAGEMENT (ASM) */}
        {activeTab === 'asm' && (
          <section className="space-y-4">
            <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-5">
              <h2 className="font-heading text-base font-bold text-white">Attack-Surface Inventory &amp; Drift Snapshots</h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Every completed OSINT investigation updates the asset inventory and compares discovered subdomains, exposed ports, and misconfigurations against the previous baseline snapshot.
              </p>
            </div>

            {assets.length === 0 ? (
              <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-8 text-center text-xs text-[#94A3B8]">
                No assets tracked yet. Complete an OSINT investigation to record your first ASM baseline snapshot.
              </div>
            ) : (
              <div className="space-y-4">
                {assets.map((asset) => (
                  <div key={asset.id} className="rounded-xl border border-[#1C2430] bg-[#121720] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1C2430] pb-3">
                      <div>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-base font-bold text-[#38BDF8]">{asset.domain_or_ip}</span>
                          <span className="text-[11px] uppercase text-[#94A3B8]">· {asset.asset_type}</span>
                        </div>
                        <div className="text-[11px] text-[#94A3B8] mt-0.5">
                          Authorized Ref: {asset.authorization_ref} · Last snapshot: {asset.updated_at.slice(0, 16).replace('T', ' ')}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 font-mono text-xs tabular-nums">
                        <div>
                          <span className="text-[#94A3B8]">Subdomains: </span>
                          <strong className="text-white">{asset.subdomains_count}</strong>
                        </div>
                        <div>
                          <span className="text-[#94A3B8]">IPs: </span>
                          <strong className="text-white">{asset.ips_count}</strong>
                        </div>
                        <div>
                          <span className="text-[#94A3B8]">Ports: </span>
                          <strong className="text-white">{asset.ports_count}</strong>
                        </div>
                        <div>
                          <span className="text-[#94A3B8]">Signals: </span>
                          <strong className="text-[#FBBF24]">{asset.misconfigs_count}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-[#CBD5E1]">Snapshot Timeline &amp; Historical Diff</div>
                      <div className="divide-y divide-[#1C2430] border-t border-[#1C2430]">
                        {asset.snapshots.map((snap, idx) => {
                          let diff: {
                            addedSubdomains?: string[];
                            removedSubdomains?: string[];
                            addedPorts?: string[];
                            newFindings?: string[];
                          } | null = null;
                          if (snap.diff_json) {
                            try {
                              diff = JSON.parse(snap.diff_json);
                            } catch {
                              diff = null;
                            }
                          }
                          return (
                            <div key={snap.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                              <div className="font-mono text-[11px]">
                                <span className="text-[#10B981] font-semibold">
                                  {idx === 0 ? 'Latest Snapshot' : `Snapshot #${asset.snapshots.length - idx}`}
                                </span>
                                <span className="text-[#64748B] ml-2 tabular-nums">
                                  {snap.created_at.slice(0, 16).replace('T', ' ')}
                                </span>
                              </div>
                              {diff ? (
                                <div className="flex flex-wrap gap-3 text-[11px] text-[#CBD5E1] font-mono tabular-nums">
                                  <span>+{diff.addedSubdomains?.length || 0} / -{diff.removedSubdomains?.length || 0} subdomains</span>
                                  <span>+{diff.addedPorts?.length || 0} ports</span>
                                  <span>+{diff.newFindings?.length || 0} findings</span>
                                </div>
                              ) : (
                                <div className="text-[11px] text-[#94A3B8]">Initial baseline captured ({snap.investigation_id})</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: AUTHORISED PENETRATION TESTING */}
        {activeTab === 'pentest' && (
          <section className="space-y-6">
            <div className="rounded-xl border border-[#10B981]/30 bg-[#064E3B]/20 p-4 flex items-start gap-3 text-xs text-[#D1FAE5]">
              <ShieldCheck size={18} className="shrink-0 mt-0.5 text-[#10B981]" />
              <div>
                <strong className="font-semibold text-white">Strict Scope-Locked Non-Destructive Policy: </strong>
                Assessments require an active engagement allowlist and signed owner attestation. Checks strictly inspect TLS configuration, CSP/security headers, CORS origin reflection, Set-Cookie flags, OPTIONS methods, metadata exposure, and header-level redirects. Private IPs and unauthorized targets are rejected server-side.
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Create Authorized Scope */}
              <form
                onSubmit={handleCreateEngagement}
                className="lg:col-span-5 rounded-xl border border-[#1E2530] bg-[#131820] p-5 space-y-3.5"
              >
                <h2 className="font-heading text-base font-bold text-white">1. Define Authorized Engagement Scope</h2>
                {engError && (
                  <div className="rounded-lg border border-[#EF4444]/40 bg-[#7F1D1D]/30 p-2.5 text-xs text-[#FCA5A5]">
                    {engError}
                  </div>
                )}

                <div>
                  <label className="block text-xs text-[#CBD5E1] mb-1">Engagement Name</label>
                  <input
                    type="text"
                    value={engName}
                    onChange={(e) => setEngName(e.target.value)}
                    placeholder="e.g. Production Web Posture Review"
                    required
                    className="w-full h-10 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#CBD5E1] mb-1">
                    Allowlisted Hostnames / Wildcards (comma or newline separated)
                  </label>
                  <textarea
                    rows={2}
                    value={engTargets}
                    onChange={(e) => setEngTargets(e.target.value)}
                    placeholder="example.com, *.staging.example.com"
                    required
                    className="w-full rounded-lg border border-[#1E2530] bg-[#0C0F14] p-2.5 font-mono text-xs text-white"
                  />
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-[#CBD5E1] mb-1">Authorizing Owner</label>
                    <input
                      type="text"
                      value={engAuthBy}
                      onChange={(e) => setEngAuthBy(e.target.value)}
                      placeholder="CTO / Asset Owner"
                      required
                      className="w-full h-10 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#CBD5E1] mb-1">Authorization Ref / Ticket</label>
                    <input
                      type="text"
                      value={engAuthRef}
                      onChange={(e) => setEngAuthRef(e.target.value)}
                      placeholder="AUTH-2026-014"
                      required
                      className="w-full h-10 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3 font-mono text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#CBD5E1] mb-1">Rules of Engagement</label>
                  <input
                    type="text"
                    value={engRules}
                    onChange={(e) => setEngRules(e.target.value)}
                    className="w-full h-10 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3 text-xs text-white"
                  />
                </div>

                <label className="flex items-start gap-2 rounded-lg border border-[#1E2530] bg-[#0C0F14] p-2.5 text-xs text-[#CBD5E1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={engAttested}
                    onChange={(e) => setEngAttested(e.target.checked)}
                    required
                    className="mt-0.5 accent-[#10B981]"
                  />
                  <span>
                    I confirm explicit written authorization to perform non-destructive security validation against the listed allowlisted targets.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={engSubmitting || !user}
                  className="w-full min-h-[42px] rounded-lg bg-[#1E2530] border border-[#10B981]/40 text-xs font-semibold text-[#10B981] hover:bg-[#10B981] hover:text-[#06150E] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {engSubmitting ? 'Recording Authorization...' : 'Create Authorized Engagement'}
                </button>
              </form>

              {/* Run Authorized Assessment */}
              <form
                onSubmit={handleRunPentest}
                className="lg:col-span-7 rounded-xl border border-[#1E2530] bg-[#131820] p-5 space-y-4"
              >
                <h2 className="font-heading text-base font-bold text-white">2. Execute Non-Destructive Security Checks</h2>
                {pentestError && (
                  <div className="rounded-lg border border-[#EF4444]/40 bg-[#7F1D1D]/30 p-2.5 text-xs text-[#FCA5A5]">
                    {pentestError}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-[#CBD5E1] mb-1">Active Authorized Engagement</label>
                    <select
                      value={runEngId}
                      onChange={(e) => setRunEngId(e.target.value)}
                      required
                      className="w-full h-10 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3 text-xs text-white"
                    >
                      <option value="">Select authorized engagement...</option>
                      {engagements.map((eng) => (
                        <option key={eng.id} value={eng.id}>
                          {eng.name} ({eng.authorization_reference})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[#CBD5E1] mb-1">Allowlisted Target URL</label>
                    <input
                      type="text"
                      value={runTargetUrl}
                      onChange={(e) => setRunTargetUrl(e.target.value)}
                      placeholder="https://example.com"
                      required
                      className="w-full h-10 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3 font-mono text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {pentestChecks.map((chk) => {
                    const checked = selectedChecks.includes(chk.id);
                    return (
                      <label
                        key={chk.id}
                        className={`flex items-start gap-2 rounded-lg border p-2.5 cursor-pointer ${
                          checked ? 'border-[#10B981]/50 bg-[#064E3B]/20' : 'border-[#1E2530] bg-[#0C0F14]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedChecks((prev) =>
                              checked ? prev.filter((id) => id !== chk.id) : [...prev, chk.id]
                            )
                          }
                          className="mt-0.5 accent-[#10B981]"
                        />
                        <div>
                          <div className="text-xs font-semibold text-white">{chk.name}</div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">{chk.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                <button
                  type="submit"
                  disabled={pentestRunning || !user || !runEngId}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-[#06150E] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  <Crosshair size={16} />
                  <span>{pentestRunning ? 'Running Safe Validation...' : 'Run Non-Destructive Assessment'}</span>
                </button>
              </form>
            </div>

            {/* Completed Pentest Runs */}
            <div className="space-y-3">
              <h3 className="font-heading text-base font-bold text-white">Authorized Assessment Evidence</h3>
              {pentestRuns.length === 0 ? (
                <div className="rounded-xl border border-[#1E2530] bg-[#131820] p-6 text-center text-xs text-[#94A3B8]">
                  No authorized non-destructive assessment runs recorded yet.
                </div>
              ) : (
                pentestRuns.map((run) => {
                  const summary = JSON.parse(run.summary_json) as {
                    findingsCount: number;
                    passedCount: number;
                    high: number;
                    medium: number;
                    low: number;
                  };
                  const findings = JSON.parse(run.findings_json) as Array<{
                    id: string;
                    title: string;
                    severity: string;
                    status: string;
                    category: string;
                    evidence: string;
                    remediation: string;
                  }>;

                  return (
                    <div key={run.id} className="rounded-xl border border-[#1C2430] bg-[#121720] p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1C2430] pb-3">
                        <div>
                          <div className="font-mono text-sm font-bold text-[#38BDF8]">{run.target_url}</div>
                          <div className="text-[11px] text-[#94A3B8]">
                            Engagement {run.engagement_id} · {run.created_at.slice(0, 16).replace('T', ' ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
                          <span className="inline-flex items-center gap-1.5 text-[#6EE7B7]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                            {summary.passedCount} passed
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[#FCD34D]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
                            {summary.findingsCount} findings (H:{summary.high} M:{summary.medium} L:{summary.low})
                          </span>
                        </div>
                      </div>

                      <div className="divide-y divide-[#1C2430]">
                        {findings.map((f) => (
                          <div key={f.id} className="py-3 text-xs space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-white">{f.title}</span>
                              <span
                                className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase shrink-0 ${
                                  f.status === 'passed'
                                    ? 'text-[#6EE7B7]'
                                    : f.severity === 'high'
                                    ? 'text-[#FCA5A5]'
                                    : 'text-[#FCD34D]'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    f.status === 'passed'
                                      ? 'bg-[#10B981]'
                                      : f.severity === 'high'
                                      ? 'bg-[#EF4444]'
                                      : 'bg-[#F59E0B]'
                                  }`}
                                />
                                {f.status === 'passed' ? 'PASS' : f.severity}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[#94A3B8] break-all">Evidence: {f.evidence}</div>
                            <div className="text-[11px] text-[#CBD5E1]">Remediation: {f.remediation}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* TAB 5: AI ANALYST & EXECUTIVE REPORTS */}
        {activeTab === 'ai_reports' && (
          <section className="space-y-5">
            {!activeInvDetail ? (
              <div className="rounded-xl border border-[#1E2530] bg-[#131820] p-8 text-center text-sm text-[#94A3B8]">
                Select a completed investigation first to run evidence-grounded AI correlation or export a report.
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[#1E2530] bg-[#131820] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
                  <div className="space-y-1">
                    <h2 className="font-heading text-base font-bold text-white">
                      AI Security Analyst &amp; Executive Report
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      AI strictly correlates observed entities and module logs from{' '}
                      <span className="font-mono text-white">{activeInvDetail.investigation.target_input}</span> without inventing detections. Metered cost:{' '}
                      <strong className="font-mono text-[#10B981]">{aiAnalystCostCredits} AI Credits</strong>.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRunAiAnalysis}
                      disabled={aiLoading || activeInvDetail.investigation.status !== 'completed'}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#06150E] hover:opacity-95 disabled:opacity-50 cursor-pointer"
                    >
                      <Sparkles size={15} />
                      <span>
                        {aiLoading ? 'Correlating Evidence...' : `Analyze Evidence (${aiAnalystCostCredits} Credits)`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#334155] cursor-pointer"
                    >
                      <Printer size={15} />
                      <span>Print / PDF Report</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJsonReport}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#334155] cursor-pointer"
                    >
                      <Download size={15} />
                      <span>JSON Evidence</span>
                    </button>
                  </div>
                </div>

                {aiError && (
                  <div className="rounded-lg border border-[#EF4444]/40 bg-[#7F1D1D]/30 p-3 text-xs text-[#FCA5A5] print:hidden">
                    {aiError}
                  </div>
                )}

                {/* Printable Executive Brief */}
                <div className="rounded-xl border border-[#1E2530] bg-[#131820] p-6 space-y-5 print:border-slate-300 print:bg-white print:text-black">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1E2530] pb-4 print:border-slate-300">
                    <div>
                      <div className="font-mono text-xs uppercase tracking-widest text-[#10B981] print:text-emerald-700">
                        TECHNOVA CyberVerse · Executive Security Assessment Report
                      </div>
                      <h3 className="mt-1 font-heading text-xl font-bold text-white print:text-black">
                        {activeInvDetail.investigation.title}
                      </h3>
                      <div className="mt-1 font-mono text-xs text-[#94A3B8] print:text-slate-600">
                        Investigation ID: {activeInvDetail.investigation.id} · Target:{' '}
                        {activeInvDetail.investigation.target_input} · Authorized By:{' '}
                        {activeInvDetail.investigation.authorized_owner}
                      </div>
                    </div>
                    {parsedAiReport && (
                      <div className="rounded-lg border border-[#1E2530] bg-[#0C0F14] px-3.5 py-2 text-center print:border-slate-300 print:bg-slate-100">
                        <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] print:text-slate-600">
                          Overall Risk Rating
                        </div>
                        <div className="font-heading text-lg font-bold text-[#FBBF24] print:text-black">
                          {parsedAiReport.riskRating}
                        </div>
                      </div>
                    )}
                  </div>

                  {parsedAiReport ? (
                    <div className="space-y-5">
                      <div>
                        <h4 className="font-heading text-sm font-bold text-white print:text-black mb-1.5">
                          Executive Summary (AI-Generated &amp; Evidence-Grounded)
                        </h4>
                        <p className="text-xs sm:text-sm leading-relaxed text-[#CBD5E1] print:text-slate-800">
                          {parsedAiReport.executiveSummary}
                        </p>
                      </div>

                      <div>
                        <h4 className="font-heading text-sm font-bold text-white print:text-black mb-2">
                          Correlated Findings
                        </h4>
                        <ul className="list-disc pl-5 space-y-1 text-xs text-[#CBD5E1] print:text-slate-800">
                          {parsedAiReport.correlations.map((c, idx) => (
                            <li key={idx}>{c}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-2">
                        <h4 className="font-heading text-sm font-bold text-white print:text-black">
                          Prioritized Remediation Guidance
                        </h4>
                        <div className="divide-y divide-[#1C2430] border-t border-[#1C2430] print:divide-slate-300">
                          {parsedAiReport.prioritizedRisks.map((risk, idx) => (
                            <div key={idx} className="py-3 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <strong className="text-white print:text-black">{risk.title}</strong>
                                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase text-[#FCD34D] print:text-black">
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B] print:bg-black" />
                                  {risk.severity}
                                </span>
                              </div>
                              <div className="font-mono text-[11px] text-[#94A3B8] print:text-slate-600">
                                Evidence: {risk.evidence}
                              </div>
                              <div className="text-[#CBD5E1] print:text-slate-800">Action: {risk.remediation}</div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="font-heading text-sm font-bold text-white print:text-black mb-1.5">
                          Scope &amp; Coverage Limitations
                        </h4>
                        <ul className="list-disc pl-5 space-y-1 text-xs text-[#94A3B8] print:text-slate-600">
                          {parsedAiReport.limitations.map((lim, idx) => (
                            <li key={idx}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-[#94A3B8]">
                      Click <strong>Analyze Evidence</strong> above to generate an evidence-grounded AI executive brief, or use <strong>Print / PDF Report</strong> to export the raw telemetry summary ({activeInvDetail.entities.length} collected entities).
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 6: LIVE KEYLESS & CONFIGURED INTELLIGENCE PROVIDERS */}
        {activeTab === 'providers' && (
          <section className="space-y-5">
            <div className="rounded-xl border border-[#1C2430] bg-[#121720] p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="font-heading text-base font-bold text-white">
                  Live Intelligence Engines ({activeProvidersList.length} Active Out-of-the-Box)
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  These public OSINT, infrastructure, CVE, and threat telemetry feeds run live with zero API keys required. Optional commercial API keys are supported securely via server-side environment secrets.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-3.5 text-[#64748B]" />
                  <input
                    type="text"
                    value={providerQuery}
                    onChange={(e) => setProviderQuery(e.target.value)}
                    placeholder="Search intelligence feeds..."
                    className="h-10 w-48 rounded-lg border border-[#1C2430] bg-[#0A0D12] pl-8 pr-2.5 text-xs text-white"
                  />
                </div>
                <select
                  value={providerCat}
                  onChange={(e) => setProviderCat(e.target.value)}
                  aria-label="Filter provider category"
                  className="h-10 rounded-lg border border-[#1C2430] bg-[#0A0D12] px-2.5 text-xs text-white"
                >
                  <option value="all">All Categories</option>
                  <option value="infrastructure">Infrastructure</option>
                  <option value="threat_intel">Threat Intelligence</option>
                  <option value="web_intel">Web Intelligence</option>
                  <option value="additional">Additional Sources</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {activeProvidersList.map((prov) => (
                <div
                  key={prov.id}
                  className="rounded-xl border border-[#1C2430] bg-[#121720] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-sm font-bold text-white">{prov.name}</h3>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                          {prov.category.replace('_', ' ')}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase shrink-0 ${
                          prov.operationalMode === 'active_authenticated' ? 'text-[#6EE7B7]' : 'text-[#7DD3FC]'
                        }`}
                      >
                        <CheckCircle2 size={12} />
                        <span>{prov.operationalMode === 'active_authenticated' ? 'Configured' : 'Active Keyless'}</span>
                      </span>
                    </div>

                    <p className="text-xs text-[#CBD5E1] leading-snug">{prov.capabilities.join(' · ')}</p>
                    <p className="text-[11px] text-[#94A3B8] leading-snug">{prov.pricingAndPermissions}</p>
                  </div>

                  <div className="pt-2.5 border-t border-[#1C2430] flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-[#6EE7B7]">Ready — Live Feed</span>
                    <a
                      href={prov.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline shrink-0"
                    >
                      <span>Docs</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>

            {commercialExtensionsList.length > 0 && (
              <div className="rounded-xl border border-[#1C2430] bg-[#121720]">
                <button
                  type="button"
                  onClick={() => setShowCommercialProviders((v) => !v)}
                  className="w-full min-h-[48px] px-5 py-3 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Optional Commercial API Extensions ({commercialExtensionsList.length})
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Add server-side keys in Environment Secrets anytime to unlock deeper commercial feeds (not required for core live scans).
                    </div>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-[#94A3B8] transition-transform ${showCommercialProviders ? 'rotate-180' : ''}`}
                  />
                </button>

                {showCommercialProviders && (
                  <div className="border-t border-[#1C2430] divide-y divide-[#1C2430] px-5">
                    {commercialExtensionsList.map((prov) => (
                      <div key={prov.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-white">
                            {prov.name}{' '}
                            <span className="font-mono text-[10px] uppercase text-[#94A3B8] ml-1.5">
                              {prov.category.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#94A3B8]">{prov.capabilities.join(' · ')}</div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0 text-[11px] font-mono">
                          <span className="text-[#FBBF24]">{prov.envKeys.join(', ')}</span>
                          <a
                            href={prov.docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#38BDF8] hover:underline"
                          >
                            <span>API Docs</span>
                            <ExternalLink size={11} />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
      </main>

      <div className="print:hidden">
        <Footer />
      </div>
    </div>
  );
};

export default CyberversePage;
