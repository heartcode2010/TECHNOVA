import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Rocket,
  Code2,
  Trophy,
  Users,
  Play,
  Download,
  Save,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle,
  Briefcase,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { saveHandoff, recordActivityEvent } from '../../utils/platformState';

type StudioTab = 'build' | 'techlabs' | 'arena' | 'community';

interface BuildProject {
  id: string;
  title: string;
  problem_statement: string;
  target_users: string;
  mvp_scope: string;
  roadmap_json: string;
  api_contract: string;
  status: string;
  updated_at: string;
}

interface TechLabsSnippet {
  id: string;
  title: string;
  html_code: string;
  css_code: string;
  js_code: string;
  updated_at: string;
}

interface ArenaChallenge {
  id: string;
  title: string;
  track: string;
  category: string;
  durationSec: number;
  points: number;
  prompt: string;
  questionType: 'choice' | 'text';
  options?: string[];
  hint: string;
}

interface LeaderboardRow {
  id: string;
  author_name: string;
  challenge_title: string;
  track: string;
  score: number;
  max_score: number;
  duration_sec: number;
}

interface CommunityProject {
  id: string;
  author_name: string;
  title: string;
  summary: string;
  needed_roles: string;
  state_location: string;
  bounty_ngn: number;
  status: string;
  tasks_json: string;
}

