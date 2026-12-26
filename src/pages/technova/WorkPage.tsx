import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  CheckSquare,
  FolderOpen,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Send,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { consumeHandoff } from '../../utils/platformState';

type WorkTab = 'freelance' | 'microworks' | 'resources';

interface FreelanceJob {
  id: string;
  client_user_id: string;
  client_name: string;
  title: string;
  category: string;
  scope: string;
  budget_ngn: number;
  milestone_plan: string;
  payment_partner: string;
  escrow_status: string;
  delivery_note: string | null;
  dispute_reason: string | null;
}

interface FreelanceProposal {
  id: string;
  job_id: string;
  freelancer_name: string;
  bid_ngn: number;
  timeline_days: number;
  pitch: string;
  sample_url: string;
  status: string;
}

interface MicroWorkTask {
  id: string;
  poster_name: string;
  title: string;
  category: string;
  reward_ngn: number;
  instructions: string;
  spots_total: number;
  spots_filled: number;
}

const DOWNLOADABLE_TEMPLATES = [
  {
    id: 'tpl-naira-sla',
    title: 'Nigerian Freelance Scope & Milestone Agreement (.txt)',
    category: 'Contract & Escrow',
    summary: 'Plain-English client agreement defining milestones, revision rounds, IP handover, and dispute timeline.',
    content: `TECHNOVA FREELANCE MILESTONE AGREEMENT\n\n1. Scope of Work: [Insert deliverables]\n2. Budget & Schedule: 50% milestone via compliant payment partner; 50% upon UAT acceptance.\n3. Revisions: Up to 2 structured feedback rounds per milestone.\n4. Security: Client never shares production root passwords via WhatsApp.`,
  },
  {
    id: 'tpl-sme-checklist',
    title: 'SME Website & WhatsApp Store Launch Checklist (.txt)',
    category: 'Business Toolkit',
    summary: 'Pre-launch security, SSL certificate, payment reconciliation, and customer support verification.',
    content: `SME DIGITAL LAUNCH CHECKLIST\n[ ] Verify HTTPS certificate expiry & HTTP security headers\n[ ] Never treat transfer screenshots as settled without bank/provider confirmation\n[ ] Store CAC certificate & domain registrar ownership inside Digital Vault\n[ ] Configure NGN receipts in Business Launchpad`,
  },
];

