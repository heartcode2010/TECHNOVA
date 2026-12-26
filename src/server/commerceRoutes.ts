import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { db, RECEIPTS_DIR, nowIso, getSetting, setSetting, writeAuditLog } from './commerceDb';
import {
  type AuthedRequest,
  hashPassword,
  verifyPassword,
  signSessionToken,
  generateReferralCode,
  getUserById,
  optionalAuth,
  requireAuth,
  requireAdmin,
  getAdminBootstrapStatus,
} from './authService';

const FORBIDDEN_PRODUCT_TERMS = [
  'cracked',
  'pirated',
  'nulled',
  'stolen',
  'carding',
  'malware',
  'ransomware',
  'keylogger',
  'phishing kit',
  'rat trojan',
  'doxxing',
];

function validateUploadedReceipt(dataUrl: string): { ext: string; buffer: Buffer } | null {
  const match = /^data:(image\/png|image\/jpeg|image\/webp|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length === 0 || buffer.length > 3.5 * 1024 * 1024) return null;

  if (mime === 'image/png' && buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) {
    return { ext: 'png', buffer };
  }
  if (mime === 'image/jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8) {
    return { ext: 'jpg', buffer };
  }
  if (mime === 'image/webp' && buffer.subarray(0, 4).toString('ascii') === 'RIFF') {
    return { ext: 'webp', buffer };
  }
  if (mime === 'application/pdf' && buffer.subarray(0, 4).toString('ascii') === '%PDF') {
    return { ext: 'pdf', buffer };
  }
  return null;
}

