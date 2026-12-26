import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  Download,
  Copy,
  RefreshCw,
  Building2,
  Sparkles,
  Megaphone,
  Radio,
  ChevronRight,
} from 'lucide-react';
import api from '../../services/api';
import { useAcademyStore } from '../../store/academyStore';
import { useAuthStore } from '../../store/authStore';
import { BackBar, downloadTextFile } from './academyShared';

/* ============================================================================
   13. CAREER HUB — Interactive Cybersecurity Career Pathways
   ============================================================================ */
const CAREER_TRACKS = [
  {
    id: 'soc',
    title: 'SOC & Threat Intelligence Analyst',
    salaryBand: 'Entry–Mid · Remote & Nigerian FinTechs',
    skills: [
      'TCP/IP, DNS, HTTP & TLS traffic inspection',
      'OSINT & domain/IP threat correlation (SpiderFoot, OTX, AbuseIPDB)',
      'SIEM alert triage & log investigation',
      'Phishing forensic header analysis & containment playbooks',
    ],
    certs: 'CompTIA Security+, SC-200, BTL1',
  },
  {
    id: 'appsec',
    title: 'Application Security (AppSec) Engineer',
    salaryBand: 'Mid–Senior · Product Engineering Teams',
    skills: [
      'OWASP Top 10 (XSS, CSRF, SSRF, IDOR, Broken Auth)',
      'HTTP Security Headers (CSP, HSTS, CORS) & Cookie security',
      'Code review in TypeScript/Node.js & dependency CVE remediation',
      'Authorised non-destructive web posture validation',
    ],
    certs: 'eJPT / PNPT (ethical scope), OSWE, AWS Security',
  },
  {
    id: 'fraud_grc',
    title: 'Digital Fraud & GRC Specialist',
    salaryBand: 'Banks, Fintechs, NGOs & Consulting',
    skills: [
      'Nigerian fintech scam typologies & transaction anomaly triage',
      'Dual-control SOPs, Nigeria Data Protection Act (NDPA) readiness',
      'Risk registers, vendor third-party assessments & incident documentation',
      'Staff awareness campaigns & tabletop exercises',
    ],
    certs: 'ISO 27001 Lead Implementer, CFE, CISM',
  },
];