export const WorkPage: React.FC<{ initialTab?: WorkTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();

  const tabFromUrl = (searchParams.get('tab') as WorkTab | null) || initialTab || 'freelance';
  const [activeTab, setActiveTab] = useState<WorkTab>(
    ['freelance', 'microworks', 'resources'].includes(tabFromUrl) ? tabFromUrl : 'freelance'
  );

  const [jobs, setJobs] = useState<FreelanceJob[]>([]);
  const [proposals, setProposals] = useState<FreelanceProposal[]>([]);
  const [jobTitle, setJobTitle] = useState('');
  const [jobCategory, setJobCategory] = useState('Web & Mobile App');
  const [jobBudget, setJobBudget] = useState('75000');
  const [jobScope, setJobScope] = useState('');
  const [jobMilestone, setJobMilestone] = useState('50% MVP milestone · 50% final delivery');

  const [proposalJobId, setProposalJobId] = useState('');
  const [bidNgn, setBidNgn] = useState('65000');
  const [timelineDays, setTimelineDays] = useState('7');
  const [pitch, setPitch] = useState('');

  const [microTasks, setMicroTasks] = useState<MicroWorkTask[]>([]);
  const [microTitle, setMicroTitle] = useState('');
  const [microCategory, setMicroCategory] = useState('Website Testing');
  const [microReward, setMicroReward] = useState('2500');
  const [microInstructions, setMicroInstructions] = useState('');
  const [proofTaskId, setProofTaskId] = useState('');
  const [proofText, setProofText] = useState('');

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = () => {
    api
      .get('/eco/freelance/jobs')
      .then((r) => {
        setJobs(r.data.jobs || []);
        setProposals(r.data.proposals || []);
      })
      .catch(() => {});
    api
      .get('/eco/microworks/tasks')
      .then((r) => setMicroTasks(r.data.tasks || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
    const prefill = consumeHandoff<{ title?: string; scope?: string }>('freelance_prefill');
    if (prefill) {
      if (prefill.title) setJobTitle(prefill.title);
      if (prefill.scope) setJobScope(prefill.scope);
      setActiveTab('freelance');
      setMsg('Prefilled client brief from your TechLabs prototype.');
    }
  }, []);

  useEffect(() => {
    const q = searchParams.get('tab') as WorkTab | null;
    if (q && ['freelance', 'microworks', 'resources'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: WorkTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
    setMsg('');
  };

  const handlePostJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/eco/freelance/jobs', {
        title: jobTitle,
        category: jobCategory,
        budgetNgn: Number(jobBudget),
        scope: jobScope,
        milestonePlan: jobMilestone,
      });
      setJobTitle('');
      setJobScope('');
      setMsg('Scoped job published to Freelance Exchange.');
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to post a freelance job.');
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post(`/eco/freelance/jobs/${proposalJobId}/proposals`, {
        bidNgn: Number(bidNgn),
        timelineDays: Number(timelineDays),
        pitch,
      });
      setProposalJobId('');
      setPitch('');
      setMsg('Proposal submitted.');
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to submit proposal.');
    }
  };

  const handleMilestoneAction = async (jobId: string, action: string, extra?: Record<string, string>) => {
    setErr('');
    setMsg('');
    try {
      await api.post(`/eco/freelance/jobs/${jobId}/milestone-action`, { action, ...extra });
      setMsg(`Milestone status updated (${action}).`);
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to update milestone.');
    }
  };

  const handlePostMicroTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/eco/microworks/tasks', {
        title: microTitle,
        category: microCategory,
        rewardNgn: Number(microReward),
        instructions: microInstructions,
      });
      setMicroTitle('');
      setMicroInstructions('');
      setMsg('MicroWorks task created.');
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to create a MicroWorks task.');
    }
  };

  const handleSubmitMicroProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post(`/eco/microworks/tasks/${proofTaskId}/submit`, { proofText });
      setProofTaskId('');
      setProofText('');
      setMsg('Work submission queued for QA review.');
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to submit MicroWorks proof.');
    }
  };

  const downloadResource = (title: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              Work · Milestones · Resources
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">Freelance Exchange, MicroWorks &amp; Library</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Publish scoped jobs, track milestone approvals &amp; disputes via compliant payment-partner terms, complete MicroWorks QA tasks, and access digital toolkits.
            </p>
          </div>
          {!user && (
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] whitespace-nowrap shrink-0"
            >
              Sign in to post or bid
            </Link>
          )}
        </div>

        <TechTabs
          tabs={[
            { id: 'freelance', label: 'Freelance Exchange', icon: Briefcase },
            { id: 'microworks', label: 'MicroWorks QA', icon: CheckSquare },
            { id: 'resources', label: 'Digital Resource Library', icon: FolderOpen },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="Work and Exchange sections"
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

        {/* FREELANCE EXCHANGE */}
        {activeTab === 'freelance' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handlePostJob}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
                <h2 className="font-heading text-base font-bold">Publish Scoped Client Job</h2>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Actual funds settle via compliant licensed payment partners; TECHNOVA tracks milestones, evidence, and disputes transparently.
              </p>
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="Job title (e.g. Lagos Logistics Invoice Web App)"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={jobCategory}
                  onChange={(e) => setJobCategory(e.target.value)}
                  placeholder="Category"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                />
                <input
                  type="number"
                  min="1000"
                  value={jobBudget}
                  onChange={(e) => setJobBudget(e.target.value)}
                  placeholder="Budget (₦)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                />
              </div>
              <textarea
                rows={3}
                value={jobScope}
                onChange={(e) => setJobScope(e.target.value)}
                placeholder="Clear deliverables & acceptance criteria..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <input
                value={jobMilestone}
                onChange={(e) => setJobMilestone(e.target.value)}
                placeholder="Milestone schedule"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Publish Job Scope
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {jobs.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No open freelance jobs posted yet. Publish a scoped brief on the left to test milestone workflows end-to-end.
                </div>
              ) : (
                jobs.map((job) => {
                  const jobProposals = proposals.filter((p) => p.job_id === job.id);
                  const isClient = user?.id === job.client_user_id;
                  return (
                    <div
                      key={job.id}
                      className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-heading text-base font-bold">{job.title}</div>
                          <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                            Client: {job.client_name} · {job.category} · {job.escrow_status}
                          </div>
                        </div>
                        <div className="font-mono text-sm font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                          ₦{job.budget_ngn.toLocaleString('en-NG')}
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-[#475569] dark:text-[#94A3B8]">{job.scope}</p>
                      <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                        Milestones: {job.milestone_plan}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setProposalJobId(proposalJobId === job.id ? '' : job.id)}
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold cursor-pointer"
                        >
                          Submit Proposal
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleMilestoneAction(job.id, 'submit_delivery', {
                              deliveryNote: 'Deliverables uploaded and UAT staging link ready for review.',
                            })
                          }
                          className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold cursor-pointer"
                        >
                          Submit Delivery Proof
                        </button>
                        {isClient && (
                          <button
                            type="button"
                            onClick={() => handleMilestoneAction(job.id, 'approve_completion')}
                            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-3.5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                          >
                            Approve Milestone
                          </button>
                        )}
                      </div>

                      {proposalJobId === job.id && (
                        <form onSubmit={handleSubmitProposal} className="border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3 space-y-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              value={bidNgn}
                              onChange={(e) => setBidNgn(e.target.value)}
                              placeholder="Bid (₦)"
                              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-mono"
                            />
                            <input
                              type="number"
                              value={timelineDays}
                              onChange={(e) => setTimelineDays(e.target.value)}
                              placeholder="Days"
                              className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-mono"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={pitch}
                            onChange={(e) => setPitch(e.target.value)}
                            placeholder="Relevant experience & delivery approach..."
                            className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-2.5 text-xs"
                          />
                          <button
                            type="submit"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                          >
                            <Send size={13} />
                            <span>Send Bid</span>
                          </button>
                        </form>
                      )}

                      {jobProposals.length > 0 && (
                        <div className="border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3 space-y-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                            Proposals ({jobProposals.length})
                          </div>
                          {jobProposals.map((pr) => (
                            <div key={pr.id} className="flex items-center justify-between gap-2 text-xs">
                              <div className="min-w-0">
                                <span className="font-semibold">{pr.freelancer_name}</span> ·{' '}
                                <span className="font-mono">₦{pr.bid_ngn.toLocaleString('en-NG')}</span> ({pr.timeline_days}d) · {pr.status}
                              </div>
                              {isClient && job.escrow_status === 'open' && (
                                <button
                                  type="button"
                                  onClick={() => handleMilestoneAction(job.id, 'award', { proposalId: pr.id })}
                                  className="text-xs font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer shrink-0"
                                >
                                  Award →
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* MICROWORKS */}
        {activeTab === 'microworks' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handlePostMicroTask}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Post a MicroWorks Task</h2>
              <input
                value={microTitle}
                onChange={(e) => setMicroTitle(e.target.value)}
                placeholder="Task (e.g. Mobile usability test on checkout page)"
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={microCategory}
                  onChange={(e) => setMicroCategory(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
                />
                <input
                  type="number"
                  min="200"
                  value={microReward}
                  onChange={(e) => setMicroReward(e.target.value)}
                  placeholder="Reward (₦)"
                  className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-xs"
                />
              </div>
              <textarea
                rows={3}
                value={microInstructions}
                onChange={(e) => setMicroInstructions(e.target.value)}
                placeholder="Exact verification criteria and proof format..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Create MicroWorks Task
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {microTasks.length === 0 ? (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No active MicroWorks tasks yet. Post a verified QA, transcription, or formatting task on the left.
                </div>
              ) : (
                microTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-heading text-sm font-bold">{t.title}</div>
                        <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {t.category} · {t.spots_filled}/{t.spots_total} filled · {t.poster_name}
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                        ₦{t.reward_ngn.toLocaleString('en-NG')}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{t.instructions}</p>

                    <button
                      type="button"
                      onClick={() => setProofTaskId(proofTaskId === t.id ? '' : t.id)}
                      className="inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer"
                    >
                      Submit Proof for QA
                    </button>

                    {proofTaskId === t.id && (
                      <form onSubmit={handleSubmitMicroProof} className="space-y-2 pt-2">
                        <textarea
                          rows={2}
                          value={proofText}
                          onChange={(e) => setProofText(e.target.value)}
                          placeholder="Paste deliverable notes or QA observations..."
                          className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-2.5 text-xs"
                        />
                        <button
                          type="submit"
                          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                        >
                          Confirm Submission
                        </button>
                      </form>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* DIGITAL RESOURCE LIBRARY */}
        {activeTab === 'resources' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="font-heading text-base font-bold">Creator &amp; Business Toolkits</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Download free checklists directly or visit TECHNOVA Marketplace to buy/sell premium courses, UI kits, and source code.
                </p>
              </div>
              <Link
                to="/marketplace"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] whitespace-nowrap shrink-0"
              >
                Open Marketplace →
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {DOWNLOADABLE_TEMPLATES.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="font-mono text-[11px] text-[#059669] dark:text-[#10B981]">{tpl.category}</div>
                    <h3 className="font-heading text-sm font-bold">{tpl.title}</h3>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{tpl.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadResource(tpl.title, tpl.content)}
                    className="inline-flex min-h-[44px] w-fit items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold hover:border-[#059669]/50 cursor-pointer"
                  >
                    Download Resource (.txt)
                  </button>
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

export default WorkPage;
