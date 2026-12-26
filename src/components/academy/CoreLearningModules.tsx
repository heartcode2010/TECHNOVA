import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  CheckCircle2,
  XCircle,
  BookOpen,
  Shield,
  Award,
  Terminal,
  KeyRound,
  Code2,
  Link2,
  Printer,
  ChevronRight,
} from 'lucide-react';
import { useAcademyStore } from '../../store/academyStore';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import { BackBar } from './academyShared';

/* ============================================================================
   1. TRAINING CENTER — Interactive Multi-Lesson Courses + Track Mastery Quizzes
   ============================================================================ */
interface TrackLesson {
  title: string;
  keyTakeaways: string[];
  body: string;
  practicalDrill: string;
}

interface TrainingTrack {
  id: string;
  title: string;
  level: string;
  duration: string;
  summary: string;
  lessons: TrackLesson[];
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

const TRAINING_TRACKS: TrainingTrack[] = [
  {
    id: 'tr-1',
    title: 'Personal Digital Safety & MFA Defense',
    level: 'Beginner',
    duration: '15 mins',
    summary: 'Master passphrases, authenticator MFA, SIM-swap locks, and WhatsApp hijacking defense.',
    lessons: [
      {
        title: 'Lesson 1: Passphrases vs Reused Passwords',
        keyTakeaways: [
          'Credential stuffing attacks replay leaked passwords from minor sites onto banks and email.',
          'Length beats complexity tricks: 4 unrelated words (16+ chars) resist brute force far longer than "P@ssw0rd1".',
        ],
        body: 'Attackers rarely guess passwords manually. They purchase automated breach dumps from unrelated apps and test them against Gmail, Yahoo, OPay, and banking logins. Every important account requires a unique password.',
        practicalDrill: 'Ensure your primary recovery email uses a unique 14+ character passphrase not shared with any social or shopping site.',
      },
      {
        title: 'Lesson 2: App MFA & SIM-Swap Protection',
        keyTakeaways: [
          'Authenticator apps (TOTP) or hardware keys remain safe even if someone clones your SIM.',
          'Never read a 6-digit SMS code or WhatsApp verification PIN to any caller or support agent.',
        ],
        body: 'SMS OTPs can be intercepted via SIM swapping or social engineering. Whenever possible, move sensitive logins to an authenticator app and set a SIM Lock PIN plus WhatsApp Two-Step Verification.',
        practicalDrill: 'Open WhatsApp Settings > Account > Two-step verification and enable a 6-digit PIN + recovery email.',
      },
    ],
    quiz: {
      question: 'Which protection stops an attacker who steals your password from another breached website?',
      options: [
        'Changing only the capitalization of the last letter',
        'Using unique passphrases per site combined with app-based MFA',
        'Writing your password in an SMS draft',
      ],
      correctIndex: 1,
      explanation: 'Unique passwords eliminate credential reuse, and app-based MFA blocks unauthorized logins even if a password leaks.',
    },
  },
  {
    id: 'tr-2',
    title: 'Nigerian Fintech & Banking Hygiene',
    level: 'Essential',
    duration: '15 mins',
    summary: 'Verify transfers safely, stop fake alerts, protect BVN/NIN/OTP, and verify merchant portals.',
    lessons: [
      {
        title: 'Lesson 1: Spotting Fake Bank Transfer Alerts',
        keyTakeaways: [
          'SMS sender IDs can be spoofed; screenshots can be edited in seconds.',
          'Always confirm the available balance ledger inside your own banking or POS merchant app.',
        ],
        body: 'Merchants frequently lose goods when buyers flash forged receipt generators or spoofed SMS alerts and claim "network delay". Ledger confirmation inside your bank app is the only reliable proof of settlement.',
        practicalDrill: 'Set a clear store policy: goods are only released after balance increase is verified inside the official bank/merchant app.',
      },
      {
        title: 'Lesson 2: BVN, OTP & USSD Impersonation Calls',
        keyTakeaways: [
          'Callers claiming "CBN card upgrade" or "wrong reversal" ask victims to dial *21* call-forwarding strings.',
          'Banks already hold your KYC details and never ask for card CVV, PIN, or OTP over phone or WhatsApp.',
        ],
        body: 'Social engineers pair urgent fear ("your account will be restricted in 30 minutes") with fake helpfulness. Hang up immediately and dial your bank’s printed official helpline or visit a branch.',
        practicalDrill: 'Memorize your bank’s emergency USSD freeze code so you can lock accounts within 30 seconds if compromised.',
      },
    ],
    quiz: {
      question: 'A buyer shows you an SMS alert and a transfer screenshot for NGN 85,000, but your bank app balance has not changed. What should you do?',
      options: [
        'Release the item immediately since network delays happen',
        'Hold the goods until the settled balance appears inside your official bank app',
        'Refund half the amount in cash to help the buyer',
      ],
      correctIndex: 1,
      explanation: 'Both SMS alerts and screenshots can be forged. Only your own banking app balance/transaction ledger proves receipt.',
    },
  },
  {
    id: 'tr-3',
    title: 'Web Security & AppSec Foundations',
    level: 'Intermediate',
    duration: '20 mins',
    summary: 'Understand HTTPS/TLS, HTTP security headers, XSS output encoding, and HttpOnly session cookies.',
    lessons: [
      {
        title: 'Lesson 1: Defense-in-Depth Security Headers',
        keyTakeaways: [
          'Content-Security-Policy (CSP) restricts which scripts may run on your web pages.',
          'HSTS forces browsers to always connect via HTTPS, blocking downgrade attacks on public Wi-Fi.',
        ],
        body: 'Browsers enforce critical protections instructed by server response headers: X-Frame-Options/CSP frame-ancestors stop clickjacking, and X-Content-Type-Options: nosniff blocks MIME confusion.',
        practicalDrill: 'Run a public domain inside the protected HEARTCODE Vulnerability Scanner or Learning Labs Header Inspector.',
      },
      {
        title: 'Lesson 2: XSS & Session Cookie Protection',
        keyTakeaways: [
          'Never pass raw user input into innerHTML or dangerouslySetInnerHTML.',
          'Mark authentication cookies with HttpOnly, Secure, and SameSite=Lax/Strict.',
        ],
        body: 'Cross-Site Scripting (XSS) allows injected JavaScript to read DOM secrets or steal accessible cookies. Safe template bindings combined with HttpOnly cookies protect users even if a UI bug occurs.',
        practicalDrill: 'Try the interactive DOM XSS Sandbox in Cyber Academy Learning Labs to inspect safe escaping.',
      },
    ],
    quiz: {
      question: 'Which cookie attribute prevents client-side JavaScript (document.cookie) from reading an authentication session cookie?',
      options: ['Max-Age', 'HttpOnly', 'Path=/'],
      correctIndex: 1,
      explanation: 'HttpOnly restricts the cookie to HTTP requests only so scripts cannot exfiltrate session tokens via XSS.',
    },
  },
  {
    id: 'tr-4',
    title: 'SME & Organizational Cyber Readiness',
    level: 'Leadership',
    duration: '15 mins',
    summary: 'Dual-control finance checks, role least privilege, verified vendor changes, and 3-2-1 backups.',
    lessons: [
      {
        title: 'Lesson 1: Stopping Business Email Compromise (BEC)',
        keyTakeaways: [
          'Attackers hijack or spoof supplier emails to change bank payout accounts right before payday.',
          'Always verify bank-account change requests via a trusted existing phone call—never reply only to the email.',
        ],
        body: 'A single impersonated invoice email can divert millions of Naira. Dual-control payment approvals ensure one staff member prepares payments while another verifies payee account identity independently.',
        practicalDrill: 'Require a voice callback on a previously recorded vendor number before changing any payout destination.',
      },
      {
        title: 'Lesson 2: Least Privilege & Offline Backups',
        keyTakeaways: [
          'Do not give interns or temporary contractors shared Owner/Admin logins.',
          'Follow 3-2-1 backups: 3 copies, 2 media types, 1 offsite/offline copy immune to ransomware.',
        ],
        body: 'When a shared laptop gets infected or lost, role separation ensures attackers cannot delete payroll, customer records, or cloud infrastructure all at once.',
        practicalDrill: 'Generate an SME Security Policy tailored to your business in the Academy SME Toolkit.',
      },
    ],
    quiz: {
      question: 'A regular vendor sends an email requesting urgent payment into a brand-new bank account. What is the safest response?',
      options: [
        'Pay quickly so delivery is not delayed',
        'Call the vendor on a previously verified phone number to confirm the account change',
        'Reply to the same email thread asking if it is real',
      ],
      correctIndex: 1,
      explanation: 'If the vendor email is compromised, replying to the thread goes straight to the attacker. Out-of-band phone verification defeats BEC.',
    },
  },
];

export const TrainingCenter: React.FC = () => {
  const { progress, awardXP } = useAcademyStore();
  const [selectedTrackId, setSelectedTrackId] = useState(TRAINING_TRACKS[0].id);
  const [lessonIdx, setLessonIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizMsg, setQuizMsg] = useState('');

  const track = TRAINING_TRACKS.find((t) => t.id === selectedTrackId) || TRAINING_TRACKS[0];
  const lesson = track.lessons[lessonIdx] || track.lessons[0];
  const trackDone = progress.completedIds.includes(track.id);

  const handleSubmitQuiz = () => {
    if (quizChoice === null) return;
    if (quizChoice === track.quiz.correctIndex) {
      awardXP(120, track.id, 'Academy Track Graduate');
      setQuizMsg(`Passed! +120 XP recorded. ${track.quiz.explanation}`);
    } else {
      setQuizMsg(`Not quite — review the lesson above and retry. Hint: ${track.quiz.explanation}`);
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Training Center" moduleId={track.id} />

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Track Selector */}
        <div className="lg:col-span-4 space-y-2.5">
          {TRAINING_TRACKS.map((tr) => {
            const active = tr.id === track.id;
            const done = progress.completedIds.includes(tr.id);
            return (
              <button
                key={tr.id}
                type="button"
                onClick={() => {
                  setSelectedTrackId(tr.id);
                  setLessonIdx(0);
                  setQuizChoice(null);
                  setQuizMsg('');
                }}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-400 bg-slate-900'
                    : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                    {tr.level} · {tr.duration}
                  </span>
                  {done && <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />}
                </div>
                <div className="mt-1 font-semibold text-sm text-white">{tr.title}</div>
                <p className="mt-1 text-xs text-slate-400 leading-snug">{tr.summary}</p>
              </button>
            );
          })}
        </div>

        {/* Active Lesson Reader + Mastery Quiz */}
        <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <span className="font-mono text-[11px] uppercase text-cyan-400">{track.title}</span>
              <h3 className="text-lg font-bold text-white mt-0.5">{lesson.title}</h3>
            </div>
            <div className="flex items-center gap-1.5">
              {track.lessons.map((l, i) => (
                <button
                  key={l.title}
                  type="button"
                  onClick={() => setLessonIdx(i)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                    lessonIdx === i ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Lesson {i + 1}
                </button>
              ))}
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed">{lesson.body}</p>

          <div className="rounded-lg border border-slate-800 bg-slate-950 p-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
              <BookOpen size={14} />
              Key Takeaways
            </div>
            <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
              {lesson.keyTakeaways.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
            <strong className="text-emerald-300">Practical Action Drill:</strong> {lesson.practicalDrill}
          </div>

          {/* Track Quiz Verification Gate */}
          <div className="border-t border-slate-800 pt-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              Track Verification Check {trackDone ? '· Completed (+120 XP)' : '· Required to earn +120 XP'}
            </div>
            <p className="text-sm font-medium text-white">{track.quiz.question}</p>
            <div className="space-y-2">
              {track.quiz.options.map((opt, idx) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setQuizChoice(idx)}
                  className={`w-full text-left rounded-lg border p-3 text-xs transition-colors cursor-pointer ${
                    quizChoice === idx
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSubmitQuiz}
              disabled={quizChoice === null}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
            >
              Verify Answer &amp; Claim XP
            </button>
            {quizMsg && (
              <div className="rounded-lg border border-cyan-500/30 bg-slate-950 p-3 text-xs text-cyan-200">
                {quizMsg}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. AI CYBER TUTOR — Multi-Turn Interactive Defensive Tutor
   ============================================================================ */
export const AICyberTutor: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [mode, setMode] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState<Array<{ role: 'user' | 'tutor'; text: string; meta?: string }>>([
    {
      role: 'tutor',
      text: 'Welcome to the HEARTCODE AI Cyber Tutor. Choose your proficiency mode above and ask any question about Nigerian bank/OTP fraud defense, web security headers, TLS, or incident containment.',
      meta: 'Ready',
    },
  ]);
  const [loading, setLoading] = useState(false);

  const sendPrompt = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;
    setHistory((prev) => [...prev, { role: 'user', text: clean }]);
    setMessage('');
    setLoading(true);
    try {
      const res = await api.post('/academy/tutor', { message: clean, mode });
      setHistory((prev) => [
        ...prev,
        {
          role: 'tutor',
          text: res.data?.reply || 'No response returned.',
          meta: `${res.data?.source || 'gemini'} · ${mode}`,
        },
      ]);
      awardXP(40, 'tutor', 'AI Learner');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to reach AI Cyber Tutor. Ensure GEMINI_API_KEY is set on the server or sufficient AI credits are available.';
      setHistory((prev) => [...prev, { role: 'tutor', text: msg, meta: 'Service Notice' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="AI Cyber Tutor" moduleId="tutor" />

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(['beginner', 'intermediate', 'advanced'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                  mode === m ? 'bg-purple-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {m} Mode
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-slate-400">Signed-in users consume 1 AI credit per query</span>
        </div>

        {/* Starter Prompts */}
        <div className="flex flex-wrap gap-2">
          {[
            'How does Content-Security-Policy stop XSS attacks?',
            'Explain how SIM-swap attackers bypass SMS OTPs',
            'What checks prove a bank alert SMS is fake?',
            'How do HttpOnly and SameSite cookies protect sessions?',
          ].map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => void sendPrompt(starter)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-cyan-300 hover:border-cyan-400 cursor-pointer"
            >
              {starter}
            </button>
          ))}
        </div>

        {/* Conversation Feed */}
        <div className="max-h-[400px] overflow-y-auto space-y-3 rounded-xl border border-slate-800 bg-slate-950 p-4">
          {history.map((item, idx) => (
            <div
              key={idx}
              className={`rounded-lg p-3 text-xs leading-relaxed ${
                item.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-purple-600/25 border border-purple-500/40 text-white'
                  : 'mr-auto max-w-[92%] bg-slate-900 border border-slate-800 text-slate-200 whitespace-pre-wrap'
              }`}
            >
              {item.meta && (
                <div className="mb-1 font-mono text-[10px] uppercase text-cyan-400">{item.meta}</div>
              )}
              {item.text}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendPrompt(message);
          }}
          className="flex gap-2"
        >
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask your cybersecurity question..."
            className="flex-1 h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-purple-400"
          />
          <button
            type="submit"
            disabled={loading || !message.trim()}
            className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-purple-600 px-4 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-50 cursor-pointer"
          >
            <Send size={14} />
            {loading ? 'Thinking…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
   3. PHISHING LAB — 8 Real-World Nigerian & Developer Forensic Cases
   ============================================================================ */
interface PhishCase {
  id: string;
  channel: string;
  sender: string;
  replyToOrLink: string;
  subject: string;
  body: string;
  isPhish: boolean;
  clues: string[];
  explanation: string;
}

const PHISHING_CASES: PhishCase[] = [
  {
    id: 'ph-1',
    channel: 'Email',
    sender: 'security-desk@gtbank-bvn-verify.xyz',
    replyToOrLink: 'http://gtbank-bvn-verify.xyz/reactivate',
    subject: 'URGENT: Your BVN will be restricted in 2 hours',
    body: 'Dear Customer, our system failed to sync your NIN/BVN. Click the portal link immediately and input your debit card PAN and PIN to avoid permanent freeze.',
    isPhish: true,
    clues: ['Lookalike .xyz domain (not gtbank.com)', 'Plain HTTP link without TLS', 'Asks for debit card PAN & PIN under panic'],
    explanation: 'Nigerian commercial banks never host BVN verification on .xyz domains or request your card PIN online.',
  },
  {
    id: 'ph-2',
    channel: 'Email',
    sender: 'noreply@github.com',
    replyToOrLink: 'https://github.com/settings/keys',
    subject: '[GitHub] A new SSH public key was added to your account',
    body: 'A new Ed25519 SSH key named "Ubuntu Work Laptop" was added to your account. If you did this, no action is needed. If not, visit github.com/settings/keys.',
    isPhish: false,
    clues: ['Official github.com sender', 'HTTPS link matching github.com', 'Asks for zero credentials or urgent payments'],
    explanation: 'Legitimate security notification pointing to the authentic github.com path without asking for secrets.',
  },
  {
    id: 'ph-3',
    channel: 'WhatsApp DM',
    sender: '+234 901 XXX XXXX ("OPay Support Desk NG")',
    replyToOrLink: 'https://bit.ly/opay-bonus-unlock',
    subject: 'WhatsApp Support Ticket #9921',
    body: 'Hello customer, send the 6-digit WhatsApp/OPay OTP code just sent to your line to reverse a failed chargeback on your wallet.',
    isPhish: true,
    clues: ['Random mobile number posing as official fintech desk', 'Shortened bit.ly URL', 'Explicitly asks for a 6-digit OTP'],
    explanation: 'Genuine fintech agents never ask for your 6-digit OTP—sharing it hands over instant account takeover.',
  },
  {
    id: 'ph-4',
    channel: 'Email',
    sender: 'notifications@paystack.com',
    replyToOrLink: 'https://dashboard.paystack.com/#/payouts',
    subject: 'Settlement payout processed for TECHNOVA Store',
    body: 'Your settlement of NGN 142,500.00 has been queued to your registered corporate settlement account. Log into your Paystack Dashboard to download the receipt.',
    isPhish: false,
    clues: ['Exact paystack.com domain', 'Directs merchant to official dashboard.paystack.com', 'Contains no urgent fee or password link'],
    explanation: 'Legitimate automated payout notification directing the user to check inside their normal dashboard.',
  },
  {
    id: 'ph-5',
    channel: 'SMS',
    sender: 'FED-GRANT',
    replyToOrLink: 'https://fg-youth-empowerment-ng.top/claim',
    subject: 'NGN 75,000 Federal Youth Approval Alert',
    body: 'Congrats! Your NIN qualified for N75,000 empowerment. Pay N3,500 clearance stamp fee to Account 8129XXXX (PalmPay) on this link within 1 hour.',
    isPhish: true,
    clues: ['Non-.gov.ng domain (.top)', 'Demands upfront "clearance fee" to a personal wallet', 'Countdown pressure'],
    explanation: 'Government grants never require transferring processing fees to private mobile wallets on .top sites.',
  },
  {
    id: 'ph-6',
    channel: 'Email (BEC)',
    sender: 'accounts@suplier-logistics-ng.com',
    replyToOrLink: 'Reply-To: director.finance88@gmail.com',
    subject: 'Updated Bank Details for Invoice #4082 Settlement',
    body: 'Please settle Invoice #4082 today using our new backup account listed in the attached PDF because our corporate account is under audit.',
    isPhish: true,
    clues: ['Misspelled "suplier" domain typosquat', 'Reply-To switches to a free @gmail.com address', 'Pressures urgent bank-detail switch'],
    explanation: 'Classic Business Email Compromise (BEC) invoice diversion. Always call a known vendor number before altering bank details.',
  },
];

export const PhishingLab: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { choice: boolean; correct: boolean }>>({});

  const current = PHISHING_CASES[idx];
  const answered = answers[current.id];
  const correctCount = Object.values(answers).filter((a) => a.correct).length;

  const submitAnswer = (choicePhish: boolean) => {
    const correct = choicePhish === current.isPhish;
    const next = { ...answers, [current.id]: { choice: choicePhish, correct } };
    setAnswers(next);
    const totalCorrect = Object.values(next).filter((a) => a.correct).length;
    if (totalCorrect >= 4) {
      awardXP(110, 'phishing-lab', 'Phishing Forensic Analyst');
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Phishing Forensic Lab" moduleId="phishing-lab" />

      <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-mono text-cyan-400">
            Case {idx + 1} of {PHISHING_CASES.length} · Score 4/{PHISHING_CASES.length} to complete (+110 XP)
          </div>
          <div className="font-mono text-emerald-300">
            Score: {correctCount}/{Object.keys(answers).length} answered correctly
          </div>
        </div>

        {/* Inspectable Forensic Message Card */}
        <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 font-mono">
            <span className="text-[11px] uppercase tracking-wider text-cyan-300">
              Channel · {current.channel}
            </span>
            <span className="text-slate-400 break-all">
              Hover/Target URL: <strong className="text-amber-300">{current.replyToOrLink}</strong>
            </span>
          </div>
          <div className="font-mono text-slate-400">
            From: <span className="text-white">{current.sender}</span>
          </div>
          <div className="font-semibold text-sm text-white">{current.subject}</div>
          <p className="pt-1 text-slate-300 leading-relaxed">{current.body}</p>
        </div>

        {/* Verdict Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => submitAnswer(true)}
            className="rounded-lg bg-red-600/85 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
          >
            Flag as Phishing / Scam
          </button>
          <button
            type="button"
            onClick={() => submitAnswer(false)}
            className="rounded-lg bg-emerald-600/85 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
          >
            Mark Legitimate
          </button>
          <button
            type="button"
            onClick={() => setIdx((v) => (v + 1) % PHISHING_CASES.length)}
            className="ml-auto rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400 cursor-pointer"
          >
            Next Scenario →
          </button>
        </div>

        {answered && (
          <div
            className={`rounded-xl border p-4 text-xs space-y-2 ${
              answered.correct
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              {answered.correct ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
              <span>
                {answered.correct ? 'Correct Verdict!' : 'Incorrect Verdict.'}{' '}
                {current.isPhish ? 'This scenario is Phishing.' : 'This scenario is Legitimate.'}
              </span>
            </div>
            <p>{current.explanation}</p>
            <div className="pt-1 font-mono text-[11px] text-slate-300">
              Indicators inspected: {current.clues.join(' · ')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   4. LEARNING LABS — 4 Interactive Hands-On Browser Labs (Headers, Crypto, XSS, URL)
   ============================================================================ */
export const LearningLabs: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [activeLab, setActiveLab] = useState<'headers' | 'crypto' | 'xss' | 'url'>('headers');
  const [solvedLabs, setSolvedLabs] = useState<string[]>([]);

  // Lab 1: Security Header Configurator
  const [cspEnabled, setCspEnabled] = useState(false);
  const [hstsEnabled, setHstsEnabled] = useState(false);
  const [xfoEnabled, setXfoEnabled] = useState(false);
  const [nosniffEnabled, setNosniffEnabled] = useState(false);

  // Lab 2: Live WebCrypto SHA-256, Entropy & Keyless HIBP k-Anonymity Breach Lookup
  const [passInput, setPassInput] = useState('');
  const [shaDigest, setShaDigest] = useState('');
  const [hibpChecking, setHibpChecking] = useState(false);
  const [hibpResult, setHibpResult] = useState<{ count: number; message: string } | null>(null);

  // Lab 3: XSS Sink vs Safe Encoding
  const [xssPayload, setXssPayload] = useState('<img src=x onerror="alert(1)">');
  const [xssMode, setXssMode] = useState<'vulnerable_raw' | 'safe_escaped'>('safe_escaped');

  // Lab 4: URL Deception Inspector
  const [inspectUrl, setInspectUrl] = useState('');

  const markLabSolved = (labKey: string) => {
    const next = Array.from(new Set([...solvedLabs, labKey]));
    setSolvedLabs(next);
    if (next.length >= 2) {
      awardXP(130, 'labs', 'Hands-On Lab Practitioner');
    }
  };

  const computeSha256 = async (val: string) => {
    setPassInput(val);
    setHibpResult(null);
    if (!val) {
      setShaDigest('');
      return;
    }
    try {
      const enc = new TextEncoder().encode(val);
      const buf = await crypto.subtle.digest('SHA-256', enc);
      const hex = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      setShaDigest(hex);
      if (val.length >= 16) markLabSolved('crypto');
    } catch {
      setShaDigest('WebCrypto unavailable in this browser context');
    }
  };

  const checkHibpKAnonymity = async () => {
    if (!passInput) return;
    setHibpChecking(true);
    try {
      const enc = new TextEncoder().encode(passInput);
      const buf = await crypto.subtle.digest('SHA-1', enc);
      const sha1 = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
      const prefix = sha1.slice(0, 5);
      const suffix = sha1.slice(5);
      const res = await api.get(`/academy/pwned-check/${prefix}`);
      const rangeText = String(res.data?.rangeText || '');
      const line = rangeText.split(/\r?\n/).find((l) => l.startsWith(`${suffix}:`));
      const count = line ? Number(line.split(':')[1] || 0) : 0;
      setHibpResult({
        count,
        message:
          count > 0
            ? `Exposed in ${count.toLocaleString()} public breach record(s) (checked via 5-char SHA-1 prefix ${prefix}***). Do not reuse this string.`
            : `Not observed in public HIBP Pwned Passwords corpus (5-char prefix ${prefix}***).`,
      });
      markLabSolved('crypto');
    } catch {
      setHibpResult({ count: -1, message: 'Live HIBP k-Anonymity API temporarily unreachable.' });
    } finally {
      setHibpChecking(false);
    }
  };

  const passwordMetrics = useMemo(() => {
    let pool = 0;
    if (/[a-z]/.test(passInput)) pool += 26;
    if (/[A-Z]/.test(passInput)) pool += 26;
    if (/[0-9]/.test(passInput)) pool += 10;
    if (/[^A-Za-z0-9]/.test(passInput)) pool += 32;
    const entropy = pool > 0 ? Math.round(passInput.length * Math.log2(pool)) : 0;
    const label = entropy >= 80 ? 'Strong (Passphrase Grade)' : entropy >= 55 ? 'Moderate' : 'Weak (Brute-Force Risk)';
    return { entropy, label };
  }, [passInput]);

  const parsedUrlInfo = useMemo(() => {
    if (!inspectUrl.trim()) return { ok: false };
    try {
      const u = new URL(/^https?:\/\//i.test(inspectUrl.trim()) ? inspectUrl.trim() : `https://${inspectUrl.trim()}`);
      const parts = u.hostname.split('.');
      const regDomain = parts.slice(-2).join('.');
      const spoofedSubdomain = parts.length > 2 ? parts.slice(0, -2).join('.') : 'None';
      const riskyTld = /\.(xyz|top|click|gq|tk)$/i.test(u.hostname);
      return { ok: true, protocol: u.protocol, hostname: u.hostname, regDomain, spoofedSubdomain, riskyTld, search: u.search };
    } catch {
      return { ok: false };
    }
  }, [inspectUrl]);

  const allHeadersHardened = cspEnabled && hstsEnabled && xfoEnabled && nosniffEnabled;

  return (
    <div className="academy-landing">
      <BackBar title="Interactive Learning Labs" moduleId="labs" />

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'headers', label: '1. HTTP Headers & CSP Lab', icon: Terminal },
            { id: 'crypto', label: '2. Entropy, SHA-256 & HIBP Lab', icon: KeyRound },
            { id: 'xss', label: '3. DOM XSS Encoding Sandbox', icon: Code2 },
            { id: 'url', label: '4. URL Spoof Analyzer', icon: Link2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeLab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveLab(tab.id as typeof activeLab)}
                className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-slate-900 text-slate-300'
                }`}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
                {solvedLabs.includes(tab.id) && <CheckCircle2 size={13} className="text-emerald-400" />}
              </button>
            );
          })}
          <span className="ml-auto font-mono tabular-nums text-xs text-slate-400">
            Solved {solvedLabs.length}/4 Labs (Solve 2+ to earn +130 XP)
          </span>
        </div>

        {/* LAB 1: HEADERS */}
        {activeLab === 'headers' && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Harden a Vulnerable Web Server Response</h3>
            <p className="text-xs text-slate-300">
              Toggle all four protective HTTP headers below to eliminate clickjacking, MIME-sniffing, MITM downgrades, and inline script execution.
            </p>
            <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
              {[
                { key: 'csp', state: cspEnabled, set: setCspEnabled, title: 'Content-Security-Policy', desc: "Blocks unauthorized <script> sources" },
                { key: 'hsts', state: hstsEnabled, set: setHstsEnabled, title: 'Strict-Transport-Security', desc: 'Forces HTTPS connections (max-age=31536000)' },
                { key: 'xfo', state: xfoEnabled, set: setXfoEnabled, title: 'X-Frame-Options: DENY', desc: 'Stops hidden iframe clickjacking attacks' },
                { key: 'nosniff', state: nosniffEnabled, set: setNosniffEnabled, title: 'X-Content-Type-Options: nosniff', desc: 'Prevents MIME-type script execution confusion' },
              ].map((h) => (
                <label key={h.key} className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-950 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={h.state}
                    onChange={(e) => {
                      h.set(e.target.checked);
                      if (
                        (h.key === 'csp' ? e.target.checked : cspEnabled) &&
                        (h.key === 'hsts' ? e.target.checked : hstsEnabled) &&
                        (h.key === 'xfo' ? e.target.checked : xfoEnabled) &&
                        (h.key === 'nosniff' ? e.target.checked : nosniffEnabled)
                      ) {
                        markLabSolved('headers');
                      }
                    }}
                    className="mt-0.5 accent-cyan-400"
                  />
                  <div>
                    <div className="font-mono font-semibold text-cyan-300">{h.title}</div>
                    <div className="text-[11px] text-slate-400">{h.desc}</div>
                  </div>
                </label>
              ))}
            </div>
            <pre className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">
{`HTTP/1.1 200 OK
Server: nginx
${cspEnabled ? "Content-Security-Policy: default-src 'self'; object-src 'none'\n" : ''}${hstsEnabled ? 'Strict-Transport-Security: max-age=31536000; includeSubDomains\n' : ''}${xfoEnabled ? 'X-Frame-Options: DENY\n' : ''}${nosniffEnabled ? 'X-Content-Type-Options: nosniff\n' : ''}Content-Type: text/html; charset=utf-8`}
            </pre>
            {allHeadersHardened && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                Lab 1 Passed: Server response hardened against framing, MIME confusion, and downgrade attacks.
              </div>
            )}
          </div>
        )}

        {/* LAB 2: CRYPTO, ENTROPY & LIVE KEYLESS HIBP BREACH CHECK */}
        {activeLab === 'crypto' && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Real Browser WebCrypto &amp; Live HIBP k-Anonymity Check</h3>
            <p className="text-xs text-slate-300">
              Calculate real bit entropy, SHA-256 digests, and query the keyless Have I Been Pwned k-Anonymity database using only a 5-character SHA-1 prefix (your input never leaves the browser). Do not enter your real live passwords.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={passInput}
                onChange={(e) => void computeSha256(e.target.value)}
                placeholder="Type any test phrase (e.g. 16+ chars)..."
                className="flex-1 h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-sm text-white"
              />
              <button
                type="button"
                disabled={!passInput || hibpChecking}
                onClick={() => void checkHibpKAnonymity()}
                className="min-h-[44px] rounded-lg bg-cyan-500 px-4 text-xs font-bold text-slate-950 disabled:opacity-40 cursor-pointer shrink-0"
              >
                {hibpChecking ? 'Checking HIBP…' : 'Check Live Breach Corpus (Keyless)'}
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400">Length</div>
                <div className="font-mono tabular-nums text-lg font-bold text-white">{passInput.length} chars</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400">Estimated Entropy</div>
                <div className="font-mono tabular-nums text-lg font-bold text-cyan-300">{passwordMetrics.entropy} bits</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="text-slate-400">Strength Grade</div>
                <div className="font-semibold text-sm text-amber-300 mt-1">{passwordMetrics.label}</div>
              </div>
            </div>
            {hibpResult && (
              <div
                className={`rounded-lg border p-3 text-xs font-mono ${
                  hibpResult.count > 0
                    ? 'border-red-500/40 bg-red-500/10 text-red-200'
                    : hibpResult.count === 0
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                {hibpResult.message}
              </div>
            )}
            {shaDigest && (
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300 break-all">
                <span className="text-cyan-400">SHA-256 Digest: </span>
                {shaDigest}
              </div>
            )}
          </div>
        )}

        {/* LAB 3: DOM XSS */}
        {activeLab === 'xss' && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">DOM XSS Safe Output Encoding Sandbox</h3>
            <p className="text-xs text-slate-300">
              Inspect how untrusted strings behave when concatenated into raw HTML versus safely bound via React JSX / <code className="text-cyan-300">textContent</code>. Switch to Safe Escaping to pass.
            </p>
            <input
              type="text"
              value={xssPayload}
              onChange={(e) => setXssPayload(e.target.value)}
              className="w-full h-10 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-amber-300"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setXssMode('vulnerable_raw')}
                className={`min-h-[42px] rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  xssMode === 'vulnerable_raw' ? 'bg-red-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Unsafe: element.innerHTML = input
              </button>
              <button
                type="button"
                onClick={() => {
                  setXssMode('safe_escaped');
                  markLabSolved('xss');
                }}
                className={`min-h-[42px] rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  xssMode === 'safe_escaped' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                Safe: element.textContent = input
              </button>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs space-y-1.5">
              <div className="text-slate-400">Browser DOM Interpretation Simulation:</div>
              {xssMode === 'vulnerable_raw' ? (
                <div className="text-red-300">
                  WARNING: Raw HTML parser treats &lt;img&gt; / &lt;script&gt; / onerror attributes as executable DOM nodes!
                </div>
              ) : (
                <div className="text-emerald-300">
                  SAFE: Escaped as plain literal text string &quot;{xssPayload}&quot; — browser executes ZERO scripts.
                </div>
              )}
            </div>
          </div>
        )}

        {/* LAB 4: URL SPOOF ANALYZER */}
        {activeLab === 'url' && (
          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white">Lookalike Subdomain &amp; Redirect URL Deconstruction</h3>
            <p className="text-xs text-slate-300">
              Paste any suspicious link below to isolate the real registrable owner domain from deceptive subdomains or lookalike TLDs.
            </p>
            <input
              type="text"
              value={inspectUrl}
              onChange={(e) => {
                setInspectUrl(e.target.value);
                if (e.target.value.includes('.')) markLabSolved('url');
              }}
              placeholder="Paste a suspicious link (e.g. https://login.portal.example.xyz/auth)..."
              className="w-full h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-xs text-white"
            />
            {parsedUrlInfo.ok ? (
              <div className="grid gap-3 sm:grid-cols-2 font-mono text-xs">
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-slate-400">Actual Registrable Owner Domain</div>
                  <div className="mt-1 text-sm font-bold text-red-400">{parsedUrlInfo.regDomain}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="text-slate-400">Deceptive Subdomain Prefix</div>
                  <div className="mt-1 text-sm font-bold text-amber-300">{parsedUrlInfo.spoofedSubdomain}</div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-400">Enter a complete URL above to inspect its domain hierarchy.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   5. CYBER CHALLENGES — 6 Multi-Domain Scored Defensive Challenges
   ============================================================================ */
const CHALLENGE_BANK = [
  {
    id: 'ch-1',
    title: 'Fake Reversal & USSD Code Trap',
    prompt: 'You receive an SMS claiming a wrongful NGN 150,000 transfer and asking you to dial *21*080...# or share an OTP. What is the safest action?',
    options: [
      'Dial the USSD string to cancel the transfer quickly',
      'Ignore the call/SMS, never dial *21* forwarding codes or share OTPs, and verify inside your bank app',
      'Send half the money back as requested to avoid EFCC trouble',
    ],
    correct: 1,
    explanation: '*21* activates unconditional call forwarding so the attacker intercepts bank voice OTPs.',
  },
  {
    id: 'ch-2',
    title: 'Exposed .env Credentials in Public Repo',
    prompt: 'A junior developer accidentally pushes a `.env` file containing live Paystack secret keys to a public GitHub repo and later commits a delete. Is the key safe?',
    options: [
      'Yes, deleting it in a new commit erases it completely',
      'No — Git history preserves the leaked secret; rotate/revoke all exposed keys immediately',
      'Only safe if the repo has fewer than 5 stars',
    ],
    correct: 1,
    explanation: 'Automated scanners scrape public Git commits within seconds. Rotate compromised secrets immediately.',
  },
  {
    id: 'ch-3',
    title: 'Wildcard CORS with Credentials',
    prompt: 'An API server reflects arbitrary Origin headers alongside `Access-Control-Allow-Credentials: true`. What does this allow?',
    options: [
      'Malicious third-party websites can make authenticated cross-origin requests on behalf of logged-in victims',
      'Faster CDN image loading',
      'Only prevents HTTP 404 responses',
    ],
    correct: 0,
    explanation: 'Arbitrary Origin reflection plus Allow-Credentials lets external scripts read authenticated victim responses.',
  },
  {
    id: 'ch-4',
    title: 'Lookalike Domain Detection',
    prompt: 'Which URL is actually controlled by `company.com`?',
    options: [
      'https://company.com.account-login.xyz/auth',
      'https://portal.company.com/auth',
      'https://company-verify-com.top/auth',
    ],
    correct: 1,
    explanation: 'Domain authority reads right-to-left before the first single slash: `portal.company.com` belongs to `company.com`.',
  },
];

export const ChallengesPlatform: React.FC = () => {
  const { awardXP } = useAcademyStore();
  const [selectedMap, setSelectedMap] = useState<Record<string, number>>({});
  const score = CHALLENGE_BANK.filter((c) => selectedMap[c.id] === c.correct).length;

  const choose = (id: string, optIdx: number) => {
    const next = { ...selectedMap, [id]: optIdx };
    setSelectedMap(next);
    const totalCorrect = CHALLENGE_BANK.filter((c) => next[c.id] === c.correct).length;
    if (totalCorrect >= 3) {
      awardXP(140, 'challenges', 'Challenge Champion');
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Cyber Challenges" moduleId="challenges" />
      <div className="space-y-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">Answer at least 3 of {CHALLENGE_BANK.length} challenges correctly to earn +140 XP &amp; badge.</span>
          <span className="font-mono font-bold text-emerald-300">Score: {score}/{CHALLENGE_BANK.length}</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {CHALLENGE_BANK.map((ch) => {
            const chosen = selectedMap[ch.id];
            const isCorrect = chosen === ch.correct;
            return (
              <div key={ch.id} className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">{ch.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{ch.prompt}</p>
                <div className="space-y-2">
                  {ch.options.map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => choose(ch.id, idx)}
                      className={`w-full text-left rounded-lg border p-2.5 text-xs cursor-pointer ${
                        chosen === idx
                          ? idx === ch.correct
                            ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                            : 'border-red-400 bg-red-500/15 text-red-200'
                          : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-cyan-400'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                {chosen !== undefined && (
                  <div className={`text-[11px] font-mono ${isCorrect ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {ch.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   6. CERTIFICATION CENTER — Graded Exam & Verifiable /verify/:code Issuance
   ============================================================================ */
const CERT_EXAM = [
  { q: 'Which principle limits staff permissions to only what their daily job needs?', opts: ['Security by obscurity', 'Least Privilege', 'Open Access'], ans: 1 },
  { q: 'What protects users against attackers replaying passwords stolen from another site?', opts: ['Unique passphrases + MFA', 'Reusing one strong password', 'Shortening passwords to 6 digits'], ans: 0 },
  { q: 'Which HTTP cookie flag stops JavaScript XSS from reading session tokens?', opts: ['HttpOnly', 'Expires', 'Domain'], ans: 0 },
  { q: 'What proves a Nigerian bank transfer actually landed safely?', opts: ['SMS credit alert screenshot', 'Settled ledger balance inside your official bank app', 'WhatsApp chat screenshot'], ans: 1 },
  { q: 'Why does SIM swapping threaten SMS OTPs?', opts: ['Attackers port your phone line to receive SMS OTPs on their own device', 'It slows down Wi-Fi', 'It deletes browser bookmarks'], ans: 0 },
  { q: 'What header tells browsers never to render a site inside a hidden third-party iframe?', opts: ['X-Frame-Options: DENY', 'Access-Control-Allow-Origin: *', 'Cache-Control: public'], ans: 0 },
];

export const CertificationCenter: React.FC = () => {
  const { progress, awardXP } = useAcademyStore();
  const { user } = useAuthStore();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submittedScore, setSubmittedScore] = useState<number | null>(null);
  const [issuedCert, setIssuedCert] = useState<{ verification_code: string; offering_title: string; score: number } | null>(null);
  const [claimError, setClaimError] = useState('');
  const [claiming, setClaiming] = useState(false);

  const handleGrade = () => {
    const right = CERT_EXAM.filter((q, i) => answers[i] === q.ans).length;
    const pct = Math.round((right / CERT_EXAM.length) * 100);
    setSubmittedScore(pct);
    if (pct >= 70) {
      awardXP(200, 'certifications', 'Certified Cyber Practitioner');
    }
  };

  const handleClaimOfficialCert = async () => {
    if (submittedScore === null || submittedScore < 70) return;
    setClaimError('');
    setClaiming(true);
    try {
      const res = await api.post('/academy/certifications/claim', {
        trackTitle: 'TECHNOVA Cyber Academy — Defensive Practitioner',
        score: submittedScore,
      });
      setIssuedCert(res.data.certificate);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Sign in to register a permanent public verification code.';
      setClaimError(msg);
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="academy-landing">
      <BackBar title="Certification Center" moduleId="certifications" />

      <div className="space-y-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Award size={18} className="text-amber-400" />
              Cyber Academy Final Certification Assessment
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Pass with 70%+ to earn +200 XP and mint a publicly verifiable certificate at <code className="text-cyan-300">/verify/:code</code>. Modules completed so far: {progress.modulesCompleted}/{progress.totalModules}.
            </p>
          </div>
          {progress.certificatesEarned.length > 0 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Unlocked: {progress.certificatesEarned.join(' · ')}
            </span>
          )}
        </div>

        <div className="space-y-3">
          {CERT_EXAM.map((item, qIdx) => (
            <div key={item.q} className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-white">
                {qIdx + 1}. {item.q}
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {item.opts.map((opt, oIdx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setAnswers((p) => ({ ...p, [qIdx]: oIdx }))}
                    className={`text-left rounded-lg border p-2.5 text-xs cursor-pointer ${
                      answers[qIdx] === oIdx
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleGrade}
            disabled={Object.keys(answers).length < CERT_EXAM.length}
            className="rounded-lg bg-cyan-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 cursor-pointer"
          >
            Submit Certification Exam
          </button>
          {submittedScore !== null && (
            <span className={`font-mono text-sm font-bold ${submittedScore >= 70 ? 'text-emerald-300' : 'text-red-400'}`}>
              Exam Result: {submittedScore}% ({submittedScore >= 70 ? 'PASSED' : 'Below 70% passing threshold'})
            </span>
          )}
        </div>

        {submittedScore !== null && submittedScore >= 70 && (
          <div className="rounded-xl border border-amber-500/40 bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-amber-300 flex items-center gap-2">
                <Shield size={16} />
                Official Credential Issuance
              </div>
              {issuedCert && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-white cursor-pointer"
                >
                  <Printer size={13} />
                  Print Certificate
                </button>
              )}
            </div>

            {!issuedCert ? (
              <div className="space-y-2">
                {user ? (
                  <button
                    type="button"
                    onClick={handleClaimOfficialCert}
                    disabled={claiming}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                  >
                    <span>{claiming ? 'Issuing Credential...' : 'Generate Verifiable Certificate Code'}</span>
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <Link
                    to="/account"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:underline"
                  >
                    Sign in at Account to register a public /verify credential code →
                  </Link>
                )}
                {claimError && <p className="text-xs text-red-400">{claimError}</p>}
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-500/40 bg-slate-950 p-4 space-y-1.5 text-xs">
                <div className="font-semibold text-white">{issuedCert.offering_title}</div>
                <div className="font-mono text-emerald-300">
                  Verification Code: <strong>{issuedCert.verification_code}</strong> · Score: {issuedCert.score}%
                </div>
                <Link
                  to={`/verify/${issuedCert.verification_code}`}
                  className="inline-block text-cyan-400 hover:underline font-mono"
                >
                  Open Public Verifier (/verify/{issuedCert.verification_code}) →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
