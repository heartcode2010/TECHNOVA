import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');
export const RECEIPTS_DIR = path.join(DATA_DIR, 'receipts');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(RECEIPTS_DIR)) {
  fs.mkdirSync(RECEIPTS_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'technova.sqlite');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    firebase_uid TEXT UNIQUE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT DEFAULT '+234 ',
    state TEXT DEFAULT 'Lagos',
    focus_role TEXT DEFAULT 'Builder & Learner',
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'user', -- user | seller | org_admin | admin
    subscription_tier TEXT NOT NULL DEFAULT 'free', -- free | plus | pro
    billing_cycle TEXT NOT NULL DEFAULT 'monthly', -- monthly | yearly
    subscription_status TEXT NOT NULL DEFAULT 'active', -- active | grace_period | expired | cancelled
    subscription_expires_at TEXT,
    grace_until TEXT,
    pending_downgrade_tier TEXT,
    ai_credits_balance INTEGER NOT NULL DEFAULT 25,
    wallet_balance_ngn INTEGER NOT NULL DEFAULT 0,
    marketplace_earnings_ngn INTEGER NOT NULL DEFAULT 0,
    affiliate_earnings_ngn INTEGER NOT NULL DEFAULT 0,
    referral_code TEXT UNIQUE NOT NULL,
    referred_by_user_id TEXT,
    last_active_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS receiving_methods (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL,
    account_number TEXT NOT NULL,
    account_holder TEXT NOT NULL,
    instructions TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS subscription_plans (
    id TEXT PRIMARY KEY, -- free | plus | pro
    name TEXT NOT NULL,
    tagline TEXT NOT NULL,
    monthly_price_ngn INTEGER NOT NULL,
    yearly_price_ngn INTEGER NOT NULL,
    monthly_credits INTEGER NOT NULL,
    daily_scan_limit INTEGER NOT NULL,
    features_json TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS credit_packages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    credits INTEGER NOT NULL,
    price_ngn INTEGER NOT NULL,
    description TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS promotions (
    code TEXT PRIMARY KEY,
    discount_percent INTEGER NOT NULL,
    description TEXT NOT NULL,
    applies_to TEXT NOT NULL DEFAULT 'all',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS payment_requests (
    id TEXT PRIMARY KEY,
    payment_reference TEXT UNIQUE NOT NULL,
    user_id TEXT NOT NULL,
    purpose_type TEXT NOT NULL, -- subscription | credits | marketplace | education | organization
    target_id TEXT NOT NULL,
    target_label TEXT NOT NULL,
    billing_cycle TEXT,
    promo_code TEXT,
    gross_amount_ngn INTEGER NOT NULL,
    discount_ngn INTEGER NOT NULL DEFAULT 0,
    payable_amount_ngn INTEGER NOT NULL,
    receiving_method_id TEXT,
    sender_reference TEXT,
    receipt_filename TEXT,
    status TEXT NOT NULL DEFAULT 'awaiting_payment', -- awaiting_payment | payment_submitted | under_review | confirmed | rejected | refunded
    admin_notes TEXT,
    reviewed_by TEXT,
    reviewed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS ledger_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    account_type TEXT NOT NULL, -- wallet | ai_credits | marketplace_earnings | affiliate_earnings | subscription
    direction TEXT NOT NULL, -- credit | debit
    amount INTEGER NOT NULL,
    verse TEXT NOT NULL DEFAULT 'platform',
    reference TEXT NOT NULL,
    idempotency_key TEXT UNIQUE NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS marketplace_products (
    id TEXT PRIMARY KEY,
    seller_id TEXT NOT NULL,
    seller_name TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price_ngn INTEGER NOT NULL,
    delivery_note TEXT NOT NULL,
    resource_url TEXT,
    status TEXT NOT NULL DEFAULT 'published', -- published | suspended | pending_review
    sales_count INTEGER NOT NULL DEFAULT 0,
    rating_avg REAL NOT NULL DEFAULT 0,
    rating_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (seller_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS marketplace_orders (
    id TEXT PRIMARY KEY,
    buyer_id TEXT NOT NULL,
    seller_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    payment_request_id TEXT,
    gross_amount_ngn INTEGER NOT NULL,
    commission_rate INTEGER NOT NULL,
    commission_ngn INTEGER NOT NULL,
    seller_net_ngn INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'fulfilled', -- fulfilled | disputed | refunded
    dispute_reason TEXT,
    dispute_resolution TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (buyer_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES marketplace_products(id)
  );

  CREATE TABLE IF NOT EXISTS marketplace_reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    buyer_id TEXT NOT NULL,
    buyer_name TEXT NOT NULL,
    rating INTEGER NOT NULL,
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(product_id, buyer_id)
  );

  CREATE TABLE IF NOT EXISTS affiliate_conversions (
    id TEXT PRIMARY KEY,
    referrer_id TEXT NOT NULL,
    referred_user_id TEXT NOT NULL,
    payment_request_id TEXT UNIQUE NOT NULL,
    gross_amount_ngn INTEGER NOT NULL,
    commission_rate INTEGER NOT NULL,
    commission_ngn INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'approved', -- approved | reversed
    created_at TEXT NOT NULL,
    FOREIGN KEY (referrer_id) REFERENCES users(id),
    FOREIGN KEY (referred_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    source_account TEXT NOT NULL, -- marketplace_earnings | affiliate_earnings | wallet
    amount_ngn INTEGER NOT NULL,
    destination_provider TEXT NOT NULL,
    destination_account TEXT NOT NULL,
    destination_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | paid
    admin_notes TEXT,
    reviewed_at TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS education_offerings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    kind TEXT NOT NULL, -- course | bootcamp | cbt_pack | mentorship | workshop | competition
    verse TEXT NOT NULL,
    description TEXT NOT NULL,
    price_ngn INTEGER NOT NULL,
    passing_score INTEGER NOT NULL DEFAULT 70,
    questions_json TEXT NOT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS education_enrollments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    offering_id TEXT NOT NULL,
    payment_request_id TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    best_score INTEGER,
    passed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    created_at TEXT NOT NULL,
    UNIQUE(user_id, offering_id)
  );

  CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    verification_code TEXT UNIQUE NOT NULL,
    user_id TEXT NOT NULL,
    recipient_name TEXT NOT NULL,
    offering_id TEXT NOT NULL,
    offering_title TEXT NOT NULL,
    score INTEGER NOT NULL,
    issued_at TEXT NOT NULL,
    revoked INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    org_type TEXT NOT NULL, -- secondary_school | university | academy | training_institute | business | nonprofit
    owner_user_id TEXT NOT NULL,
    plan_tier TEXT NOT NULL DEFAULT 'starter_institution',
    seat_limit INTEGER NOT NULL DEFAULT 25,
    billing_status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS organization_members (
    id TEXT PRIMARY KEY,
    org_id TEXT NOT NULL,
    user_email TEXT NOT NULL,
    user_name TEXT NOT NULL,
    member_role TEXT NOT NULL DEFAULT 'learner', -- org_admin | instructor | learner | employee
    cbt_score INTEGER,
    modules_completed INTEGER NOT NULL DEFAULT 0,
    added_at TEXT NOT NULL,
    UNIQUE(org_id, user_email),
    FOREIGN KEY (org_id) REFERENCES organizations(id)
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    audience TEXT NOT NULL DEFAULT 'all',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS support_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    contact_email TEXT NOT NULL,
    topic TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', -- open | resolved
    admin_reply TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT NOT NULL,
    actor_email TEXT NOT NULL,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    metadata_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

export function nowIso(): string {
  return new Date().toISOString();
}

export function writeAuditLog(params: {
  actorUserId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
}) {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_user_id, actor_email, action, target_type, target_id, metadata_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    params.actorUserId,
    params.actorEmail,
    params.action,
    params.targetType,
    params.targetId,
    JSON.stringify(params.metadata || {}),
    nowIso()
  );
}

export function getSetting(key: string, fallback: string): string {
  const row = db.prepare('SELECT value FROM system_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? fallback;
}

export function setSetting(key: string, value: string) {
  db.prepare(
    `INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, nowIso());
}

export function seedCommerceDefaults() {
  const now = nowIso();

  const settingsCount = (db.prepare('SELECT COUNT(*) as c FROM system_settings').get() as { c: number }).c;
  if (settingsCount === 0) {
    const defaults: Array<[string, string]> = [
      ['marketplace_commission_percent', '15'],
      ['affiliate_commission_percent', '20'],
      ['affiliate_recurring_enabled', '1'],
      ['min_withdrawal_ngn', '2000'],
      ['ai_cost_scanner_explain', '2'],
      ['ai_cost_academy_tutor', '1'],
      ['operating_cost_monthly_ngn', '0'],
      ['payment_gateway_fee_percent', '0'],
      ['admin_claimed', '0'],
    ];
    for (const [k, v] of defaults) {
      setSetting(k, v);
    }
  }

  // Seed initial Nigerian receiving arrangements ONLY if empty — editable in Admin Control Centre
  const recvCount = (db.prepare('SELECT COUNT(*) as c FROM receiving_methods').get() as { c: number }).c;
  if (recvCount === 0) {
    const insertRecv = db.prepare(
      `INSERT INTO receiving_methods (id, provider, account_number, account_holder, instructions, active, sort_order, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    const holder = 'ANIEBIETABASI ENOBONG ETUKUDO';
    insertRecv.run('opay-primary', 'OPay', '9136722295', holder, 'Transfer exact NGN amount and include your Payment Reference in the transfer narration.', 1, now);
    insertRecv.run('palmpay-primary', 'PalmPay', '9136722295', holder, 'Transfer exact NGN amount via PalmPay app or bank NIP and submit your session ID / reference.', 2, now);
    insertRecv.run('moniepoint-primary', 'Moniepoint', '9136722295', holder, 'Send exact NGN amount to Moniepoint MFB and upload receipt or enter reference.', 3, now);
    insertRecv.run('opay-secondary', 'OPay (Alternative)', '8140473040', holder, 'Backup OPay receiving account. Include Payment Reference in transfer narration.', 4, now);
  }

  // Seed Subscription Plans
  const plansCount = (db.prepare('SELECT COUNT(*) as c FROM subscription_plans').get() as { c: number }).c;
  if (plansCount === 0) {
    const insertPlan = db.prepare(
      `INSERT INTO subscription_plans (id, name, tagline, monthly_price_ngn, yearly_price_ngn, monthly_credits, daily_scan_limit, features_json, active, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    insertPlan.run(
      'free',
      'Free',
      'Essential protection and learning access',
      0,
      0,
      25,
      5,
      JSON.stringify([
        '5 Vulnerability Scanner checks per day',
        '25 monthly AI credits for Explainer & Tutor',
        'ScamShield heuristic checks & FixIt guides',
        'Opportunity Radar & Business Launchpad core',
      ]),
      now
    );
    insertPlan.run(
      'plus',
      'TECHNOVA Plus',
      'For active learners, freelancers & creators',
      3500,
      35000,
      250,
      30,
      JSON.stringify([
        '30 Vulnerability Scanner checks per day',
        '250 monthly AI credits across EN / Pidgin / Ibibio',
        'Full Cyber Academy pathways & CBT practice packs',
        'Seller privileges on TECHNOVA Marketplace',
        'Priority manual payment & support desk',
      ]),
      now
    );
    insertPlan.run(
      'pro',
      'TECHNOVA Pro',
      'Full commercial, builder & SME suite',
      9500,
      95000,
      1000,
      150,
      JSON.stringify([
        '150 Vulnerability Scanner checks per day',
        '1,000 monthly AI credits across all AI assistants',
        'Priority Marketplace placement & lower fee eligibility',
        'Institutional seat starter & API Hub early access',
        'Verifiable professional certification assessments',
      ]),
      now
    );
  }

  // Seed AI Credit Packages
  const pkgCount = (db.prepare('SELECT COUNT(*) as c FROM credit_packages').get() as { c: number }).c;
  if (pkgCount === 0) {
    const insertPkg = db.prepare(
      `INSERT INTO credit_packages (id, name, credits, price_ngn, description, active, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    );
    insertPkg.run('credits-100', 'Starter 100 Credits', 100, 1500, '100 unified AI credits across Scanner Explainer & AI Tutor.', now);
    insertPkg.run('credits-500', 'Builder 500 Credits', 500, 6000, '500 AI credits for regular audits, tutoring & study sessions.', now);
    insertPkg.run('credits-2000', 'Studio 2,000 Credits', 2000, 20000, '2,000 AI credits for agencies, teams, and schools.', now);
  }

  // Seed Promotions
  const promoCount = (db.prepare('SELECT COUNT(*) as c FROM promotions').get() as { c: number }).c;
  if (promoCount === 0) {
    db.prepare(
      `INSERT INTO promotions (code, discount_percent, description, applies_to, active, created_at)
       VALUES (?, ?, ?, ?, 1, ?)`
    ).run('LAUNCH20', 20, '20% Launch discount on TECHNOVA Plus, Pro, and Credit Packs', 'all', now);
  }

  // Seed Platform System Seller + Initial Marketplace Products
  const systemUser = db.prepare('SELECT id FROM users WHERE id = ?').get('technova-official') as { id: string } | undefined;
  if (!systemUser) {
    db.prepare(
      `INSERT INTO users (id, email, full_name, role, subscription_tier, ai_credits_balance, referral_code, last_active_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run('technova-official', 'catalog@technova.ng', 'TECHNOVA Digital Press', 'seller', 'pro', 0, 'TN-OFFICIAL', now, now);
  }

  const mktCount = (db.prepare('SELECT COUNT(*) as c FROM marketplace_products').get() as { c: number }).c;
  if (mktCount === 0) {
    const insProd = db.prepare(
      `INSERT INTO marketplace_products (id, seller_id, seller_name, title, category, description, price_ngn, delivery_note, resource_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`
    );
    insProd.run(
      'prod-ng-sme-kit',
      'technova-official',
      'TECHNOVA Digital Press',
      'Nigerian SME Cyber Hygiene & POS Fraud Playbook (PDF)',
      'E-Books',
      'Practical checklist for Nigerian shop owners, POS agents, and remote teams covering alert verification, WhatsApp 2FA, and backup drills.',
      2500,
      'Instant access inside Purchase History upon payment confirmation.',
      '/work?tab=resources',
      now
    );
    insProd.run(
      'prod-sec-headers-starter',
      'technova-official',
      'TECHNOVA Digital Press',
      'Production Security Headers & CSP Middleware Pack (Node/Express + Nginx)',
      'Source Code',
      'Drop-in TypeScript and Nginx configuration templates for HSTS, CSP nonces, secure cookies, and SSRF URL validation.',
      5000,
      'Delivered as structured implementation guide & config bundle after payment confirmation.',
      '/scanner',
      now
    );
    insProd.run(
      'prod-waec-stem-pack',
      'technova-official',
      'TECHNOVA Digital Press',
      'JAMB / WAEC Digital Literacy & Computing Study Kit',
      'Educational Resources',
      'Focused practice pack covering networking, cybersecurity basics, binary logic, and web fundamentals.',
      3000,
      'Unlocked in Marketplace purchases upon manual verification.',
      '/academy',
      now
    );
  }

  // Seed / refresh default Education & Verifiable Assessments additively (preserves user enrollments & certificates)
  const upsertEdu = db.prepare(
    `INSERT INTO education_offerings (id, title, kind, verse, description, price_ngn, passing_score, questions_json, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       description = excluded.description,
       passing_score = excluded.passing_score,
       questions_json = excluded.questions_json`
  );

  upsertEdu.run(
    'edu-cyber-foundations',
    'Nigerian Digital Defence & Anti-Fraud Foundations Assessment',
    'cbt_pack',
    'Cyber Academy',
    'Comprehensive assessment covering phishing & SMS bank-alert fraud prevention, HTTP security headers, cookie hardening, MFA, safe payment verification, and account recovery. Passing (≥ 67%) issues a verifiable TECHNOVA certificate.',
    0,
    67,
    JSON.stringify([
      {
        id: 'q1',
        prompt: 'A customer shows an SMS credit alert on their phone at a busy shop. What is the safest way to confirm payment?',
        options: [
          'Release goods immediately if the SMS sender shows a bank name',
          'Verify the settled balance directly inside your own official bank app or POS settlement log',
          'Ask the customer to forward their SMS alert to WhatsApp',
        ],
        correctIndex: 1,
        explanation: 'Fake alert apps spoof SMS sender names easily. Always confirm settled funds directly inside your own banking app or merchant dashboard.',
      },
      {
        id: 'q2',
        prompt: 'Which HTTP response header restricts which scripts and origins are allowed to execute in the browser to mitigate XSS?',
        options: ['X-Powered-By', 'Content-Security-Policy', 'Server-Timing'],
        correctIndex: 1,
        explanation: 'Content-Security-Policy (CSP) defines trusted script, style, and resource origins to neutralize injected script execution.',
      },
      {
        id: 'q3',
        prompt: 'Why should an authentication session cookie include HttpOnly and Secure flags?',
        options: [
          'To make the cookie readable by client-side JavaScript ads',
          'To block JavaScript access via document.cookie and restrict transmission to HTTPS',
          'To disable TLS certificate validation on local networks',
        ],
        correctIndex: 1,
        explanation: 'HttpOnly blocks XSS scripts from reading the session token via document.cookie; Secure ensures transmission strictly over TLS/HTTPS.',
      },
      {
        id: 'q4',
        prompt: 'A caller claiming to be your bank asks for the 6-digit OTP just sent to your phone to "block a fraudulent debit". What should you do?',
        options: [
          'Read the OTP aloud quickly so they can lock the account',
          'Hang up immediately and contact your bank only via its official in-app support or verified number',
          'Forward the OTP via SMS to their alternate number',
        ],
        correctIndex: 1,
        explanation: 'Legitimate bank staff never request OTPs, PINs, or CVVs. Sharing an OTP hands attackers immediate control of your transfer or account.',
      },
      {
        id: 'q5',
        prompt: 'Which password practice provides the strongest protection against credential-stuffing attacks?',
        options: [
          'Reusing one complex password across email, banking, and social apps',
          'Using a unique long passphrase per service stored in a reputable password manager plus MFA',
          'Adding "2025!" to the end of your previous password',
        ],
        correctIndex: 1,
        explanation: 'Unique passwords prevent one site’s breach from unlocking others, while MFA blocks stolen-password logins.',
      },
      {
        id: 'q6',
        prompt: 'What is the most reliable sign of a look-alike phishing URL targeting a payment platform?',
        options: [
          'The page displays a green padlock icon only',
          'The registered domain name contains typos, extra hyphens, or unexpected TLDs instead of the official domain',
          'The logo looks sharp and modern on mobile',
        ],
        correctIndex: 1,
        explanation: 'HTTPS padlocks only encrypt traffic—phishers obtain free TLS certificates too. Always inspect the exact registered root domain.',
      },
    ]),
    now
  );

  upsertEdu.run(
    'edu-appsec-bootcamp',
    'Practical Web AppSec & Defensive Engineering Bootcamp Assessment',
    'bootcamp',
    'CyberVerse',
    'Deep-dive defensive engineering assessment covering SSRF mitigation, SQL injection parameterization, secret hygiene, CORS allowlists, cookie hardening, and object-level API authorization (IDOR).',
    7500,
    75,
    JSON.stringify([
      {
        id: 'b1',
        prompt: 'Before a backend fetches a user-supplied URL, what must SSRF protection reject?',
        options: [
          'All HTTPS URLs with paths',
          'Loopback, link-local metadata (169.254.169.254), and RFC1918 private IPs after DNS resolution',
          'Only URLs ending in .com',
        ],
        correctIndex: 1,
        explanation: 'Resolving DNS first and rejecting private, loopback, and cloud-metadata IP ranges prevents internal network pivoting and credential theft.',
      },
      {
        id: 'b2',
        prompt: 'Where should live payment gateway secrets and Gemini API keys reside?',
        options: [
          'In server environment variables only, never in frontend Vite bundles',
          'In localStorage so offline users can inspect them',
          'Inside HTML meta tags',
        ],
        correctIndex: 0,
        explanation: 'Browser bundles are publicly readable. Keep private credentials strictly server-side behind authenticated proxy routes.',
      },
      {
        id: 'b3',
        prompt: 'Which pattern reliably eliminates SQL Injection in Node.js database queries?',
        options: [
          'String concatenation after trimming whitespace',
          'Parameterized prepared statements with bound placeholder parameters (?)',
          'Hiding the SQL table name inside a frontend constant',
        ],
        correctIndex: 1,
        explanation: 'Bound parameters strictly separate SQL query syntax from user-supplied values so inputs can never alter query logic.',
      },
      {
        id: 'b4',
        prompt: 'Why is combining Access-Control-Allow-Origin: * (or arbitrary reflected origins) with Allow-Credentials: true dangerous?',
        options: [
          'It slows down CSS grid rendering',
          'It enables malicious third-party websites to read authenticated API responses from a victim’s browser',
          'It blocks mobile browsers from loading images',
        ],
        correctIndex: 1,
        explanation: 'Only explicitly allowlisted HTTPS origins should ever receive credentialed CORS responses.',
      },
      {
        id: 'b5',
        prompt: 'An authenticated user modifies `/api/orders/1042` to `/api/orders/1041` and views another customer’s receipt. What flaw is this?',
        options: ['Cross-Site Scripting (XSS)', 'Broken Object-Level Authorization (IDOR)', 'Clickjacking'],
        correctIndex: 1,
        explanation: 'Every object route must enforce server-side ownership checks (`WHERE id = ? AND user_id = ?`) in addition to login checks.',
      },
      {
        id: 'b6',
        prompt: 'Which header prevents browsers from MIME-sniffing a user-uploaded text file into executable JavaScript?',
        options: ['X-Content-Type-Options: nosniff', 'Accept-Language: en-NG', 'Keep-Alive: timeout=5'],
        correctIndex: 0,
        explanation: 'X-Content-Type-Options: nosniff forces browsers to strictly honour the declared Content-Type header.',
      },
    ]),
    now
  );

  upsertEdu.run(
    'edu-cbt-waec-prep',
    'EduVerse Complete JAMB & WAEC Readiness Track',
    'course',
    'EduVerse / QuizVerse',
    'Structured readiness certification covering all 25 official JAMB UTME subjects and 44 WAEC WASSCE subjects (Core, Sciences, Arts, Business & Trade) with exam strategy, syllabus mastery, and cross-subject speed checks.',
    2000,
    70,
    JSON.stringify([
      {
        id: 'c1',
        prompt: 'In Use of English concord: "Neither the teacher nor the students ______ informed about the sudden timetable change."',
        options: ['was', 'were', 'is'],
        correctIndex: 1,
        explanation: 'With "neither ... nor", the verb agrees with the nearer noun phrase ("the students" — plural), so "were" is correct.',
      },
      {
        id: 'c2',
        prompt: 'In Mathematics, if 2^(x + 1) = 32, what is the value of x?',
        options: ['3', '4', '5'],
        correctIndex: 1,
        explanation: '32 = 2⁵, so x + 1 = 5 ⇒ x = 4.',
      },
      {
        id: 'c3',
        prompt: 'In Physics, which wave property remains constant when light refracts from air into glass?',
        options: ['Wavelength', 'Frequency', 'Speed'],
        correctIndex: 1,
        explanation: 'Frequency depends solely on the source and stays constant during refraction.',
      },
      {
        id: 'c4',
        prompt: 'In Chemistry, what is the pH of a 0.01 mol/dm³ HCl solution?',
        options: ['1', '2', '12'],
        correctIndex: 1,
        explanation: '0.01 M = 10⁻² M H⁺, so pH = −log₁₀(10⁻²) = 2.',
      },
      {
        id: 'c5',
        prompt: 'In Economics, a tax whose percentage rate rises as the taxpayer’s income increases is called:',
        options: ['Regressive tax', 'Proportional tax', 'Progressive tax'],
        correctIndex: 2,
        explanation: 'Progressive taxation applies higher marginal rates to higher income brackets.',
      },
      {
        id: 'c6',
        prompt: 'In Computer Studies, which protocol encrypts web traffic between a browser and server?',
        options: ['FTP', 'HTTPS (TLS)', 'Telnet'],
        correctIndex: 1,
        explanation: 'HTTPS layers HTTP over TLS for confidentiality, integrity, and server identity verification.',
      },
    ]),
    now
  );

  upsertEdu.run(
    'edu-fullstack-web',
    'Full-Stack TypeScript, React & REST API Engineering Track',
    'course',
    'TechLabs / DevForge',
    'Free engineering certification testing HTTP semantics, React state architecture, RESTful status codes, database indexing, and production deployment hygiene.',
    0,
    67,
    JSON.stringify([
      {
        id: 'fs1',
        prompt: 'Which HTTP status code properly indicates that a client request succeeded and created a new server resource?',
        options: ['200 OK', '201 Created', '404 Not Found'],
        correctIndex: 1,
        explanation: '201 Created communicates successful creation (commonly paired with POST requests).',
      },
      {
        id: 'fs2',
        prompt: 'Why should React list items use stable unique IDs rather than array indices as the `key` prop when rows can reorder?',
        options: [
          'Array indices cause TypeScript compilation failures',
          'Stable IDs prevent React from mismatching component state and DOM nodes during insertions or deletions',
          'Keys are only needed for CSS styling',
        ],
        correctIndex: 1,
        explanation: 'Stable unique keys let React reconcile list changes accurately without corrupting input/focus state.',
      },
      {
        id: 'fs3',
        prompt: 'What is the main benefit of adding an index on a frequently queried SQL column like `user_id`?',
        options: [
          'It encrypts the database file automatically',
          'It speeds up read lookups (`WHERE user_id = ?`) without full table scans',
          'It removes the need for backups',
        ],
        correctIndex: 1,
        explanation: 'B-tree indexes reduce lookup complexity dramatically for filtered queries and joins.',
      },
      {
        id: 'fs4',
        prompt: 'Which HTTP method is designed to be idempotent for replacing or updating an existing resource cleanly?',
        options: ['POST', 'PUT', 'CONNECT'],
        correctIndex: 1,
        explanation: 'Repeating an identical PUT request yields the same resulting resource state.',
      },
      {
        id: 'fs5',
        prompt: 'In TypeScript, what advantage does `strict: true` provide during builds?',
        options: [
          'It catches null/undefined bugs, implicit any types, and unsafe mismatches at compile time',
          'It shrinks PNG images automatically',
          'It replaces unit tests completely',
        ],
        correctIndex: 0,
        explanation: 'Strict mode eliminates entire classes of runtime TypeErrors before code ships.',
      },
      {
        id: 'fs6',
        prompt: 'When self-hosting a Node.js + SQLite web app in Docker, why must `/app/data` be mounted as a persistent volume?',
        options: [
          'To make fonts load faster',
          'To prevent container rebuilds or restarts from wiping the SQLite database file',
          'To bypass HTTPS requirements',
        ],
        correctIndex: 1,
        explanation: 'Container filesystems are ephemeral; mounting `/app/data` ensures database persistence across upgrades.',
      },
    ]),
    now
  );

  upsertEdu.run(
    'edu-sme-digital-ops',
    'Nigerian SME Digital Operations, Pricing & Consumer Trust Track',
    'cbt_pack',
    'Business Launchpad',
    'Practical business literacy track covering CAC registration basics, Naira gross margin vs markup, invoice hygiene, FCCPC consumer rights, and scam-resistant merchant operations.',
    0,
    67,
    JSON.stringify([
      {
        id: 'sm1',
        prompt: 'A product costs ₦8,000 to source and sells for ₦10,000. What is the gross PROFIT MARGIN percentage?',
        options: ['20%', '25%', '80%'],
        correctIndex: 0,
        explanation: 'Margin = Profit / Selling Price = 2,000 / 10,000 = 20%. (Markup on cost is 2,000 / 8,000 = 25%.)',
      },
      {
        id: 'sm2',
        prompt: 'Which official Nigerian portal handles Business Name and Limited Liability Company (LLC) registration?',
        options: ['pre.cac.gov.ng', 'social-media-agent.ng', 'whatsapp-cac-fast.com'],
        correctIndex: 0,
        explanation: 'Always register directly via the official Corporate Affairs Commission portal (pre.cac.gov.ng) and keep your Status Report safe.',
      },
      {
        id: 'sm3',
        prompt: 'Which practice keeps SME bookkeeping audit-ready for loans, grants, and tax filing?',
        options: [
          'Mixing personal spending and shop cash inside one unregistered account',
          'Separating business bank accounts, issuing numbered invoices, and logging daily expenses',
          'Deleting bank alerts every Friday',
        ],
        correctIndex: 1,
        explanation: 'Clear separation of business and personal cashflow makes profitability transparent and verifiable.',
      },
      {
        id: 'sm4',
        prompt: 'Under basic bookkeeping, Working Capital equals:',
        options: [
          'Current Assets minus Current Liabilities',
          'Total Sales plus Rent',
          'Fixed Assets minus Depreciation only',
        ],
        correctIndex: 0,
        explanation: 'Positive working capital ensures the business can meet short-term supplier and payroll obligations.',
      },
      {
        id: 'sm5',
        prompt: 'Which federal commission protects Nigerian consumers against deceptive pricing, defective goods, and abusive digital lending?',
        options: ['FCCPC', 'WAEC', 'FRSC'],
        correctIndex: 0,
        explanation: 'The Federal Competition and Consumer Protection Commission (FCCPC) enforces fair trade and consumer rights.',
      },
      {
        id: 'sm6',
        prompt: 'A vendor demands an upfront transfer to a personal account before providing a verifiable CAC number, invoice, or shop address. Best action:',
        options: [
          'Send half the money immediately to lock the deal',
          'Pause, verify vendor identity independently, and use traceable milestone/escrow terms',
          'Share your bank card PIN to verify seriousness',
        ],
        correctIndex: 1,
        explanation: 'Unverified upfront transfers to personal accounts are the #1 source of B2B and marketplace fraud.',
      },
    ]),
    now
  );
}

seedCommerceDefaults();