export const CareerHub: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [selectedId, setSelectedId] = useState(CAREER_TRACKS[0].id);
  const [checkedSkills, setCheckedSkills] = useState<Record<string, boolean>>({});

  const track = CAREER_TRACKS.find((t) => t.id === selectedId) || CAREER_TRACKS[0];

  const toggleSkill = (skill: string) => {
    const next = { ...checkedSkills, [skill]: !checkedSkills[skill] };
    setCheckedSkills(next);
    if (Object.values(next).filter(Boolean).length >= 2) {
      awardXP(85, 'career-hub', 'Career Planner');
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Cybersecurity Career Pathways" moduleId="career-hub" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-2.5">
          {CAREER_TRACKS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full text-left rounded-xl border p-4 text-xs cursor-pointer ${
                selectedId === t.id ? 'border-pink-400 bg-slate-900' : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="font-bold text-sm text-white">{t.title}</div>
              <div className="mt-1 text-slate-400">{t.salaryBand}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Briefcase size={16} className="text-pink-400" />
              {track.title}
            </h3>
            <span className="font-mono text-[11px] text-cyan-300">{track.certs}</span>
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-slate-200">Check skills you have mastered or practiced (+85 XP on 2+):</div>
            {track.skills.map((s) => (
              <label key={s} className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(checkedSkills[s])}
                  onChange={() => toggleSkill(s)}
                  className="mt-0.5 accent-pink-400"
                />
                <span className="text-slate-200">{s}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              to="/cyberverse"
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 font-bold text-slate-950"
            >
              Practice OSINT in CyberVerse <ChevronRight size={14} />
            </Link>
            <Link
              to="/opportunities"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 font-semibold text-white"
            >
              Browse Verified Fellowships &amp; Jobs <ChevronRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   14. CURRICULUM GENERATOR — Live Backend Syllabus Builder (/api/academy/curriculum/generate)
   ============================================================================ */
interface CurriculumData {
  title: string;
  learningOutcomes: string[];
  modules: Array<{
    week: number;
    topic: string;
    objectives: string[];
    handsOnActivity: string;
  }>;
}

export const CurriculumGenerator: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [audience, setAudience] = useState('Secondary School Cyber Club (SSS 1–3)');
  const [weeks, setWeeks] = useState(4);
  const [focus, setFocus] = useState('Digital Safety, Phishing Defense & Safe Coding');
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState('');
  const [curriculum, setCurriculum] = useState<CurriculumData | null>(null);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/academy/curriculum/generate', { audience, weeks, focus });
      setCurriculum(res.data?.curriculum || null);
      setSource(res.data?.source || '');
      awardXP(95, 'curriculum', 'Curriculum Designer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="School & Club Curriculum Generator" moduleId="curriculum" />
      <div className="space-y-5">
        <form onSubmit={generate} className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 grid gap-3 sm:grid-cols-4 items-end text-xs">
          <div className="sm:col-span-2">
            <label className="block text-slate-400 mb-1">Target Audience</label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Duration (Weeks)</label>
            <select
              value={weeks}
              onChange={(e) => setWeeks(Number(e.target.value))}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            >
              {[4, 6, 8, 12].map((w) => (
                <option key={w} value={w}>{w} Weeks</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-500 px-4 font-bold text-slate-950 cursor-pointer"
          >
            <Sparkles size={14} />
            {loading ? 'Generating...' : 'Build Syllabus'}
          </button>
          <div className="sm:col-span-4">
            <label className="block text-slate-400 mb-1">Focus Areas</label>
            <input
              type="text"
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            />
          </div>
        </form>

        {curriculum && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <div className="font-mono text-[10px] uppercase text-teal-400">Generated via {source}</div>
                <h3 className="text-base font-bold text-white">{curriculum.title}</h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'technova-cyber-curriculum.txt',
                    `${curriculum.title}\n\nOutcomes:\n${curriculum.learningOutcomes.join('\n')}\n\nWeekly Plan:\n${curriculum.modules
                      .map((m) => `Week ${m.week}: ${m.topic}\n- ${m.objectives.join('\n- ')}\nLab: ${m.handsOnActivity}`)
                      .join('\n\n')}`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-white cursor-pointer"
              >
                <Download size={13} /> Export Syllabus (.txt)
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {curriculum.modules.map((m) => (
                <div key={m.week} className="rounded-lg border border-slate-800 bg-slate-950 p-3.5 space-y-1.5">
                  <div className="font-mono text-[11px] text-teal-300">Week {m.week}</div>
                  <div className="font-bold text-white">{m.topic}</div>
                  <ul className="list-disc pl-4 text-[11px] text-slate-300 space-y-0.5">
                    {m.objectives.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                  <div className="pt-1 text-[11px] text-emerald-300">Activity: {m.handsOnActivity}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   15. CAMPAIGN BUILDER — Live Community Awareness Copy Generator (EN / Pidgin / Ibibio / Yoruba / Hausa)
   ============================================================================ */
export const CampaignBuilder: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [topic, setTopic] = useState('Fake Bank Alerts & OTP Scams');
  const [audience, setAudience] = useState('Market Traders & Small Businesses');
  const [language, setLanguage] = useState('English');
  const [loading, setLoading] = useState(false);
  const [campaign, setCampaign] = useState<{
    headline: string;
    whatsappBroadcast: string;
    smsAlert: string;
    keyRules: string[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const generate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/academy/campaign/generate', { topic, audience, language });
      setCampaign(res.data?.campaign || null);
      awardXP(90, 'campaign-builder', 'Awareness Advocate');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Community Awareness Campaign Builder" moduleId="campaign-builder" />
      <div className="space-y-5">
        <form onSubmit={generate} className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 grid gap-3 sm:grid-cols-4 items-end text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Topic</label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Community Audience</label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            >
              <option>English</option>
              <option>Nigerian Pidgin</option>
              <option>Ibibio</option>
              <option>Yoruba</option>
              <option>Hausa</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-10 inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-500 px-4 font-bold text-white cursor-pointer"
          >
            <Megaphone size={14} />
            {loading ? 'Drafting...' : 'Generate Campaign'}
          </button>
        </form>

        {campaign && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-rose-300">{campaign.headline}</h3>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(`${campaign.headline}\n\n${campaign.whatsappBroadcast}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-white cursor-pointer"
              >
                <Copy size={13} /> {copied ? 'Copied!' : 'Copy WhatsApp Script'}
              </button>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3.5 whitespace-pre-wrap text-slate-200 leading-relaxed">
              {campaign.whatsappBroadcast}
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-cyan-300">
              SMS Version: {campaign.smsAlert}
            </div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300">
              {campaign.keyRules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   16. THREAT FEED — Live CIRCL CVE Feed + Regional Fraud Advisories
   ============================================================================ */
export const ThreatFeed: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [advisories, setAdvisories] = useState<
    Array<{ id: string; title: string; severity: string; category: string; published: string; summary: string; action: string }>
  >([]);
  const [cves, setCves] = useState<Array<{ id: string; summary: string; published: string; cvss: number | null }>>([]);
  const [cisaKev, setCisaKev] = useState<
    Array<{ cveID: string; vendorProject: string; product: string; vulnerabilityName: string; dateAdded: string; ransomware: string }>
  >([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);

  const loadFeed = async () => {
    setLoading(true);
    try {
      const res = await api.get('/academy/threat-feed');
      setAdvisories(res.data?.advisories || []);
      setCves(res.data?.cves || []);
      setCisaKev(res.data?.cisaKev || []);
      setStatus(res.data?.cveFeedStatus || 'unavailable');
      awardXP(80, 'threat-feed', 'Threat Watcher');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFeed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="academy-landing">
      <BackBar title="Live Educational Threat & CVE Feed" moduleId="threat-feed" />
      <div className="space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
          <div className="flex items-center gap-2 text-indigo-300 font-mono">
            <Radio size={15} />
            <span>
              CIRCL CVE: {loading ? 'Fetching...' : status.toUpperCase()} · CISA KEV:{' '}
              {loading ? 'Fetching...' : `${cisaKev.length} Active`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadFeed()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-white cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh Live Feed
          </button>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-white">Regional Scam &amp; Digital Safety Advisories</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {advisories.map((adv) => (
              <div key={adv.id} className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-red-400 uppercase">{adv.severity} · {adv.category}</span>
                  <span className="text-slate-400 tabular-nums">{adv.published}</span>
                </div>
                <div className="font-bold text-sm text-white">{adv.title}</div>
                <p className="text-slate-300 leading-relaxed">{adv.summary}</p>
                <div className="text-emerald-300 pt-1">Action: {adv.action}</div>
              </div>
            ))}
          </div>
        </div>

        {cisaKev.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-sm font-bold text-white">CISA Known Exploited Vulnerabilities (Active in Wild)</h3>
            <div className="grid gap-3 md:grid-cols-2">
              {cisaKev.map((kev) => (
                <div key={kev.cveID} className="rounded-xl border border-red-900/40 bg-slate-950 p-4 space-y-1">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <strong className="text-red-400">{kev.cveID}</strong>
                    <span className="text-slate-400 tabular-nums">Added {kev.dateAdded}</span>
                  </div>
                  <div className="font-semibold text-white">{kev.vendorProject} · {kev.product}</div>
                  <p className="text-[11px] text-slate-300 leading-snug">{kev.vulnerabilityName}</p>
                  <div className="font-mono text-[10px] text-amber-300">Ransomware link: {kev.ransomware}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-white">Latest Public Software Vulnerabilities (CIRCL CVE)</h3>
          {cves.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 text-slate-400">
              Live CIRCL CVE feed temporarily unreachable or rate-limited. Click Refresh Live Feed to retry.
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {cves.map((cve) => (
                <div key={cve.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-1">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <strong className="text-cyan-300">{cve.id}</strong>
                    <span className="text-amber-300 tabular-nums">
                      {cve.cvss !== null ? `CVSS ${cve.cvss}` : 'CVSS pending'} · {cve.published}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-snug">{cve.summary}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   17. ORGANIZATION DASHBOARD — Real Institutional Training & Seat Ledger
   ============================================================================ */
export const OrgDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { progress, awardXP } = useAcademyStore();
  const [orgs, setOrgs] = useState<
    Array<{
      id: string;
      name: string;
      org_type: string;
      seat_limit: number;
      members: Array<{ id: string; user_name: string; user_email: string; member_role: string; cbt_score: number | null; modules_completed: number }>;
    }>
  >([]);

  useEffect(() => {
    if (!user) return;
    api
      .get('/organizations')
      .then((res) => {
        setOrgs(res.data?.organizations || []);
        awardXP(75, 'org-dashboard');
      })
      .catch(() => {});
  }, [user, awardXP]);

  return (
    <div className="academy-landing">
      <BackBar title="Organization Training Dashboard" moduleId="org-dashboard" />
      <div className="space-y-5 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Building2 size={16} className="text-sky-400" />
              Team &amp; School Training Telemetry
            </h3>
            <p className="text-slate-400 mt-0.5">
              Personal Academy Completion: <strong className="text-cyan-300">{progress.modulesCompleted}/{progress.totalModules}</strong> modules · {progress.totalXP} XP.
            </p>
          </div>
          <Link
            to="/organizations"
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 font-bold text-slate-950"
          >
            Manage Organizations &amp; Seats <ChevronRight size={14} />
          </Link>
        </div>

        {!user ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 text-center text-slate-300 space-y-2">
            <div>Sign in to synchronize your school, cyber club, or company training roster with Cyber Academy.</div>
            <Link to="/account" className="inline-block text-cyan-400 font-semibold hover:underline">
              Sign in or Create Account →
            </Link>
          </div>
        ) : orgs.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-6 text-center text-slate-300 space-y-2">
            <div>No institutions or SME teams created under your account yet.</div>
            <Link to="/organizations" className="inline-block text-cyan-400 font-semibold hover:underline">
              Create your first Organization Workspace →
            </Link>
          </div>
        ) : (
          orgs.map((org) => (
            <div key={org.id} className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <div className="font-bold text-sm text-white">{org.name}</div>
                  <div className="font-mono text-[11px] text-sky-400 uppercase">
                    {org.org_type.replace('_', ' ')} · {org.members.length}/{org.seat_limit} Seats Used
                  </div>
                </div>
                <CheckCircle2 size={16} className="text-emerald-400" />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                      <th className="py-2 pr-3">Member</th>
                      <th className="py-2 pr-3">Role</th>
                      <th className="py-2 pr-3">Modules Done</th>
                      <th className="py-2">CBT Exam Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {org.members.map((m) => (
                      <tr key={m.id}>
                        <td className="py-2 pr-3 text-white">{m.user_name} ({m.user_email})</td>
                        <td className="py-2 pr-3 font-mono text-cyan-300">{m.member_role}</td>
                        <td className="py-2 pr-3 font-mono text-slate-300">{m.modules_completed}</td>
                        <td className="py-2 font-mono text-emerald-300">{m.cbt_score !== null ? `${m.cbt_score}%` : 'Pending'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
