import express from 'express';
import crypto from 'crypto';
import * as dns from 'dns';
import * as net from 'net';
import * as tls from 'tls';
import { ThinkingLevel } from '@google/genai';
import { db, nowIso, getSetting, writeAuditLog } from './commerceDb';
import { getGeminiClient } from './geminiClient';
import { deductAiCreditsIdempotent } from './commerceRoutes';
import { optionalAuth, requireAuth, type AuthedRequest } from './authService';

// ================= DATABASE SCHEMA =================
db.exec(`
  CREATE TABLE IF NOT EXISTS eco_build_projects (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    problem_statement TEXT NOT NULL,
    target_users TEXT NOT NULL,
    mvp_scope TEXT NOT NULL,
    roadmap_json TEXT NOT NULL,
    api_contract TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'scoping',
    techlabs_snippet_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_techlabs_snippets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    template_type TEXT NOT NULL DEFAULT 'html_css_js',
    html_code TEXT NOT NULL,
    css_code TEXT NOT NULL,
    js_code TEXT NOT NULL,
    is_public INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_arena_submissions (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    author_name TEXT NOT NULL,
    challenge_id TEXT NOT NULL,
    challenge_title TEXT NOT NULL,
    track TEXT NOT NULL,
    score INTEGER NOT NULL,
    max_score INTEGER NOT NULL,
    duration_sec INTEGER NOT NULL,
    answer_summary TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_community_projects (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    author_name TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    needed_roles TEXT NOT NULL,
    state_location TEXT NOT NULL,
    bounty_ngn INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'recruiting',
    tasks_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_freelance_jobs (
    id TEXT PRIMARY KEY,
    client_user_id TEXT NOT NULL,
    client_name TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    scope TEXT NOT NULL,
    budget_ngn INTEGER NOT NULL,
    milestone_plan TEXT NOT NULL,
    payment_partner TEXT NOT NULL DEFAULT 'Paystack Escrow Partner',
    escrow_status TEXT NOT NULL DEFAULT 'open', -- open | awarded | milestone_funded_via_partner | delivered | completed | disputed
    awarded_proposal_id TEXT,
    delivery_note TEXT,
    delivery_url TEXT,
    dispute_reason TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_freelance_proposals (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL,
    freelancer_user_id TEXT NOT NULL,
    freelancer_name TEXT NOT NULL,
    bid_ngn INTEGER NOT NULL,
    timeline_days INTEGER NOT NULL,
    pitch TEXT NOT NULL,
    sample_url TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'submitted', -- submitted | accepted | declined
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_microworks_tasks (
    id TEXT PRIMARY KEY,
    poster_user_id TEXT NOT NULL,
    poster_name TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    reward_ngn INTEGER NOT NULL,
    instructions TEXT NOT NULL,
    spots_total INTEGER NOT NULL DEFAULT 10,
    spots_filled INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_microworks_submissions (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    worker_user_id TEXT NOT NULL,
    worker_name TEXT NOT NULL,
    proof_text TEXT NOT NULL,
    proof_url TEXT DEFAULT '',
    qa_status TEXT NOT NULL DEFAULT 'pending_qa', -- pending_qa | approved | revision_requested | disputed
    reviewer_note TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_quizverse_quizzes (
    id TEXT PRIMARY KEY,
    creator_user_id TEXT NOT NULL,
    creator_name TEXT NOT NULL,
    title TEXT NOT NULL,
    exam_board TEXT NOT NULL, -- Custom | WAEC | JAMB | Tech
    subject TEXT NOT NULL,
    difficulty TEXT NOT NULL DEFAULT 'Intermediate',
    duration_min INTEGER NOT NULL DEFAULT 15,
    questions_json TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_quizverse_attempts (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    participant_name TEXT NOT NULL,
    quiz_id TEXT NOT NULL,
    exam_board TEXT NOT NULL,
    subject_summary TEXT NOT NULL,
    score INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    percentage INTEGER NOT NULL,
    breakdown_json TEXT NOT NULL,
    duration_sec INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_campus_records (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    school_name TEXT NOT NULL,
    class_name TEXT NOT NULL,
    student_name TEXT NOT NULL,
    admission_no TEXT NOT NULL,
    subject TEXT NOT NULL,
    attendance_present INTEGER NOT NULL DEFAULT 0,
    attendance_total INTEGER NOT NULL DEFAULT 0,
    ca_score INTEGER NOT NULL DEFAULT 0,
    exam_score INTEGER NOT NULL DEFAULT 0,
    fee_status TEXT NOT NULL DEFAULT 'pending', -- paid | partial | pending
    parent_note TEXT DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_guardian_monitors (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    label TEXT NOT NULL,
    target_url TEXT NOT NULL,
    check_interval_min INTEGER NOT NULL DEFAULT 15,
    last_status TEXT NOT NULL DEFAULT 'pending',
    last_http_code INTEGER,
    last_latency_ms INTEGER,
    tls_days_left INTEGER,
    tls_issuer TEXT,
    last_checked_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_guardian_checks (
    id TEXT PRIMARY KEY,
    monitor_id TEXT NOT NULL,
    ok INTEGER NOT NULL,
    http_status INTEGER,
    latency_ms INTEGER,
    tls_days_left INTEGER,
    content_hash TEXT,
    error_message TEXT,
    checked_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_sos_incidents (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    incident_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    affected_asset TEXT NOT NULL,
    timeline_json TEXT NOT NULL,
    containment_steps_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active_containment',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_community_signals (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    author_name TEXT NOT NULL,
    signal_type TEXT NOT NULL, -- pricewatch | netpulse | powerpulse | news_advisory | trustcheck_report
    state_location TEXT NOT NULL,
    lga_area TEXT DEFAULT '',
    subject TEXT NOT NULL,
    value_text TEXT NOT NULL,
    price_ngn INTEGER,
    source_note TEXT NOT NULL,
    status_tag TEXT NOT NULL DEFAULT 'crowdsourced',
    confidence_note TEXT NOT NULL DEFAULT 'Community-reported; verify before transacting',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_directory_listings (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    business_name TEXT NOT NULL,
    category TEXT NOT NULL,
    state_location TEXT NOT NULL,
    city TEXT NOT NULL,
    skills TEXT NOT NULL,
    phone_masked TEXT NOT NULL,
    website TEXT DEFAULT '',
    verification_status TEXT NOT NULL DEFAULT 'Self-Listed (Unverified)',
    verification_note TEXT NOT NULL DEFAULT 'Submitted by listing owner; confirm portfolio before payment',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_innovation_challenges (
    id TEXT PRIMARY KEY,
    org_user_id TEXT NOT NULL,
    org_name TEXT NOT NULL,
    title TEXT NOT NULL,
    sector TEXT NOT NULL,
    prize_ngn INTEGER NOT NULL,
    deadline TEXT NOT NULL,
    brief TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_innovation_submissions (
    id TEXT PRIMARY KEY,
    challenge_id TEXT NOT NULL,
    team_user_id TEXT NOT NULL,
    team_name TEXT NOT NULL,
    solution_title TEXT NOT NULL,
    summary TEXT NOT NULL,
    demo_url TEXT DEFAULT '',
    judge_feedback TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'submitted',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_api_keys (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    label TEXT NOT NULL,
    key_prefix TEXT NOT NULL,
    key_hash TEXT NOT NULL,
    scopes TEXT NOT NULL DEFAULT 'read:pulse,read:opportunities,check:trust',
    rate_limit_per_min INTEGER NOT NULL DEFAULT 60,
    request_count INTEGER NOT NULL DEFAULT 0,
    last_used_at TEXT,
    revoked INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_vault_items (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    recovery_hint TEXT DEFAULT '',
    cipher_payload TEXT NOT NULL,
    iv_b64 TEXT NOT NULL,
    salt_b64 TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_web3_sandbox_wallets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    alias TEXT NOT NULL,
    mock_address TEXT NOT NULL,
    mock_eth_balance REAL NOT NULL DEFAULT 2.5,
    mock_nova_balance INTEGER NOT NULL DEFAULT 1000,
    completed_drills_json TEXT NOT NULL DEFAULT '[]',
    tx_history_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );
`);

