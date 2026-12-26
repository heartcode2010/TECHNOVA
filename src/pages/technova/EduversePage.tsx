import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  Shield,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Sparkles,
  Search,
  Flag,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Code2,
  Lightbulb,
  Video,
  HelpCircle,
  Users,
  Zap,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import VideoLectureShelf from '../../components/VideoLectureShelf';
import FlashcardDeck from '../../components/FlashcardDeck';
import StudyStreakBanner from '../../components/StudyStreakBanner';
import FullMockSimulator from '../../components/FullMockSimulator';
import QuizRoomsPanel from '../../components/QuizRoomsPanel';
import { logStudyXp } from '../../utils/studyProgress';
import { buildSubjectFlashcards, getVideoLessonsForSubject } from '../../data/learningMedia';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { downloadCsv, saveOfflinePack } from '../../utils/platformState';

type EduTab = 'cbt' | 'rooms' | 'quizverse' | 'campus' | 'cyberrange' | 'skillincome';
type ExamMode = 'study' | 'videos' | 'flashcards' | 'exam' | 'mock';
type SubjectCategoryFilter =
  | 'All'
  | 'Core'
  | 'Sciences'
  | 'Humanities & Arts'
  | 'Business & Commercial'
  | 'Trade & Entrepreneurship';

interface SyllabusTopic {
  title: string;
  summary: string;
  keyTakeaways: string[];
}

interface SubjectInfo {
  id: string;
  name: string;
  waecAlias?: string;
  jambAlias?: string;
  boards: Array<'JAMB' | 'WAEC'>;
  category: Exclude<SubjectCategoryFilter, 'All'>;
  compulsoryFor?: Array<'JAMB' | 'WAEC'>;
  examFormat: string;
  recommendedFor: string[];
  overview: string;
  keyNotes: string[];
  formulasOrRules: string[];
  syllabusTopics: SyllabusTopic[];
  examTips: string[];
  questionCount: number;
  jambCount: number;
  waecCount: number;
}

interface CourseCombo {
  id: string;
  course: string;
  faculty: string;
  jambSubjects: string[];
  waecCoreRequired: string[];
  notes: string;
}

interface CbtQuestion {
  id: string;
  board: string;
  subject: string;
  category?: string;
  topic: string;
  yearTag?: string;
  difficulty?: string;
  question: string;
  options: string[];
  correctIndex?: number;
  workingSteps?: string[];
  explanation?: string;
}

interface CampusRecord {
  id: string;
  school_name: string;
  class_name: string;
  student_name: string;
  admission_no: string;
  subject: string;
  attendance_present: number;
  attendance_total: number;
  ca_score: number;
  exam_score: number;
  fee_status: string;
}

interface CyberRangeLab {
  id: string;
  track: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  title: string;
  scenario: string;
  vulnerableCode: string;
  hint: string;
  choices: string[];
  correct: number;
  secureCode: string;
  remediation: string;
}

