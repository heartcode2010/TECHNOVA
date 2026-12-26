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

  // Seed Education & Verifiable Assessments
  const eduCount = (db.prepare('SELECT COUNT(*) as c FROM education_offerings').get() as { c: number }).c;
  if (eduCount === 0) {
    const insEdu = db.prepare(
      `INSERT INTO education_offerings (id, title, kind, verse, description, price_ngn, passing_score, questions_json, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    insEdu.run(
      'edu-cyber-foundations',
      'Nigerian Digital Defence & Anti-Fraud Foundations Assessment',
      'cbt_pack',
      'Cyber Academy',
      'Timed assessment covering phishing recognition, bank alert fraud prevention, HTTP security headers, and account recovery. Passing (>= 67%) issues a verifiable TECHNOVA certificate record.',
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
        },
        {
          id: 'q2',
          prompt: 'Which HTTP response header helps restrict which scripts and origins are allowed to execute in the browser to mitigate XSS?',
          options: ['X-Powered-By', 'Content-Security-Policy', 'Server-Timing'],
          correctIndex: 1,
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
        },
      ]),
      now
    );
    insEdu.run(
      'edu-appsec-bootcamp',
      'Practical Web AppSec & Defensive Engineering Bootcamp Assessment',
      'bootcamp',
      'CyberVerse',
      'Paid deep-dive defensive assessment covering SSRF mitigation, secret hygiene, cookie hardening, and API authorization.',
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
        },
      ]),
      now
    );
    insEdu.run(
      'edu-cbt-waec-prep',
      'EduVerse + QuizVerse CBT Mastery Subscription Track',
      'course',
      'EduVerse / QuizVerse',
      'Structured Nigerian exam-prep practice track with timed computer-based test simulations.',
      2000,
      70,
      JSON.stringify([
        {
          id: 'c1',
          prompt: 'Which protocol encrypts web traffic between a browser and server?',
          options: ['FTP', 'HTTPS (TLS)', 'Telnet'],
          correctIndex: 1,
        },
        {
          id: 'c2',
          prompt: 'What is the primary purpose of multi-factor authentication (MFA)?',
          options: [
            'Speeding up CSS rendering',
            'Requiring a second independent verification factor beyond a password',
            'Removing HTTPS certificates',
          ],
          correctIndex: 1,
        },
      ]),
      now
    );
  }
}

seedCommerceDefaults();
