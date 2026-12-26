import React, { useMemo, useState } from 'react';
import {
  ShieldAlert,
  CheckCircle2,
  Search,
  AlertTriangle,
  Download,
  Copy,
  BookMarked,
  Building2,
} from 'lucide-react';
import api from '../../services/api';
import { useAcademyStore } from '../../store/academyStore';
import { BackBar, downloadTextFile } from './academyShared';

/* ============================================================================
   7. SCAM DETECTOR — Connected Live to /api/technova/scamshield/check
   ============================================================================ */
interface ScamResult {
  riskLevel: 'High' | 'Elevated' | 'Low / Unclear';
  score: number;
  summary: string;
  signals: Array<{ category: string; detail: string; weight: number }>;
  indicators: { urls: string[]; domains: string[]; suspiciousTerms: string[] };
  nextSteps: string[];
}

export const ScamDetector: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScamResult | null>(null);
  const [error, setError] = useState('');

  const runAnalysis = async (textToAnalyze = input) => {
    if (!textToAnalyze.trim()) return;
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/technova/scamshield/check', { input: textToAnalyze });
      setResult(res.data?.result || null);
      awardXP(90, 'scam-detector', 'Scam Investigator');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Unable to inspect input.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Live Scam Detector" moduleId="scam-detector" />
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          Never paste your passwords, bank PIN, BVN, OTP, or wallet seed phrases. Paste suspicious SMS messages, URLs, or claims below to inspect indicators (+90 XP).
        </div>

        <textarea
          rows={4}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste suspicious WhatsApp text, SMS alert, email claim, or URL to inspect live indicators..."
          className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white outline-none focus:border-cyan-400"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={loading || !input.trim()}
            onClick={() => void runAnalysis()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-40 cursor-pointer"
          >
            <ShieldAlert size={15} />
            <span>{loading ? 'Analyzing Indicators...' : 'Inspect Suspicious Message / URL'}</span>
          </button>
          {input && (
            <button
              type="button"
              onClick={() => {
                setInput('');
                setResult(null);
              }}
              className="min-h-[44px] rounded-lg border border-slate-700 px-4 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {error && <p className="text-xs text-red-400">{error}</p>}

        {result && (
          <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-sm text-white">Risk Assessment: {result.riskLevel}</span>
              <span className="font-mono text-amber-300">Indicator Score: {result.score}/100</span>
            </div>
            <p className="text-slate-300 leading-relaxed">{result.summary}</p>
            {result.signals.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-semibold text-cyan-300">Detected Signals</div>
                {result.signals.map((sig, i) => (
                  <div key={i} className="rounded border border-slate-800 bg-slate-900 p-2 text-[11px] text-slate-200">
                    <strong className="text-red-300">{sig.category}:</strong> {sig.detail}
                  </div>
                ))}
              </div>
            )}
            <div>
              <div className="font-semibold text-emerald-300 mb-1">Recommended Next Steps</div>
              <ul className="list-disc pl-4 space-y-1 text-slate-300">
                {result.nextSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   8. SAFETY SCORECARD — Interactive 100-Point Digital Hygiene Audit
   ============================================================================ */
const SCORECARD_CONTROLS = [
  { id: 'sc-1', domain: 'Accounts & MFA', weight: 15, label: 'Authenticator app (or hardware MFA) enabled on primary email & bank accounts' },
  { id: 'sc-2', domain: 'Accounts & MFA', weight: 10, label: 'Unique 12+ char passwords used on every account via a password manager' },
  { id: 'sc-3', domain: 'Mobile & Telecom', weight: 15, label: 'WhatsApp Two-Step Verification PIN and SIM Lock PIN enabled' },
  { id: 'sc-4', domain: 'Mobile & Telecom', weight: 10, label: 'Screen lock uses strong biometrics/PIN and automatic timeout <= 60s' },
  { id: 'sc-5', domain: 'Banking Hygiene', weight: 15, label: 'Always verify incoming transfers inside official bank app before releasing goods' },
  { id: 'sc-6', domain: 'Banking Hygiene', weight: 10, label: 'Never click login links inside SMS/WhatsApp bank alerts' },
  { id: 'sc-7', domain: 'Device & Backups', weight: 15, label: 'OS, browser & apps updated; encrypted cloud/offline backups active' },
  { id: 'sc-8', domain: 'Web & Privacy', weight: 10, label: 'Only install apps from official Play Store / App Store (no unknown APK links)' },
];

export const SafetyScorecard: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [savedReport, setSavedReport] = useState(false);

  const score = useMemo(
    () => SCORECARD_CONTROLS.reduce((sum, c) => sum + (checked[c.id] ? c.weight : 0), 0),
    [checked]
  );

  const missingControls = SCORECARD_CONTROLS.filter((c) => !checked[c.id]);
  const rating =
    score >= 85 ? 'Strong Posture' : score >= 60 ? 'Moderate — Hardening Needed' : 'High Exposure — Act Today';

  const handleLockScore = () => {
    setSavedReport(true);
    awardXP(95, 'safety-scorecard', 'Safety Auditor');
  };

  return (
    <div className="academy-landing">
      <BackBar title="Personal & Business Safety Scorecard" moduleId="safety-scorecard" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-2.5">
          {SCORECARD_CONTROLS.map((ctrl) => (
            <label
              key={ctrl.id}
              className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs cursor-pointer hover:border-cyan-500/40"
            >
              <input
                type="checkbox"
                checked={Boolean(checked[ctrl.id])}
                onChange={(e) => setChecked((p) => ({ ...p, [ctrl.id]: e.target.checked }))}
                className="mt-0.5 accent-cyan-400"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-cyan-400">{ctrl.domain}</span>
                  <span className="font-mono text-[10px] text-slate-400">+{ctrl.weight} pts</span>
                </div>
                <div className="mt-0.5 font-medium text-white">{ctrl.label}</div>
              </div>
            </label>
          ))}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 h-fit">
          <div>
            <div className="text-xs uppercase font-mono text-slate-400">Live Readiness Score</div>
            <div className="mt-1 font-mono text-3xl font-bold text-cyan-300">{score}/100</div>
            <div className="text-xs font-semibold text-amber-300 mt-1">{rating}</div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-white">Priority Gaps ({missingControls.length})</div>
            {missingControls.length === 0 ? (
              <div className="text-xs text-emerald-300">All 8 core controls enabled!</div>
            ) : (
              <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc pl-4">
                {missingControls.slice(0, 4).map((m) => (
                  <li key={m.id}>{m.label}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleLockScore}
              className="min-h-[44px] rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
            >
              {savedReport ? 'Scorecard Recorded (+95 XP)' : 'Save Audit & Earn +95 XP'}
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  'technova-safety-scorecard.txt',
                  `TECHNOVA SAFETY SCORECARD\nScore: ${score}/100 (${rating})\n\nRemaining Action Items:\n${missingControls.map((m) => `- [${m.domain}] ${m.label}`).join('\n')}`
                )
              }
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 text-xs text-slate-200 cursor-pointer"
            >
              <Download size={13} /> Export
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   9. THREAT EDUCATION HUB — Regional Nigerian Cyber Threat Dossiers
   ============================================================================ */
const NIGERIAN_THREATS = [
  {
    id: 'fake-alerts',
    title: 'Fake Bank Alerts & POS Reversal Scams',
    severity: 'High',
    howItWorks: 'Fraudsters send forged SMS alerts using spoofed alphanumeric sender IDs or show edited receipt screenshots claiming interbank network congestion.',
    warningSigns: ['Buyer rushes merchant to leave quickly', 'Transfer comes from mismatched third-party name', 'Balance inside banking app does not reflect funds'],
    prevention: 'Release physical goods or digital value strictly after checking settled balance inside your bank/merchant app.',
  },
  {
    id: 'sim-swap',
    title: 'SIM Swap & Telco Call Forwarding Attacks',
    severity: 'Critical',
    howItWorks: 'Attackers combine stolen NIN/basic info or trick victims into dialing *21* forwarding codes, capturing incoming bank & WhatsApp OTP voice/SMS codes.',
    warningSigns: ['Sudden loss of mobile network signal', 'Unexpected calls claiming bank system maintenance', 'Requests to dial USSD strings starting with *21* or *61*'],
    prevention: 'Activate a SIM Lock PIN, enable WhatsApp Two-Step Verification, and prefer authenticator apps over SMS OTPs.',
  },
  {
    id: 'advance-fee',
    title: 'Cloned Scholarships, Grants & Recruitment Fees',
    severity: 'High',
    howItWorks: 'Lookalike domains advertise Federal grants, NGO stipends, or oil/gas internships and demand upfront "biometric/stamp/clearance" fees.',
    warningSigns: ['Hosted on .xyz, .top, or blogspot domains', 'Asks for payments to personal OPay/PalmPay/bank accounts', 'Promises guaranteed admission or instant payout'],
    prevention: 'Verify offers via official .gov.ng portals or TECHNOVA Opportunity Radar before submitting documents or paying.',
  },
  {
    id: 'whatsapp-hijack',
    title: 'WhatsApp 6-Digit Code Impersonation Takeover',
    severity: 'High',
    howItWorks: 'An attacker who hijacked a friend’s WhatsApp messages you claiming "I mistakenly sent my recovery code to your phone, forward it." That code is actually YOUR WhatsApp login OTP.',
    warningSigns: ['Urgent DM from friend/admin asking for an SMS code', 'Followed by loan or emergency transfer requests sent to all your contacts'],
    prevention: 'Enable WhatsApp Two-Step Verification PIN and call contacts directly on voice line if money or codes are mentioned.',
  },
];

export const ThreatEducationHub: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [selectedId, setSelectedId] = useState(NIGERIAN_THREATS[0].id);
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);

  const threat = NIGERIAN_THREATS.find((t) => t.id === selectedId) || NIGERIAN_THREATS[0];

  const markReviewed = () => {
    const next = Array.from(new Set([...reviewedIds, threat.id]));
    setReviewedIds(next);
    if (next.length >= 2) {
      awardXP(95, 'threat-hub', 'Regional Threat Defender');
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Threat Education Hub" moduleId="threat-hub" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-2">
          {NIGERIAN_THREATS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full text-left rounded-xl border p-3.5 text-xs cursor-pointer ${
                selectedId === item.id ? 'border-emerald-400 bg-slate-900' : 'border-slate-800 bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-red-400">{item.severity}</span>
                {reviewedIds.includes(item.id) && <CheckCircle2 size={14} className="text-emerald-400" />}
              </div>
              <div className="mt-1 font-bold text-white">{item.title}</div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <h3 className="text-base font-bold text-white">{threat.title}</h3>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-red-400">
              <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
              {threat.severity} Risk
            </span>
          </div>
          <div>
            <div className="font-semibold text-cyan-300 mb-1">Attack Anatomy</div>
            <p className="text-slate-300 leading-relaxed">{threat.howItWorks}</p>
          </div>
          <div>
            <div className="font-semibold text-amber-300 mb-1">Early Warning Signs</div>
            <ul className="list-disc pl-4 space-y-1 text-slate-300">
              {threat.warningSigns.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-200">
            <strong>Primary Countermeasure:</strong> {threat.prevention}
          </div>
          <button
            type="button"
            onClick={markReviewed}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {reviewedIds.includes(threat.id) ? 'Dossier Reviewed ✓' : 'Mark Dossier Reviewed (Review 2+ for +95 XP)'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   10. KNOWLEDGE CENTER — Searchable Cybersecurity Encyclopedia
   ============================================================================ */
const KB_ENTRIES = [
  { cat: 'Web Security', term: 'Content-Security-Policy (CSP)', def: 'An HTTP response header controlling which origins can load scripts, styles, and frames, mitigating XSS execution.' },
  { cat: 'Web Security', term: 'Cross-Site Scripting (XSS)', def: 'Injection of untrusted JavaScript into a web page DOM via unescaped user input (e.g., innerHTML or unsafe template insertion).' },
  { cat: 'Web Security', term: 'SSRF (Server-Side Request Forgery)', def: 'A flaw where a backend server fetches attacker-chosen URLs, potentially reaching internal loopback/metadata endpoints.' },
  { cat: 'Auth & Crypto', term: 'Multi-Factor Authentication (TOTP / FIDO2)', def: 'Requiring a time-based code or hardware passkey alongside passwords so breached credentials alone cannot open accounts.' },
  { cat: 'Auth & Crypto', term: 'HttpOnly & SameSite Cookies', def: 'Cookie flags blocking JavaScript document.cookie access (HttpOnly) and limiting cross-site CSRF submissions (SameSite).' },
  { cat: 'Network & OSINT', term: 'Certificate Transparency (crt.sh)', def: 'Public append-only logs of issued TLS certificates that defenders inspect to spot unexpected subdomains or impersonator certs.' },
  { cat: 'Network & OSINT', term: 'SPF & DMARC', def: 'DNS TXT policies specifying authorized mail servers (SPF) and instructing receivers to quarantine/reject spoofed emails (DMARC).' },
  { cat: 'Fraud & Compliance', term: 'Business Email Compromise (BEC)', def: 'Impersonating executives or suppliers via typosquatted or compromised mail accounts to redirect invoice bank transfers.' },
];

export const KnowledgeCenter: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return KB_ENTRIES.filter((item) => {
      if (cat !== 'All' && item.cat !== cat) return false;
      if (q && !item.term.toLowerCase().includes(q) && !item.def.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, cat]);

  return (
    <div className="academy-landing">
      <BackBar title="Cybersecurity Knowledge Center" moduleId="knowledge" />
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (e.target.value.length > 2) awardXP(75, 'knowledge');
              }}
              placeholder="Search XSS, DMARC, SSRF, BEC, TOTP..."
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 text-xs text-white"
            />
          </div>
          {['All', 'Web Security', 'Auth & Crypto', 'Network & OSINT', 'Fraud & Compliance'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                cat === c ? 'bg-purple-600 text-white' : 'bg-slate-900 border border-slate-800 text-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((entry) => (
            <div key={entry.term} className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-white flex items-center gap-1.5">
                  <BookMarked size={14} className="text-purple-400" />
                  {entry.term}
                </span>
                <span className="font-mono text-[11px] text-cyan-300">{entry.cat}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{entry.def}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   11. INCIDENT RESPONSE — Interactive Containment & Evidence Log Playbook
   ============================================================================ */
const IR_PLAYBOOKS: Record<string, { title: string; urgency: string; steps: string[] }> = {
  bank_fraud: {
    title: 'Unauthorized Bank / Fintech Transfer',
    urgency: 'ACT WITHIN 5 MINUTES',
    steps: [
      'Freeze debit cards and disable USSD/mobile access immediately via your bank official emergency USSD/app lock.',
      'Notify your bank fraud desk via their verified in-app or printed branch hotline (save ticket reference).',
      'Capture unedited screenshots of unauthorized debit SMS/app logs and beneficiary account numbers.',
      'Change email & banking app passwords from a known-clean device and revoke suspicious third-party sessions.',
    ],
  },
  whatsapp_hack: {
    title: 'Hijacked WhatsApp / Social Account',
    urgency: 'CONTAIN & WARN CONTACTS',
    steps: [
      'Re-register your phone number inside WhatsApp to force-sign-out the attacker session (or wait out OTP timer).',
      'Post a voice/SMS broadcast warning family & clients NOT to send money to requests from your handle.',
      'Dial ##002# if call forwarding was tricked on your SIM line, then contact your carrier to secure SIM.',
      'Enable Two-Step Verification PIN immediately once access is restored.',
    ],
  },
  leaked_creds: {
    title: 'Exposed API Key or Account Password Leak',
    urgency: 'ROTATE & REVOKE SECRETS',
    steps: [
      'Immediately revoke/rotate exposed API tokens, database passwords, or OAuth secrets in provider dashboards.',
      'Audit billing, webhooks, and recent access logs for unauthorized requests since exposure time.',
      'Change primary email password and inspect inbox forwarding filters for hidden attacker rules.',
      'Update environment secret stores cleanly and document the remediation timeline.',
    ],
  },
};

export const IncidentResponse: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [scenarioKey, setScenarioKey] = useState<'bank_fraud' | 'whatsapp_hack' | 'leaked_creds'>('bank_fraud');
  const [doneSteps, setDoneSteps] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');

  const playbook = IR_PLAYBOOKS[scenarioKey];
  const toggleStep = (s: string) => {
    const next = { ...doneSteps, [s]: !doneSteps[s] };
    setDoneSteps(next);
    const count = playbook.steps.filter((st) => next[st]).length;
    if (count >= 2) awardXP(100, 'incident-response', 'Incident Responder');
  };

  return (
    <div className="academy-landing">
      <BackBar title="Interactive Incident Response Playbook" moduleId="incident-response" />
      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {Object.entries(IR_PLAYBOOKS).map(([key, pb]) => (
            <button
              key={key}
              type="button"
              onClick={() => setScenarioKey(key as typeof scenarioKey)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                scenarioKey === key ? 'bg-red-600 text-white' : 'bg-slate-950 border border-slate-800 text-slate-300'
              }`}
            >
              {pb.title}
            </button>
          ))}
        </div>

        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs text-red-200 flex items-center gap-2">
          <AlertTriangle size={15} />
          <strong>{playbook.urgency}:</strong> Work through the containment steps below and preserve evidence.
        </div>

        <div className="space-y-2">
          {playbook.steps.map((step, i) => (
            <label
              key={step}
              className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-200 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={Boolean(doneSteps[step])}
                onChange={() => toggleStep(step)}
                className="mt-0.5 accent-red-500"
              />
              <span>
                <strong className="text-cyan-300">Step {i + 1}:</strong> {step}
              </span>
            </label>
          ))}
        </div>

        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Record incident timeline, ticket IDs, affected accounts, and transaction timestamps here for export..."
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 text-xs text-white"
        />

        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              `incident-report-${scenarioKey}.txt`,
              `INCIDENT REPORT — ${playbook.title}\nDate: ${new Date().toISOString()}\n\nChecklist Status:\n${playbook.steps
                .map((s) => `[${doneSteps[s] ? 'DONE' : 'OPEN'}] ${s}`)
                .join('\n')}\n\nEvidence Notes:\n${notes || 'None recorded.'}`
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
        >
          <Download size={14} /> Download Evidence Timeline (.txt)
        </button>
      </div>
    </div>
  );
};

/* ============================================================================
   12. SME TOOLKIT — Custom Nigerian SME Security Policy & SOP Generator
   ============================================================================ */
export const SMEToolkit: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [bizName, setBizName] = useState('');
  const [sector, setSector] = useState('Retail / E-Commerce');
  const [staffCount, setStaffCount] = useState('8');
  const [copied, setCopied] = useState(false);

  const effectiveName = bizName.trim() || '[YOUR REGISTERED BUSINESS NAME]';

  const policyText = useMemo(
    () => `SECURITY & FRAUD PREVENTION POLICY — ${effectiveName.toUpperCase()}
Sector: ${sector} | Team Size: ${staffCount || '1'}

1. PAYMENT VERIFICATION RULE (ZERO EXCEPTIONS)
- Staff must verify incoming transfers directly inside the official ${effectiveName} bank/merchant app before releasing goods or rendering service.
- SMS credit alerts and WhatsApp screenshots alone are NEVER accepted as proof of payment.

2. VENDOR BANK CHANGE DUAL-CONTROL
- Any email or WhatsApp request from a supplier to change payout account numbers MUST be confirmed via voice call to a previously verified telephone number on file.

3. ACCOUNT ACCESS & MFA
- All company email, WhatsApp Business, and payment dashboards must have 2-Step Verification / MFA enabled.
- Staff accounts are individualized under least privilege; shared admin passwords are prohibited.

4. DATA BACKUP & INCIDENT ESCALATION
- Daily sales, invoice, and inventory ledgers are exported weekly to an encrypted offsite backup.
- Suspected compromise must be reported immediately so cards/sessions can be frozen.`,
    [effectiveName, sector, staffCount]
  );

  const handleCopy = () => {
    if (!bizName.trim()) return;
    navigator.clipboard?.writeText(policyText);
    setCopied(true);
    awardXP(90, 'sme-toolkit', 'SME Security Architect');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="academy-landing">
      <BackBar title="SME Security Policy & Risk Toolkit" moduleId="sme-toolkit" />
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3 text-xs">
          <div className="font-bold text-sm text-white flex items-center gap-2">
            <Building2 size={16} className="text-blue-400" />
            Configure Business Policy
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Registered Business Name</label>
            <input
              type="text"
              value={bizName}
              onChange={(e) => setBizName(e.target.value)}
              placeholder="Enter your business name..."
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Sector</label>
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            >
              <option>Retail / E-Commerce</option>
              <option>Fintech / Agency Banking</option>
              <option>School / Training Centre</option>
              <option>Software / Creative Agency</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Staff Count</label>
            <input
              type="number"
              min="1"
              value={staffCount}
              onChange={(e) => setStaffCount(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 text-white"
            />
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              disabled={!bizName.trim()}
              onClick={handleCopy}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              <Copy size={13} />
              <span>{copied ? 'Copied (+90 XP)' : 'Copy SOP (+90 XP)'}</span>
            </button>
            <button
              type="button"
              disabled={!bizName.trim()}
              onClick={() => {
                awardXP(90, 'sme-toolkit', 'SME Security Architect');
                downloadTextFile(`${bizName.trim().toLowerCase().replace(/\s+/g, '-')}-security-policy.txt`, policyText);
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-700 px-3.5 py-2 font-semibold text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <Download size={13} /> Download Policy (.txt)
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-slate-950 p-5">
          <div className="font-mono text-[11px] uppercase text-blue-400 mb-2">Generated Staff Security Policy</div>
          <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200 leading-relaxed">{policyText}</pre>
        </div>
      </div>
    </div>
  );
};