// ================= DETERMINISTIC STARTER SEEDS (FACTUAL & SAFE) =================
function seedEcosystemStarterData() {
  const t = nowIso();

  db.prepare(
    `INSERT OR IGNORE INTO eco_techlabs_snippets (id, user_id, title, template_type, html_code, css_code, js_code, is_public, created_at, updated_at)
     VALUES (?, 'system', ?, 'html_css_js', ?, ?, ?, 1, ?, ?)`
  ).run(
    'starter-ngn-invoice-card',
    'Naira POS & Transfer Receipt Formatter',
    `<main class="card">\n  <span class="tag">TECHNOVA TechLabs</span>\n  <h1>Naira Payment Summary</h1>\n  <p id="summary">Enter an amount to calculate transfer fee and net settlement.</p>\n  <input id="amt" type="number" value="25000" min="100" />\n  <button id="calc">Calculate Net (₦)</button>\n</main>`,
    `body { font-family: system-ui, sans-serif; background: #f7f7f5; color: #111315; margin: 0; padding: 24px; }\n.card { max-width: 420px; background: #fff; border: 1px solid #e4e4e0; border-radius: 14px; padding: 20px; }\n.tag { font-size: 11px; font-weight: 700; color: #047857; text-transform: uppercase; letter-spacing: 0.08em; }\nh1 { font-size: 18px; margin: 8px 0; }\ninput { width: 100%; padding: 10px; border: 1px solid #d4d4d0; border-radius: 8px; margin: 8px 0; box-sizing: border-box; }\nbutton { background: #047857; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; font-weight: 600; cursor: pointer; }`,
    `document.getElementById('calc').addEventListener('click', function () {\n  const gross = Number(document.getElementById('amt').value || 0);\n  const fee = Math.min(2000, Math.round(gross * 0.015));\n  const net = Math.max(0, gross - fee);\n  document.getElementById('summary').textContent = 'Gross: ₦' + gross.toLocaleString() + ' | Est. Fee: ₦' + fee.toLocaleString() + ' | Net: ₦' + net.toLocaleString();\n});`,
    t,
    t
  );

  db.prepare(
    `INSERT OR IGNORE INTO eco_community_projects (id, user_id, author_name, title, summary, needed_roles, state_location, bounty_ngn, status, tasks_json, created_at, updated_at)
     VALUES (?, 'system', 'Uyo Civic Digital Group', ?, ?, ?, 'Akwa Ibom', 120000, 'recruiting', ?, ?, ?)`
  ).run(
    'comm-uyo-market-directory',
    'Local LGA Artisans & Electronics Repair Index',
    'Open civic web app indexing verified laptop, solar inverter, and phone technicians across Uyo, Ikeja, and Abuja with transparent service checklists.',
    'Frontend React, Node/SQLite API, QA Tester',
    JSON.stringify([
      { id: 't1', title: 'Design mobile repair checklist form', assignee: 'Open role', done: true },
      { id: 't2', title: 'Add state & LGA filter API', assignee: 'Open role', done: false },
      { id: 't3', title: 'Run accessibility & low-data speed test', assignee: 'Open role', done: false },
    ]),
    t,
    t
  );

  db.prepare(
    `INSERT OR IGNORE INTO eco_directory_listings (id, user_id, business_name, category, state_location, city, skills, phone_masked, website, verification_status, verification_note, created_at)
     VALUES (?, 'system', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'dir-technova-sec',
    'HEARTCODE / TECHNOVA Security Desk',
    'Cybersecurity & Audits',
    'Akwa Ibom',
    'Uyo',
    'Authorized Web Audits, Scam Defense, SME Cyber Hygiene',
    '+234 800-TECHNOVA',
    'https://technova.ng',
    'Platform Verified Module',
    'Built-in TECHNOVA advisory desk for authorized defensive reviews.',
    t
  );

  db.prepare(
    `INSERT OR IGNORE INTO eco_innovation_challenges (id, org_user_id, org_name, title, sector, prize_ngn, deadline, brief, status, created_at)
     VALUES (?, 'system', 'NaijaEdTech Coalition', ?, 'Education & Offline Learning', 500000, '2026-12-30', ?, 'open', ?)`
  ).run(
    'innov-offline-cbt',
    'Low-Bandwidth WAEC & JAMB Practice Engine for Rural Schools',
    'Build an offline-capable practice workflow under 150 KB initial load that lets SS3 students download past-question packs cleanly on slow 3G connections.',
    t
  );

  const seedSignals = [
    {
      id: 'sig-pulse-nitda',
      signal_type: 'news_advisory',
      state_location: 'FCT Abuja',
      lga_area: 'Central Business District',
      subject: 'CBN / Bank BVN & PIN Protection Reminder',
      value_text: 'Legitimate Nigerian banks never ask you to read out your ATM PIN, USSD transfer code, OTP, or BVN via WhatsApp or phone calls to reverse an alert.',
      price_ngn: null,
      source_note: 'Public consumer banking safety advisory · Verify via official bank branches',
      status_tag: 'official_reference',
      confidence_note: 'Verified consumer protection guidance',
    },
    {
      id: 'sig-price-ssd',
      signal_type: 'pricewatch',
      state_location: 'Lagos',
      lga_area: 'Ikeja Computer Village',
      subject: '512GB NVMe M.2 SSD (Gen3/Gen4 Laptop Upgrade)',
      value_text: 'Typical Nigerian retail range across Ikeja hardware vendors (verify warranty seal & serial before payment).',
      price_ngn: 58000,
      source_note: 'Market benchmark survey · Nov 2026',
      status_tag: 'market_benchmark',
      confidence_note: 'Reference market quote — confirm live vendor stock & receipt',
    },
    {
      id: 'sig-net-lagos',
      signal_type: 'netpulse',
      state_location: 'Lagos',
      lga_area: 'Yaba Tech Corridor',
      subject: '4G / Fiber Daytime Latency Benchmark',
      value_text: '48 ms avg latency · 18 Mbps down · Stable HTTP/TLS sessions reported',
      price_ngn: null,
      source_note: 'Community telemetry entry · Nov 2026',
      status_tag: 'crowdsourced',
      confidence_note: 'Crowdsourced ISP measurement — varies by tower load',
    },
    {
      id: 'sig-power-uyo',
      signal_type: 'powerpulse',
      state_location: 'Akwa Ibom',
      lga_area: 'Ewet Housing / Uyo',
      subject: 'Band A Evening Feeder Report',
      value_text: 'Restored at 18:10 WAT after afternoon maintenance window; 14h cumulative supply logged.',
      price_ngn: null,
      source_note: 'Community feeder log (not an official DisCo release)',
      status_tag: 'crowdsourced',
      confidence_note: 'Community-submitted report — confirm official DisCo notice',
    },
  ];

  for (const s of seedSignals) {
    db.prepare(
      `INSERT OR IGNORE INTO eco_community_signals (id, user_id, author_name, signal_type, state_location, lga_area, subject, value_text, price_ngn, source_note, status_tag, confidence_note, created_at)
       VALUES (?, 'system', 'TECHNOVA Editorial Desk', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      s.id,
      s.signal_type,
      s.state_location,
      s.lga_area,
      s.subject,
      s.value_text,
      s.price_ngn,
      s.source_note,
      s.status_tag,
      s.confidence_note,
      t
    );
  }
}

seedEcosystemStarterData();

// ================= SSRF GUARD & LIVE TLS/HTTP CHECKER (INDEPENDENT OF PROTECTED SCANNER) =================
function isPublicIpAddress(address: string): boolean {
  const normalized = address.toLowerCase().split('%')[0];
  const family = net.isIP(normalized);
  if (family === 4) {
    const octets = normalized.split('.').map(Number);
    const [a, b, c] = octets;
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 255 && b === 255 && c === 255)
    );
  }
  if (family === 6) {
    if (
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      /^fe[89ab]/.test(normalized) ||
      normalized.startsWith('ff') ||
      normalized.startsWith('2001:db8:')
    ) {
      return false;
    }
    const mapped = normalized.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    if (mapped) return isPublicIpAddress(mapped[1]);
    return true;
  }
  return false;
}

async function assertSafePublicUrl(rawUrl: string): Promise<{ url: URL; hostname: string; addresses: string[] }> {
  let candidate = rawUrl.trim();
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS public URLs are permitted.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Private, loopback, or internal hostnames are blocked for security.');
  }

  const literal = net.isIP(hostname);
  const resolved = literal
    ? [{ address: hostname }]
    : await dns.promises.lookup(hostname, { all: true, verbatim: true });

  if (!resolved.length || resolved.some((r) => !isPublicIpAddress(r.address))) {
    throw new Error('Resolved IP address belongs to a private, loopback, or restricted network range.');
  }
  return { url: parsed, hostname, addresses: resolved.map((r) => r.address) };
}

function inspectTlsCertificate(hostname: string, port = 443): Promise<{ daysLeft: number | null; issuer: string | null; validTo: string | null }> {
  return new Promise((resolve) => {
    const socket = tls.connect(
      { host: hostname, port, servername: hostname, rejectUnauthorized: false, timeout: 5500 },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert || !cert.valid_to) {
            return resolve({ daysLeft: null, issuer: null, validTo: null });
          }
          const expMs = Date.parse(cert.valid_to);
          const daysLeft = Number.isNaN(expMs) ? null : Math.floor((expMs - Date.now()) / (1000 * 60 * 60 * 24));
          const rawIssuer = cert.issuer?.O || cert.issuer?.CN;
          const issuer = Array.isArray(rawIssuer) ? rawIssuer.join(', ') : rawIssuer || null;
          resolve({ daysLeft, issuer, validTo: cert.valid_to });
        } catch {
          socket.destroy();
          resolve({ daysLeft: null, issuer: null, validTo: null });
        }
      }
    );
    socket.on('timeout', () => {
      socket.destroy();
      resolve({ daysLeft: null, issuer: null, validTo: null });
    });
    socket.on('error', () => {
      socket.destroy();
      resolve({ daysLeft: null, issuer: null, validTo: null });
    });
  });
}

async function runGuardianProbe(rawUrl: string) {
  const { url, hostname, addresses } = await assertSafePublicUrl(rawUrl);
  const started = Date.now();
  let httpStatus: number | null = null;
  let latencyMs: number | null = null;
  let contentHash: string | null = null;
  let errorMessage: string | null = null;
  let ok = false;

  try {
    const resp = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
      headers: { 'User-Agent': 'TECHNOVA-Website-Guardian/1.0' },
    });
    latencyMs = Date.now() - started;
    httpStatus = resp.status;
    const text = await resp.text();
    contentHash = crypto.createHash('sha256').update(text.slice(0, 65536)).digest('hex').slice(0, 16);
    ok = resp.status >= 200 && resp.status < 400;
  } catch (err) {
    latencyMs = Date.now() - started;
    errorMessage = err instanceof Error ? err.message : 'Connection failed';
  }

  const tlsInfo =
    url.protocol === 'https:'
      ? await inspectTlsCertificate(hostname, Number(url.port) || 443)
      : { daysLeft: null, issuer: null, validTo: null };

  return {
    normalizedUrl: url.toString(),
    hostname,
    resolvedIp: addresses[0] || '',
    ok,
    httpStatus,
    latencyMs,
    contentHash,
    tlsDaysLeft: tlsInfo.daysLeft,
    tlsIssuer: tlsInfo.issuer,
    tlsValidTo: tlsInfo.validTo,
    errorMessage,
    checkedAt: nowIso(),
  };
}

