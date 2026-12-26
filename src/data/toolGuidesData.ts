export type GuideCategory =
  | 'Security & Defense'
  | 'Learn & Campus'
  | 'Build & Developer'
  | 'Work & Commerce'
  | 'AI, Civic & Signals'
  | 'Account & System';

export interface ToolGuide {
  id: string;
  name: string;
  route: string;
  category: GuideCategory;
  setupLevel: 'No API Key Needed' | 'Optional Gemini Key' | 'Sign-In Required';
  audience: string;
  summary: string;
  steps: string[];
  tips: string[];
  safetyNotes: string[];
  keywords: string[];
}

export const GUIDE_CATEGORIES: Array<'All' | GuideCategory> = [
  'All',
  'Learn & Campus',
  'Security & Defense',
  'Build & Developer',
  'Work & Commerce',
  'AI, Civic & Signals',
  'Account & System',
];

export const TOOL_GUIDES: ToolGuide[] = [
  // ================= LEARN & CAMPUS =================
  {
    id: 'eduverse',
    name: 'EduVerse — WAEC/JAMB CBT, Videos & Flashcards',
    route: '/eduverse',
    category: 'Learn & Campus',
    setupLevel: 'No API Key Needed',
    audience: 'SS1–SS3 students, UTME candidates, tutors & schools',
    summary: 'Complete Nigerian exam-prep suite covering all 25 official JAMB UTME subjects and 44 WAEC WASSCE subjects (Core, Sciences, Humanities & Arts, Business & Commercial, and 10 Trade subjects) with Study Guides, Video Lectures, Interactive Flashcards, and Timed CBT Exams.',
    steps: [
      'Choose your exam board at the top: JAMB UTME (25 Subjects) or WAEC WASSCE (44 Subjects).',
      'Click a Quick University Course Combination (Medicine, Engineering, CS, Law, Accounting, or Mass Comm) OR search/filter the left Subject Index by Core, Sciences, Arts, Business, or Trade.',
      'Start in Study Guide mode to read the exam format, key notes, formulas/laws, syllabus breakdown, inline video lectures, and past-style worked Q&A with step-by-step solutions.',
      'Switch to Video Lectures for the full-width click-to-play lecture player and curated YouTube study playlists tailored to your chosen subject.',
      'Switch to Flashcards to drill active recall with flip cards (Space to flip, ←/→ arrows to move), hints, shuffle, and automatic "Mastered" progress tracking saved on your device.',
      'Switch to Timed CBT Exam, pick Mixed / JAMB Style / WAEC Style pool and Stopwatch or 15/30/60-min countdown timer, select your subjects, flag tricky items, and click Submit & Auto-Grade for topic-by-topic accuracy and full worked explanations.',
    ],
    tips: [
      'Video players use privacy-safe click-to-load thumbnails so pages open fast on low mobile data.',
      'Master at least 80% of a subject’s flashcards before attempting a 30-minute timed CBT sprint.',
      'Every CBT submission generates a breakdown by both subject AND individual topic so you spot weak chapters fast.',
    ],
    safetyNotes: [
      'Practice questions are curriculum-aligned past-exam-style items created for learning and revision — always pair with your official JAMB brochure and WAEC syllabus.',
    ],
    keywords: ['jamb', 'waec', 'cbt', 'flashcards', 'videos', 'study', 'exam', 'utme', 'wassce'],
  },
  {
    id: 'cyberrange',
    name: 'Cyber Range Defensive Labs',
    route: '/eduverse?tab=cyberrange',
    category: 'Learn & Campus',
    setupLevel: 'No API Key Needed',
    audience: 'Security beginners, web developers & CS students',
    summary: 'Eight hands-on defensive remediation drills (XSS, CORS, SQLi, SSRF, Cookies, Secret Hygiene, IDOR, and Security Headers) showing vulnerable vs. hardened code patterns.',
    steps: [
      'Open EduVerse and select the Cyber Range tab.',
      'Filter drills by track (Web Security, API Hardening, Backend Security, Cloud & Network, Auth, or DevSecOps).',
      'Inspect the Vulnerable Pattern code block carefully to identify the root flaw.',
      'Use Show Hint if stuck, select the defensive remediation option, and click Verify Defense Fix.',
      'Study the revealed Hardened Reference Pattern code so you can apply the exact fix in real projects.',
    ],
    tips: [
      'Notice the counter on the Cyber Range tab tracking how many of the 8 labs you have verified.',
    ],
    safetyNotes: [
      'All drills are 100% defensive and educational — apply hardening techniques only on apps you own or are authorized to secure.',
    ],
    keywords: ['cyber range', 'xss', 'sqli', 'ssrf', 'cors', 'idor', 'security labs'],
  },
  {
    id: 'quizverse',
    name: 'QuizVerse Studio',
    route: '/eduverse?tab=quizverse',
    category: 'Learn & Campus',
    setupLevel: 'Sign-In Required',
    audience: 'Teachers, tutors, bootcamps & study group leaders',
    summary: 'Publish custom reusable subject question packs for classrooms, peer drills, and training centres.',
    steps: [
      'Sign in via Account and open the QuizVerse Creator tab inside EduVerse.',
      'Enter a descriptive quiz title and subject name.',
      'Write the question prompt, fill options A–D, select the correct option index, and click Publish Quiz.',
      'Published packs appear immediately in the Community Quiz Packs list.',
    ],
    tips: [
      'Write clear distractors reflecting common student misconceptions for stronger revision value.',
    ],
    safetyNotes: [
      'Do not publish confidential exam papers or copyrighted commercial banks without permission.',
    ],
    keywords: ['quizverse', 'teacher', 'quiz creator', 'custom questions'],
  },
  {
    id: 'campus',
    name: 'Campus School Operations',
    route: '/eduverse?tab=campus',
    category: 'Learn & Campus',
    setupLevel: 'Sign-In Required',
    audience: 'School administrators, teachers & training centres',
    summary: 'Private ledger to record student attendance ratios, Continuous Assessment (CA /40), Exam scores (/60), total scores (/100), and term fee status.',
    steps: [
      'Sign in via Account so records stay tied privately to your account.',
      'Enter School/Centre Name, Class (e.g. SS3 Science), Subject, and Student Full Name.',
      'Input Attendance Present/Total Days, CA Score (max 40), Exam Score (max 60), and Fee Status.',
      'Click Save Student Record to append directly to your Registered Campus Records ledger.',
    ],
    tips: [
      'Use consistent class labels (e.g. "SS2 Art") to make term review scanning fast.',
    ],
    safetyNotes: [
      'Campus records are scoped to the authenticated owner account; never share admin credentials across devices.',
    ],
    keywords: ['campus', 'school', 'attendance', 'grades', 'fees', 'ca score'],
  },
  {
    id: 'education',
    name: 'Education Tracks & Verifiable Certificates',
    route: '/education',
    category: 'Learn & Campus',
    setupLevel: 'No API Key Needed',
    audience: 'Learners, SMEs, developers & job seekers',
    summary: 'Five structured certification tracks with expandable syllabi, embedded video playlists, flashcard decks, server-graded exams, and publicly verifiable certificate codes at /verify.',
    steps: [
      'Browse tracks on /education (Digital Defence & Anti-Fraud, Full-Stack TypeScript/REST, Nigerian SME Ops, JAMB/WAEC Readiness, and Web AppSec Bootcamp).',
      'Click Videos or Flashcards directly on any track card to learn before testing.',
      'Read the expandable Study Syllabus module takeaways right inside the card.',
      'Click Enroll Free & Open Exam (or Unlock Course & Exam for paid tracks) and submit your answers for server-side grading.',
      'Read the per-question explanations after submission. Passing issues a unique CERT-TN-XXXXXXXX code verifiable at /verify.',
    ],
    tips: [
      'Share your /verify/CERT-TN-... link on LinkedIn, CVs, and freelance proposals as proof of verified competency.',
    ],
    safetyNotes: [
      'Certificates are awarded strictly by server-side grading—there are no manual overrides.',
    ],
    keywords: ['education', 'certificates', 'verify', 'courses', 'bootcamp'],
  },
  {
    id: 'academy',
    name: 'Cyber Academy',
    route: '/academy',
    category: 'Learn & Campus',
    setupLevel: 'No API Key Needed',
    audience: 'Beginners to intermediate cybersecurity learners',
    summary: 'Interactive cybersecurity academy featuring 17 live learning modules, Phishing Lab, Threat Feed, XP progression, and tutoring workflows.',
    steps: [
      'Open Cyber Academy from the sidebar or /academy.',
      'Choose a guided module track and work through interactive lessons and quizzes.',
      'Practice spotting realistic phishing emails/URLs inside the Phishing Lab.',
      'Return to /education to sit the free Digital Defence Foundations certificate exam once comfortable.',
    ],
    tips: [
      'Pair Academy modules with the 8 code-level Cyber Range drills inside EduVerse for both conceptual and coding mastery.',
    ],
    safetyNotes: [
      'All training scenarios run safely inside the platform for defensive education only.',
    ],
    keywords: ['academy', 'cyber', 'phishing lab', 'xp', 'modules'],
  },
  {
    id: 'skillincome',
    name: 'Skill-to-Income Pathway Planner',
    route: '/eduverse?tab=skillincome',
    category: 'Learn & Campus',
    setupLevel: 'Optional Gemini Key',
    audience: 'Students, career switchers & freelancers',
    summary: 'Turns your current background, weekly study hours, and goal track into a practical 4-week milestone plan linking Academy, TechLabs, Arena, and Freelance Exchange.',
    steps: [
      'Open the Skill-to-Income tab inside EduVerse.',
      'Enter your current experience level, realistic weekly hours (e.g. 12), and target career outcome.',
      'Click Build 4-Week Milestone Plan to generate an actionable week-by-week roadmap.',
    ],
    tips: [
      'Set honest weekly hours so milestones stay achievable rather than overwhelming.',
    ],
    safetyNotes: [
      'AI-powered drafting requires a server-side `GEMINI_API_KEY`; all other EduVerse tools work 100% keyless.',
    ],
    keywords: ['skill to income', 'roadmap', 'career', 'ai'],
  },

  // ================= SECURITY & DEFENSE =================
  {
    id: 'scanner',
    name: 'Vulnerability Scanner',
    route: '/scanner',
    category: 'Security & Defense',
    setupLevel: 'No API Key Needed',
    audience: 'Website owners, developers & authorized security reviewers',
    summary: 'Automated passive web security auditor checking TLS/HTTPS, HTTP security headers, cookies, CORS, exposed metadata, and plain-language remediation advice.',
    steps: [
      'Navigate to Vulnerability Scanner (/scanner) from the Security & Defense sidebar.',
      'Enter a public HTTPS domain or URL that you own or have written authorization to inspect.',
      'Run the scan and review severity-ranked findings (Critical, High, Medium, Low, Info).',
      'Apply each recommended header, cookie, or TLS hardening fix on your server, then re-scan to confirm.',
    ],
    tips: [
      'Re-run after every major deployment to verify security headers did not regress.',
    ],
    safetyNotes: [
      'Only scan public websites you own or hold explicit written permission to test. Internal/loopback/private IPs are blocked automatically.',
    ],
    keywords: ['scanner', 'vulnerability', 'headers', 'tls', 'audit', 'passive'],
  },
  {
    id: 'cyberverse',
    name: 'CyberVerse OSINT & Authorised Assessment',
    route: '/cyberverse',
    category: 'Security & Defense',
    setupLevel: 'No API Key Needed',
    audience: 'Security analysts, SOC learners & authorized pentesters',
    summary: 'Investigation workspace with keyless reconnaissance (crt.sh certificate logs, DNS, Wayback, HackerTarget), entity relationship graph, provider integration manager, and scope-locked assessment workflows.',
    steps: [
      'Open CyberVerse (/cyberverse) and inspect the Provider Manager tab to see which sources are active keyless vs. requiring optional keys.',
      'Create a new Investigation defining your authorized target domain and scope notes.',
      'Run passive OSINT modules (Subdomains, DNS, Certificates, Tech Stack, Headers) and inspect the Asset Inventory and Relationship Graph.',
      'Export findings and evidence summaries cleanly for documentation or remediation handoff.',
    ],
    tips: [
      'Note that Bing Search API (retired Aug 2025) and Google CSE JSON API (sunset Jan 2027) are replaced by keyless crt.sh, HackerTarget, and Wayback CDX discovery.',
      'Keyless passive modules work out-of-the-box with zero API secrets required.',
    ],
    safetyNotes: [
      'Active checks require confirmed authorization, explicit scope, and allowlisted targets. Destructive testing is strictly disallowed.',
    ],
    keywords: ['cyberverse', 'osint', 'spiderfoot', 'crt.sh', 'dns', 'recon', 'pentest'],
  },
  {
    id: 'scamshield',
    name: 'ScamShield Fraud Defence',
    route: '/scamshield',
    category: 'Security & Defense',
    setupLevel: 'No API Key Needed',
    audience: 'Shop owners, SMEs, students & everyday users',
    summary: 'Analyze suspicious SMS bank credit alerts, WhatsApp impersonation messages, job scams, and phishing URLs for red-flag indicators.',
    steps: [
      'Open ScamShield (/scamshield).',
      'Paste the suspicious SMS text, WhatsApp message, or website URL.',
      'Run analysis to inspect flagged indicators (urgency pressure, look-alike domains, OTP requests, unofficial payment handles).',
      'Follow the recommended next step before transferring money or releasing goods.',
    ],
    tips: [
      'Pair ScamShield with your bank’s official app balance check—never rely solely on SMS alerts.',
    ],
    safetyNotes: [
      'Avoid pasting live passwords, BVN, ATM PINs, or full card numbers into any message analyzer.',
    ],
    keywords: ['scamshield', 'fraud', 'fake alert', 'phishing', 'whatsapp'],
  },
  {
    id: 'guardian',
    name: 'Website Guardian, SOS & TrustCheck',
    route: '/guardian',
    category: 'Security & Defense',
    setupLevel: 'No API Key Needed',
    audience: 'Site operators, founders, SMEs & incident responders',
    summary: 'Three-in-one suite: uptime latency & TLS SSL expiry watcher (Guardian), emergency containment playbook (TECHNOVA SOS), and DNS/TLS infrastructure vs. vendor report verifier (TrustCheck).',
    steps: [
      'Guardian tab: enter a public website URL to measure live response latency, HTTP status, and TLS certificate expiry days.',
      'SOS tab: follow the step-by-step containment timeline if an account, SIM, phone, or website is compromised.',
      'TrustCheck tab: inspect domain DNS/TLS facts before engaging an unfamiliar vendor or portal.',
    ],
    tips: [
      'Renew TLS certificates well before expiry warnings drop under 14 days.',
    ],
    safetyNotes: [
      'In financial fraud emergencies, immediately contact your bank’s official fraud desk directly to freeze compromised channels.',
    ],
    keywords: ['guardian', 'uptime', 'ssl', 'sos', 'trustcheck'],
  },

  // ================= BUILD & DEVELOPER =================
  {
    id: 'studio',
    name: 'Build-to-Launch, TechLabs & Arena',
    route: '/studio',
    category: 'Build & Developer',
    setupLevel: 'No API Key Needed',
    audience: 'Builders, frontend devs, hackathon teams & students',
    summary: 'Product scoping workspace (Build-to-Launch), isolated HTML/CSS/JS browser sandbox (TechLabs), timed coding/security challenges (Arena), and collaborative Community Projects.',
    steps: [
      'Build-to-Launch: define problem statement, target users, MVP scope, and milestone roadmap.',
      'TechLabs tab: write HTML, CSS, and JavaScript safely inside the isolated preview iframe and export your prototype.',
      'Arena tab: take timed engineering/security quizzes to sharpen speed and accuracy.',
      'Community tab: browse or post open collaborative project briefs.',
    ],
    tips: [
      'Test UI layouts and interactive JS widgets in TechLabs before integrating into production repos.',
    ],
    safetyNotes: [
      'Never embed live secret tokens inside TechLabs HTML/JS snippets.',
    ],
    keywords: ['studio', 'techlabs', 'sandbox', 'arena', 'html', 'css', 'mvp'],
  },
  {
    id: 'devforge',
    name: 'API Hub, Digital Vault & Web3 Forge',
    route: '/dev-forge',
    category: 'Build & Developer',
    setupLevel: 'No API Key Needed',
    audience: 'Developers, founders & learners',
    summary: 'Manage SHA-256 hashed API keys & inspect REST endpoints (API Hub), store browser-encrypted AES-256-GCM records (Digital Vault), and practice EVM gas/wallet safety (Web3 Forge).',
    steps: [
      'API Hub: inspect documented endpoint schemas and generate scoped developer keys.',
      'Digital Vault: encrypt sensitive CAC certificates, recovery notes, or references locally inside your browser using AES-256-GCM before saving.',
      'Web3 Forge: simulate gas calculations and wallet-approval safety checks without risking real funds.',
    ],
    tips: [
      'Remember your Digital Vault passphrase carefully—zero-knowledge client encryption cannot be recovered if lost.',
    ],
    safetyNotes: [
      'Web3 Forge is an educational sandbox; never paste live mainnet seed phrases or private keys into any web app.',
    ],
    keywords: ['api hub', 'digital vault', 'encryption', 'aes', 'web3', 'gas'],
  },

  // ================= WORK & COMMERCE =================
  {
    id: 'work',
    name: 'Freelance Exchange, MicroWorks & Resource Library',
    route: '/work',
    category: 'Work & Commerce',
    setupLevel: 'Sign-In Required',
    audience: 'Freelancers, agencies, QA testers & clients',
    summary: 'Post or bid on milestone-scoped client briefs (Freelance), complete QA micro-tasks (MicroWorks), and grab contract/launch templates (Resource Library).',
    steps: [
      'Freelance tab: outline clear deliverables and milestone budgets when posting or submitting proposals.',
      'MicroWorks tab: claim available QA/formatting tasks and submit verifiable proof URLs or notes.',
      'Resource Library tab: browse reusable contracts, invoice checklists, and SME starter toolkits.',
    ],
    tips: [
      'Link verified /verify certificate codes and Portfolio proofs when bidding to stand out.',
    ],
    safetyNotes: [
      'Always define acceptance criteria per milestone before starting delivery.',
    ],
    keywords: ['freelance', 'microworks', 'jobs', 'milestones', 'resources'],
  },
  {
    id: 'launchpad',
    name: 'Business Launchpad & Portfolio',
    route: '/launchpad',
    category: 'Work & Commerce',
    setupLevel: 'No API Key Needed',
    audience: 'Nigerian SMEs, artisans, consultants & freelancers',
    summary: 'Create professional Naira (₦) invoices, run pricing/margin & tax calculators, and pair with Proof-of-Work Portfolio (/portfolio).',
    steps: [
      'Open Business Launchpad (/launchpad).',
      'Fill client details, itemized NGN line items, and optional VAT/discount percentages.',
      'Generate printable invoices or clean WhatsApp-ready payment summaries.',
      'Check gross margin vs. markup before setting final product prices.',
    ],
    tips: [
      'Keep numbered invoice PDFs backed up inside Digital Vault for clean bookkeeping.',
    ],
    safetyNotes: [
      'Always confirm settled payments inside your official bank app before fulfilling orders.',
    ],
    keywords: ['launchpad', 'invoice', 'naira', 'business', 'portfolio'],
  },
  {
    id: 'marketplace',
    name: 'Marketplace, Billing & Affiliates',
    route: '/marketplace',
    category: 'Work & Commerce',
    setupLevel: 'Sign-In Required',
    audience: 'Creators, learners, buyers & partners',
    summary: 'Browse or list digital templates/courses on Marketplace, manage subscriptions & NGN wallet transfers in Billing (/billing), and track 20% referrals in Affiliates (/affiliates).',
    steps: [
      'Browse published digital packs on /marketplace or submit your own listing after signing in.',
      'Use /billing to review plan tiers, AI credit balances, and submit transfer verification references.',
      'Copy your personal referral link in /affiliates to track conversions and payouts.',
    ],
    tips: [
      'Core learning tools (EduVerse, Flashcards, Cyber Range, Scanner, Academy) require zero paid upgrades.',
    ],
    safetyNotes: [
      'Verify payment instructions strictly inside the official TECHNOVA Billing modal.',
    ],
    keywords: ['marketplace', 'billing', 'wallet', 'affiliates', 'credits'],
  },

  // ================= AI, CIVIC & SIGNALS =================
  {
    id: 'creator-studio',
    name: 'Nexora AI, Doc Studio, LocalVoice & DeviceCare',
    route: '/creator-studio',
    category: 'AI, Civic & Signals',
    setupLevel: 'Optional Gemini Key',
    audience: 'Creators, students, SMEs & everyday mobile users',
    summary: 'Content scripting (Nexora), CVs/proposals/minutes (Doc Studio), Nigerian multilingual assistant (LocalVoice: EN/Pidgin/Ibibio/Yoruba/Igbo/Hausa), and browser storage/network diagnostics (DeviceCare).',
    steps: [
      'Select your desired tab inside /creator-studio.',
      'Use DeviceCare anytime (no API key needed) to inspect storage quota, connection type, and troubleshooting checklists.',
      'When `GEMINI_API_KEY` is configured on the server, generate scripts, proposals, and multilingual voice/text drafts instantly.',
    ],
    tips: [
      'Keep drafts concise and copy final documents into Digital Vault or PDF exports.',
    ],
    safetyNotes: [
      'Review AI-generated contracts, legal letters, or proposals carefully before signing or sending.',
    ],
    keywords: ['nexora', 'docs', 'localvoice', 'devicecare', 'pidgin', 'ibibio'],
  },
  {
    id: 'pulse',
    name: 'Pulse, PriceWatch, NetPulse, PowerPulse & CivicTech',
    route: '/pulse',
    category: 'AI, Civic & Signals',
    setupLevel: 'No API Key Needed',
    audience: 'Tech buyers, remote workers, SMEs & Nigerian citizens',
    summary: 'Tech advisories & NGN hardware benchmarks (Pulse/PriceWatch), HTTP latency ping & solar/inverter runtime calculator (NetPulse/PowerPulse), and official `.gov.ng` guides (NIMC, CAC, FIRS, FCCPC).',
    steps: [
      'Pulse tab: scan current advisories and NGN price benchmarks.',
      'Net & Power tab: test live HTTP latency and calculate inverter battery backup runtime from watt load + Ah rating.',
      'CivicTech tab: jump directly to verified official portals (pre.cac.gov.ng, nimc.gov.ng, firs.gov.ng, fccpc.gov.ng) with anti-scam checklists.',
    ],
    tips: [
      'Use PowerPulse battery runtime estimates alongside the Solar PV WAEC trade module in EduVerse.',
    ],
    safetyNotes: [
      'Always complete NIMC, CAC, and FIRS payments directly on official `.gov.ng` portals—never through WhatsApp middlemen.',
    ],
    keywords: ['pulse', 'pricewatch', 'netpulse', 'powerpulse', 'civictech', 'cac', 'nimc', 'firs'],
  },
  {
    id: 'fixit',
    name: 'FixIt Tech Support',
    route: '/fixit',
    category: 'AI, Civic & Signals',
    setupLevel: 'No API Key Needed',
    audience: 'Students, technicians & office teams',
    summary: 'Step-by-step diagnostic checklists for Android, Windows, Wi-Fi, battery drain, slow laptops, and basic code errors.',
    steps: [
      'Open FixIt (/fixit) and pick your device or issue category.',
      'Work through non-destructive checks first (restart, cable/charger swap, cache, network reset) before invasive repairs.',
    ],
    tips: [
      'Back up important files before OS resets or firmware flashes.',
    ],
    safetyNotes: [
      'Never puncture swollen lithium-ion batteries; replace immediately via a safe service technician.',
    ],
    keywords: ['fixit', 'repair', 'windows', 'android', 'wifi', 'troubleshoot'],
  },

  // ================= ACCOUNT & SYSTEM =================
  {
    id: 'account-settings',
    name: 'Account, Settings, Organizations & Self-Hosting',
    route: '/settings',
    category: 'Account & System',
    setupLevel: 'No API Key Needed',
    audience: 'All users, teams & self-hosters',
    summary: 'Switch obsidian dark/platinum light theme, enable low-data mode, manage organizations (/organizations), and understand zero-key self-hosting via Docker / Node 22+.',
    steps: [
      'Press ⌘K (or Ctrl+K) anywhere in TECHNOVA to jump instantly to any tool or guide.',
      'Open /settings to toggle theme, low-data preferences, and export local workspace preferences.',
      'For external hosting: deploy with the bundled Dockerfile (Node 22+), mount `/app/data` as a persistent volume for SQLite, and optionally add `GEMINI_API_KEY`, `SESSION_SECRET`, and `ADMIN_PASSCODE`.',
    ],
    tips: [
      'Every core learning tool, scanner check, and EduVerse bank operates offline-friendly after first load without requiring external API keys.',
    ],
    safetyNotes: [
      'Always set a strong `SESSION_SECRET` and `ADMIN_PASSCODE` environment variable in production deployments.',
    ],
    keywords: ['settings', 'account', 'theme', 'docker', 'hosting', 'shortcut', 'command palette'],
  },
];