const CYBER_RANGE_LABS: CyberRangeLab[] = [
  {
    id: 'cr-xss',
    track: 'Web Security',
    difficulty: 'Foundational',
    title: 'Lab 1 · Neutralize Stored XSS in Comment Display',
    scenario: 'A community forum renders user bios as raw HTML inside React. An attacker saves `<img src=x onerror="fetch(...)">` into their profile bio.',
    vulnerableCode: `<div dangerouslySetInnerHTML={{ __html: user.bio }} />`,
    hint: 'Avoid interpreting untrusted user text as executable HTML markup; let the framework escape it by default.',
    choices: [
      'Render plain text safely via `{user.bio}` (or sanitize strictly with an allowlist parser if rich text is truly needed) and enforce CSP',
      'Block only the literal string "<script>" on the frontend form',
      'Store the bio inside base64 without escaping on output',
    ],
    correct: 0,
    secureCode: `<div className="whitespace-pre-wrap">{user.bio}</div>\n// + HTTP header: Content-Security-Policy: default-src 'self'; script-src 'self'`,
    remediation: 'Context-aware output encoding and strict Content-Security-Policy prevent injected HTML/event-handler payloads from executing.',
  },
  {
    id: 'cr-cors',
    track: 'API Hardening',
    difficulty: 'Foundational',
    title: 'Lab 2 · Tighten Misconfigured Cross-Origin Policy',
    scenario: 'An authenticated billing endpoint reflects arbitrary `Origin` headers with `Access-Control-Allow-Credentials: true`, enabling cross-site data theft.',
    vulnerableCode: `res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');\nres.setHeader('Access-Control-Allow-Credentials', 'true');`,
    hint: 'Compare the incoming origin against a strict server-side allowlist of exact HTTPS domains.',
    choices: [
      'Validate `req.headers.origin` against an explicit HTTPS allowlist before setting CORS headers with credentials',
      'Move the API to HTTP port 80 so browsers skip preflight',
      'Disable TLS certificate verification in the client app',
    ],
    correct: 0,
    secureCode: `const ALLOWED = new Set(['https://app.example.com']);\nconst origin = String(req.headers.origin || '');\nif (ALLOWED.has(origin)) {\n  res.setHeader('Access-Control-Allow-Origin', origin);\n  res.setHeader('Access-Control-Allow-Credentials', 'true');\n}`,
    remediation: 'Never reflect untrusted origins or pair wildcards with credentials; enforce an exact allowlist and Vary: Origin.',
  },
  {
    id: 'cr-sqli',
    track: 'Backend Security',
    difficulty: 'Foundational',
    title: 'Lab 3 · Eliminate SQL Injection in User Lookup',
    scenario: 'A search endpoint concatenates raw query parameters straight into a SQL string, allowing attackers to manipulate query logic.',
    vulnerableCode: `const sql = "SELECT id, email FROM users WHERE email = '" + req.query.email + "'";\nconst rows = db.prepare(sql).all();`,
    hint: 'Separate SQL query structure from untrusted data using placeholders.',
    choices: [
      'Use parameterized prepared statements (`WHERE email = ?`) so user input is always bound as literal data',
      'Strip spaces from the email string on the frontend only',
      'Convert the query to UPPERCASE before concatenating',
    ],
    correct: 0,
    secureCode: `const stmt = db.prepare('SELECT id, email FROM users WHERE email = ?');\nconst rows = stmt.all(String(req.query.email || '').trim());`,
    remediation: 'Parameterized queries (bound placeholders) prevent untrusted input from altering SQL syntax.',
  },
  {
    id: 'cr-ssrf',
    track: 'Cloud & Network',
    difficulty: 'Intermediate',
    title: 'Lab 4 · Block SSRF to Internal Metadata Endpoints',
    scenario: 'A link-preview server fetches any URL provided by users. Attackers pass `http://169.254.169.254/latest/meta-data/` or `http://127.0.0.1:8080/admin`.',
    vulnerableCode: `const target = String(req.body.url);\nconst resp = await fetch(target);\nres.send(await resp.text());`,
    hint: 'Resolve DNS first, verify the resolved IP is public, restrict schemes to http/https, and disable unsafe redirects.',
    choices: [
      'Allow only http/https schemes, resolve DNS, reject loopback/RFC1918/link-local IPs (incl. 169.254.169.254), and re-validate redirects',
      'Check only that `url.includes("https://")`',
      'Block the word "localhost" with case-sensitive matching only',
    ],
    correct: 0,
    secureCode: `const parsed = new URL(target);\nif (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Bad scheme');\nconst addrs = await dns.promises.lookup(parsed.hostname, { all: true });\nif (addrs.some((a) => isPrivateOrLinkLocalIp(a.address))) throw new Error('Blocked IP');`,
    remediation: 'Strict DNS-resolved IP allow/deny checks prevent DNS rebinding, IPv6 loopback, decimal-IP bypasses, and cloud metadata theft.',
  },
  {
    id: 'cr-cookie',
    track: 'Auth & Sessions',
    difficulty: 'Foundational',
    title: 'Lab 5 · Harden Session Cookie Attributes',
    scenario: 'An application stores a session token in a plain cookie without protection flags, making it vulnerable to XSS theft and cross-site request forgery.',
    vulnerableCode: `res.cookie('session_id', token);`,
    hint: 'Lock down JavaScript access, transport security, and cross-site sending behaviour.',
    choices: [
      'Set `httpOnly: true`, `secure: true`, `sameSite: "lax"` (or `"strict"`), and rotate session IDs on login',
      'Store the token inside `localStorage` and append it to URL query strings',
      'Increase cookie expiration to 10 years so users never sign in again',
    ],
    correct: 0,
    secureCode: `res.cookie('session_id', token, {\n  httpOnly: true,\n  secure: process.env.NODE_ENV === 'production',\n  sameSite: 'lax',\n  maxAge: 1000 * 60 * 60 * 24 * 7,\n});`,
    remediation: 'HttpOnly stops `document.cookie` reads, Secure requires HTTPS, and SameSite mitigates CSRF attacks.',
  },
  {
    id: 'cr-secrets',
    track: 'DevSecOps',
    difficulty: 'Foundational',
    title: 'Lab 6 · Prevent API Key Exposure in Client Bundles',
    scenario: 'A developer prefixes a private payment secret with `VITE_PAYMENT_SECRET_KEY`, which Vite embeds directly into the public browser JavaScript bundle.',
    vulnerableCode: `const res = await fetch('https://api.provider.com/charge', {\n  headers: { Authorization: 'Bearer ' + import.meta.env.VITE_PAYMENT_SECRET_KEY },\n});`,
    hint: 'Anything shipped to the browser is readable by every visitor in DevTools.',
    choices: [
      'Keep private secrets exclusively in server-side environment variables and proxy privileged calls through `/api/*` backend routes',
      'Base64-encode the secret inside `src/config.ts`',
      'Rename the file from `.env` to `secret.json` inside `/public`',
    ],
    correct: 0,
    secureCode: `// Server route (server.ts / api router)\nconst apiKey = process.env.PAYMENT_SECRET_KEY;\n// Frontend calls POST /api/payments/charge without ever seeing the secret.`,
    remediation: 'Only non-sensitive public identifiers belong in `VITE_*` variables; all privileged credentials must stay server-side.',
  },
  {
    id: 'cr-idor',
    track: 'Auth & Authorization',
    difficulty: 'Intermediate',
    title: 'Lab 7 · Fix Broken Object-Level Authorization (IDOR)',
    scenario: 'Authenticated user A requests `GET /api/invoices/INV-902` belonging to user B and receives the full invoice because the backend never checks ownership.',
    vulnerableCode: `app.get('/api/invoices/:id', requireAuth, (req, res) => {\n  const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);\n  res.json(inv);\n});`,
    hint: 'Authentication proves WHO the user is; authorization must check WHAT they own.',
    choices: [
      'Scope the query by both record ID and authenticated `req.user.id` (or verified admin role) and return 404/403 otherwise',
      'Change invoice IDs from numbers to uppercase strings without checking ownership',
      'Hide the invoice button on the frontend when another user logs in',
    ],
    correct: 0,
    secureCode: `const inv = db\n  .prepare('SELECT * FROM invoices WHERE id = ? AND owner_user_id = ?')\n  .get(req.params.id, req.user.id);\nif (!inv) return res.status(404).json({ error: 'Not found' });`,
    remediation: 'Always enforce server-side ownership checks on every object read, update, and delete route.',
  },
  {
    id: 'cr-csp',
    track: 'Browser Defence',
    difficulty: 'Advanced',
    title: 'Lab 8 · Configure Defense-in-Depth Security Headers',
    scenario: 'A security audit flags missing clickjacking protection, MIME-sniffing risk, and unrestricted inline script execution across your production web app.',
    vulnerableCode: `// Express default headers only (no CSP, no X-Frame-Options, no nosniff)`,
    hint: 'Combine headers that restrict framing, MIME sniffing, referrer leakage, and script origins.',
    choices: [
      'Apply `Content-Security-Policy` (`frame-ancestors`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Strict-Transport-Security` (HTTPS)',
      'Disable browser caching using `Cache-Control: public`',
      'Add `Access-Control-Allow-Origin: *` to HTML document responses',
    ],
    correct: 0,
    secureCode: `res.setHeader('X-Content-Type-Options', 'nosniff');\nres.setHeader('X-Frame-Options', 'SAMEORIGIN');\nres.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');\nres.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');`,
    remediation: 'Hardened HTTP response headers add vital defense-in-depth layers against XSS, clickjacking, and protocol downgrade attacks.',
  },
];

const CATEGORIES: SubjectCategoryFilter[] = [
  'All',
  'Core',
  'Sciences',
  'Humanities & Arts',
  'Business & Commercial',
  'Trade & Entrepreneurship',
];