// ================= DETERMINISTIC ARENA CHALLENGES =================
export interface ArenaChallengeDef {
  id: string;
  title: string;
  track: 'Beginner' | 'Intermediate' | 'Advanced';
  category: string;
  durationSec: number;
  points: number;
  prompt: string;
  questionType: 'choice' | 'text';
  options?: string[];
  hint: string;
}

const ARENA_CHALLENGES: Array<ArenaChallengeDef & { correctAnswer: string; explanation: string }> = [
  {
    id: 'arena-xss-encode',
    title: 'Prevent Reflected XSS in Template Rendering',
    track: 'Beginner',
    category: 'Cybersecurity',
    durationSec: 180,
    points: 100,
    prompt:
      'A Nigerian fintech checkout page takes `?name=` from the URL query and sets `el.innerHTML = "Hello " + name`. Which browser DOM property safely renders plain text without executing injected `<script>` tags?',
    questionType: 'choice',
    options: ['element.innerHTML', 'element.textContent', 'document.write()', 'eval(name)'],
    hint: 'Choose the DOM property that treats HTML characters literally instead of parsing markup.',
    correctAnswer: 'element.textContent',
    explanation: '`element.textContent` inserts plain text nodes safely without invoking the HTML parser.',
  },
  {
    id: 'arena-sql-param',
    title: 'Fix SQL Injection in Invoice Lookup',
    track: 'Intermediate',
    category: 'Backend Security',
    durationSec: 240,
    points: 150,
    prompt:
      'Replace `db.prepare("SELECT * FROM invoices WHERE ref = \'" + ref + "\'")` with safe parameterized SQL using SQLite positional placeholders. Type the exact SQL string inside `db.prepare("...")`:',
    questionType: 'text',
    hint: 'Use a single `?` placeholder without surrounding quotes around `?`.',
    correctAnswer: 'SELECT * FROM invoices WHERE ref = ?',
    explanation: 'Prepared statements with `?` placeholders separate SQL structure from user-supplied data.',
  },
  {
    id: 'arena-naira-vat',
    title: 'Naira Ledger Rounding & Commission Logic',
    track: 'Beginner',
    category: 'Logic & Fintech',
    durationSec: 180,
    points: 100,
    prompt:
      'A creator sells a ₦15,000 UI kit on TECHNOVA Marketplace with a 10% platform commission and a 20% affiliate cut calculated on the commission (i.e. 20% of platform commission). How much Naira (numbers only) does the seller keep net?',
    questionType: 'text',
    hint: 'Seller pays only the 10% marketplace commission; affiliate share comes out of platform margin.',
    correctAnswer: '13500',
    explanation: '10% of ₦15,000 is ₦1,500 commission, leaving ₦13,500 net for the creator.',
  },
  {
    id: 'arena-jwt-alg',
    title: 'Zero-Trust Token Verification Rule',
    track: 'Advanced',
    category: 'Application Security',
    durationSec: 300,
    points: 200,
    prompt:
      'An attacker modifies a JWT header to `"alg": "none"` and strips the signature. Which defensive enforcement defeats this attack on the server?',
    questionType: 'choice',
    options: [
      'Decode base64 payload in browser localStorage',
      'Pin allowed signature algorithms (e.g. HS256/RS256) explicitly on verification',
      'Trust the X-User-Role HTTP header instead',
      'Increase cookie Max-Age to 365 days',
    ],
    hint: 'Never let the unverified token header dictate which verification algorithm the server runs.',
    correctAnswer: 'Pin allowed signature algorithms (e.g. HS256/RS256) explicitly on verification',
    explanation: 'Algorithm pinning ensures unsigned `"alg": "none"` tokens are immediately rejected.',
  },
];

// ================= DETERMINISTIC WAEC / JAMB / TECH CBT BANK =================
export interface CbtQuestion {
  id: string;
  board: 'WAEC' | 'JAMB' | 'Tech';
  subject: string;
  topic: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const CBT_QUESTION_BANK: CbtQuestion[] = [
  // Use of English
  {
    id: 'eng-1',
    board: 'JAMB',
    subject: 'Use of English',
    topic: 'Lexis & Structure',
    question: 'Neither the class captain nor the prefects ______ aware of the rescheduled examination hall.',
    options: ['was', 'were', 'is', 'has been'],
    correctIndex: 1,
    explanation: 'With "neither ... nor", the verb agrees with the nearer noun phrase ("the prefects" — plural), so "were" is correct.',
  },
  {
    id: 'eng-2',
    board: 'WAEC',
    subject: 'Use of English',
    topic: 'Idioms & Usage',
    question: 'Choose the interpretation closest in meaning: "Ada decided to turn over a new leaf after her first semester results."',
    options: ['Transfer to another school', 'Adopt much better habits and behaviour', 'Tear up her lecture notes', 'Study Botany instead of Law'],
    correctIndex: 1,
    explanation: '"To turn over a new leaf" means to make a fresh, improved start in behaviour or effort.',
  },
  {
    id: 'eng-3',
    board: 'JAMB',
    subject: 'Use of English',
    topic: 'Antonyms',
    question: 'Select the option NEAREST in opposite meaning to the capitalized word: "His presentation was remarkably LUCID."',
    options: ['Bright', 'Obscure', 'Concise', 'Eager'],
    correctIndex: 1,
    explanation: '"Lucid" means clear and easy to understand; its antonym here is "Obscure".',
  },
  // Mathematics
  {
    id: 'mth-1',
    board: 'WAEC',
    subject: 'Mathematics',
    topic: 'Algebra & Logarithms',
    question: 'If log₁₀(x) = 3, what is the value of x + 250?',
    options: ['280', '1030', '1250', '350'],
    correctIndex: 2,
    explanation: 'log₁₀(x) = 3 implies x = 10³ = 1000. Therefore x + 250 = 1250.',
  },
  {
    id: 'mth-2',
    board: 'JAMB',
    subject: 'Mathematics',
    topic: 'Indices',
    question: 'Solve for k if 2^(k + 1) = 32.',
    options: ['3', '4', '5', '6'],
    correctIndex: 1,
    explanation: '32 = 2⁵, so k + 1 = 5, which gives k = 4.',
  },
  {
    id: 'mth-3',
    board: 'WAEC',
    subject: 'Mathematics',
    topic: 'Probability',
    question: 'A bag holds 4 green balls and 6 blue balls. What is the probability of picking a green ball at random?',
    options: ['2/5', '3/5', '1/4', '2/3'],
    correctIndex: 0,
    explanation: 'Total balls = 10. Probability = 4/10 = 2/5.',
  },
  // Physics
  {
    id: 'phy-1',
    board: 'JAMB',
    subject: 'Physics',
    topic: 'Electricity',
    question: 'An inverter draws 5 A from a 24 V battery bank for 10 seconds. How much electrical energy is delivered?',
    options: ['120 J', '1200 J', '240 J', '48 J'],
    correctIndex: 1,
    explanation: 'Electrical energy E = I × V × t = 5 × 24 × 10 = 1200 J.',
  },
  {
    id: 'phy-2',
    board: 'WAEC',
    subject: 'Physics',
    topic: 'Waves & Optics',
    question: 'Which property of a wave remains constant when light travels from air into glass?',
    options: ['Wavelength', 'Speed', 'Frequency', 'Angle of path'],
    correctIndex: 2,
    explanation: 'Refraction changes wave speed and wavelength, while frequency depends solely on the source and stays constant.',
  },
  // Chemistry
  {
    id: 'chm-1',
    board: 'WAEC',
    subject: 'Chemistry',
    topic: 'Periodic Table',
    question: 'Elements in the same vertical group of the Periodic Table share the same number of:',
    options: ['Neutrons', 'Valence electrons', 'Electron shells', 'Nucleons'],
    correctIndex: 1,
    explanation: 'Group number corresponds to the number of outermost (valence) electrons for main-group elements.',
  },
  {
    id: 'chm-2',
    board: 'JAMB',
    subject: 'Chemistry',
    topic: 'Acids & Bases',
    question: 'What gas is evolved when dilute hydrochloric acid reacts with zinc granules?',
    options: ['Oxygen', 'Chlorine', 'Hydrogen', 'Carbon (IV) oxide'],
    correctIndex: 2,
    explanation: 'Zn + 2HCl → ZnCl₂ + H₂↑ (Hydrogen gas).',
  },
  // Economics / Civic / Computer Studies
  {
    id: 'eco-1',
    board: 'JAMB',
    subject: 'Economics',
    topic: 'Public Finance',
    question: 'A tax whose percentage rate increases as the taxpayer’s income rises is called a:',
    options: ['Regressive tax', 'Proportional tax', 'Progressive tax', 'Excise duty'],
    correctIndex: 2,
    explanation: 'Progressive taxation applies a higher marginal rate to higher income brackets.',
  },
  {
    id: 'civ-1',
    board: 'WAEC',
    subject: 'Civic Education',
    topic: 'Digital Rights & Rule of Law',
    question: 'Under the principle of the rule of law, who is subject to the constitution?',
    options: ['Only private citizens', 'Only civil servants', 'Every citizen and government official equally', 'Only elected lawmakers'],
    correctIndex: 2,
    explanation: 'Supremacy of the law and equality before the law bind both citizens and state officials.',
  },
  {
    id: 'cmp-1',
    board: 'WAEC',
    subject: 'Computer Studies',
    topic: 'Networks & Security',
    question: 'Which protocol encrypts web traffic between a browser and server using digital certificates?',
    options: ['HTTP', 'FTP', 'HTTPS (TLS)', 'Telnet'],
    correctIndex: 2,
    explanation: 'HTTPS layers HTTP over TLS to provide confidentiality and server identity verification.',
  },
];

// ================= CIVICTECH OFFICIAL PORTALS =================
const CIVICTECH_PORTALS = [
  {
    id: 'nimc-nin',
    agency: 'NIMC — National Identity Management Commission',
    service: 'National Identification Number (NIN) Enrolment & Self-Service',
    officialUrl: 'https://nimc.gov.ng/',
    feeGuidance: 'Check official NIMC website for statutory slip/modification fees.',
    checklist: [
      'Prepare original birth certificate or BVN/old ID for primary enrolment',
      'Visit an accredited NIMC centre in your LGA (never send your BVN or OTP to WhatsApp agents)',
      'Verify your NIN slip details immediately before leaving the enrolment desk',
    ],
    complaintChannel: 'Official NIMC portal support or FCCPC consumer protection',
  },
  {
    id: 'cac-biz',
    agency: 'CAC — Corporate Affairs Commission',
    service: 'Business Name & Limited Liability Company Registration',
    officialUrl: 'https://pre.cac.gov.ng/',
    feeGuidance: 'Pay directly through the official CAC Remita checkout inside pre.cac.gov.ng.',
    checklist: [
      'Run public name availability search first on the official CAC portal',
      'Prepare two proposed business names, business objectives, and valid NIN',
      'Keep your downloaded Status Report and Certificate PDF inside TECHNOVA Digital Vault',
    ],
    complaintChannel: 'CAC Customer Service Portal (cac.gov.ng)',
  },
  {
    id: 'firs-tax',
    agency: 'FIRS — Federal Inland Revenue Service',
    service: 'TIN Verification & TaxPro-Max Filing Guide',
    officialUrl: 'https://www.firs.gov.ng/',
    feeGuidance: 'Free to obtain or verify TIN on official tax portals.',
    checklist: [
      'Ensure your CAC RC/BN number and BVN match your business record',
      'Register on TaxPro-Max with your official business email',
      'Reconcile monthly VAT & Naira sales invoices using Business Launchpad exports',
    ],
    complaintChannel: 'FIRS Tax Office / Official Helpdesk',
  },
  {
    id: 'fccpc-rights',
    agency: 'FCCPC — Federal Competition & Consumer Protection Commission',
    service: 'Digital Lending Harassment, Scam & Consumer Complaints',
    officialUrl: 'https://fccpc.gov.ng/',
    feeGuidance: 'Free consumer complaint filing.',
    checklist: [
      'Preserve screenshots of defamatory SMS, loan app names, and bank transfer references',
      'Check if the lender is registered on FCCPC approved digital lender lists',
      'Submit formal complaint via FCCPC official complaint portal',
    ],
    complaintChannel: 'fccpc.gov.ng/contact',
  },
];

export function createEcosystemRouter() {
  const router = express.Router();

  // ================= 1. BUILD-TO-LAUNCH + TECHLABS + ARENA + COMMUNITY PROJECTS =================
  router.get('/build/projects', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || 'guest';
    const rows = db
      .prepare('SELECT * FROM eco_build_projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30')
      .all(uid);
    res.json({ success: true, projects: rows });
  });