export const StudioPage: React.FC<{ initialTab?: StudioTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const tabFromUrl = (searchParams.get('tab') as StudioTab | null) || initialTab || 'build';
  const [activeTab, setActiveTab] = useState<StudioTab>(
    ['build', 'techlabs', 'arena', 'community'].includes(tabFromUrl) ? tabFromUrl : 'build'
  );

  // Build-to-Launch state
  const [projects, setProjects] = useState<BuildProject[]>([]);
  const [buildTitle, setBuildTitle] = useState('');
  const [buildProblem, setBuildProblem] = useState('');
  const [buildUsers, setBuildUsers] = useState('');
  const [buildScope, setBuildScope] = useState('');
  const [buildContract, setBuildContract] = useState('POST /api/orders · GET /api/orders');
  const [aiArchOutput, setAiArchOutput] = useState('');
  const [aiNotice, setAiNotice] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // TechLabs isolated HTML/CSS/JS sandbox
  const [snippets, setSnippets] = useState<TechLabsSnippet[]>([]);
  const [labTitle, setLabTitle] = useState('My TechLabs Sandbox');
  const [htmlCode, setHtmlCode] = useState('<div class="box">\n  <h2>Hello from TechLabs</h2>\n  <p id="msg">Click Run to test safely.</p>\n  <button id="btn">Test Action</button>\n</div>');
  const [cssCode, setCssCode] = useState('body { font-family: system-ui, sans-serif; padding: 16px; background: #f7f7f5; }\n.box { background: #fff; border: 1px solid #e4e4e0; border-radius: 12px; padding: 16px; }\nbutton { background: #059669; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; cursor: pointer; }');
  const [jsCode, setJsCode] = useState('document.getElementById("btn").addEventListener("click", () => {\n  document.getElementById("msg").textContent = "Executed cleanly inside isolated sandbox!";\n});');
  const [previewSeed, setPreviewSeed] = useState(1);

  // Arena challenges state
  const [challenges, setChallenges] = useState<ArenaChallenge[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [selectedChallengeId, setSelectedChallengeId] = useState('');
  const [arenaAnswer, setArenaAnswer] = useState('');
  const [arenaSeconds, setArenaSeconds] = useState(0);
  const [arenaResult, setArenaResult] = useState<{ passed: boolean; score: number; explanation: string } | null>(null);

  // Community projects state
  const [communityProjects, setCommunityProjects] = useState<CommunityProject[]>([]);
  const [commTitle, setCommTitle] = useState('');
  const [commSummary, setCommSummary] = useState('');
  const [commRoles, setCommRoles] = useState('');
  const [commState, setCommState] = useState('Lagos');
  const [commBounty, setCommBounty] = useState('0');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const q = searchParams.get('tab') as StudioTab | null;
    if (q && ['build', 'techlabs', 'arena', 'community'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: StudioTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErrorMsg('');
    setStatusMsg('');
  };

  useEffect(() => {
    api.get('/eco/build/projects').then((r) => setProjects(r.data.projects || [])).catch(() => {});
    api.get('/eco/techlabs/snippets').then((r) => setSnippets(r.data.snippets || [])).catch(() => {});
    api
      .get('/eco/arena/challenges')
      .then((r) => {
        const list = (r.data.challenges || []) as ArenaChallenge[];
        setChallenges(list);
        setLeaderboard(r.data.leaderboard || []);
        if (list.length && !selectedChallengeId) setSelectedChallengeId(list[0].id);
      })
      .catch(() => {});
    api.get('/eco/community-projects').then((r) => setCommunityProjects(r.data.projects || [])).catch(() => {});
  }, []);

  // Active Arena timer
  useEffect(() => {
    if (activeTab !== 'arena') return;
    const timer = window.setInterval(() => setArenaSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [activeTab, selectedChallengeId]);

  const sandboxSrcDoc = useMemo(() => {
    const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: https:;">`;
    const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');
    return `<!doctype html><html><head><meta charset="utf-8"/>${csp}<style>${cssCode}</style></head><body>${htmlCode}<script>${safeJs}<\/script></body></html>`;
  }, [htmlCode, cssCode, jsCode, previewSeed]);

  const selectedChallenge = challenges.find((c) => c.id === selectedChallengeId) || challenges[0];

  const handleCreateBuildProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.post('/eco/build/projects', {
        title: buildTitle,
        problemStatement: buildProblem,
        targetUsers: buildUsers,
        mvpScope: buildScope,
        apiContract: buildContract,
      });
      setProjects((prev) => [res.data.project, ...prev]);
      setBuildTitle('');
      setBuildProblem('');
      setBuildScope('');
      setStatusMsg('Product brief and phased roadmap saved to workspace.');
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to save project.');
    }
  };

  const handleGenerateArchitecture = async () => {
    if (!buildTitle || !buildProblem) {
      setErrorMsg('Enter project title and problem statement first.');
      return;
    }
    setAiLoading(true);
    setErrorMsg('');
    try {
      const res = await api.post('/eco/ai/assist', {
        mode: 'build_architecture',
        input: `Title: ${buildTitle}\nProblem: ${buildProblem}\nTarget Users: ${buildUsers || 'Nigeria SMEs'}\nMVP Scope: ${buildScope}`,
      });
      setAiArchOutput(res.data.output || '');
      setAiNotice(res.data.verificationNotice || 'AI-generated draft — review before building.');
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to reach AI architecture assistant.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveSnippet = async () => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.post('/eco/techlabs/snippets', {
        title: labTitle,
        htmlCode,
        cssCode,
        jsCode,
      });
      setSnippets((prev) => [res.data.snippet, ...prev]);
      setStatusMsg('Snippet saved to TechLabs.');
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to save snippet.');
    }
  };

  const handleDownloadSnippet = () => {
    const blob = new Blob([sandboxSrcDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${labTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'techlabs'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleArenaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChallenge) return;
    setErrorMsg('');
    try {
      const res = await api.post('/eco/arena/submit', {
        challengeId: selectedChallenge.id,
        answer: arenaAnswer,
        durationSec: arenaSeconds || 15,
      });
      setArenaResult({
        passed: res.data.passed,
        score: res.data.score,
        explanation: res.data.explanation,
      });
      const lb = await api.get('/eco/arena/challenges');
      setLeaderboard(lb.data.leaderboard || []);
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to submit challenge answer.');
    }
  };

  const handleCreateCommunityProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await api.post('/eco/community-projects', {
        title: commTitle,
        summary: commSummary,
        neededRoles: commRoles,
        stateLocation: commState,
        bountyNgn: Number(commBounty) || 0,
      });
      setCommunityProjects((prev) => [res.data.project, ...prev]);
      setCommTitle('');
      setCommSummary('');
      setCommRoles('');
      setStatusMsg('Community project published.');
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.message || 'Unable to publish community project.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              Build · Sandbox · Compete
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">Build Studio, TechLabs &amp; Arena</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Scope products, run HTML/CSS/JS inside a strict isolated sandbox, solve timed coding &amp; security challenges, and form project teams.
            </p>
          </div>
          {!user && (
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap shrink-0"
            >
              Sign in to sync across devices
            </Link>
          )}
        </div>

        <TechTabs
          tabs={[
            { id: 'build', label: 'Build-to-Launch', icon: Rocket },
            { id: 'techlabs', label: 'TechLabs Sandbox', icon: Code2 },
            { id: 'arena', label: 'Arena Challenges', icon: Trophy },
            { id: 'community', label: 'Community Projects', icon: Users },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="Build Studio sections"
        />

        {errorMsg && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#34D399] flex items-center gap-2">
            <CheckCircle2 size={15} className="shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {/* TAB 1: BUILD-TO-LAUNCH */}
        {activeTab === 'build' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateBuildProject}
              className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4"
            >
              <h2 className="font-heading text-base font-bold">New Product Scope &amp; Architecture Brief</h2>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Product / App Name</label>
                  <input
                    value={buildTitle}
                    onChange={(e) => setBuildTitle(e.target.value)}
                    placeholder="e.g. Uyo Pharmacy Cold-Chain Tracker"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Problem Statement</label>
                  <textarea
                    rows={2}
                    value={buildProblem}
                    onChange={(e) => setBuildProblem(e.target.value)}
                    placeholder="What concrete daily friction does this solve for real users?"
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Target Users</label>
                    <input
                      value={buildUsers}
                      onChange={(e) => setBuildUsers(e.target.value)}
                      placeholder="Community clinics & distributors"
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">API Contract Outline</label>
                    <input
                      value={buildContract}
                      onChange={(e) => setBuildContract(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">MVP Scope &amp; Acceptance Criteria</label>
                  <textarea
                    rows={3}
                    value={buildScope}
                    onChange={(e) => setBuildScope(e.target.value)}
                    placeholder="1. Batch expiry alerts · 2. Naira invoice export · 3. Offline backup log"
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Save size={15} />
                  <span>Save Brief &amp; Roadmap</span>
                </button>
                <button
                  type="button"
                  onClick={handleGenerateArchitecture}
                  disabled={aiLoading}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold hover:border-[#059669]/50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles size={15} className="text-[#059669] dark:text-[#10B981]" />
                  <span>{aiLoading ? 'Drafting Architecture...' : 'Draft AI Architecture'}</span>
                </button>
              </div>

              {aiArchOutput && (
                <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-4 space-y-2">
                  <div className="text-[11px] font-mono text-[#B45309] dark:text-[#F59E0B]">{aiNotice}</div>
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#0F172A] dark:text-[#E5E7EB]">
                    {aiArchOutput}
                  </pre>
                </div>
              )}
            </form>

            <div className="lg:col-span-6 space-y-3">
              <h2 className="font-heading text-base font-bold">Saved Build-to-Launch Workspaces</h2>
              {projects.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No saved build workspaces yet. Save your first product brief on the left or jump straight into TechLabs to prototype HTML/CSS/JS.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                  {projects.map((proj) => (
                    <div key={proj.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-heading text-sm font-bold">{proj.title}</div>
                        <span className="font-mono text-[11px] text-[#059669] dark:text-[#10B981] uppercase">
                          {proj.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{proj.problem_statement}</p>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                        Target: {proj.target_users} · API: {proj.api_contract}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TECHLABS ISOLATED SANDBOX */}
        {activeTab === 'techlabs' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[200px]">
                <input
                  value={labTitle}
                  onChange={(e) => setLabTitle(e.target.value)}
                  aria-label="TechLabs project title"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm font-semibold"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewSeed((s) => s + 1)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play size={14} />
                  <span>Run Sandbox</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveSnippet}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Save size={14} />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSnippet}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Download size={14} />
                  <span>Export HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    saveHandoff('freelance_prefill', { title: labTitle, scope: `Expand TechLabs prototype "${labTitle}" into production app.` });
                    recordActivityEvent({
                      category: 'work',
                      title: `TechLabs prototype "${labTitle}" sent to Freelance`,
                      detail: 'Ready to post as a scoped client brief',
                      route: '/work',
                      severity: 'info',
                    });
                    navigate('/work');
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#059669]/40 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 px-4 text-xs font-semibold text-[#059669] dark:text-[#34D399] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Briefcase size={14} />
                  <span>Post Brief</span>
                </button>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-6 space-y-3">
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3">
                  <div>
                    <label className="block font-mono text-[11px] font-semibold text-[#059669] dark:text-[#10B981] mb-1">HTML</label>
                    <textarea
                      rows={5}
                      value={htmlCode}
                      onChange={(e) => setHtmlCode(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] font-semibold text-[#059669] dark:text-[#10B981] mb-1">CSS</label>
                    <textarea
                      rows={4}
                      value={cssCode}
                      onChange={(e) => setCssCode(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[11px] font-semibold text-[#059669] dark:text-[#10B981] mb-1">JavaScript</label>
                    <textarea
                      rows={4}
                      value={jsCode}
                      onChange={(e) => setJsCode(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3">
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E252E] px-4 py-2.5 text-xs">
                    <span className="font-semibold">Isolated Preview</span>
                    <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      sandbox=&quot;allow-scripts&quot; · Strict CSP
                    </span>
                  </div>
                  <iframe
                    key={previewSeed}
                    title="TechLabs Isolated Sandbox Preview"
                    sandbox="allow-scripts"
                    srcDoc={sandboxSrcDoc}
                    className="w-full h-[360px] bg-white border-0"
                  />
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-2">
                  <div className="text-xs font-semibold">Saved Starter &amp; Community Templates</div>
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                    {snippets.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setLabTitle(s.title);
                          setHtmlCode(s.html_code);
                          setCssCode(s.css_code);
                          setJsCode(s.js_code);
                          setPreviewSeed((n) => n + 1);
                        }}
                        className="w-full py-2.5 text-left flex items-center justify-between gap-2 text-xs hover:text-[#059669] dark:hover:text-[#10B981] cursor-pointer"
                      >
                        <span className="font-medium truncate">{s.title}</span>
                        <span className="font-mono text-[11px] text-[#64748B]">Load →</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ARENA CHALLENGES & LEADERBOARD */}
        {activeTab === 'arena' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap gap-2">
                {challenges.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedChallengeId(c.id);
                      setArenaAnswer('');
                      setArenaResult(null);
                      setArenaSeconds(0);
                    }}
                    className={`min-h-[44px] rounded-xl px-3.5 text-xs font-semibold cursor-pointer transition-colors ${
                      selectedChallenge?.id === c.id
                        ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                        : 'bg-[#FFFFFF] dark:bg-[#11151B] border border-[#E2E8F0] dark:border-[#1E252E]'
                    }`}
                  >
                    {c.track} · {c.title.slice(0, 26)}
                  </button>
                ))}
              </div>

              {selectedChallenge && (
                <form
                  onSubmit={handleArenaSubmit}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="text-xs font-mono text-[#059669] dark:text-[#10B981]">
                      {selectedChallenge.track} · {selectedChallenge.category} · {selectedChallenge.points} pts
                    </div>
                    <div className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#475569] dark:text-[#94A3B8]">
                      <Clock size={14} />
                      <span>{Math.floor(arenaSeconds / 60)}m {arenaSeconds % 60}s</span>
                    </div>
                  </div>
                  <h2 className="font-heading text-lg font-bold">{selectedChallenge.title}</h2>
                  <p className="text-sm leading-relaxed text-[#0F172A] dark:text-[#E5E7EB]">
                    {selectedChallenge.prompt}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Hint: {selectedChallenge.hint}</p>

                  {selectedChallenge.questionType === 'choice' && selectedChallenge.options ? (
                    <div className="space-y-2">
                      {selectedChallenge.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex min-h-[44px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm cursor-pointer ${
                            arenaAnswer === opt
                              ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/10 font-semibold'
                              : 'border-[#E2E8F0] dark:border-[#1E252E]'
                          }`}
                        >
                          <input
                            type="radio"
                            name="arena-opt"
                            checked={arenaAnswer === opt}
                            onChange={() => setArenaAnswer(opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      value={arenaAnswer}
                      onChange={(e) => setArenaAnswer(e.target.value)}
                      placeholder="Enter your exact answer or SQL statement..."
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs sm:text-sm"
                    />
                  )}

                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    Submit for Server Grading
                  </button>

                  {arenaResult && (
                    <div
                      className={`rounded-xl border p-4 text-xs space-y-1 ${
                        arenaResult.passed
                          ? 'border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10'
                          : 'border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10'
                      }`}
                    >
                      <div className="font-bold">
                        {arenaResult.passed ? `Passed (+${arenaResult.score} pts)` : 'Incorrect solution (0 pts)'}
                      </div>
                      <p>{arenaResult.explanation}</p>
                    </div>
                  )}
                </form>
              )}
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Verified Arena Leaderboard</h2>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Complete a challenge on the left to post the first verified score.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {leaderboard.map((row, idx) => (
                    <div key={row.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">
                          #{idx + 1} · {row.author_name}
                        </div>
                        <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          {row.challenge_title}
                        </div>
                      </div>
                      <div className="font-mono font-bold tabular-nums text-[#059669] dark:text-[#10B981] shrink-0">
                        {row.score}/{row.max_score} · {row.duration_sec}s
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: COMMUNITY PROJECTS */}
        {activeTab === 'community' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateCommunityProject}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Pitch a Community Build Project</h2>
              <input
                value={commTitle}
                onChange={(e) => setCommTitle(e.target.value)}
                placeholder="Project title (e.g. Akwa Ibom School Transport Map)"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
              />
              <textarea
                rows={3}
                value={commSummary}
                onChange={(e) => setCommSummary(e.target.value)}
                placeholder="Describe goals, open-source or local impact, and current milestone..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={commRoles}
                  onChange={(e) => setCommRoles(e.target.value)}
                  placeholder="Roles needed (UI, React, QA)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                />
                <input
                  value={commState}
                  onChange={(e) => setCommState(e.target.value)}
                  placeholder="State (e.g. Akwa Ibom)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                />
              </div>
              <input
                type="number"
                min="0"
                value={commBounty}
                onChange={(e) => setCommBounty(e.target.value)}
                placeholder="Optional milestone bounty in NGN (0 for volunteer)"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Publish Community Project
              </button>
            </form>

            <div className="lg:col-span-7 divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              {communityProjects.map((p) => (
                <div key={p.id} className="p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-sm font-bold">{p.title}</h3>
                    <span className="font-mono text-xs tabular-nums text-[#059669] dark:text-[#10B981] shrink-0">
                      {p.bounty_ngn > 0 ? `₦${p.bounty_ngn.toLocaleString('en-NG')}` : 'Open Collab'}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{p.summary}</p>
                  <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                    Lead: {p.author_name} · {p.state_location} · Needed: {p.needed_roles}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default StudioPage;