export const EduversePage: React.FC<{ initialTab?: EduTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();

  const tabFromUrl = (searchParams.get('tab') as EduTab | null) || initialTab || 'cbt';
  const roomFromUrl = searchParams.get('room') || '';
  const [activeTab, setActiveTab] = useState<EduTab>(
    ['cbt', 'rooms', 'quizverse', 'campus', 'cyberrange', 'skillincome'].includes(tabFromUrl) ? tabFromUrl : 'cbt'
  );

  // Catalog & Exam / Study State
  const [subjectCatalog, setSubjectCatalog] = useState<SubjectInfo[]>([]);
  const [combinations, setCombinations] = useState<CourseCombo[]>([]);
  const [counts, setCounts] = useState({ totalSubjects: 0, jambSubjects: 25, waecSubjects: 44, totalQuestions: 0 });
  const [bank, setBank] = useState<CbtQuestion[]>([]);

  const [examBoard, setExamBoard] = useState<'JAMB' | 'WAEC'>('JAMB');
  const [examMode, setExamMode] = useState<ExamMode>('study');
  const [categoryFilter, setCategoryFilter] = useState<SubjectCategoryFilter>('All');
  const [subjectSearch, setSubjectSearch] = useState('');

  // Study Mode State
  const [activeStudySubject, setActiveStudySubject] = useState('Use of English');
  const [studyData, setStudyData] = useState<{ subject: SubjectInfo; questions: CbtQuestion[]; note: string } | null>(null);
  const [studyLoading, setStudyLoading] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [studyTopicFilter, setStudyTopicFilter] = useState('All');

  // CBT Exam State
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Use of English', 'Mathematics', 'Physics', 'Chemistry']);
  const [examQuestionFilter, setExamQuestionFilter] = useState<'ALL' | 'JAMB' | 'WAEC'>('ALL');
  const [adaptiveQuestions, setAdaptiveQuestions] = useState<CbtQuestion[] | null>(null);
  const [adaptiveMeta, setAdaptiveMeta] = useState<{
    mode: string;
    attemptCountAnalyzed: number;
    weakSubjects: Array<{ subject: string; accuracy: number; correct: number; total: number }>;
    weakTopics: Array<{ subject: string; topic: string; accuracy: number; correct: number; total: number }>;
  } | null>(null);
  const [adaptiveLoading, setAdaptiveLoading] = useState(false);
  const [timerLimitMin, setTimerLimitMin] = useState<number>(0); // 0 = elapsed stopwatch
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [cbtSeconds, setCbtSeconds] = useState(0);
  const [cbtResult, setCbtResult] = useState<{
    score: number;
    total: number;
    percentage: number;
    bySubject: Record<string, { correct: number; total: number }>;
    byTopic?: Record<string, { subject: string; correct: number; total: number }>;
    review: Array<{
      id: string;
      subject: string;
      topic: string;
      yearTag?: string;
      question?: string;
      options?: string[];
      picked?: number;
      correctIndex?: number;
      isCorrect: boolean;
      workingSteps?: string[];
      explanation: string;
    }>;
  } | null>(null);

  // QuizVerse Creator
  const [customQuizzes, setCustomQuizzes] = useState<Array<{ id: string; title: string; subject: string; creator_name: string }>>([]);
  const [quizTitle, setQuizTitle] = useState('');
  const [quizSubject, setQuizSubject] = useState('Computer Studies');
  const [qPrompt, setQPrompt] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);

  // Campus School Records
  const [campusRecords, setCampusRecords] = useState<CampusRecord[]>([]);
  const [schoolName, setSchoolName] = useState('');
  const [className, setClassName] = useState('SS3 Science');
  const [studentName, setStudentName] = useState('');
  const [campusSubject, setCampusSubject] = useState('Mathematics');
  const [attPresent, setAttPresent] = useState('18');
  const [attTotal, setAttTotal] = useState('20');
  const [caScore, setCaScore] = useState('32');
  const [examScore, setExamScore] = useState('52');
  const [feeStatus, setFeeStatus] = useState('paid');

  // Cyber Range
  const [crChoice, setCrChoice] = useState<Record<string, number>>({});
  const [crChecked, setCrChecked] = useState<Record<string, boolean>>({});
  const [crHintOpen, setCrHintOpen] = useState<Record<string, boolean>>({});
  const [crTrackFilter, setCrTrackFilter] = useState('All');

  // Skill-to-Income Engine
  const [currentSkill, setCurrentSkill] = useState('Beginner web developer');
  const [weeklyHours, setWeeklyHours] = useState('12');
  const [goalTrack, setGoalTrack] = useState('Paid freelance & junior developer readiness');
  const [roadmapOutput, setRoadmapOutput] = useState('');
  const [roadmapLoading, setRoadmapLoading] = useState(false);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api
      .get('/eco/eduverse/cbt')
      .then((r) => {
        setSubjectCatalog(r.data.subjectCatalog || []);
        setCombinations(r.data.combinations || []);
        if (r.data.counts) setCounts(r.data.counts);
        setBank(r.data.bank || []);
        setCustomQuizzes(r.data.customQuizzes || []);
      })
      .catch(() => {});

    if (user) {
      api
        .get('/eco/campus/records')
        .then((r) => setCampusRecords(r.data.records || []))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (activeTab !== 'cbt' || (examMode !== 'study' && examMode !== 'videos' && examMode !== 'flashcards')) return;
    setStudyLoading(true);
    setStudyTopicFilter('All');
    api
      .get(`/eco/eduverse/study?subject=${encodeURIComponent(activeStudySubject)}&board=${examBoard}`)
      .then((r) => {
        if (r.data?.subject) {
          setStudyData({ subject: r.data.subject, questions: r.data.questions || [], note: r.data.note || '' });
        }
      })
      .catch(() => {})
      .finally(() => setStudyLoading(false));
  }, [activeStudySubject, examBoard, activeTab, examMode]);

  useEffect(() => {
    if (activeTab !== 'cbt' || examMode !== 'exam' || cbtResult) return;
    const t = window.setInterval(() => setCbtSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeTab, examMode, cbtResult]);

  const filteredCatalog = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    return subjectCatalog.filter((s) => {
      if (!s.boards.includes(examBoard)) return false;
      if (categoryFilter !== 'All' && s.category !== categoryFilter) return false;
      if (q && !`${s.name} ${s.waecAlias || ''} ${s.category} ${s.recommendedFor.join(' ')}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [subjectCatalog, examBoard, categoryFilter, subjectSearch]);

  const activeQuestions = useMemo(() => {
    if (adaptiveQuestions && adaptiveQuestions.length > 0) return adaptiveQuestions;
    const bySub = bank.filter((q) => (selectedSubjects.length ? selectedSubjects.includes(q.subject) : true));
    if (examQuestionFilter === 'ALL') return bySub;
    const matched = bySub.filter((q) => q.board === examQuestionFilter || q.board === 'BOTH');
    return matched.length > 0 ? matched : bySub;
  }, [bank, selectedSubjects, examQuestionFilter, adaptiveQuestions]);

  const activeVideoLessons = useMemo(() => {
    if (!studyData?.subject) return [];
    return getVideoLessonsForSubject(studyData.subject.name, studyData.subject.category, examBoard);
  }, [studyData, examBoard]);

  const activeFlashcards = useMemo(() => {
    if (!studyData?.subject) return [];
    return buildSubjectFlashcards(studyData.subject, studyData.questions);
  }, [studyData]);

  const studyTopics = useMemo(() => {
    const list = studyData?.questions || [];
    return ['All', ...Array.from(new Set(list.map((q) => q.topic)))];
  }, [studyData]);

  const visibleStudyQuestions = useMemo(() => {
    const list = studyData?.questions || [];
    return studyTopicFilter === 'All' ? list : list.filter((q) => q.topic === studyTopicFilter);
  }, [studyData, studyTopicFilter]);

  const cyberRangeTracks = useMemo(
    () => ['All', ...Array.from(new Set(CYBER_RANGE_LABS.map((l) => l.track)))],
    []
  );
  const visibleLabs = useMemo(
    () => (crTrackFilter === 'All' ? CYBER_RANGE_LABS : CYBER_RANGE_LABS.filter((l) => l.track === crTrackFilter)),
    [crTrackFilter]
  );

  const solvedLabsCount = useMemo(
    () => CYBER_RANGE_LABS.filter((l) => crChecked[l.id] && crChoice[l.id] === l.correct).length,
    [crChecked, crChoice]
  );

  useEffect(() => {
    const q = searchParams.get('tab') as EduTab | null;
    if (q && ['cbt', 'rooms', 'quizverse', 'campus', 'cyberrange', 'skillincome'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: EduTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
    setMsg('');
  };

  const handleBoardSwitch = (b: 'JAMB' | 'WAEC') => {
    setExamBoard(b);
    setCbtResult(null);
    // Keep selected subjects valid for selected board
    const valid = subjectCatalog.filter((s) => s.boards.includes(b)).map((s) => s.name);
    if (valid.length > 0 && !valid.includes(activeStudySubject)) {
      setActiveStudySubject(valid[0]);
    }
    setSelectedSubjects((prev) => {
      const kept = prev.filter((name) => valid.includes(name));
      return kept.length > 0 ? kept : valid.slice(0, 2);
    });
  };

  const toggleSubject = (sub: string) => {
    setCbtResult(null);
    setSelectedSubjects((prev) =>
      prev.includes(sub) ? (prev.length > 1 ? prev.filter((s) => s !== sub) : prev) : [...prev, sub]
    );
  };

  const applyCombination = (combo: CourseCombo) => {
    const picks = examBoard === 'JAMB' ? combo.jambSubjects : combo.waecCoreRequired;
    setSelectedSubjects(picks);
    setActiveStudySubject(picks[0] || 'Use of English');
    setCbtResult(null);
    setAnswers({});
    setFlagged({});
    setCbtSeconds(0);
    setMsg(`Loaded ${combo.course} (${examBoard}) combination: ${picks.join(', ')}.`);
  };

  const handleGenerateAdaptive = async () => {
    setAdaptiveLoading(true);
    setErr('');
    setMsg('');
    try {
      const res = await api.post('/eco/eduverse/adaptive', {
        board: examBoard,
        subjects: selectedSubjects,
        count: 12,
      });
      setAdaptiveQuestions(res.data.questions || []);
      setAdaptiveMeta({
        mode: res.data.mode || 'diagnostic',
        attemptCountAnalyzed: res.data.attemptCountAnalyzed || 0,
        weakSubjects: res.data.weakSubjects || [],
        weakTopics: res.data.weakTopics || [],
      });
      setAnswers({});
      setFlagged({});
      setCbtResult(null);
      setCbtSeconds(0);
      setExamMode('exam');
      setMsg(
        res.data.mode === 'weak_targeted'
          ? `Adaptive CBT ready! Targeted your lowest-scoring topics across ${res.data.attemptCountAnalyzed} past attempt(s).`
          : 'No low-score history yet — loaded a balanced diagnostic CBT drill to map your strengths.'
      );
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to generate adaptive CBT.');
    } finally {
      setAdaptiveLoading(false);
    }
  };

  const handleGradeCbt = async () => {
    setErr('');
    try {
      const res = await api.post('/eco/eduverse/cbt/grade', {
        examBoard,
        questionIds: activeQuestions.map((q) => q.id),
        subjects: selectedSubjects,
        answers,
        durationSec: cbtSeconds || 30,
      });
      setCbtResult(res.data);
      const earned = Math.max(10, Number(res.data.score || 0) * 5 + 10);
      logStudyXp(earned, `${examBoard} CBT (${res.data.percentage}%)`, 'EduVerse CBT');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to grade CBT exam.');
    }
  };

  const handleCreateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.post('/eco/eduverse/quizzes', {
        title: quizTitle,
        subject: quizSubject,
        questions: [
          {
            id: `cq-${Date.now()}`,
            subject: quizSubject,
            topic: 'Custom Bank',
            question: qPrompt,
            options: [optA, optB, optC, optD].filter(Boolean),
            correctIndex: correctIdx,
            explanation: 'Instructor-verified custom assessment item.',
          },
        ],
      });
      setCustomQuizzes((prev) => [res.data.quiz, ...prev]);
      setQuizTitle('');
      setQPrompt('');
      setOptA('');
      setOptB('');
      setOptC('');
      setOptD('');
      setMsg('Custom quiz published to QuizVerse.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to publish custom quizzes.');
    }
  };

  const handleAddCampusRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      const res = await api.post('/eco/campus/records', {
        schoolName,
        className,
        studentName,
        subject: campusSubject,
        attendancePresent: Number(attPresent),
        attendanceTotal: Number(attTotal),
        caScore: Number(caScore),
        examScore: Number(examScore),
        feeStatus,
      });
      setCampusRecords((prev) => [res.data.record, ...prev]);
      setStudentName('');
      setMsg('Student record saved to Campus ledger.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to save Campus record.');
    }
  };

  const handleGenerateSkillRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoadmapLoading(true);
    setErr('');
    try {
      const res = await api.post('/eco/ai/assist', {
        mode: 'skill_to_income',
        input: `Starting point: ${currentSkill}\nWeekly study hours: ${weeklyHours}\nGoal: ${goalTrack}\nBuild a practical 4-week milestone plan using Cyber Academy, TechLabs, Arena, Portfolio, and Freelance Exchange.`,
      });
      setRoadmapOutput(res.data.output || '');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to generate Skill-to-Income roadmap.');
    } finally {
      setRoadmapLoading(false);
    }
  };

  const answeredCount = activeQuestions.filter((q) => typeof answers[q.id] === 'number').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              EduVerse · {counts.jambSubjects} JAMB &amp; {counts.waecSubjects} WAEC Subjects · {counts.totalQuestions} Worked Questions
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">EduVerse, WAEC/JAMB CBT &amp; Cyber Range</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Complete syllabus notes, formulas, past-exam-style worked Q&amp;A across Core, Sciences, Humanities, Business &amp; Trade subjects, timed CBT exams, and 8 hands-on defensive labs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to="/guides?tool=eduverse"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-3.5 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap"
            >
              <HelpCircle size={14} className="text-[#059669] dark:text-[#10B981]" />
              <span>Tool Guide</span>
            </Link>
            <Link
              to="/academy"
              className="inline-flex min-h-[42px] items-center rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 text-xs font-semibold hover:border-[#059669]/50 whitespace-nowrap"
            >
              Open Cyber Academy →
            </Link>
          </div>
        </div>

        <TechTabs
          tabs={[
            { id: 'cbt', label: 'JAMB / WAEC Study & CBT', icon: BookOpen },
            { id: 'rooms', label: 'Study Rooms', icon: Users },
            { id: 'cyberrange', label: `Cyber Range (${solvedLabsCount}/${CYBER_RANGE_LABS.length})`, icon: Shield },
            { id: 'quizverse', label: 'QuizVerse Creator', icon: Plus },
            { id: 'campus', label: 'Campus School Ops', icon: Building2 },
            { id: 'skillincome', label: 'Skill-to-Income', icon: TrendingUp },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="EduVerse and Campus sections"
        />

        {/* Site-Wide Daily Streak, XP Goal & Spaced-Repetition Tracker */}
        <StudyStreakBanner compact />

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

        {/* TAB 1: FULL JAMB / WAEC STUDY GUIDE & TIMED CBT */}
        {activeTab === 'cbt' && (
          <div className="space-y-5">
            {/* Board, Mode & Combination Bar */}
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(['JAMB', 'WAEC'] as const).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => handleBoardSwitch(b)}
                      className={`min-h-[40px] rounded-xl px-4 text-xs font-semibold cursor-pointer transition-colors ${
                        examBoard === b
                          ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                          : 'border border-[#E2E8F0] dark:border-[#1E252E] hover:border-[#059669]/50'
                      }`}
                    >
                      {b === 'JAMB' ? `JAMB UTME (${counts.jambSubjects} Subjects)` : `WAEC WASSCE (${counts.waecSubjects} Subjects)`}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-1">
                  {([
                    { id: 'study', label: 'Study Guide' },
                    { id: 'videos', label: 'Video Lectures' },
                    { id: 'flashcards', label: 'Flashcards' },
                    { id: 'exam', label: `Timed CBT (${activeQuestions.length})` },
                    { id: 'mock', label: 'Full Mock' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setExamMode(m.id)}
                      className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold cursor-pointer transition-colors ${
                        examMode === m.id
                          ? 'bg-[#FFFFFF] dark:bg-[#11151B] text-[#059669] dark:text-[#10B981] shadow-sm'
                          : 'text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Course Combination Presets */}
              {combinations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#64748B] dark:text-[#94A3B8]">
                    <GraduationCap size={13} />
                    <span>Quick University Course Combinations ({examBoard})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {combinations.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyCombination(c)}
                        className="rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2.5 py-1.5 text-[11px] font-medium hover:border-[#059669]/60 cursor-pointer"
                      >
                        {c.course.split(' / ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left Subject Explorer */}
              <aside className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3 h-fit lg:sticky lg:top-20">
                <div className="flex items-center justify-between">
                  <div className="font-heading text-sm font-bold flex items-center gap-1.5">
                    <Layers size={15} className="text-[#059669] dark:text-[#10B981]" />
                    <span>{examBoard} Subject Index</span>
                  </div>
                  <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {filteredCatalog.length} shown
                  </span>
                </div>

                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
                  <input
                    value={subjectSearch}
                    onChange={(e) => setSubjectSearch(e.target.value)}
                    placeholder="Search subject or career..."
                    className="w-full min-h-[38px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] pl-9 pr-3 text-xs"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={`rounded-lg px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                        categoryFilter === cat
                          ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                          : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8]'
                      }`}
                    >
                      {cat === 'Humanities & Arts'
                        ? 'Arts'
                        : cat === 'Business & Commercial'
                        ? 'Business'
                        : cat === 'Trade & Entrepreneurship'
                        ? 'Trade'
                        : cat}
                    </button>
                  ))}
                </div>

                <div className="max-h-[480px] overflow-y-auto space-y-1.5 pr-1">
                  {filteredCatalog.map((sub) => {
                    const isActive =
                      examMode !== 'exam' ? activeStudySubject === sub.name : selectedSubjects.includes(sub.name);
                    const isCompulsory = sub.compulsoryFor?.includes(examBoard);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() =>
                          examMode !== 'exam' ? setActiveStudySubject(sub.name) : toggleSubject(sub.name)
                        }
                        className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5]/80 dark:bg-[#10B981]/10'
                            : 'border-[#E2E8F0] dark:border-[#1E252E] hover:border-[#059669]/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-semibold leading-snug">
                            {sub.name}
                            {isCompulsory && (
                              <span className="ml-1.5 font-mono text-[9px] uppercase tracking-wider text-[#059669] dark:text-[#10B981]">
                                · Compulsory
                              </span>
                            )}
                          </div>
                          <span className="font-mono text-[10px] tabular-nums text-[#64748B] dark:text-[#94A3B8] shrink-0">
                            {sub.questionCount} Qs
                          </span>
                        </div>
                        <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                          {sub.category}
                          {examBoard === 'WAEC' && sub.waecAlias && sub.waecAlias !== sub.name
                            ? ` · ${sub.waecAlias}`
                            : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              {/* Main Right Pane: Study Guide OR Timed CBT Exam */}
              <section className="lg:col-span-8 space-y-5">
                {examMode === 'study' ? (
                  studyLoading || !studyData ? (
                    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Loading detailed syllabus &amp; worked practice items...
                    </div>
                  ) : (
                    <>
                      {/* Detailed Subject Guide Header */}
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
                              {studyData.subject.category} · {studyData.subject.boards.join(' & ')}
                            </div>
                            <h2 className="font-heading text-xl font-bold">{studyData.subject.name}</h2>
                            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                              {studyData.subject.overview}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setExamMode('videos')}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold cursor-pointer hover:border-[#059669]/50"
                            >
                              <Video size={14} className="text-[#059669] dark:text-[#10B981]" />
                              <span>Watch Lectures</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setExamMode('flashcards')}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold cursor-pointer hover:border-[#059669]/50"
                            >
                              <Layers size={14} className="text-[#059669] dark:text-[#10B981]" />
                              <span>Flashcards ({activeFlashcards.length})</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSubjects([studyData.subject.name]);
                                setExamMode('exam');
                                setCbtResult(null);
                                setAnswers({});
                                setCbtSeconds(0);
                              }}
                              className="min-h-[40px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                            >
                              Practice CBT ({studyData.subject.questionCount} Qs)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!studyData) return;
                                try {
                                  saveOfflinePack({
                                    id: `edu-${studyData.subject.id}`,
                                    title: `${studyData.subject.name} Study Notes`,
                                    category: 'study',
                                    payload: studyData.subject,
                                  });
                                  setMsg(`Saved "${studyData.subject.name}" to your Offline Packs (Settings).`);
                                } catch (e) {
                                  setErr(e instanceof Error ? e.message : 'Unable to cache offline pack.');
                                }
                              }}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-[11px] font-semibold cursor-pointer hover:border-[#059669]/50"
                            >
                              Save Offline
                            </button>
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2 text-xs">
                          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3">
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-1">
                              Exam Format
                            </div>
                            <p className="text-[#0F172A] dark:text-[#E2E8F0] leading-relaxed">{studyData.subject.examFormat}</p>
                          </div>
                          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3">
                            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-1">
                              Recommended Courses
                            </div>
                            <p className="text-[#0F172A] dark:text-[#E2E8F0] leading-relaxed">
                              {studyData.subject.recommendedFor.join(', ')}
                            </p>
                          </div>
                        </div>

                        {/* Key Study Notes */}
                        <div className="space-y-2">
                          <h3 className="font-heading text-sm font-bold">Core Study Notes &amp; Concepts</h3>
                          <ul className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1] list-disc pl-5 leading-relaxed">
                            {studyData.subject.keyNotes.map((note) => (
                              <li key={note}>{note}</li>
                            ))}
                          </ul>
                        </div>

                        {/* Formulas / Rules */}
                        {studyData.subject.formulasOrRules.length > 0 && (
                          <div className="rounded-xl border border-[#059669]/25 bg-[#ECFDF5]/60 dark:bg-[#10B981]/10 p-4 space-y-2">
                            <h3 className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#10B981]">
                              Key Formulas, Laws &amp; Rules
                            </h3>
                            <div className="space-y-1.5 font-mono text-xs text-[#0F172A] dark:text-[#E2E8F0]">
                              {studyData.subject.formulasOrRules.map((rule) => (
                                <div key={rule} className="leading-relaxed">
                                  • {rule}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Syllabus Topics Grid */}
                        <div className="space-y-2">
                          <h3 className="font-heading text-sm font-bold">Syllabus Breakdown</h3>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {studyData.subject.syllabusTopics.map((topic) => (
                              <div
                                key={topic.title}
                                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 space-y-1.5"
                              >
                                <div className="text-xs font-bold">{topic.title}</div>
                                <p className="text-[11px] text-[#475569] dark:text-[#94A3B8] leading-relaxed">{topic.summary}</p>
                                <div className="space-y-0.5 pt-1">
                                  {topic.keyTakeaways.map((kt) => (
                                    <div key={kt} className="text-[11px] text-[#059669] dark:text-[#34D399]">
                                      ✓ {kt}
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {studyData.subject.examTips.length > 0 && (
                          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-3.5 text-xs space-y-1">
                            <div className="font-semibold flex items-center gap-1.5">
                              <Lightbulb size={14} className="text-[#F59E0B]" />
                              <span>Exam Hall Tips</span>
                            </div>
                            {studyData.subject.examTips.map((tip) => (
                              <p key={tip} className="text-[#475569] dark:text-[#94A3B8]">
                                {tip}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Inline Video Lecture Player inside Study Guide */}
                      <VideoLectureShelf
                        heading={`${studyData.subject.name} — Video Lectures`}
                        lessons={activeVideoLessons}
                        compact
                      />

                      {/* Worked Practice Questions */}
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <h3 className="font-heading text-base font-bold">
                              Past-Style Worked Practice Questions ({visibleStudyQuestions.length})
                            </h3>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {studyData.note}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const allShown = visibleStudyQuestions.every((q) => revealedIds[q.id]);
                              const next = { ...revealedIds };
                              visibleStudyQuestions.forEach((q) => {
                                next[q.id] = !allShown;
                              });
                              setRevealedIds(next);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-[11px] font-semibold cursor-pointer"
                          >
                            <Eye size={13} />
                            <span>Toggle All Solutions</span>
                          </button>
                        </div>

                        {studyTopics.length > 2 && (
                          <div className="flex flex-wrap gap-1.5">
                            {studyTopics.map((tp) => (
                              <button
                                key={tp}
                                type="button"
                                onClick={() => setStudyTopicFilter(tp)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                  studyTopicFilter === tp
                                    ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                                    : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8]'
                                }`}
                              >
                                {tp}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="space-y-4">
                          {visibleStudyQuestions.map((q, idx) => {
                            const showSol = Boolean(revealedIds[q.id]);
                            return (
                              <div
                                key={q.id}
                                className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-4 space-y-3"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                                  <span className="text-[#059669] dark:text-[#10B981] font-semibold">
                                    Q{idx + 1} · {q.topic}
                                  </span>
                                  <span className="text-[#64748B] dark:text-[#94A3B8]">
                                    {q.yearTag || q.board} · {q.difficulty || 'Standard'}
                                  </span>
                                </div>
                                <div className="text-sm font-medium leading-relaxed">{q.question}</div>
                                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                                  {q.options.map((opt, oi) => {
                                    const isAns = showSol && q.correctIndex === oi;
                                    return (
                                      <div
                                        key={opt}
                                        className={`rounded-lg border px-3 py-2 ${
                                          isAns
                                            ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/15 font-semibold text-[#059669] dark:text-[#34D399]'
                                            : 'border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]'
                                        }`}
                                      >
                                        <span className="font-mono mr-1.5">{String.fromCharCode(65 + oi)}.</span>
                                        {opt}
                                      </div>
                                    );
                                  })}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setRevealedIds((p) => ({ ...p, [q.id]: !p[q.id] }))}
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#059669]/40 px-3 text-[11px] font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer"
                                >
                                  {showSol ? <EyeOff size={13} /> : <Eye size={13} />}
                                  <span>{showSol ? 'Hide Worked Solution' : 'Reveal Answer & Worked Steps'}</span>
                                </button>

                                {showSol && (
                                  <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5]/70 dark:bg-[#10B981]/10 p-3.5 text-xs space-y-2">
                                    <div className="font-semibold text-[#059669] dark:text-[#34D399]">
                                      Correct Answer: {String.fromCharCode(65 + (q.correctIndex ?? 0))}. {q.options[q.correctIndex ?? 0]}
                                    </div>
                                    {q.workingSteps && q.workingSteps.length > 0 && (
                                      <ol className="list-decimal pl-5 space-y-1 text-[#0F172A] dark:text-[#E2E8F0]">
                                        {q.workingSteps.map((step) => (
                                          <li key={step}>{step}</li>
                                        ))}
                                      </ol>
                                    )}
                                    <p className="text-[#334155] dark:text-[#CBD5E1] leading-relaxed">{q.explanation}</p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )
                ) : examMode === 'videos' ? (
                  studyLoading || !studyData ? (
                    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Loading video lectures...
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <VideoLectureShelf
                        heading={`${studyData.subject.name} (${examBoard}) — Video Lectures`}
                        subtitle="Verified embedded lectures from leading open educators plus curated YouTube search playlists tailored to Nigerian WAEC & JAMB exams."
                        lessons={activeVideoLessons}
                      />
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <span className="text-[#475569] dark:text-[#94A3B8]">
                          Finished watching? Reinforce recall with flashcards or sit a timed CBT drill.
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setExamMode('flashcards')}
                            className="min-h-[36px] rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-3 font-semibold cursor-pointer"
                          >
                            Open Flashcards ({activeFlashcards.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSubjects([studyData.subject.name]);
                              setExamMode('exam');
                              setCbtResult(null);
                              setAnswers({});
                              setCbtSeconds(0);
                            }}
                            className="min-h-[36px] rounded-lg bg-[#059669] dark:bg-[#10B981] px-3 font-semibold text-white dark:text-[#06150E] cursor-pointer"
                          >
                            Start CBT Practice
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                ) : examMode === 'flashcards' ? (
                  studyLoading || !studyData ? (
                    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Preparing flashcards for {activeStudySubject}...
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <FlashcardDeck
                        deckId={`edu-${studyData.subject.id}`}
                        title={`${studyData.subject.name} Flashcards`}
                        cards={activeFlashcards}
                      />
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <span className="text-[#475569] dark:text-[#94A3B8]">
                          Your mastery progress saves automatically on this device. Ready to test under exam timing?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSubjects([studyData.subject.name]);
                            setExamMode('exam');
                            setCbtResult(null);
                            setAnswers({});
                            setCbtSeconds(0);
                          }}
                          className="min-h-[36px] rounded-lg bg-[#059669] dark:bg-[#10B981] px-3.5 font-semibold text-white dark:text-[#06150E] cursor-pointer"
                        >
                          Take {studyData.subject.name} CBT →
                        </button>
                      </div>
                    </div>
                  )
                ) : examMode === 'mock' ? (
                  <FullMockSimulator
                    availableSubjects={subjectCatalog.map((s) => s.name)}
                    defaultBoard={examBoard}
                    candidateName={user?.full_name || 'Candidate'}
                  />
                ) : (
                  /* TIMED CBT EXAM MODE */
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="font-semibold flex flex-wrap items-center gap-2">
                          {adaptiveQuestions ? (
                            <>
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] dark:bg-[#F59E0B]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#B45309] dark:text-[#FBBF24]">
                                <Zap size={11} />
                                {adaptiveMeta?.mode === 'weak_targeted' ? 'Adaptive Weak-Topic Drill' : 'Diagnostic Drill'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdaptiveQuestions(null);
                                  setAdaptiveMeta(null);
                                }}
                                className="text-[11px] font-semibold text-[#64748B] underline cursor-pointer"
                              >
                                Exit Adaptive
                              </button>
                            </>
                          ) : (
                            <>
                              <span>Selected ({selectedSubjects.length}):</span>
                              <span className="font-normal text-[#64748B] dark:text-[#94A3B8]">
                                {selectedSubjects.join(', ')}
                              </span>
                            </>
                          )}
                        </div>
                        <div className="inline-flex items-center gap-1.5 font-mono tabular-nums text-[#059669] dark:text-[#10B981]">
                          <Clock size={14} />
                          <span>
                            {timerLimitMin > 0 ? (() => {
                              const rem = Math.max(0, timerLimitMin * 60 - cbtSeconds);
                              return `${Math.floor(rem / 60)}m ${String(rem % 60).padStart(2, '0')}s left`;
                            })() : `${Math.floor(cbtSeconds / 60)}m ${String(cbtSeconds % 60).padStart(2, '0')}s`}{' '}
                            · {answeredCount}/{activeQuestions.length} answered
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] mr-1">Pool:</span>
                          {(['ALL', 'JAMB', 'WAEC'] as const).map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => {
                                setExamQuestionFilter(f);
                                setCbtResult(null);
                              }}
                              className={`rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                                examQuestionFilter === f
                                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                                  : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                              }`}
                            >
                              {f === 'ALL' ? 'Mixed (Best Coverage)' : `${f} Style Only`}
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#64748B] mr-1">Timer:</span>
                          {[0, 15, 30, 60].map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => {
                                setTimerLimitMin(m);
                                setCbtSeconds(0);
                              }}
                              className={`rounded-md px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                                timerLimitMin === m
                                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                                  : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                              }`}
                            >
                              {m === 0 ? 'Stopwatch' : `${m}m`}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={adaptiveLoading}
                            onClick={handleGenerateAdaptive}
                            className="ml-1 inline-flex items-center gap-1 rounded-md border border-[#F59E0B]/50 bg-[#FEF3C7]/60 dark:bg-[#F59E0B]/10 px-2.5 py-1 text-[10px] font-semibold text-[#B45309] dark:text-[#FBBF24] cursor-pointer hover:bg-[#F59E0B]/20"
                          >
                            <Zap size={11} />
                            <span>{adaptiveLoading ? 'Analyzing...' : 'Target Weak Topics'}</span>
                          </button>
                        </div>
                      </div>

                      {adaptiveMeta && adaptiveMeta.weakSubjects.length > 0 && (
                        <div className="rounded-xl border border-[#F59E0B]/30 bg-[#FEF3C7]/30 dark:bg-[#F59E0B]/5 p-3 text-[11px] flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#B45309] dark:text-[#FBBF24]">Weakest Areas:</span>
                          {adaptiveMeta.weakSubjects.slice(0, 4).map((w) => (
                            <span key={w.subject} className="rounded-md bg-white/80 dark:bg-[#11151B] border border-[#E2E8F0] dark:border-[#1E252E] px-2 py-0.5 font-mono">
                              {w.subject}: {w.accuracy}%
                            </span>
                          ))}
                        </div>
                      )}

                      {!cbtResult && activeQuestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeQuestions.map((q, idx) => {
                            const done = typeof answers[q.id] === 'number';
                            const isFlag = Boolean(flagged[q.id]);
                            return (
                              <a
                                key={q.id}
                                href={`#cbt-q-${q.id}`}
                                className={`inline-flex h-7 w-7 items-center justify-center rounded-md font-mono text-[10px] font-semibold border ${
                                  isFlag
                                    ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]'
                                    : done
                                    ? 'border-[#059669] bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                                    : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                                }`}
                              >
                                {idx + 1}
                              </a>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {!cbtResult ? (
                      <div className="space-y-4">
                        {activeQuestions.map((q, idx) => (
                          <div
                            id={`cbt-q-${q.id}`}
                            key={q.id}
                            className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-[11px] font-mono text-[#059669] dark:text-[#10B981]">
                                Q{idx + 1} · {q.subject} · {q.topic} {q.yearTag ? `· ${q.yearTag}` : ''}
                              </div>
                              <button
                                type="button"
                                onClick={() => setFlagged((p) => ({ ...p, [q.id]: !p[q.id] }))}
                                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold border cursor-pointer ${
                                  flagged[q.id]
                                    ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24]'
                                    : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B]'
                                }`}
                              >
                                <Flag size={11} />
                                <span>{flagged[q.id] ? 'Flagged' : 'Flag'}</span>
                              </button>
                            </div>
                            <div className="text-sm font-medium leading-relaxed">{q.question}</div>
                            <div className="grid sm:grid-cols-2 gap-2">
                              {q.options.map((opt, optIdx) => (
                                <label
                                  key={opt}
                                  className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs cursor-pointer ${
                                    answers[q.id] === optIdx
                                      ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/10 font-semibold'
                                      : 'border-[#E2E8F0] dark:border-[#1E252E]'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`q-${q.id}`}
                                    checked={answers[q.id] === optIdx}
                                    onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                                  />
                                  <span>
                                    <strong className="font-mono mr-1">{String.fromCharCode(65 + optIdx)}.</strong>
                                    {opt}
                                  </span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={handleGradeCbt}
                          disabled={activeQuestions.length === 0}
                          className="inline-flex min-h-[46px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-6 text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer disabled:opacity-50"
                        >
                          Submit &amp; Auto-Grade Exam ({answeredCount}/{activeQuestions.length})
                        </button>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-6 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <div className="font-heading text-2xl font-bold tabular-nums">
                              Score: {cbtResult.score} / {cbtResult.total} ({cbtResult.percentage}%)
                            </div>
                            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
                              {Object.entries(cbtResult.bySubject)
                                .map(([sub, st]) => `${sub}: ${st.correct}/${st.total}`)
                                .join(' · ')}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setCbtResult(null);
                              setAnswers({});
                              setFlagged({});
                              setCbtSeconds(0);
                            }}
                            className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer"
                          >
                            Retake Practice
                          </button>
                        </div>

                        {cbtResult.byTopic && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {Object.entries(cbtResult.byTopic).map(([topicKey, st]) => {
                              const pct = Math.round((st.correct / st.total) * 100);
                              return (
                                <div
                                  key={topicKey}
                                  className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs flex items-center justify-between gap-2"
                                >
                                  <span className="truncate">{topicKey}</span>
                                  <span
                                    className={`font-mono font-bold tabular-nums shrink-0 ${
                                      pct >= 70 ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                                    }`}
                                  >
                                    {st.correct}/{st.total} ({pct}%)
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                          {cbtResult.review.map((r, i) => (
                            <div key={r.id} className="py-4 text-xs space-y-2">
                              <div
                                className={`font-semibold ${
                                  r.isCorrect ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                                }`}
                              >
                                Q{i + 1} · {r.subject} ({r.topic}) — {r.isCorrect ? 'Correct' : 'Incorrect'}
                              </div>
                              {r.question && <div className="text-sm font-medium">{r.question}</div>}
                              {r.options && typeof r.correctIndex === 'number' && (
                                <div className="text-[#475569] dark:text-[#94A3B8]">
                                  Correct Answer:{' '}
                                  <strong className="text-[#059669] dark:text-[#34D399]">
                                    {String.fromCharCode(65 + r.correctIndex)}. {r.options[r.correctIndex]}
                                  </strong>
                                  {typeof r.picked === 'number' && r.picked >= 0 && !r.isCorrect && (
                                    <span className="ml-2">
                                      · Your pick: {String.fromCharCode(65 + r.picked)}. {r.options[r.picked]}
                                    </span>
                                  )}
                                </div>
                              )}
                              {r.workingSteps && r.workingSteps.length > 0 && (
                                <ol className="list-decimal pl-5 space-y-0.5 text-[#334155] dark:text-[#CBD5E1]">
                                  {r.workingSteps.map((s) => (
                                    <li key={s}>{s}</li>
                                  ))}
                                </ol>
                              )}
                              <p className="text-[#475569] dark:text-[#94A3B8] leading-relaxed">{r.explanation}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB: LIVE STUDY GROUPS & PEER QUIZ CHALLENGES */}
        {activeTab === 'rooms' && (
          <QuizRoomsPanel
            availableSubjects={subjectCatalog.map((s) => s.name)}
            defaultName={user?.full_name || ''}
            initialRoomCode={roomFromUrl}
          />
        )}

        {/* TAB 2: EXPANDED CYBER RANGE SAFE LABS (8 LABS) */}
        {activeTab === 'cyberrange' && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold">Defensive Engineering Cyber Range</h2>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Inspect real vulnerable code snippets across 8 safe remediation drills. Zero offensive exploitation—pure defensive hardening.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cyberRangeTracks.map((tr) => (
                  <button
                    key={tr}
                    type="button"
                    onClick={() => setCrTrackFilter(tr)}
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                      crTrackFilter === tr
                        ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                        : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#64748B] dark:text-[#94A3B8]'
                    }`}
                  >
                    {tr}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {visibleLabs.map((lab) => {
                const picked = crChoice[lab.id];
                const checked = crChecked[lab.id];
                const isOk = picked === lab.correct;
                return (
                  <div
                    key={lab.id}
                    className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                      <span className="text-[#059669] dark:text-[#10B981] font-semibold uppercase tracking-wider">
                        {lab.track}
                      </span>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">{lab.difficulty}</span>
                    </div>
                    <h3 className="font-heading text-base font-bold">{lab.title}</h3>
                    <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{lab.scenario}</p>

                    <div className="rounded-xl border border-[#EF4444]/25 bg-[#090B0E] p-3 overflow-x-auto">
                      <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#FCA5A5] mb-1.5">
                        <Code2 size={12} />
                        <span>Vulnerable Pattern</span>
                      </div>
                      <pre className="font-mono text-[11px] text-[#E2E8F0] whitespace-pre">{lab.vulnerableCode}</pre>
                    </div>

                    <div className="space-y-2">
                      {lab.choices.map((ch, i) => (
                        <label
                          key={ch}
                          className={`flex items-start gap-2.5 text-xs rounded-xl border p-2.5 cursor-pointer ${
                            picked === i
                              ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5]/60 dark:bg-[#10B981]/10'
                              : 'border-[#E2E8F0] dark:border-[#1E252E]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={lab.id}
                            checked={picked === i}
                            onChange={() => {
                              setCrChoice((p) => ({ ...p, [lab.id]: i }));
                              setCrChecked((p) => ({ ...p, [lab.id]: false }));
                            }}
                            className="mt-0.5"
                          />
                          <span>{ch}</span>
                        </label>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCrChecked((p) => ({ ...p, [lab.id]: true }));
                          if (crChoice[lab.id] === lab.correct) {
                            logStudyXp(20, `Cyber Range: ${lab.track}`, 'Cyber Range');
                          }
                        }}
                        className="inline-flex min-h-[40px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                      >
                        Verify Defense Fix
                      </button>
                      <button
                        type="button"
                        onClick={() => setCrHintOpen((p) => ({ ...p, [lab.id]: !p[lab.id] }))}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer"
                      >
                        <Lightbulb size={13} />
                        <span>{crHintOpen[lab.id] ? 'Hide Hint' : 'Show Hint'}</span>
                      </button>
                    </div>

                    {crHintOpen[lab.id] && (
                      <div className="rounded-xl border border-[#F59E0B]/30 bg-[#FEF3C7]/40 dark:bg-[#F59E0B]/10 p-3 text-xs text-[#92400E] dark:text-[#FCD34D]">
                        Hint: {lab.hint}
                      </div>
                    )}

                    {checked && (
                      <div className="space-y-2.5">
                        <div
                          className={`rounded-xl p-3 text-xs leading-relaxed ${
                            isOk
                              ? 'bg-[#ECFDF5] dark:bg-[#10B981]/10 text-[#059669] dark:text-[#34D399]'
                              : 'bg-[#FEF2F2] dark:bg-[#EF4444]/10 text-[#B91C1C] dark:text-[#FCA5A5]'
                          }`}
                        >
                          {isOk ? `Verified Fix: ${lab.remediation}` : 'Review the defensive principle carefully and retry.'}
                        </div>
                        {isOk && (
                          <div className="rounded-xl border border-[#059669]/30 bg-[#090B0E] p-3 overflow-x-auto">
                            <div className="text-[10px] font-mono text-[#34D399] mb-1.5">Hardened Reference Pattern</div>
                            <pre className="font-mono text-[11px] text-[#E2E8F0] whitespace-pre">{lab.secureCode}</pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: QUIZVERSE CREATOR */}
        {activeTab === 'quizverse' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateQuiz}
              className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
            >
              <h2 className="font-heading text-base font-bold">Publish a QuizVerse Question Pack</h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Quiz title"
                  className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                />
                <input
                  value={quizSubject}
                  onChange={(e) => setQuizSubject(e.target.value)}
                  placeholder="Subject"
                  className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm"
                />
              </div>
              <textarea
                rows={2}
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Question prompt..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              </div>
              <select
                value={correctIdx}
                onChange={(e) => setCorrectIdx(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs"
              >
                <option value={0}>Correct Option: A</option>
                <option value={1}>Correct Option: B</option>
                <option value={2}>Correct Option: C</option>
                <option value={3}>Correct Option: D</option>
              </select>
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                Publish Quiz
              </button>
            </form>

            <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Community Quiz Packs</h2>
              {customQuizzes.length === 0 ? (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Publish a reusable subject quiz on the left. Teachers and trainers can organize custom question banks by topic.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {customQuizzes.map((qz) => (
                    <div key={qz.id} className="py-3 text-xs flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold">{qz.title}</div>
                        <div className="text-[#64748B] dark:text-[#94A3B8]">
                          {qz.subject} · {qz.creator_name}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: CAMPUS SCHOOL MANAGEMENT */}
        {activeTab === 'campus' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleAddCampusRecord}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Campus Attendance, Results &amp; Fees</h2>
              {!user && (
                <p className="text-xs text-[#B45309] dark:text-[#F59E0B]">
                  Sign in via Account to persist private student attendance and exam ledgers.
                </p>
              )}
              <input value={schoolName} onChange={(e) => setSchoolName(e.target.value)} placeholder="School / Training Centre Name" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="Class (SS3)" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={campusSubject} onChange={(e) => setCampusSubject(e.target.value)} placeholder="Subject" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              </div>
              <input value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Student Full Name" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <div className="grid grid-cols-4 gap-2">
                <input type="number" value={attPresent} onChange={(e) => setAttPresent(e.target.value)} placeholder="Pres." className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
                <input type="number" value={attTotal} onChange={(e) => setAttTotal(e.target.value)} placeholder="Days" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
                <input type="number" max={40} value={caScore} onChange={(e) => setCaScore(e.target.value)} placeholder="CA /40" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
                <input type="number" max={60} value={examScore} onChange={(e) => setExamScore(e.target.value)} placeholder="Exam /60" className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono" />
              </div>
              <select value={feeStatus} onChange={(e) => setFeeStatus(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                <option value="paid">Term Fees: Paid</option>
                <option value="partial">Term Fees: Partial</option>
                <option value="pending">Term Fees: Pending</option>
              </select>
              <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                Save Student Record
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E252E] px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-bold">Registered Campus Records ({campusRecords.length})</span>
                {campusRecords.length > 0 && (
                  <div className="flex items-center gap-2 print:hidden">
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `campus-records-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['School', 'Class', 'Student', 'Admission No', 'Subject', 'Attendance Present', 'Attendance Total', 'CA', 'Exam', 'Total', 'Fees'],
                          campusRecords.map((r) => [
                            r.school_name,
                            r.class_name,
                            r.student_name,
                            r.admission_no,
                            r.subject,
                            r.attendance_present,
                            r.attendance_total,
                            r.ca_score,
                            r.exam_score,
                            r.ca_score + r.exam_score,
                            r.fee_status,
                          ])
                        )
                      }
                      className="inline-flex min-h-[32px] items-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-semibold cursor-pointer"
                    >
                      Export CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[32px] items-center rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-2.5 text-[11px] font-semibold cursor-pointer"
                    >
                      Print
                    </button>
                  </div>
                )}
              </div>
              {campusRecords.length === 0 ? (
                <div className="p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No campus records added yet. Add student attendance, CA/Exam marks, and fee status on the left.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {campusRecords.map((rec) => (
                    <div key={rec.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <div className="font-semibold">
                          {rec.student_name} · {rec.class_name}
                        </div>
                        <div className="text-[#64748B] dark:text-[#94A3B8]">
                          {rec.school_name} · {rec.subject} · Attendance {rec.attendance_present}/{rec.attendance_total} · Fees: {rec.fee_status}
                        </div>
                      </div>
                      <div className="font-mono font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                        {rec.ca_score + rec.exam_score}/100
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: SKILL-TO-INCOME ENGINE */}
        {activeTab === 'skillincome' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleGenerateSkillRoadmap}
              className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit"
            >
              <h2 className="font-heading text-base font-bold">Skill-to-Income Pathway Planner</h2>
              <input value={currentSkill} onChange={(e) => setCurrentSkill(e.target.value)} placeholder="Current experience level" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <input type="number" min="2" max="60" value={weeklyHours} onChange={(e) => setWeeklyHours(e.target.value)} placeholder="Available hours / week" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm font-mono" />
              <input value={goalTrack} onChange={(e) => setGoalTrack(e.target.value)} placeholder="Target outcome (e.g. Junior Security Analyst / Freelance Builder)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <button
                type="submit"
                disabled={roadmapLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                <Sparkles size={14} />
                <span>{roadmapLoading ? 'Building Roadmap...' : 'Build 4-Week Milestone Plan'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <h2 className="font-heading text-base font-bold">Personalized Actionable Plan</h2>
              {roadmapOutput ? (
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed">
                  {roadmapOutput}
                </pre>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Enter your current background and weekly availability to build a concrete milestone roadmap linking Cyber Academy, TechLabs, Arena, and Work opportunities.
                </p>
              )}
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default EduversePage;