  router.post('/build/projects', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || 'guest';
    const title = String(req.body?.title || '').trim();
    const problemStatement = String(req.body?.problemStatement || '').trim();
    const targetUsers = String(req.body?.targetUsers || 'Nigerian SMEs & students').trim();
    const mvpScope = String(req.body?.mvpScope || '').trim();
    const apiContract = String(req.body?.apiContract || 'POST /api/items · GET /api/items').trim();

    if (!title || !problemStatement || !mvpScope) {
      return res.status(400).json({ success: false, message: 'Title, problem statement, and MVP scope are required.' });
    }

    const roadmap = Array.isArray(req.body?.roadmap) && req.body.roadmap.length
      ? req.body.roadmap
      : [
          { phase: 'Phase 1 · Scoping', task: 'Validate problem statement with 5 target users', done: true },
          { phase: 'Phase 2 · Prototype', task: 'Build interactive UI & sandbox prototype in TechLabs', done: false },
          { phase: 'Phase 3 · Security & QA', task: 'Verify input validation, auth, and mobile bandwidth', done: false },
        ];

    const id = crypto.randomUUID();
    const t = nowIso();
    db.prepare(
      `INSERT INTO eco_build_projects (id, user_id, title, problem_statement, target_users, mvp_scope, roadmap_json, api_contract, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`
    ).run(id, uid, title, problemStatement, targetUsers, mvpScope, JSON.stringify(roadmap), apiContract, t, t);

    return res.status(201).json({
      success: true,
      project: db.prepare('SELECT * FROM eco_build_projects WHERE id = ?').get(id),
    });
  });

  router.patch('/build/projects/:id', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || 'guest';
    const existing = db.prepare('SELECT * FROM eco_build_projects WHERE id = ? AND user_id = ?').get(String(req.params.id || ''), uid);
    if (!existing) return res.status(404).json({ success: false, message: 'Project not found.' });
    const status = String(req.body?.status || 'active');
    const roadmapJson = req.body?.roadmap ? JSON.stringify(req.body.roadmap) : undefined;
    db.prepare(
      `UPDATE eco_build_projects
       SET status = ?, roadmap_json = COALESCE(?, roadmap_json), updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(status, roadmapJson || null, nowIso(), String(req.params.id || ''), uid);
    res.json({ success: true, project: db.prepare('SELECT * FROM eco_build_projects WHERE id = ?').get(String(req.params.id || '')) });
  });

  // TechLabs Snippets
  router.get('/techlabs/snippets', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || '';
    const rows = db
      .prepare(
        `SELECT * FROM eco_techlabs_snippets
         WHERE is_public = 1 OR user_id = ?
         ORDER BY updated_at DESC LIMIT 40`
      )
      .all(uid);
    res.json({ success: true, snippets: rows });
  });

  router.post('/techlabs/snippets', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || 'guest';
    const title = String(req.body?.title || '').trim();
    const htmlCode = String(req.body?.htmlCode || '');
    const cssCode = String(req.body?.cssCode || '');
    const jsCode = String(req.body?.jsCode || '');
    if (!title) return res.status(400).json({ success: false, message: 'Snippet title is required.' });
    if (htmlCode.length + cssCode.length + jsCode.length > 100000) {
      return res.status(400).json({ success: false, message: 'Code size exceeds 100 KB limit.' });
    }
    const id = crypto.randomUUID();
    const t = nowIso();
    db.prepare(
      `INSERT INTO eco_techlabs_snippets (id, user_id, title, template_type, html_code, css_code, js_code, is_public, created_at, updated_at)
       VALUES (?, ?, ?, 'html_css_js', ?, ?, ?, 1, ?, ?)`
    ).run(id, uid, title, htmlCode, cssCode, jsCode, t, t);
    res.status(201).json({ success: true, snippet: db.prepare('SELECT * FROM eco_techlabs_snippets WHERE id = ?').get(id) });
  });

  // Arena Challenges & Verified Leaderboard
  router.get('/arena/challenges', (_req, res) => {
    const publicChallenges = ARENA_CHALLENGES.map(({ correctAnswer: _c, explanation: _e, ...rest }) => rest);
    const leaderboard = db
      .prepare(
        `SELECT id, author_name, challenge_id, challenge_title, track, score, max_score, duration_sec, created_at
         FROM eco_arena_submissions
         ORDER BY score DESC, duration_sec ASC
         LIMIT 25`
      )
      .all();
    res.json({ success: true, challenges: publicChallenges, leaderboard });
  });

  router.post('/arena/submit', optionalAuth, (req: AuthedRequest, res) => {
    const challengeId = String(req.body?.challengeId || '');
    const answer = String(req.body?.answer || '').trim();
    const durationSec = Math.max(1, Math.min(3600, Number(req.body?.durationSec || 30)));
    const authorName = req.user?.full_name || String(req.body?.authorName || 'Guest Builder').trim().slice(0, 60);

    const challenge = ARENA_CHALLENGES.find((c) => c.id === challengeId);
    if (!challenge) return res.status(404).json({ success: false, message: 'Challenge not found.' });
    if (!answer) return res.status(400).json({ success: false, message: 'Please submit your solution answer.' });

    const normSubmitted = answer.replace(/\s+/g, ' ').replace(/['"`]/g, '').trim().toLowerCase();
    const normExpected = challenge.correctAnswer.replace(/\s+/g, ' ').replace(/['"`]/g, '').trim().toLowerCase();
    const passed = normSubmitted === normExpected;
    const score = passed ? challenge.points : 0;

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_arena_submissions (id, user_id, author_name, challenge_id, challenge_title, track, score, max_score, duration_sec, answer_summary, verified, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(id, req.user?.id || null, authorName, challenge.id, challenge.title, challenge.track, score, challenge.points, durationSec, answer.slice(0, 200), nowIso());

    res.json({
      success: true,
      passed,
      score,
      maxScore: challenge.points,
      explanation: challenge.explanation,
      correctAnswer: passed ? challenge.correctAnswer : undefined,
    });
  });

  // Community Projects
  router.get('/community-projects', (_req, res) => {
    const rows = db.prepare('SELECT * FROM eco_community_projects ORDER BY updated_at DESC LIMIT 40').all();
    res.json({ success: true, projects: rows });
  });

  router.post('/community-projects', optionalAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const summary = String(req.body?.summary || '').trim();
    const neededRoles = String(req.body?.neededRoles || 'Developer, Designer').trim();
    const stateLocation = String(req.body?.stateLocation || req.user?.state || 'Lagos').trim();
    const bountyNgn = Math.max(0, Number(req.body?.bountyNgn || 0));
    const authorName = req.user?.full_name || String(req.body?.authorName || 'Community Member').trim();

    if (!title || !summary) return res.status(400).json({ success: false, message: 'Project title and summary are required.' });
    const id = crypto.randomUUID();
    const t = nowIso();
    const defaultTasks = [{ id: crypto.randomUUID().slice(0, 6), title: 'Kickoff & scope agreement', assignee: authorName, done: false }];
    db.prepare(
      `INSERT INTO eco_community_projects (id, user_id, author_name, title, summary, needed_roles, state_location, bounty_ngn, status, tasks_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'recruiting', ?, ?, ?)`
    ).run(id, req.user?.id || null, authorName, title, summary, neededRoles, stateLocation, bountyNgn, JSON.stringify(defaultTasks), t, t);

    res.status(201).json({ success: true, project: db.prepare('SELECT * FROM eco_community_projects WHERE id = ?').get(id) });
  });

  // ================= 2. FREELANCE EXCHANGE & MICROWORKS =================
  router.get('/freelance/jobs', (_req, res) => {
    const jobs = db.prepare('SELECT * FROM eco_freelance_jobs ORDER BY updated_at DESC LIMIT 50').all() as Array<Record<string, unknown>>;
    const proposals = db.prepare('SELECT * FROM eco_freelance_proposals ORDER BY created_at DESC LIMIT 100').all() as Array<Record<string, unknown>>;
    res.json({ success: true, jobs, proposals });
  });

  router.post('/freelance/jobs', requireAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'Web & Software').trim();
    const scope = String(req.body?.scope || '').trim();
    const budgetNgn = Math.max(1000, Number(req.body?.budgetNgn || 0));
    const milestonePlan = String(req.body?.milestonePlan || '50% prototype milestone · 50% final handover').trim();
    if (!title || !scope) return res.status(400).json({ success: false, message: 'Job title and scope are required.' });

    const id = crypto.randomUUID();
    const t = nowIso();
    db.prepare(
      `INSERT INTO eco_freelance_jobs (id, client_user_id, client_name, title, category, scope, budget_ngn, milestone_plan, escrow_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`
    ).run(id, req.user!.id, req.user!.full_name, title, category, scope, budgetNgn, milestonePlan, t, t);

    res.status(201).json({ success: true, job: db.prepare('SELECT * FROM eco_freelance_jobs WHERE id = ?').get(id) });
  });

  router.post('/freelance/jobs/:id/proposals', requireAuth, (req: AuthedRequest, res) => {
    const job = db.prepare('SELECT * FROM eco_freelance_jobs WHERE id = ?').get(String(req.params.id || '')) as { id: string; client_user_id: string } | undefined;
    if (!job) return res.status(404).json({ success: false, message: 'Job not found.' });
    const bidNgn = Math.max(500, Number(req.body?.bidNgn || 0));
    const timelineDays = Math.max(1, Number(req.body?.timelineDays || 7));
    const pitch = String(req.body?.pitch || '').trim();
    const sampleUrl = String(req.body?.sampleUrl || '').trim();
    if (!pitch) return res.status(400).json({ success: false, message: 'Proposal pitch is required.' });

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_freelance_proposals (id, job_id, freelancer_user_id, freelancer_name, bid_ngn, timeline_days, pitch, sample_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
    ).run(id, job.id, req.user!.id, req.user!.full_name, bidNgn, timelineDays, pitch, sampleUrl, nowIso());

    res.status(201).json({ success: true, proposal: db.prepare('SELECT * FROM eco_freelance_proposals WHERE id = ?').get(id) });
  });

  router.post('/freelance/jobs/:id/milestone-action', requireAuth, (req: AuthedRequest, res) => {
    const job = db.prepare('SELECT * FROM eco_freelance_jobs WHERE id = ?').get(String(req.params.id || '')) as
      | { id: string; client_user_id: string; awarded_proposal_id: string | null }
      | undefined;
    if (!job) return res.status(404).json({ success: false, message: 'Job not found.' });

    const action = String(req.body?.action || '');
    const t = nowIso();

    if (action === 'award') {
      if (job.client_user_id !== req.user!.id) return res.status(403).json({ success: false, message: 'Only the client can award this job.' });
      const proposalId = String(req.body?.proposalId || '');
      db.prepare('UPDATE eco_freelance_proposals SET status = CASE WHEN id = ? THEN "accepted" ELSE "declined" END WHERE job_id = ?').run(proposalId, job.id);
      db.prepare('UPDATE eco_freelance_jobs SET awarded_proposal_id = ?, escrow_status = "awarded_awaiting_partner_escrow", updated_at = ? WHERE id = ?').run(proposalId, t, job.id);
    } else if (action === 'submit_delivery') {
      const deliveryNote = String(req.body?.deliveryNote || '').trim();
      const deliveryUrl = String(req.body?.deliveryUrl || '').trim();
      if (!deliveryNote) return res.status(400).json({ success: false, message: 'Delivery evidence note is required.' });
      db.prepare('UPDATE eco_freelance_jobs SET delivery_note = ?, delivery_url = ?, escrow_status = "delivered_pending_review", updated_at = ? WHERE id = ?').run(deliveryNote, deliveryUrl, t, job.id);
    } else if (action === 'approve_completion') {
      if (job.client_user_id !== req.user!.id) return res.status(403).json({ success: false, message: 'Only the client can mark milestone approved.' });
      db.prepare('UPDATE eco_freelance_jobs SET escrow_status = "completed_verified", updated_at = ? WHERE id = ?').run(t, job.id);
    } else if (action === 'dispute') {
      const reason = String(req.body?.reason || '').trim();
      if (!reason) return res.status(400).json({ success: false, message: 'Dispute reason is required.' });
      db.prepare('UPDATE eco_freelance_jobs SET dispute_reason = ?, escrow_status = "disputed_in_review", updated_at = ? WHERE id = ?').run(reason, t, job.id);
    } else {
      return res.status(400).json({ success: false, message: 'Unsupported milestone action.' });
    }

    res.json({ success: true, job: db.prepare('SELECT * FROM eco_freelance_jobs WHERE id = ?').get(job.id) });
  });

  // MicroWorks
  router.get('/microworks/tasks', (_req, res) => {
    const tasks = db.prepare('SELECT * FROM eco_microworks_tasks ORDER BY created_at DESC LIMIT 40').all();
    const submissions = db.prepare('SELECT * FROM eco_microworks_submissions ORDER BY created_at DESC LIMIT 60').all();
    res.json({ success: true, tasks, submissions });
  });

  router.post('/microworks/tasks', requireAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'QA & Testing').trim();
    const rewardNgn = Math.max(200, Number(req.body?.rewardNgn || 1000));
    const instructions = String(req.body?.instructions || '').trim();
    const spotsTotal = Math.max(1, Math.min(200, Number(req.body?.spotsTotal || 10)));
    if (!title || !instructions) return res.status(400).json({ success: false, message: 'Task title and instructions are required.' });

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_microworks_tasks (id, poster_user_id, poster_name, title, category, reward_ngn, instructions, spots_total, spots_filled, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', ?)`
    ).run(id, req.user!.id, req.user!.full_name, title, category, rewardNgn, instructions, spotsTotal, nowIso());

    res.status(201).json({ success: true, task: db.prepare('SELECT * FROM eco_microworks_tasks WHERE id = ?').get(id) });
  });

  router.post('/microworks/tasks/:id/submit', requireAuth, (req: AuthedRequest, res) => {
    const task = db.prepare('SELECT * FROM eco_microworks_tasks WHERE id = ?').get(String(req.params.id || '')) as { id: string } | undefined;
    if (!task) return res.status(404).json({ success: false, message: 'MicroWorks task not found.' });
    const proofText = String(req.body?.proofText || '').trim();
    const proofUrl = String(req.body?.proofUrl || '').trim();
    if (!proofText) return res.status(400).json({ success: false, message: 'Provide task proof or deliverable summary.' });

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_microworks_submissions (id, task_id, worker_user_id, worker_name, proof_text, proof_url, qa_status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending_qa', ?)`
    ).run(id, task.id, req.user!.id, req.user!.full_name, proofText, proofUrl, nowIso());
    db.prepare('UPDATE eco_microworks_tasks SET spots_filled = spots_filled + 1 WHERE id = ?').run(task.id);

    res.status(201).json({ success: true, submission: db.prepare('SELECT * FROM eco_microworks_submissions WHERE id = ?').get(id) });
  });

  // ================= 3. QUIZVERSE, EDUVERSE (WAEC/JAMB CBT) & CAMPUS =================
  router.get('/eduverse/cbt', optionalAuth, (req: AuthedRequest, res) => {
    const subjects = Array.from(new Set(CBT_QUESTION_BANK.map((q) => q.subject)));
    const customQuizzes = db.prepare('SELECT * FROM eco_quizverse_quizzes WHERE is_published = 1 ORDER BY created_at DESC LIMIT 30').all();
    const recentAttempts = db
      .prepare('SELECT * FROM eco_quizverse_attempts ORDER BY created_at DESC LIMIT 20')
      .all();

    const safeBank = CBT_QUESTION_BANK.map(({ correctIndex: _c, explanation: _e, ...q }) => q);
    res.json({ success: true, subjects, bank: safeBank, customQuizzes, recentAttempts });
  });

  router.post('/eduverse/cbt/grade', optionalAuth, (req: AuthedRequest, res) => {
    const examBoard = String(req.body?.examBoard || 'JAMB').trim();
    const answers = (req.body?.answers || {}) as Record<string, number>;
    const customQuizId = req.body?.customQuizId ? String(req.body.customQuizId) : null;
    const durationSec = Math.max(1, Number(req.body?.durationSec || 60));

    let sourceQuestions: Array<{ id: string; subject: string; topic: string; question: string; options: string[]; correctIndex: number; explanation: string }> = [];

    if (customQuizId) {
      const quiz = db.prepare('SELECT * FROM eco_quizverse_quizzes WHERE id = ?').get(customQuizId) as
        | { id: string; subject: string; questions_json: string }
        | undefined;
      if (!quiz) return res.status(404).json({ success: false, message: 'Custom quiz not found.' });
      sourceQuestions = JSON.parse(quiz.questions_json || '[]');
    } else {
      const selectedSubjects = Array.isArray(req.body?.subjects) ? req.body.subjects.map(String) : [];
      sourceQuestions = selectedSubjects.length
        ? CBT_QUESTION_BANK.filter((q) => selectedSubjects.includes(q.subject))
        : CBT_QUESTION_BANK;
    }

    if (!sourceQuestions.length) {
      return res.status(400).json({ success: false, message: 'No questions selected for grading.' });
    }

    let correct = 0;
    const bySubject: Record<string, { correct: number; total: number }> = {};
    const review = sourceQuestions.map((q) => {
      const picked = typeof answers[q.id] === 'number' ? answers[q.id] : -1;
      const isCorrect = picked === q.correctIndex;
      if (isCorrect) correct += 1;
      if (!bySubject[q.subject]) bySubject[q.subject] = { correct: 0, total: 0 };
      bySubject[q.subject].total += 1;
      if (isCorrect) bySubject[q.subject].correct += 1;
      return {
        id: q.id,
        subject: q.subject,
        topic: q.topic,
        picked,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const percentage = Math.round((correct / sourceQuestions.length) * 100);
    const subjectSummary = Object.keys(bySubject).join(', ');
    const attemptId = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_quizverse_attempts (id, user_id, participant_name, quiz_id, exam_board, subject_summary, score, total_questions, percentage, breakdown_json, duration_sec, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      attemptId,
      req.user?.id || null,
      req.user?.full_name || String(req.body?.participantName || 'Candidate').trim(),
      customQuizId || 'standard-cbt',
      examBoard,
      subjectSummary,
      correct,
      sourceQuestions.length,
      percentage,
      JSON.stringify(bySubject),
      durationSec,
      nowIso()
    );

    res.json({ success: true, attemptId, score: correct, total: sourceQuestions.length, percentage, bySubject, review });
  });

  router.post('/eduverse/quizzes', requireAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const subject = String(req.body?.subject || 'Computer Studies').trim();
    const examBoard = String(req.body?.examBoard || 'Custom').trim();
    const durationMin = Math.max(5, Math.min(180, Number(req.body?.durationMin || 15)));
    const questions = Array.isArray(req.body?.questions) ? req.body.questions : [];
    if (!title || questions.length === 0) {
      return res.status(400).json({ success: false, message: 'Quiz title and at least one question are required.' });
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_quizverse_quizzes (id, creator_user_id, creator_name, title, exam_board, subject, duration_min, questions_json, is_published, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    ).run(id, req.user!.id, req.user!.full_name, title, examBoard, subject, durationMin, JSON.stringify(questions), nowIso());

    res.status(201).json({ success: true, quiz: db.prepare('SELECT * FROM eco_quizverse_quizzes WHERE id = ?').get(id) });
  });

  // Campus School Management
  router.get('/campus/records', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM eco_campus_records WHERE owner_user_id = ? ORDER BY updated_at DESC LIMIT 100')
      .all(req.user!.id);
    res.json({ success: true, records: rows });
  });

  router.post('/campus/records', requireAuth, (req: AuthedRequest, res) => {
    const schoolName = String(req.body?.schoolName || '').trim();
    const className = String(req.body?.className || '').trim();
    const studentName = String(req.body?.studentName || '').trim();
    const admissionNo = String(req.body?.admissionNo || `ADM-${crypto.randomBytes(2).toString('hex').toUpperCase()}`).trim();
    const subject = String(req.body?.subject || 'General').trim();
    const attendancePresent = Math.max(0, Number(req.body?.attendancePresent || 0));
    const attendanceTotal = Math.max(attendancePresent, Number(req.body?.attendanceTotal || 1));
    const caScore = Math.max(0, Math.min(40, Number(req.body?.caScore || 0)));
    const examScore = Math.max(0, Math.min(60, Number(req.body?.examScore || 0)));
    const feeStatus = String(req.body?.feeStatus || 'pending');
    const parentNote = String(req.body?.parentNote || '').trim();

    if (!schoolName || !className || !studentName) {
      return res.status(400).json({ success: false, message: 'School name, class name, and student name are required.' });
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_campus_records (id, owner_user_id, school_name, class_name, student_name, admission_no, subject, attendance_present, attendance_total, ca_score, exam_score, fee_status, parent_note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user!.id, schoolName, className, studentName, admissionNo, subject, attendancePresent, attendanceTotal, caScore, examScore, feeStatus, parentNote, nowIso());

    res.status(201).json({ success: true, record: db.prepare('SELECT * FROM eco_campus_records WHERE id = ?').get(id) });
  });

  // ================= 4. WEBSITE GUARDIAN, TECHNOVA SOS & TRUSTCHECK =================
  router.get('/guardian/monitors', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || 'guest';
    const monitors = db.prepare('SELECT * FROM eco_guardian_monitors WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(uid);
    const recentChecks = db
      .prepare(
        `SELECT c.* FROM eco_guardian_checks c
         INNER JOIN eco_guardian_monitors m ON c.monitor_id = m.id
         WHERE m.user_id = ?
         ORDER BY c.checked_at DESC LIMIT 40`
      )
      .all(uid);
    res.json({ success: true, monitors, recentChecks });
  });

  router.post('/guardian/check', optionalAuth, async (req: AuthedRequest, res) => {
    const targetUrl = String(req.body?.targetUrl || '').trim();
    const label = String(req.body?.label || targetUrl).trim().slice(0, 80);
    const saveMonitor = Boolean(req.body?.saveMonitor);
    if (!targetUrl) return res.status(400).json({ success: false, message: 'Enter a public URL to check.' });

    try {
      const probe = await runGuardianProbe(targetUrl);
      let monitor: Record<string, unknown> | undefined;

      if (saveMonitor) {
        const uid = req.user?.id || 'guest';
        const monitorId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO eco_guardian_monitors (id, user_id, label, target_url, check_interval_min, last_status, last_http_code, last_latency_ms, tls_days_left, tls_issuer, last_checked_at, created_at)
           VALUES (?, ?, ?, ?, 15, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          monitorId,
          uid,
          label,
          probe.normalizedUrl,
          probe.ok ? 'online' : 'degraded',
          probe.httpStatus,
          probe.latencyMs,
          probe.tlsDaysLeft,
          probe.tlsIssuer,
          probe.checkedAt,
          probe.checkedAt
        );
        db.prepare(
          `INSERT INTO eco_guardian_checks (id, monitor_id, ok, http_status, latency_ms, tls_days_left, content_hash, error_message, checked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          monitorId,
          probe.ok ? 1 : 0,
          probe.httpStatus,
          probe.latencyMs,
          probe.tlsDaysLeft,
          probe.contentHash,
          probe.errorMessage,
          probe.checkedAt
        );
        monitor = db.prepare('SELECT * FROM eco_guardian_monitors WHERE id = ?').get(monitorId) as Record<string, unknown>;
      }

      return res.json({ success: true, probe, monitor });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Unable to probe target URL.',
      });
    }
  });

  // TrustCheck Evidence Verifier
  router.post('/trustcheck', async (req, res) => {
    const query = String(req.body?.query || '').trim();
    if (!query) return res.status(400).json({ success: false, message: 'Enter a domain, URL, or business name to evaluate.' });

    const matchedReports = db
      .prepare(
        `SELECT * FROM eco_community_signals
         WHERE signal_type = 'trustcheck_report' AND (LOWER(subject) LIKE ? OR LOWER(value_text) LIKE ?)
         ORDER BY created_at DESC LIMIT 15`
      )
      .all(`%${query.toLowerCase()}%`, `%${query.toLowerCase()}%`);

    let observedInfra: Record<string, unknown> | null = null;
    let infraError: string | null = null;

    if (/^[a-z0-9.-]+\.[a-z]{2,}|^https?:\/\//i.test(query)) {
      try {
        const probe = await runGuardianProbe(query);
        let mxRecords: string[] = [];
        try {
          const mx = await dns.promises.resolveMx(probe.hostname);
          mxRecords = mx.slice(0, 4).map((m) => m.exchange);
        } catch {
          mxRecords = [];
        }
        observedInfra = {
          hostname: probe.hostname,
          httpsReachable: probe.ok,
          httpStatus: probe.httpStatus,
          tlsDaysLeft: probe.tlsDaysLeft,
          tlsIssuer: probe.tlsIssuer,
          mxRecords,
          checkedAt: probe.checkedAt,
        };
      } catch (err) {
        infraError = err instanceof Error ? err.message : 'Domain inspection failed.';
      }
    }

    res.json({
      success: true,
      query,
      observedFacts: observedInfra,
      infraError,
      communityReports: matchedReports,
      limitations:
        'Observed infrastructure checks reflect technical DNS/TLS availability at check time. Absence of negative community reports does NOT guarantee legitimacy or financial safety. Always confirm official CAC registration and bank account ownership before sending money.',
    });
  });

  // TECHNOVA SOS
  router.get('/sos/incidents', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM eco_sos_incidents WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30')
      .all(req.user!.id);
    res.json({ success: true, incidents: rows });
  });

  router.post('/sos/incidents', requireAuth, (req: AuthedRequest, res) => {
    const incidentType = String(req.body?.incidentType || 'account_compromise').trim();
    const severity = String(req.body?.severity || 'high').trim();
    const title = String(req.body?.title || '').trim();
    const summary = String(req.body?.summary || '').trim();
    const affectedAsset = String(req.body?.affectedAsset || '').trim();
    if (!title || !summary) return res.status(400).json({ success: false, message: 'Incident title and summary are required.' });

    const steps = [
      { id: 's1', label: 'Revoke active sessions & change passwords from a clean device (never share OTPs/PINs)', done: false },
      { id: 's2', label: 'Enable app-based 2FA / hardware key instead of SMS-only verification', done: false },
      { id: 's3', label: 'Preserve transfer references, headers, and timestamps as read-only evidence', done: false },
      { id: 's4', label: 'Contact your bank fraud desk or official CERT/npf-cybercrime portal if money moved', done: false },
    ];
    const timeline = [{ time: nowIso(), event: `Incident opened (${incidentType} · ${severity})` }];

    const id = crypto.randomUUID();
    const t = nowIso();
    db.prepare(
      `INSERT INTO eco_sos_incidents (id, user_id, incident_type, severity, title, summary, affected_asset, timeline_json, containment_steps_json, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active_containment', ?, ?)`
    ).run(id, req.user!.id, incidentType, severity, title, summary, affectedAsset, JSON.stringify(timeline), JSON.stringify(steps), t, t);

    res.status(201).json({ success: true, incident: db.prepare('SELECT * FROM eco_sos_incidents WHERE id = ?').get(id) });
  });

  router.patch('/sos/incidents/:id', requireAuth, (req: AuthedRequest, res) => {
    const existing = db.prepare('SELECT * FROM eco_sos_incidents WHERE id = ? AND user_id = ?').get(String(req.params.id || ''), req.user!.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Incident not found.' });
    const status = String(req.body?.status || 'active_containment');
    const stepsJson = req.body?.steps ? JSON.stringify(req.body.steps) : undefined;
    const timelineJson = req.body?.timeline ? JSON.stringify(req.body.timeline) : undefined;
    db.prepare(
      `UPDATE eco_sos_incidents
       SET status = ?, containment_steps_json = COALESCE(?, containment_steps_json), timeline_json = COALESCE(?, timeline_json), updated_at = ?
       WHERE id = ? AND user_id = ?`
    ).run(status, stepsJson || null, timelineJson || null, nowIso(), String(req.params.id || ''), req.user!.id);
    res.json({ success: true, incident: db.prepare('SELECT * FROM eco_sos_incidents WHERE id = ?').get(String(req.params.id || '')) });
  });

  // ================= 5. SIGNALS (PULSE, PRICEWATCH, NETPULSE, POWERPULSE), DIRECTORY, INNOVATION, CIVICTECH =================
  router.get('/signals', (req, res) => {
    const type = req.query.type ? String(req.query.type) : '';
    const rows = type
      ? db.prepare('SELECT * FROM eco_community_signals WHERE signal_type = ? ORDER BY created_at DESC LIMIT 60').all(type)
      : db.prepare('SELECT * FROM eco_community_signals ORDER BY created_at DESC LIMIT 80').all();
    res.json({ success: true, signals: rows });
  });

  router.post('/signals', optionalAuth, (req: AuthedRequest, res) => {
    const signalType = String(req.body?.signalType || 'netpulse').trim();
    const stateLocation = String(req.body?.stateLocation || 'Lagos').trim();
    const lgaArea = String(req.body?.lgaArea || '').trim();
    const subject = String(req.body?.subject || '').trim();
    const valueText = String(req.body?.valueText || '').trim();
    const priceNgn = req.body?.priceNgn ? Number(req.body.priceNgn) : null;
    const sourceNote = String(req.body?.sourceNote || 'Community report').trim();
    const authorName = req.user?.full_name || String(req.body?.authorName || 'Community Contributor').trim();

    if (!subject || !valueText) {
      return res.status(400).json({ success: false, message: 'Subject and measurement/report details are required.' });
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_community_signals (id, user_id, author_name, signal_type, state_location, lga_area, subject, value_text, price_ngn, source_note, status_tag, confidence_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'crowdsourced', 'Crowdsourced community submission — independent confirmation recommended', ?)`
    ).run(id, req.user?.id || null, authorName, signalType, stateLocation, lgaArea, subject, valueText, priceNgn, sourceNote, nowIso());

    res.status(201).json({ success: true, signal: db.prepare('SELECT * FROM eco_community_signals WHERE id = ?').get(id) });
  });

  router.get('/ping', (_req, res) => {
    res.json({ success: true, serverTimeMs: Date.now() });
  });

  router.get('/civictech', (_req, res) => {
    res.json({ success: true, portals: CIVICTECH_PORTALS });
  });

  router.get('/directory', (_req, res) => {
    const listings = db.prepare('SELECT * FROM eco_directory_listings ORDER BY created_at DESC LIMIT 60').all();
    res.json({ success: true, listings });
  });

  router.post('/directory', requireAuth, (req: AuthedRequest, res) => {
    const businessName = String(req.body?.businessName || '').trim();
    const category = String(req.body?.category || 'Software & Web').trim();
    const stateLocation = String(req.body?.stateLocation || 'Lagos').trim();
    const city = String(req.body?.city || '').trim();
    const skills = String(req.body?.skills || '').trim();
    const phoneMasked = String(req.body?.phoneMasked || '').trim();
    const website = String(req.body?.website || '').trim();
    if (!businessName || !city || !skills) {
      return res.status(400).json({ success: false, message: 'Business name, city, and core skills are required.' });
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_directory_listings (id, user_id, business_name, category, state_location, city, skills, phone_masked, website, verification_status, verification_note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Self-Listed (Unverified)', 'Submitted by listing owner; confirm identity and terms before engagement', ?)`
    ).run(id, req.user!.id, businessName, category, stateLocation, city, skills, phoneMasked, website, nowIso());
    res.status(201).json({ success: true, listing: db.prepare('SELECT * FROM eco_directory_listings WHERE id = ?').get(id) });
  });

  router.get('/innovation', (_req, res) => {
    const challenges = db.prepare('SELECT * FROM eco_innovation_challenges ORDER BY created_at DESC LIMIT 30').all();
    const submissions = db.prepare('SELECT * FROM eco_innovation_submissions ORDER BY created_at DESC LIMIT 50').all();
    res.json({ success: true, challenges, submissions });
  });

  router.post('/innovation/submit', requireAuth, (req: AuthedRequest, res) => {
    const challengeId = String(req.body?.challengeId || '');
    const solutionTitle = String(req.body?.solutionTitle || '').trim();
    const summary = String(req.body?.summary || '').trim();
    const demoUrl = String(req.body?.demoUrl || '').trim();
    if (!challengeId || !solutionTitle || !summary) {
      return res.status(400).json({ success: false, message: 'Challenge selection, solution title, and summary are required.' });
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_innovation_submissions (id, challenge_id, team_user_id, team_name, solution_title, summary, demo_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'submitted', ?)`
    ).run(id, challengeId, req.user!.id, req.user!.full_name, solutionTitle, summary, demoUrl, nowIso());
    res.status(201).json({ success: true, submission: db.prepare('SELECT * FROM eco_innovation_submissions WHERE id = ?').get(id) });
  });

  // ================= 6. API HUB, ENCRYPTED DIGITAL VAULT & WEB3 TESTNET SANDBOX =================
  router.get('/apihub/keys', requireAuth, (req: AuthedRequest, res) => {
    const keys = db
      .prepare('SELECT id, label, key_prefix, scopes, rate_limit_per_min, request_count, last_used_at, revoked, created_at FROM eco_api_keys WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    res.json({ success: true, keys });
  });

  router.post('/apihub/keys', requireAuth, (req: AuthedRequest, res) => {
    const label = String(req.body?.label || 'Production Integration').trim().slice(0, 60);
    const scopes = String(req.body?.scopes || 'read:pulse,read:opportunities,check:trust').trim();
    const rawSecret = `tn_live_${crypto.randomBytes(20).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(rawSecret).digest('hex');
    const keyPrefix = rawSecret.slice(0, 14) + '...';
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_api_keys (id, user_id, label, key_prefix, key_hash, scopes, rate_limit_per_min, request_count, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 60, 0, ?)`
    ).run(id, req.user!.id, label, keyPrefix, keyHash, scopes, nowIso());

    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'apihub_key_created',
      targetType: 'eco_api_keys',
      targetId: id,
    });

    res.status(201).json({
      success: true,
      plaintextKeyOnce: rawSecret,
      key: db.prepare('SELECT id, label, key_prefix, scopes, rate_limit_per_min, request_count, created_at FROM eco_api_keys WHERE id = ?').get(id),
    });
  });

  router.post('/apihub/keys/:id/revoke', requireAuth, (req: AuthedRequest, res) => {
    const row = db.prepare('SELECT id FROM eco_api_keys WHERE id = ? AND user_id = ?').get(String(req.params.id || ''), req.user!.id);
    if (!row) return res.status(404).json({ success: false, message: 'API key not found.' });
    db.prepare('UPDATE eco_api_keys SET revoked = 1 WHERE id = ? AND user_id = ?').run(String(req.params.id || ''), req.user!.id);
    res.json({ success: true });
  });

  // Encrypted Digital Vault (Zero plaintext stored server-side — encrypted client-side with AES-GCM)
  router.get('/vault/items', requireAuth, (req: AuthedRequest, res) => {
    const items = db
      .prepare('SELECT * FROM eco_vault_items WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.user!.id);
    res.json({ success: true, items });
  });

  router.post('/vault/items', requireAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'Certificate / Record').trim();
    const recoveryHint = String(req.body?.recoveryHint || '').trim();
    const cipherPayload = String(req.body?.cipherPayload || '').trim();
    const ivB64 = String(req.body?.ivB64 || '').trim();
    const saltB64 = String(req.body?.saltB64 || '').trim();

    if (!title || !cipherPayload || !ivB64 || !saltB64) {
      return res.status(400).json({ success: false, message: 'Encrypted ciphertext, IV, salt, and title are required.' });
    }
    const id = crypto.randomUUID();
    const t = nowIso();
    db.prepare(
      `INSERT INTO eco_vault_items (id, user_id, title, category, recovery_hint, cipher_payload, iv_b64, salt_b64, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user!.id, title, category, recoveryHint, cipherPayload, ivB64, saltB64, t, t);

    res.status(201).json({ success: true, item: db.prepare('SELECT * FROM eco_vault_items WHERE id = ?').get(id) });
  });

  router.delete('/vault/items/:id', requireAuth, (req: AuthedRequest, res) => {
    const resDel = db.prepare('DELETE FROM eco_vault_items WHERE id = ? AND user_id = ?').run(String(req.params.id || ''), req.user!.id);
    if (resDel.changes === 0) return res.status(404).json({ success: false, message: 'Vault item not found.' });
    res.json({ success: true });
  });

  // Web3 Forge Simulated Educational Testnet Sandbox
  router.get('/web3/sandbox', requireAuth, (req: AuthedRequest, res) => {
    let wallet = db.prepare('SELECT * FROM eco_web3_sandbox_wallets WHERE user_id = ?').get(req.user!.id) as
      | Record<string, unknown>
      | undefined;
    if (!wallet) {
      const id = crypto.randomUUID();
      const mockAddress = '0xTEST_' + crypto.createHash('sha256').update(req.user!.id).digest('hex').slice(0, 34);
      db.prepare(
        `INSERT INTO eco_web3_sandbox_wallets (id, user_id, alias, mock_address, mock_eth_balance, mock_nova_balance, completed_drills_json, tx_history_json, updated_at)
         VALUES (?, ?, ?, ?, 2.5, 1000, '[]', '[]', ?)`
      ).run(id, req.user!.id, `${req.user!.full_name.split(' ')[0]} Testnet Sandbox`, mockAddress, nowIso());
      wallet = db.prepare('SELECT * FROM eco_web3_sandbox_wallets WHERE id = ?').get(id) as Record<string, unknown>;
    }
    res.json({ success: true, wallet });
  });

  router.post('/web3/sandbox/tx', requireAuth, (req: AuthedRequest, res) => {
    const wallet = db.prepare('SELECT * FROM eco_web3_sandbox_wallets WHERE user_id = ?').get(req.user!.id) as
      | {
          id: string;
          mock_eth_balance: number;
          mock_nova_balance: number;
          completed_drills_json: string;
          tx_history_json: string;
        }
      | undefined;
    if (!wallet) return res.status(404).json({ success: false, message: 'Load sandbox wallet first.' });

    const txType = String(req.body?.txType || 'mint_mock_nft');
    const note = String(req.body?.note || '').trim().slice(0, 120);
    const gasUsed = 0.0042;

    if (wallet.mock_eth_balance < gasUsed) {
      return res.status(400).json({ success: false, message: 'Insufficient simulated testnet gas balance. Reset faucet to continue.' });
    }

    let nextEth = Number((wallet.mock_eth_balance - gasUsed).toFixed(4));
    let nextNova = wallet.mock_nova_balance;
    const drills: string[] = JSON.parse(wallet.completed_drills_json || '[]');
    const history: Array<Record<string, unknown>> = JSON.parse(wallet.tx_history_json || '[]');

    if (txType === 'faucet_reset') {
      nextEth = 2.5;
      nextNova = 1000;
    } else if (txType === 'swap_eth_to_nova') {
      nextEth = Number((nextEth - 0.1).toFixed(4));
      nextNova += 250;
    } else if (txType === 'complete_safety_drill') {
      const drillId = String(req.body?.drillId || 'never-share-seed');
      if (!drills.includes(drillId)) drills.push(drillId);
    }

    history.unshift({
      hash: '0xSIM_' + crypto.randomBytes(12).toString('hex'),
      type: txType,
      note: note || `Simulated ${txType}`,
      gasEth: gasUsed,
      simulated: true,
      timestamp: nowIso(),
    });

    db.prepare(
      `UPDATE eco_web3_sandbox_wallets
       SET mock_eth_balance = ?, mock_nova_balance = ?, completed_drills_json = ?, tx_history_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(nextEth, nextNova, JSON.stringify(drills), JSON.stringify(history.slice(0, 20)), nowIso(), wallet.id);

    res.json({ success: true, wallet: db.prepare('SELECT * FROM eco_web3_sandbox_wallets WHERE id = ?').get(wallet.id) });
  });

  // ================= 7. GROUNDED AI COPILOT ENDPOINT (BUILD, DOCS, NEXORA, LOCALVOICE, SKILL-TO-INCOME) =================
  router.post('/ai/assist', optionalAuth, async (req: AuthedRequest, res) => {
    const mode = String(req.body?.mode || '').trim();
    const promptInput = String(req.body?.input || '').trim();
    const language = String(req.body?.language || 'English').trim();

    if (!promptInput || promptInput.length > 6000) {
      return res.status(400).json({ success: false, message: 'Provide prompt text between 1 and 6,000 characters.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        success: false,
        message: 'Gemini API key is not configured on the server. Set the GEMINI_API_KEY environment variable to enable live AI drafting.',
      });
    }

    let creditInfo: { cost: number; remaining: number } | undefined;
    if (req.user) {
      const cost = Number(getSetting('ai_cost_academy_tutor', '1'));
      const idemKey = String(req.body?.idempotencyKey || `eco-ai-${mode}-${req.user.id}-${Date.now()}`);
      const deduct = deductAiCreditsIdempotent({
        userId: req.user.id,
        cost,
        verse: `TECHNOVA ${mode || 'AI Studio'}`,
        idempotencyKey: idemKey,
        description: `TECHNOVA AI Assist (${mode}, ${language})`,
      });
      if (!deduct.ok) {
        return res.status(402).json({ success: false, message: deduct.message, remainingCredits: deduct.remaining });
      }
      creditInfo = { cost, remaining: deduct.remaining };
    }

    const systemGuides: Record<string, string> = {
      build_architecture:
        'You are a Principal Product Architect inside TECHNOVA Build-to-Launch. Produce a concise problem brief, target users, MVP scope, SQLite/Postgres schema outline, API endpoints, and security threat model. Never claim code is deployed.',
      document_studio:
        'You are TECHNOVA AI Document Studio. Draft a clean, ready-to-export professional document (CV, Business Proposal, Letter, or Meeting Minutes) tailored for Nigeria/international clarity with clear headings.',
      nexora_director:
        'You are Nexora AI Director & Brand Builder. Produce practical scene scripts, camera angles, lighting setup for mobile/low-budget creators, and clear brand tone/color/typography guidance.',
      localvoice:
        `You are TECHNOVA LocalVoice. Respond accurately and respectfully in ${language} (choices: English, Nigerian Pidgin, Ibibio, Yoruba, Igbo, Hausa). Explain concepts practically for everyday Nigerian users, and add a brief English summary below if writing in a local language.`,
      skill_to_income:
        'You are the TECHNOVA Skill-to-Income Coach. Build a realistic 4-week milestone roadmap linking Cyber Academy / TechLabs / Arena practice to real portfolio deliverables and freelance/employment steps in Nigeria. Do not promise guaranteed earnings.',
    };

    const systemInstruction = systemGuides[mode] || systemGuides.localvoice;

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: promptInput,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const text = response.text?.trim();
      if (!text) {
        return res.status(502).json({ success: false, message: 'AI returned an empty response. Try again.' });
      }
      return res.json({
        success: true,
        output: text,
        aiGenerated: true,
        model: 'gemini-4-hydrogen',
        language,
        verificationNotice: 'AI-generated draft — verify facts, prices, and legal details before publishing.',
        creditInfo,
      });
    } catch (err) {
      return res.status(502).json({
        success: false,
        message: err instanceof Error ? err.message : 'Unable to complete AI request.',
      });
    }
  });

  return router;
}