export function deductAiCreditsIdempotent(params: {
  userId: string;
  cost: number;
  verse: string;
  idempotencyKey: string;
  description: string;
}): { ok: boolean; remaining: number; message?: string } {
  const existing = db
    .prepare('SELECT id FROM ledger_entries WHERE idempotency_key = ?')
    .get(params.idempotencyKey) as { id: string } | undefined;

  if (existing) {
    const u = getUserById(params.userId);
    return { ok: true, remaining: u?.ai_credits_balance ?? 0 };
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db.prepare('SELECT ai_credits_balance FROM users WHERE id = ?').get(params.userId) as
      | { ai_credits_balance: number }
      | undefined;
    if (!row) {
      db.exec('ROLLBACK');
      return { ok: false, remaining: 0, message: 'User account not found.' };
    }
    if (row.ai_credits_balance < params.cost) {
      db.exec('ROLLBACK');
      return {
        ok: false,
        remaining: row.ai_credits_balance,
        message: `Insufficient AI credits (${row.ai_credits_balance} available, ${params.cost} required). Top up credits or upgrade your plan.`,
      };
    }

    const nextBalance = row.ai_credits_balance - params.cost;
    db.prepare('UPDATE users SET ai_credits_balance = ? WHERE id = ?').run(nextBalance, params.userId);
    db.prepare(
      `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
       VALUES (?, ?, 'ai_credits', 'debit', ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.userId,
      params.cost,
      params.verse,
      params.idempotencyKey,
      params.idempotencyKey,
      params.description,
      nowIso()
    );
    db.exec('COMMIT');
    return { ok: true, remaining: nextBalance };
  } catch (err) {
    db.exec('ROLLBACK');
    return {
      ok: false,
      remaining: 0,
      message: err instanceof Error ? err.message : 'Unable to deduct AI credits.',
    };
  }
}

export function createCommerceRouter() {
  const router = express.Router();

  // ================= AUTHENTICATION & ACCOUNT ROUTES =================
  router.post('/auth/register', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '+234 ').trim().slice(0, 24);
    const state = String(req.body?.state || 'Lagos').trim().slice(0, 40);
    const referralCodeInput = String(req.body?.referralCode || '').trim().toUpperCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
    }
    if (fullName.length < 2 || fullName.length > 80) {
      return res.status(400).json({ success: false, message: 'Enter your full name (2–80 characters).' });
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    let referredByUserId: string | null = null;
    if (referralCodeInput) {
      const refOwner = db
        .prepare('SELECT id, email FROM users WHERE referral_code = ?')
        .get(referralCodeInput) as { id: string; email: string } | undefined;
      if (refOwner && refOwner.email.toLowerCase() !== email) {
        referredByUserId = refOwner.id;
      }
    }

    const id = crypto.randomUUID();
    const now = nowIso();
    const myRefCode = generateReferralCode(fullName);

    db.prepare(
      `INSERT INTO users (id, email, full_name, phone, state, password_hash, role, subscription_tier, ai_credits_balance, referral_code, referred_by_user_id, last_active_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'user', 'free', 25, ?, ?, ?, ?)`
    ).run(id, email, fullName, phone, state, hashPassword(password), myRefCode, referredByUserId, now, now);

    db.prepare(
      `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
       VALUES (?, ?, 'ai_credits', 'credit', 25, 'platform', ?, ?, 'Monthly starter free AI credits grant', ?)`
    ).run(crypto.randomUUID(), id, `WELCOME-${id.slice(0, 8)}`, `welcome-credits-${id}`, now);

    writeAuditLog({
      actorUserId: id,
      actorEmail: email,
      action: 'user_registered',
      targetType: 'user',
      targetId: id,
      metadata: { referredByUserId },
    });

    const user = getUserById(id)!;
    const token = signSessionToken(id, { userAgent: req.headers['user-agent'], ip: String(req.headers['x-forwarded-for'] || req.ip || '') });
    return res.status(201).json({ success: true, token, user });
  });

  router.post('/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email) as
      | { id: string; password_hash: string | null }
      | undefined;

    if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(nowIso(), row.id);
    const user = getUserById(row.id)!;
    const token = signSessionToken(row.id, { userAgent: req.headers['user-agent'], ip: String(req.headers['x-forwarded-for'] || req.ip || '') });
    return res.json({ success: true, token, user });
  });

  router.get('/auth/me', optionalAuth, (req: AuthedRequest, res) => {
    const bootstrap = getAdminBootstrapStatus();
    if (!req.user) {
      return res.json({ success: true, authenticated: false, user: null, adminBootstrap: bootstrap });
    }
    return res.json({ success: true, authenticated: true, user: req.user, adminBootstrap: bootstrap });
  });

  router.patch('/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const fullName = String(req.body?.fullName ?? user.full_name).trim().slice(0, 80);
    const phone = String(req.body?.phone ?? user.phone).trim().slice(0, 24);
    const state = String(req.body?.state ?? user.state).trim().slice(0, 40);
    const focusRole = String(req.body?.focusRole ?? user.focus_role).trim().slice(0, 80);

    db.prepare('UPDATE users SET full_name = ?, phone = ?, state = ?, focus_role = ? WHERE id = ?').run(
      fullName || user.full_name,
      phone,
      state,
      focusRole,
      user.id
    );
    return res.json({ success: true, user: getUserById(user.id) });
  });

  router.post('/auth/claim-admin', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const passcode = String(req.body?.passcode || '').trim();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (envPasscode) {
      if (passcode !== envPasscode) {
        return res.status(403).json({ success: false, message: 'Invalid administrator passcode.' });
      }
    } else {
      const alreadyClaimed = getSetting('admin_claimed', '0') === '1';
      if (alreadyClaimed && user.role !== 'admin') {
        return res.status(403).json({
          success: false,
          message: 'Administrator access has already been claimed. Sign in as the existing administrator.',
        });
      }
      setSetting('admin_claimed', '1');
    }

    db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', user.id);
    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'admin_claimed',
      targetType: 'user',
      targetId: user.id,
    });
    return res.json({ success: true, user: getUserById(user.id) });
  });

  // ================= PUBLIC WEBSITE CATALOG (NO BANK DETAILS EXPOSED!) =================
  router.get('/public/catalog', (_req, res) => {
    const plans = db.prepare('SELECT * FROM subscription_plans WHERE active = 1 ORDER BY monthly_price_ngn ASC').all();
    const creditPackages = db.prepare('SELECT * FROM credit_packages WHERE active = 1 ORDER BY price_ngn ASC').all();
    const products = db
      .prepare(
        `SELECT id, seller_id, seller_name, title, category, description, price_ngn, sales_count, rating_avg, rating_count, created_at
         FROM marketplace_products WHERE status = 'published' ORDER BY sales_count DESC, created_at DESC`
      )
      .all();
    const education = db
      .prepare(
        `SELECT id, title, kind, verse, description, price_ngn, passing_score, created_at
         FROM education_offerings WHERE active = 1 ORDER BY price_ngn ASC`
      )
      .all();
    const announcements = db
      .prepare('SELECT id, title, body, audience, created_at FROM announcements WHERE active = 1 ORDER BY created_at DESC LIMIT 5')
      .all();

    let distribution: Record<string, unknown> = {};
    try {
      const distPath = path.resolve(process.cwd(), 'app-distribution.config.json');
      if (fs.existsSync(distPath)) {
        distribution = JSON.parse(fs.readFileSync(distPath, 'utf8'));
      }
    } catch {
      distribution = {};
    }

    const aiCosts = {
      scannerExplain: Number(getSetting('ai_cost_scanner_explain', '2')),
      academyTutor: Number(getSetting('ai_cost_academy_tutor', '1')),
    };

    res.json({
      success: true,
      plans,
      creditPackages,
      products,
      education,
      announcements,
      aiCosts,
      distribution,
    });
  });

  router.get('/public/certificates/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const cert = db
      .prepare(
        `SELECT verification_code, recipient_name, offering_title, score, issued_at, revoked
         FROM certificates WHERE verification_code = ?`
      )
      .get(code) as
      | {
          verification_code: string;
          recipient_name: string;
          offering_title: string;
          score: number;
          issued_at: string;
          revoked: number;
        }
      | undefined;

    if (!cert) {
      return res.status(404).json({ success: false, message: 'No certificate found for that verification code.' });
    }
    return res.json({ success: true, certificate: cert });
  });

  router.post('/public/support', optionalAuth, (req: AuthedRequest, res) => {
    const email = String(req.body?.email || req.user?.email || '').trim();
    const topic = String(req.body?.topic || 'General Support').trim().slice(0, 80);
    const message = String(req.body?.message || '').trim().slice(0, 2000);
    if (!email || !message) {
      return res.status(400).json({ success: false, message: 'Email and message are required.' });
    }
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO support_requests (id, user_id, contact_email, topic, message, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?)`
    ).run(id, req.user?.id || null, email, topic, message, nowIso());
    return res.status(201).json({ success: true, ticketId: id });
  });

  // ================= AUTHENTICATED CHECKOUT, WALLET, PAYMENTS & RECEIPTS =================
  router.get('/commerce/receiving-methods', requireAuth, (_req, res) => {
    const methods = db
      .prepare('SELECT id, provider, account_number, account_holder, instructions FROM receiving_methods WHERE active = 1 ORDER BY sort_order ASC')
      .all();
    res.json({ success: true, methods });
  });

  router.get('/commerce/overview', requireAuth, (req: AuthedRequest, res) => {
    const uid = req.user!.id;
    const payments = db
      .prepare('SELECT * FROM payment_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
      .all(uid);
    const ledger = db
      .prepare('SELECT * FROM ledger_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT 80')
      .all(uid);
    const orders = db
      .prepare(
        `SELECT o.*, p.title as product_title, p.category, p.delivery_note, p.resource_url
         FROM marketplace_orders o
         JOIN marketplace_products p ON p.id = o.product_id
         WHERE o.buyer_id = ? ORDER BY o.created_at DESC`
      )
      .all(uid);
    const sellerProducts = db
      .prepare('SELECT * FROM marketplace_products WHERE seller_id = ? ORDER BY created_at DESC')
      .all(uid);
    const enrollments = db
      .prepare(
        `SELECT e.*, ed.title, ed.kind, ed.verse, ed.passing_score
         FROM education_enrollments e
         JOIN education_offerings ed ON ed.id = e.offering_id
         WHERE e.user_id = ?`
      )
      .all(uid);
    const certificates = db.prepare('SELECT * FROM certificates WHERE user_id = ? ORDER BY issued_at DESC').all(uid);
    const referrals = db
      .prepare('SELECT id, full_name, subscription_tier, created_at FROM users WHERE referred_by_user_id = ? ORDER BY created_at DESC')
      .all(uid);
    const affiliateConversions = db
      .prepare('SELECT * FROM affiliate_conversions WHERE referrer_id = ? ORDER BY created_at DESC')
      .all(uid);
    const withdrawals = db
      .prepare('SELECT * FROM withdrawal_requests WHERE user_id = ? ORDER BY created_at DESC')
      .all(uid);

    res.json({
      success: true,
      user: getUserById(uid),
      affiliateRatePercent: Number(getSetting('affiliate_commission_percent', '20')),
      marketplaceCommissionPercent: Number(getSetting('marketplace_commission_percent', '15')),
      minWithdrawalNgn: Number(getSetting('min_withdrawal_ngn', '2000')),
      payments,
      ledger,
      orders,
      sellerProducts,
      enrollments,
      certificates,
      referrals,
      affiliateConversions,
      withdrawals,
    });
  });

  router.post('/commerce/checkout', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const purposeType = String(req.body?.purposeType || '');
    const targetId = String(req.body?.targetId || '');
    const billingCycle = String(req.body?.billingCycle || 'monthly') === 'yearly' ? 'yearly' : 'monthly';
    const promoCodeInput = String(req.body?.promoCode || '').trim().toUpperCase();

    let grossAmount = 0;
    let targetLabel = '';

    if (purposeType === 'subscription') {
      const plan = db
        .prepare('SELECT * FROM subscription_plans WHERE id = ? AND active = 1')
        .get(targetId) as { id: string; name: string; monthly_price_ngn: number; yearly_price_ngn: number } | undefined;
      if (!plan || plan.id === 'free') {
        return res.status(400).json({ success: false, message: 'Select Plus or Pro for paid subscription checkout.' });
      }
      grossAmount = billingCycle === 'yearly' ? plan.yearly_price_ngn : plan.monthly_price_ngn;
      targetLabel = `${plan.name} (${billingCycle})`;
    } else if (purposeType === 'credits') {
      const pkg = db
        .prepare('SELECT * FROM credit_packages WHERE id = ? AND active = 1')
        .get(targetId) as { id: string; name: string; price_ngn: number } | undefined;
      if (!pkg) return res.status(404).json({ success: false, message: 'Credit package not found.' });
      grossAmount = pkg.price_ngn;
      targetLabel = pkg.name;
    } else if (purposeType === 'marketplace') {
      const prod = db
        .prepare("SELECT * FROM marketplace_products WHERE id = ? AND status = 'published'")
        .get(targetId) as { id: string; title: string; price_ngn: number; seller_id: string } | undefined;
      if (!prod) return res.status(404).json({ success: false, message: 'Marketplace product not available.' });
      if (prod.seller_id === user.id) {
        return res.status(400).json({ success: false, message: 'You cannot purchase your own product listing.' });
      }
      grossAmount = prod.price_ngn;
      targetLabel = prod.title;
    } else if (purposeType === 'education') {
      const edu = db
        .prepare('SELECT * FROM education_offerings WHERE id = ? AND active = 1')
        .get(targetId) as { id: string; title: string; price_ngn: number } | undefined;
      if (!edu) return res.status(404).json({ success: false, message: 'Course or assessment not found.' });
      if (edu.price_ngn === 0) {
        // Free enrollment immediately
        const existingEnroll = db
          .prepare('SELECT id FROM education_enrollments WHERE user_id = ? AND offering_id = ?')
          .get(user.id, edu.id);
        if (!existingEnroll) {
          db.prepare(
            `INSERT INTO education_enrollments (id, user_id, offering_id, status, created_at)
             VALUES (?, ?, ?, 'active', ?)`
          ).run(crypto.randomUUID(), user.id, edu.id, nowIso());
        }
        return res.json({ success: true, freeEnrolled: true });
      }
      grossAmount = edu.price_ngn;
      targetLabel = edu.title;
    } else {
      return res.status(400).json({ success: false, message: 'Unsupported checkout purpose.' });
    }

    let discountNgn = 0;
    let appliedPromo: string | null = null;
    if (promoCodeInput) {
      const promo = db
        .prepare('SELECT * FROM promotions WHERE code = ? AND active = 1')
        .get(promoCodeInput) as { code: string; discount_percent: number } | undefined;
      if (promo) {
        discountNgn = Math.floor((grossAmount * promo.discount_percent) / 100);
        appliedPromo = promo.code;
      }
    }

    const payableAmount = Math.max(100, grossAmount - discountNgn);
    const id = crypto.randomUUID();
    const paymentReference = `TN-PAY-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const now = nowIso();

    db.prepare(
      `INSERT INTO payment_requests (
        id, payment_reference, user_id, purpose_type, target_id, target_label, billing_cycle,
        promo_code, gross_amount_ngn, discount_ngn, payable_amount_ngn, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'awaiting_payment', ?, ?)`
    ).run(
      id,
      paymentReference,
      user.id,
      purposeType,
      targetId,
      targetLabel,
      purposeType === 'subscription' ? billingCycle : null,
      appliedPromo,
      grossAmount,
      discountNgn,
      payableAmount,
      now,
      now
    );

    const methods = db
      .prepare('SELECT id, provider, account_number, account_holder, instructions FROM receiving_methods WHERE active = 1 ORDER BY sort_order ASC')
      .all();

    const payment = db.prepare('SELECT * FROM payment_requests WHERE id = ?').get(id);
    return res.status(201).json({ success: true, payment, methods });
  });

  router.post('/commerce/payments/:id/submit', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const payId = String(req.params.id || '');
    const payment = db
      .prepare('SELECT * FROM payment_requests WHERE id = ? AND user_id = ?')
      .get(payId, user.id) as { id: string; status: string } | undefined;

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment request not found.' });
    }
    if (!['awaiting_payment', 'rejected'].includes(payment.status)) {
      return res.status(400).json({ success: false, message: `Payment cannot be submitted in status "${payment.status}".` });
    }

    const receivingMethodId = String(req.body?.receivingMethodId || '').trim();
    const senderReference = String(req.body?.senderReference || '').trim().slice(0, 120);
    const receiptDataUrl = req.body?.receiptDataUrl ? String(req.body.receiptDataUrl) : '';

    if (!receivingMethodId || !senderReference) {
      return res.status(400).json({
        success: false,
        message: 'Select the receiving provider used and enter your bank/wallet transaction reference.',
      });
    }

    let receiptFilename: string | null = null;
    if (receiptDataUrl) {
      const parsed = validateUploadedReceipt(receiptDataUrl);
      if (!parsed) {
        return res.status(400).json({
          success: false,
          message: 'Receipt must be a valid PNG, JPEG, WEBP, or PDF under 3.5MB.',
        });
      }
      receiptFilename = `${payment.id}-${crypto.randomBytes(4).toString('hex')}.${parsed.ext}`;
      const targetPath = path.resolve(RECEIPTS_DIR, receiptFilename);
      if (!targetPath.startsWith(RECEIPTS_DIR + path.sep)) {
        return res.status(400).json({ success: false, message: 'Invalid receipt path.' });
      }
      fs.writeFileSync(targetPath, parsed.buffer);
    }

    db.prepare(
      `UPDATE payment_requests
       SET receiving_method_id = ?, sender_reference = ?, receipt_filename = COALESCE(?, receipt_filename),
           status = 'under_review', updated_at = ?
       WHERE id = ?`
    ).run(receivingMethodId, senderReference, receiptFilename, nowIso(), payment.id);

    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'payment_claim_submitted',
      targetType: 'payment_request',
      targetId: payment.id,
      metadata: { receivingMethodId, hasReceipt: Boolean(receiptFilename) },
    });

    return res.json({
      success: true,
      payment: db.prepare('SELECT * FROM payment_requests WHERE id = ?').get(payment.id),
    });
  });

  router.get('/commerce/receipts/:filename', requireAuth, (req: AuthedRequest, res) => {
    const filename = path.basename(String(req.params.filename || ''));
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      return res.status(400).json({ success: false, message: 'Invalid receipt filename.' });
    }
    const claim = db
      .prepare('SELECT user_id FROM payment_requests WHERE receipt_filename = ?')
      .get(filename) as { user_id: string } | undefined;

    if (!claim) return res.status(404).json({ success: false, message: 'Receipt not found.' });
    if (claim.user_id !== req.user!.id && req.user!.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const fullPath = path.resolve(RECEIPTS_DIR, filename);
    if (!fullPath.startsWith(RECEIPTS_DIR + path.sep) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, message: 'Receipt file missing.' });
    }
    return res.sendFile(fullPath);
  });

  router.post('/commerce/subscription/cancel', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    if (user.subscription_tier === 'free') {
      return res.status(400).json({ success: false, message: 'Free plan does not require cancellation.' });
    }
    db.prepare('UPDATE users SET subscription_status = ?, pending_downgrade_tier = ? WHERE id = ?').run(
      'cancelled',
      'free',
      user.id
    );
    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'subscription_cancelled',
      targetType: 'user',
      targetId: user.id,
    });
    return res.json({ success: true, user: getUserById(user.id) });
  });

  router.post('/commerce/subscription/downgrade', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const targetTier = String(req.body?.targetTier || 'free');
    if (!['free', 'plus'].includes(targetTier)) {
      return res.status(400).json({ success: false, message: 'Invalid downgrade target.' });
    }
    db.prepare('UPDATE users SET pending_downgrade_tier = ? WHERE id = ?').run(targetTier, user.id);
    return res.json({ success: true, user: getUserById(user.id) });
  });

  // ================= MARKETPLACE ROUTES =================
  router.post('/marketplace/products', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const title = String(req.body?.title || '').trim();
    const category = String(req.body?.category || 'Digital Tools').trim();
    const description = String(req.body?.description || '').trim();
    const priceNgn = Number(req.body?.priceNgn || 0);
    const deliveryNote = String(req.body?.deliveryNote || 'Access instructions shown after payment confirmation.').trim();
    const resourceUrl = String(req.body?.resourceUrl || '').trim();

    if (!['plus', 'pro'].includes(user.subscription_tier) && user.role !== 'admin' && user.role !== 'seller') {
      return res.status(403).json({
        success: false,
        message: 'Upgrade to TECHNOVA Plus or Pro to publish Marketplace products.',
      });
    }
    if (title.length < 4 || description.length < 15 || !Number.isFinite(priceNgn) || priceNgn < 500) {
      return res.status(400).json({
        success: false,
        message: 'Provide a clear title, description (15+ chars), and price of at least ₦500.',
      });
    }
    const lowerCombined = `${title} ${description}`.toLowerCase();
    const blockedTerm = FORBIDDEN_PRODUCT_TERMS.find((t) => lowerCombined.includes(t));
    if (blockedTerm) {
      return res.status(400).json({
        success: false,
        message: `Listing rejected by Marketplace safety policy ("${blockedTerm}" is not permitted).`,
      });
    }

    const id = `prod-${crypto.randomBytes(5).toString('hex')}`;
    db.prepare(
      `INSERT INTO marketplace_products (id, seller_id, seller_name, title, category, description, price_ngn, delivery_note, resource_url, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?)`
    ).run(id, user.id, user.full_name, title, category, description, Math.round(priceNgn), deliveryNote, resourceUrl, nowIso());

    return res.status(201).json({
      success: true,
      product: db.prepare('SELECT * FROM marketplace_products WHERE id = ?').get(id),
    });
  });

  router.post('/marketplace/reviews', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const productId = String(req.body?.productId || '');
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 5))));
    const comment = String(req.body?.comment || '').trim().slice(0, 500);

    const purchased = db
      .prepare("SELECT id FROM marketplace_orders WHERE buyer_id = ? AND product_id = ? AND status = 'fulfilled'")
      .get(user.id, productId);
    if (!purchased) {
      return res.status(403).json({
        success: false,
        message: 'Only verified purchasers can review this product.',
      });
    }

    db.prepare(
      `INSERT INTO marketplace_reviews (id, product_id, buyer_id, buyer_name, rating, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(product_id, buyer_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment`
    ).run(crypto.randomUUID(), productId, user.id, user.full_name, rating, comment, nowIso());

    const stats = db
      .prepare('SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM marketplace_reviews WHERE product_id = ?')
      .get(productId) as { avg_r: number; cnt: number };
    db.prepare('UPDATE marketplace_products SET rating_avg = ?, rating_count = ? WHERE id = ?').run(
      Number((stats.avg_r || 0).toFixed(2)),
      stats.cnt || 0,
      productId
    );
    return res.json({ success: true });
  });

  router.post('/marketplace/orders/:id/dispute', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const orderId = String(req.params.id || '');
    const reason = String(req.body?.reason || '').trim().slice(0, 500);
    if (!reason) return res.status(400).json({ success: false, message: 'Provide a dispute reason.' });

    const order = db
      .prepare('SELECT id FROM marketplace_orders WHERE id = ? AND buyer_id = ?')
      .get(orderId, user.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    db.prepare("UPDATE marketplace_orders SET status = 'disputed', dispute_reason = ? WHERE id = ?").run(reason, orderId);
    return res.json({ success: true });
  });

  // ================= AFFILIATES & WITHDRAWALS =================
  router.post('/affiliates/apply-code', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    if (user.referred_by_user_id) {
      return res.status(400).json({ success: false, message: 'Referral attribution is already locked for this account.' });
    }
    const code = String(req.body?.referralCode || '').trim().toUpperCase();
    const owner = db.prepare('SELECT id FROM users WHERE referral_code = ?').get(code) as { id: string } | undefined;
    if (!owner) return res.status(404).json({ success: false, message: 'Referral code not found.' });
    if (owner.id === user.id) {
      return res.status(400).json({ success: false, message: 'Self-referral is blocked by fraud prevention rules.' });
    }
    db.prepare('UPDATE users SET referred_by_user_id = ? WHERE id = ?').run(owner.id, user.id);
    return res.json({ success: true, referredBy: owner.id });
  });

  router.post('/affiliates/withdrawals', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const sourceAccount = String(req.body?.sourceAccount || 'affiliate_earnings');
    const amountNgn = Math.round(Number(req.body?.amountNgn || 0));
    const provider = String(req.body?.provider || '').trim();
    const accountNumber = String(req.body?.accountNumber || '').trim();
    const accountName = String(req.body?.accountName || '').trim();
    const minWithdraw = Number(getSetting('min_withdrawal_ngn', '2000'));

    if (!['affiliate_earnings', 'marketplace_earnings'].includes(sourceAccount)) {
      return res.status(400).json({ success: false, message: 'Select affiliate or marketplace earnings.' });
    }
    if (!Number.isFinite(amountNgn) || amountNgn < minWithdraw) {
      return res.status(400).json({ success: false, message: `Minimum withdrawal is ₦${minWithdraw.toLocaleString('en-NG')}.` });
    }
    if (!provider || accountNumber.length < 10 || !accountName) {
      return res.status(400).json({ success: false, message: 'Enter valid destination bank/wallet details.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const fresh = db
        .prepare('SELECT affiliate_earnings_ngn, marketplace_earnings_ngn FROM users WHERE id = ?')
        .get(user.id) as { affiliate_earnings_ngn: number; marketplace_earnings_ngn: number };
      const available =
        sourceAccount === 'affiliate_earnings' ? fresh.affiliate_earnings_ngn : fresh.marketplace_earnings_ngn;

      if (available < amountNgn) {
        db.exec('ROLLBACK');
        return res.status(400).json({ success: false, message: 'Requested amount exceeds available earnings.' });
      }

      const col = sourceAccount === 'affiliate_earnings' ? 'affiliate_earnings_ngn' : 'marketplace_earnings_ngn';
      db.prepare(`UPDATE users SET ${col} = ${col} - ? WHERE id = ?`).run(amountNgn, user.id);

      const wid = `WD-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      db.prepare(
        `INSERT INTO withdrawal_requests (id, user_id, source_account, amount_ngn, destination_provider, destination_account, destination_name, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
      ).run(wid, user.id, sourceAccount, amountNgn, provider, accountNumber, accountName, nowIso());

      db.prepare(
        `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
         VALUES (?, ?, ?, 'debit', ?, 'payouts', ?, ?, 'Withdrawal request submitted for admin approval', ?)`
      ).run(crypto.randomUUID(), user.id, sourceAccount, amountNgn, wid, `wd-${wid}`, nowIso());

      db.exec('COMMIT');
      return res.status(201).json({ success: true, withdrawalId: wid });
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Withdrawal failed.' });
    }
  });

  // ================= EDUCATION & VERIFIABLE CERTIFICATES =================
  router.get('/education/assessments/:id', requireAuth, (req: AuthedRequest, res) => {
    const offering = db
      .prepare('SELECT id, title, kind, verse, description, price_ngn, passing_score, questions_json FROM education_offerings WHERE id = ? AND active = 1')
      .get(String(req.params.id || '')) as
      | {
          id: string;
          title: string;
          kind: string;
          verse: string;
          description: string;
          price_ngn: number;
          passing_score: number;
          questions_json: string;
        }
      | undefined;
    if (!offering) return res.status(404).json({ success: false, message: 'Assessment not found.' });

    const enrolled = db
      .prepare('SELECT * FROM education_enrollments WHERE user_id = ? AND offering_id = ?')
      .get(req.user!.id, offering.id);

    if (offering.price_ngn > 0 && !enrolled) {
      return res.status(403).json({ success: false, message: 'Enrollment payment confirmation required first.' });
    }

    const parsedQuestions = (JSON.parse(offering.questions_json) as Array<{ id: string; prompt: string; options: string[] }>).map(
      (q) => ({ id: q.id, prompt: q.prompt, options: q.options })
    );
    return res.json({ success: true, offering: { ...offering, questions: parsedQuestions } });
  });

  router.post('/education/assessments/:id/submit', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const id = String(req.params.id || '');
    const answers = (req.body?.answers || {}) as Record<string, number>;

    const offering = db.prepare('SELECT * FROM education_offerings WHERE id = ? AND active = 1').get(id) as
      | { id: string; title: string; price_ngn: number; passing_score: number; questions_json: string }
      | undefined;
    if (!offering) return res.status(404).json({ success: false, message: 'Assessment not found.' });

    let enrolled = db
      .prepare('SELECT * FROM education_enrollments WHERE user_id = ? AND offering_id = ?')
      .get(user.id, offering.id) as { id: string } | undefined;

    if (offering.price_ngn > 0 && !enrolled) {
      return res.status(403).json({ success: false, message: 'Complete and verify payment before submitting this assessment.' });
    }

    if (!enrolled) {
      const eid = crypto.randomUUID();
      db.prepare(
        `INSERT INTO education_enrollments (id, user_id, offering_id, status, created_at) VALUES (?, ?, ?, 'active', ?)`
      ).run(eid, user.id, offering.id, nowIso());
      enrolled = { id: eid };
    }

    const questions = JSON.parse(offering.questions_json) as Array<{
      id: string;
      prompt: string;
      options: string[];
      correctIndex: number;
      explanation?: string;
    }>;
    let correct = 0;
    const review = questions.map((q) => {
      const picked = typeof answers[q.id] === 'number' ? Number(answers[q.id]) : -1;
      const isCorrect = picked === q.correctIndex;
      if (isCorrect) correct += 1;
      return {
        id: q.id,
        prompt: q.prompt,
        options: q.options,
        picked,
        correctIndex: q.correctIndex,
        isCorrect,
        explanation: q.explanation || '',
      };
    });
    const score = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;
    const passed = score >= offering.passing_score;

    db.prepare(
      `UPDATE education_enrollments
       SET best_score = MAX(COALESCE(best_score, 0), ?), passed = MAX(passed, ?), completed_at = COALESCE(completed_at, ?)
       WHERE user_id = ? AND offering_id = ?`
    ).run(score, passed ? 1 : 0, passed ? nowIso() : null, user.id, offering.id);

    let certificate = db
      .prepare('SELECT * FROM certificates WHERE user_id = ? AND offering_id = ?')
      .get(user.id, offering.id);

    if (passed && !certificate) {
      const code = `CERT-TN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const certId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO certificates (id, verification_code, user_id, recipient_name, offering_id, offering_title, score, issued_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(certId, code, user.id, user.full_name, offering.id, offering.title, score, nowIso());
      certificate = db.prepare('SELECT * FROM certificates WHERE id = ?').get(certId);
    }

    return res.json({ success: true, score, passed, passingScore: offering.passing_score, certificate, review });
  });

  // ================= ORGANIZATIONS & INSTITUTIONAL ACCOUNTS =================
  router.get('/orgs', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const orgs = db
      .prepare(
        `SELECT DISTINCT o.* FROM organizations o
         LEFT JOIN organization_members m ON m.org_id = o.id
         WHERE o.owner_user_id = ? OR LOWER(m.user_email) = ?
         ORDER BY o.created_at DESC`
      )
      .all(user.id, user.email.toLowerCase()) as Array<{ id: string }>;

    const enriched = orgs.map((org) => ({
      ...org,
      members: db.prepare('SELECT * FROM organization_members WHERE org_id = ? ORDER BY added_at DESC').all(org.id),
    }));
    res.json({ success: true, organizations: enriched });
  });

  router.post('/orgs', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const name = String(req.body?.name || '').trim();
    const orgType = String(req.body?.orgType || 'business');
    if (name.length < 3) {
      return res.status(400).json({ success: false, message: 'Organization name must be at least 3 characters.' });
    }
    const id = `ORG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const now = nowIso();
    db.prepare(
      `INSERT INTO organizations (id, name, org_type, owner_user_id, plan_tier, seat_limit, billing_status, created_at)
       VALUES (?, ?, ?, ?, 'starter_institution', 25, 'active', ?)`
    ).run(id, name, orgType, user.id, now);
    db.prepare(
      `INSERT INTO organization_members (id, org_id, user_email, user_name, member_role, added_at)
       VALUES (?, ?, ?, ?, 'org_admin', ?)`
    ).run(crypto.randomUUID(), id, user.email, user.full_name, now);
    return res.status(201).json({ success: true, organization: db.prepare('SELECT * FROM organizations WHERE id = ?').get(id) });
  });

  router.post('/orgs/:id/members', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const orgId = String(req.params.id || '');
    const org = db.prepare('SELECT * FROM organizations WHERE id = ? AND owner_user_id = ?').get(orgId, user.id) as
      | { id: string; seat_limit: number }
      | undefined;
    if (!org && user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only organization owner or platform admin can manage seats.' });
    }
    const memberEmail = String(req.body?.email || '').trim().toLowerCase();
    const memberName = String(req.body?.name || '').trim();
    const memberRole = String(req.body?.memberRole || 'learner');
    if (!memberEmail || !memberName) {
      return res.status(400).json({ success: false, message: 'Member name and email required.' });
    }
    const count = (db.prepare('SELECT COUNT(*) as c FROM organization_members WHERE org_id = ?').get(orgId) as { c: number }).c;
    if (org && count >= org.seat_limit) {
      return res.status(400).json({ success: false, message: `Seat limit (${org.seat_limit}) reached.` });
    }
    db.prepare(
      `INSERT INTO organization_members (id, org_id, user_email, user_name, member_role, added_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(org_id, user_email) DO UPDATE SET member_role = excluded.member_role, user_name = excluded.user_name`
    ).run(crypto.randomUUID(), orgId, memberEmail, memberName, memberRole, nowIso());
    return res.json({ success: true, members: db.prepare('SELECT * FROM organization_members WHERE org_id = ?').all(orgId) });
  });

  // ================= ADMIN CONTROL CENTRE & REAL ANALYTICS =================
  router.get('/admin/overview', requireAdmin, (_req, res) => {
    const users = db
      .prepare(
        `SELECT id, email, full_name, phone, state, role, subscription_tier, billing_cycle, subscription_status,
                ai_credits_balance, wallet_balance_ngn, marketplace_earnings_ngn, affiliate_earnings_ngn,
                referral_code, last_active_at, created_at
         FROM users ORDER BY created_at DESC LIMIT 100`
      )
      .all();
    const payments = db
      .prepare(
        `SELECT p.*, u.email as user_email, u.full_name as user_name
         FROM payment_requests p
         JOIN users u ON u.id = p.user_id
         ORDER BY p.created_at DESC LIMIT 120`
      )
      .all();
    const receivingMethods = db.prepare('SELECT * FROM receiving_methods ORDER BY sort_order ASC').all();
    const plans = db.prepare('SELECT * FROM subscription_plans ORDER BY monthly_price_ngn ASC').all();
    const creditPackages = db.prepare('SELECT * FROM credit_packages ORDER BY price_ngn ASC').all();
    const promotions = db.prepare('SELECT * FROM promotions ORDER BY created_at DESC').all();
    const products = db.prepare('SELECT * FROM marketplace_products ORDER BY created_at DESC').all();
    const disputes = db
      .prepare("SELECT o.*, p.title as product_title FROM marketplace_orders o JOIN marketplace_products p ON p.id = o.product_id WHERE o.status = 'disputed'")
      .all();
    const withdrawals = db
      .prepare(
        `SELECT w.*, u.email as user_email, u.full_name as user_name
         FROM withdrawal_requests w JOIN users u ON u.id = w.user_id ORDER BY w.created_at DESC`
      )
      .all();
    const organizations = db.prepare('SELECT * FROM organizations ORDER BY created_at DESC').all();
    const announcements = db.prepare('SELECT * FROM announcements ORDER BY created_at DESC').all();
    const supportTickets = db.prepare('SELECT * FROM support_requests ORDER BY created_at DESC').all();
    const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 80').all();
    const settingsRows = db.prepare('SELECT key, value FROM system_settings').all() as Array<{ key: string; value: string }>;
    const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));

    res.json({
      success: true,
      users,
      payments,
      receivingMethods,
      plans,
      creditPackages,
      promotions,
      products,
      disputes,
      withdrawals,
      organizations,
      announcements,
      supportTickets,
      auditLogs,
      settings,
    });
  });

  router.post('/admin/payments/:id/decision', requireAdmin, (req: AuthedRequest, res) => {
    const admin = req.user!;
    const payId = String(req.params.id || '');
    const decision = String(req.body?.decision || ''); // approve | reject | refund
    const adminNotes = String(req.body?.adminNotes || '').trim().slice(0, 500);

    if (!['approve', 'reject', 'refund'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Invalid payment decision.' });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      const payment = db.prepare('SELECT * FROM payment_requests WHERE id = ?').get(payId) as
        | {
            id: string;
            payment_reference: string;
            user_id: string;
            purpose_type: string;
            target_id: string;
            target_label: string;
            billing_cycle: string | null;
            payable_amount_ngn: number;
            status: string;
          }
        | undefined;

      if (!payment) {
        db.exec('ROLLBACK');
        return res.status(404).json({ success: false, message: 'Payment request not found.' });
      }

      const now = nowIso();

      if (decision === 'reject') {
        if (!['awaiting_payment', 'payment_submitted', 'under_review'].includes(payment.status)) {
          db.exec('ROLLBACK');
          return res.status(400).json({ success: false, message: 'Only pending payments can be rejected.' });
        }
        db.prepare(
          `UPDATE payment_requests SET status = 'rejected', admin_notes = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`
        ).run(adminNotes || 'Rejected after manual review', admin.email, now, now, payment.id);

        writeAuditLog({
          actorUserId: admin.id,
          actorEmail: admin.email,
          action: 'payment_rejected',
          targetType: 'payment_request',
          targetId: payment.id,
          metadata: { adminNotes },
        });
        db.exec('COMMIT');
        return res.json({ success: true });
      }

      if (decision === 'refund') {
        if (payment.status !== 'confirmed') {
          db.exec('ROLLBACK');
          return res.status(400).json({ success: false, message: 'Only confirmed payments can be refunded.' });
        }
        db.prepare(
          `UPDATE payment_requests SET status = 'refunded', admin_notes = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`
        ).run(adminNotes || 'Refunded by administrator', admin.email, now, now, payment.id);

        db.prepare(
          `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
           VALUES (?, ?, 'wallet', 'credit', ?, ?, ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          payment.user_id,
          payment.payable_amount_ngn,
          payment.purpose_type,
          payment.payment_reference,
          `refund-${payment.id}`,
          `Refund credited for ${payment.target_label}`,
          now
        );
        db.prepare('UPDATE users SET wallet_balance_ngn = wallet_balance_ngn + ? WHERE id = ?').run(
          payment.payable_amount_ngn,
          payment.user_id
        );
        db.prepare("UPDATE affiliate_conversions SET status = 'reversed' WHERE payment_request_id = ?").run(payment.id);

        writeAuditLog({
          actorUserId: admin.id,
          actorEmail: admin.email,
          action: 'payment_refunded',
          targetType: 'payment_request',
          targetId: payment.id,
          metadata: { amount: payment.payable_amount_ngn },
        });
        db.exec('COMMIT');
        return res.json({ success: true });
      }

      // APPROVE FLOW
      if (!['payment_submitted', 'under_review', 'awaiting_payment'].includes(payment.status)) {
        db.exec('ROLLBACK');
        return res.status(400).json({ success: false, message: `Payment is already in status "${payment.status}".` });
      }

      db.prepare(
        `UPDATE payment_requests SET status = 'confirmed', admin_notes = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ? WHERE id = ?`
      ).run(adminNotes || 'Manually verified against receiving account', admin.email, now, now, payment.id);

      const buyer = db.prepare('SELECT id, referred_by_user_id FROM users WHERE id = ?').get(payment.user_id) as {
        id: string;
        referred_by_user_id: string | null;
      };

      // Fulfill exact entitlement by purpose_type
      if (payment.purpose_type === 'subscription') {
        const plan = db
          .prepare('SELECT id, monthly_credits FROM subscription_plans WHERE id = ?')
          .get(payment.target_id) as { id: string; monthly_credits: number };
        const days = payment.billing_cycle === 'yearly' ? 365 : 30;
        const expDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
        db.prepare(
          `UPDATE users SET subscription_tier = ?, billing_cycle = ?, subscription_status = 'active',
                            subscription_expires_at = ?, grace_until = NULL, pending_downgrade_tier = NULL,
                            ai_credits_balance = ai_credits_balance + ?
           WHERE id = ?`
        ).run(plan.id, payment.billing_cycle || 'monthly', expDate, plan.monthly_credits, payment.user_id);

        db.prepare(
          `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
           VALUES (?, ?, 'ai_credits', 'credit', ?, 'subscription', ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          payment.user_id,
          plan.monthly_credits,
          payment.payment_reference,
          `sub-credits-${payment.id}`,
          `${payment.target_label} activated (+${plan.monthly_credits} AI credits)`,
          now
        );
      } else if (payment.purpose_type === 'credits') {
        const pkg = db
          .prepare('SELECT credits FROM credit_packages WHERE id = ?')
          .get(payment.target_id) as { credits: number };
        db.prepare('UPDATE users SET ai_credits_balance = ai_credits_balance + ? WHERE id = ?').run(
          pkg.credits,
          payment.user_id
        );
        db.prepare(
          `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
           VALUES (?, ?, 'ai_credits', 'credit', ?, 'ai_credits', ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          payment.user_id,
          pkg.credits,
          payment.payment_reference,
          `pkg-credits-${payment.id}`,
          `Purchased ${pkg.credits} AI credits`,
          now
        );
      } else if (payment.purpose_type === 'marketplace') {
        const prod = db
          .prepare('SELECT id, seller_id, title FROM marketplace_products WHERE id = ?')
          .get(payment.target_id) as { id: string; seller_id: string; title: string };
        const commRate = Number(getSetting('marketplace_commission_percent', '15'));
        const commNgn = Math.round((payment.payable_amount_ngn * commRate) / 100);
        const sellerNet = Math.max(0, payment.payable_amount_ngn - commNgn);

        db.prepare(
          `INSERT INTO marketplace_orders (id, buyer_id, seller_id, product_id, payment_request_id, gross_amount_ngn, commission_rate, commission_ngn, seller_net_ngn, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'fulfilled', ?)`
        ).run(
          crypto.randomUUID(),
          payment.user_id,
          prod.seller_id,
          prod.id,
          payment.id,
          payment.payable_amount_ngn,
          commRate,
          commNgn,
          sellerNet,
          now
        );
        db.prepare('UPDATE marketplace_products SET sales_count = sales_count + 1 WHERE id = ?').run(prod.id);
        db.prepare('UPDATE users SET marketplace_earnings_ngn = marketplace_earnings_ngn + ? WHERE id = ?').run(
          sellerNet,
          prod.seller_id
        );
        db.prepare(
          `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
           VALUES (?, ?, 'marketplace_earnings', 'credit', ?, 'marketplace', ?, ?, ?, ?)`
        ).run(
          crypto.randomUUID(),
          prod.seller_id,
          sellerNet,
          payment.payment_reference,
          `mkt-sale-${payment.id}`,
          `Sale payout for ${prod.title} (net after ${commRate}% commission)`,
          now
        );
      } else if (payment.purpose_type === 'education') {
        db.prepare(
          `INSERT INTO education_enrollments (id, user_id, offering_id, payment_request_id, status, created_at)
           VALUES (?, ?, ?, ?, 'active', ?)
           ON CONFLICT(user_id, offering_id) DO UPDATE SET status = 'active', payment_request_id = excluded.payment_request_id`
        ).run(crypto.randomUUID(), payment.user_id, payment.target_id, payment.id, now);
      }

      // Affiliate Commission Attribution ONLY on confirmed verified payment
      if (buyer?.referred_by_user_id && buyer.referred_by_user_id !== payment.user_id) {
        const affRate = Number(getSetting('affiliate_commission_percent', '20'));
        const affComm = Math.round((payment.payable_amount_ngn * affRate) / 100);
        if (affComm > 0) {
          db.prepare(
            `INSERT OR IGNORE INTO affiliate_conversions (id, referrer_id, referred_user_id, payment_request_id, gross_amount_ngn, commission_rate, commission_ngn, status, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', ?)`
          ).run(
            crypto.randomUUID(),
            buyer.referred_by_user_id,
            payment.user_id,
            payment.id,
            payment.payable_amount_ngn,
            affRate,
            affComm,
            now
          );
          db.prepare('UPDATE users SET affiliate_earnings_ngn = affiliate_earnings_ngn + ? WHERE id = ?').run(
            affComm,
            buyer.referred_by_user_id
          );
          db.prepare(
            `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
             VALUES (?, ?, 'affiliate_earnings', 'credit', ?, 'affiliate', ?, ?, ?, ?)`
          ).run(
            crypto.randomUUID(),
            buyer.referred_by_user_id,
            affComm,
            payment.payment_reference,
            `aff-comm-${payment.id}`,
            `Affiliate commission (${affRate}%) on ${payment.target_label}`,
            now
          );
        }
      }

      writeAuditLog({
        actorUserId: admin.id,
        actorEmail: admin.email,
        action: 'payment_confirmed',
        targetType: 'payment_request',
        targetId: payment.id,
        metadata: { amount: payment.payable_amount_ngn, purpose: payment.purpose_type },
      });
      db.exec('COMMIT');
      return res.json({ success: true });
    } catch (err) {
      db.exec('ROLLBACK');
      return res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Approval error.' });
    }
  });

  router.post('/admin/receiving-methods', requireAdmin, (req: AuthedRequest, res) => {
    const provider = String(req.body?.provider || '').trim();
    const accountNumber = String(req.body?.accountNumber || '').trim();
    const accountHolder = String(req.body?.accountHolder || '').trim();
    const instructions = String(req.body?.instructions || '').trim();
    if (!provider || !accountNumber || !accountHolder) {
      return res.status(400).json({ success: false, message: 'Provider, account number, and holder name required.' });
    }
    const id = `recv-${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      `INSERT INTO receiving_methods (id, provider, account_number, account_holder, instructions, active, sort_order, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 10, ?)`
    ).run(id, provider, accountNumber, accountHolder, instructions || 'Include payment reference.', nowIso());
    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'receiving_method_added',
      targetType: 'receiving_method',
      targetId: id,
    });
    return res.status(201).json({ success: true });
  });

  router.patch('/admin/receiving-methods/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id || '');
    const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : undefined;
    const accountNumber = req.body?.accountNumber ? String(req.body.accountNumber).trim() : undefined;
    const accountHolder = req.body?.accountHolder ? String(req.body.accountHolder).trim() : undefined;

    if (active !== undefined) {
      db.prepare('UPDATE receiving_methods SET active = ?, updated_at = ? WHERE id = ?').run(active, nowIso(), id);
    }
    if (accountNumber && accountHolder) {
      db.prepare('UPDATE receiving_methods SET account_number = ?, account_holder = ?, updated_at = ? WHERE id = ?').run(
        accountNumber,
        accountHolder,
        nowIso(),
        id
      );
    }
    return res.json({ success: true });
  });

  router.patch('/admin/plans/:id', requireAdmin, (req: AuthedRequest, res) => {
    const id = String(req.params.id || '');
    const monthly = Math.max(0, Math.round(Number(req.body?.monthlyPriceNgn ?? 0)));
    const yearly = Math.max(0, Math.round(Number(req.body?.yearlyPriceNgn ?? 0)));
    const monthlyCredits = Math.max(0, Math.round(Number(req.body?.monthlyCredits ?? 25)));
    db.prepare(
      'UPDATE subscription_plans SET monthly_price_ngn = ?, yearly_price_ngn = ?, monthly_credits = ?, updated_at = ? WHERE id = ?'
    ).run(monthly, yearly, monthlyCredits, nowIso(), id);
    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'plan_updated',
      targetType: 'subscription_plan',
      targetId: id,
      metadata: { monthly, yearly, monthlyCredits },
    });
    return res.json({ success: true });
  });

  router.patch('/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
    const entries = (req.body?.settings || {}) as Record<string, string | number>;
    for (const [k, v] of Object.entries(entries)) {
      if (k !== 'admin_claimed') {
        setSetting(k, String(v));
      }
    }
    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'settings_updated',
      targetType: 'system_settings',
      targetId: 'global',
      metadata: entries,
    });
    return res.json({ success: true });
  });

  router.post('/admin/credits/adjust', requireAdmin, (req: AuthedRequest, res) => {
    const userId = String(req.body?.userId || '');
    const delta = Math.round(Number(req.body?.delta || 0));
    const reason = String(req.body?.reason || 'Admin credit adjustment').trim();
    if (!userId || delta === 0) return res.status(400).json({ success: false, message: 'User and non-zero delta required.' });

    db.prepare('UPDATE users SET ai_credits_balance = MAX(0, ai_credits_balance + ?) WHERE id = ?').run(delta, userId);
    db.prepare(
      `INSERT INTO ledger_entries (id, user_id, account_type, direction, amount, verse, reference, idempotency_key, description, created_at)
       VALUES (?, ?, 'ai_credits', ?, ?, 'admin', ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      userId,
      delta > 0 ? 'credit' : 'debit',
      Math.abs(delta),
      `ADJ-${Date.now().toString(36)}`,
      `adj-${crypto.randomUUID()}`,
      reason,
      nowIso()
    );
    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'credits_adjusted',
      targetType: 'user',
      targetId: userId,
      metadata: { delta, reason },
    });
    return res.json({ success: true });
  });

  router.post('/admin/promotions', requireAdmin, (req: AuthedRequest, res) => {
    const code = String(req.body?.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const discountPercent = Math.min(90, Math.max(1, Math.round(Number(req.body?.discountPercent || 10))));
    const description = String(req.body?.description || `${discountPercent}% promotional offer`).trim();
    if (!code) return res.status(400).json({ success: false, message: 'Promo code required.' });
    db.prepare(
      `INSERT INTO promotions (code, discount_percent, description, applies_to, active, created_at)
       VALUES (?, ?, ?, 'all', 1, ?)
       ON CONFLICT(code) DO UPDATE SET discount_percent = excluded.discount_percent, description = excluded.description, active = 1`
    ).run(code, discountPercent, description, nowIso());
    return res.json({ success: true });
  });

  router.post('/admin/withdrawals/:id/decision', requireAdmin, (req: AuthedRequest, res) => {
    const wid = String(req.params.id || '');
    const decision = String(req.body?.decision || ''); // paid | rejected
    const adminNotes = String(req.body?.adminNotes || '').trim();
    const w = db.prepare('SELECT * FROM withdrawal_requests WHERE id = ?').get(wid) as
      | { id: string; user_id: string; source_account: string; amount_ngn: number; status: string }
      | undefined;
    if (!w || w.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Pending withdrawal request not found.' });
    }
    if (decision === 'paid') {
      db.prepare("UPDATE withdrawal_requests SET status = 'paid', admin_notes = ?, reviewed_at = ? WHERE id = ?").run(
        adminNotes || 'Payout sent manually',
        nowIso(),
        wid
      );
    } else if (decision === 'rejected') {
      const col = w.source_account === 'marketplace_earnings' ? 'marketplace_earnings_ngn' : 'affiliate_earnings_ngn';
      db.prepare(`UPDATE users SET ${col} = ${col} + ? WHERE id = ?`).run(w.amount_ngn, w.user_id);
      db.prepare("UPDATE withdrawal_requests SET status = 'rejected', admin_notes = ?, reviewed_at = ? WHERE id = ?").run(
        adminNotes || 'Rejected — balance returned',
        nowIso(),
        wid
      );
    }
    return res.json({ success: true });
  });

  router.patch('/admin/marketplace/products/:id', requireAdmin, (req, res) => {
    const status = String(req.body?.status || 'published');
    db.prepare('UPDATE marketplace_products SET status = ? WHERE id = ?').run(status, String(req.params.id || ''));
    return res.json({ success: true });
  });

  router.post('/admin/announcements', requireAdmin, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    if (!title || !body) return res.status(400).json({ success: false, message: 'Title and message required.' });
    db.prepare('INSERT INTO announcements (id, title, body, audience, active, created_at) VALUES (?, ?, ?, ?, 1, ?)').run(
      crypto.randomUUID(),
      title,
      body,
      'all',
      nowIso()
    );
    return res.status(201).json({ success: true });
  });

  router.get('/admin/analytics', requireAdmin, (_req, res) => {
    const totalUsers = (db.prepare("SELECT COUNT(*) as c FROM users WHERE id != 'technova-official'").get() as { c: number }).c;
    const paidSubscribers = (
      db
        .prepare("SELECT COUNT(*) as c FROM users WHERE subscription_tier IN ('plus', 'pro') AND subscription_status = 'active'")
        .get() as { c: number }
    ).c;
    const cancelledSubs = (db.prepare("SELECT COUNT(*) as c FROM users WHERE subscription_status = 'cancelled'").get() as { c: number }).c;

    const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const dau = (db.prepare('SELECT COUNT(*) as c FROM users WHERE last_active_at >= ?').get(cutoff24h) as { c: number }).c;

    const grossRevenue = (
      db.prepare("SELECT COALESCE(SUM(payable_amount_ngn), 0) as s FROM payment_requests WHERE status = 'confirmed'").get() as {
        s: number;
      }
    ).s;
    const refundsTotal = (
      db.prepare("SELECT COALESCE(SUM(payable_amount_ngn), 0) as s FROM payment_requests WHERE status = 'refunded'").get() as {
        s: number;
      }
    ).s;
    const pendingReviewTotal = (
      db
        .prepare("SELECT COALESCE(SUM(payable_amount_ngn), 0) as s FROM payment_requests WHERE status IN ('payment_submitted', 'under_review')")
        .get() as { s: number }
    ).s;

    const rejectedCount = (db.prepare("SELECT COUNT(*) as c FROM payment_requests WHERE status = 'rejected'").get() as { c: number }).c;
    const totalPaymentClaims = (db.prepare('SELECT COUNT(*) as c FROM payment_requests').get() as { c: number }).c;

    const byPurpose = db
      .prepare(
        `SELECT purpose_type, COUNT(*) as count, COALESCE(SUM(payable_amount_ngn), 0) as revenue
         FROM payment_requests WHERE status = 'confirmed' GROUP BY purpose_type`
      )
      .all() as Array<{ purpose_type: string; count: number; revenue: number }>;

    const aiCreditsPurchased = (
      db
        .prepare("SELECT COALESCE(SUM(amount), 0) as s FROM ledger_entries WHERE account_type = 'ai_credits' AND direction = 'credit'")
        .get() as { s: number }
    ).s;
    const aiCreditsConsumed = (
      db
        .prepare("SELECT COALESCE(SUM(amount), 0) as s FROM ledger_entries WHERE account_type = 'ai_credits' AND direction = 'debit'")
        .get() as { s: number }
    ).s;

    const affiliateConversions = (
      db.prepare("SELECT COUNT(*) as c, COALESCE(SUM(commission_ngn), 0) as s FROM affiliate_conversions WHERE status = 'approved'").get() as {
        c: number;
        s: number;
      }
    );

    const organizationsCount = (db.prepare('SELECT COUNT(*) as c FROM organizations').get() as { c: number }).c;
    const marketplaceOrdersCount = (db.prepare('SELECT COUNT(*) as c FROM marketplace_orders').get() as { c: number }).c;

    const feePercent = Number(getSetting('payment_gateway_fee_percent', '0'));
    const operatingCosts = Number(getSetting('operating_cost_monthly_ngn', '0'));
    const paymentFees = Math.round((grossRevenue * feePercent) / 100);
    const netRevenue = grossRevenue - refundsTotal - paymentFees - operatingCosts;

    res.json({
      success: true,
      metrics: {
        totalUsers,
        dau,
        paidSubscribers,
        freeToPaidPercent: totalUsers > 0 ? Number(((paidSubscribers / totalUsers) * 100).toFixed(1)) : 0,
        cancelledSubs,
        grossRevenueNgn: grossRevenue,
        refundsNgn: refundsTotal,
        paymentFeesNgn: paymentFees,
        operatingCostsNgn: operatingCosts,
        netRevenueNgn: netRevenue,
        pendingReviewNgn: pendingReviewTotal,
        rejectionRatePercent:
          totalPaymentClaims > 0 ? Number(((rejectedCount / totalPaymentClaims) * 100).toFixed(1)) : 0,
        aiCreditsPurchased,
        aiCreditsConsumed,
        marketplaceOrdersCount,
        affiliateConversionsCount: affiliateConversions.c,
        affiliateCommissionsNgn: affiliateConversions.s,
        organizationsCount,
        revenueByPurpose: byPurpose,
      },
    });
  });

  return router;
}
