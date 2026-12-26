import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getApps, getApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { db, nowIso, getSetting, setSetting, writeAuditLog } from './commerceDb';

export const INITIAL_ADMIN_EMAIL = 'aniebietabasienobong@gmail.com';
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

let firebaseProjectId: string | null = null;
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (parsed?.projectId && parsed.projectId !== 'remixed-project-id') {
      firebaseProjectId = String(parsed.projectId);
    }
  }
} catch {
  firebaseProjectId = null;
}

if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  }
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  state: string;
  focus_role: string;
  role: string;
  subscription_tier: string;
  billing_cycle: string;
  subscription_status: string;
  subscription_expires_at: string | null;
  grace_until: string | null;
  pending_downgrade_tier: string | null;
  ai_credits_balance: number;
  wallet_balance_ngn: number;
  marketplace_earnings_ngn: number;
  affiliate_earnings_ngn: number;
  referral_code: string;
  referred_by_user_id: string | null;
}

db.exec(`
  CREATE TABLE IF NOT EXISTS eco_user_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    jti TEXT UNIQUE NOT NULL,
    device_label TEXT NOT NULL DEFAULT 'Web Browser',
    user_agent TEXT NOT NULL DEFAULT '',
    ip_prefix TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    revoked_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_eco_user_sessions_user ON eco_user_sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_eco_user_sessions_jti ON eco_user_sessions(jti);
`);

export interface AuthedRequest extends Request {
  user?: AuthUser;
  sessionJti?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function summarizeDeviceLabel(ua: string): string {
  if (!ua) return 'Web Session';
  let os = 'Device';
  if (/android/i.test(ua)) os = 'Android';
  else if (/iphone|ipad/i.test(ua)) os = 'iOS';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/linux/i.test(ua)) os = 'Linux';
  let browser = 'Browser';
  if (/edg\//i.test(ua)) browser = 'Edge';
  else if (/chrome\//i.test(ua) && !/chromium/i.test(ua)) browser = 'Chrome';
  else if (/firefox\//i.test(ua)) browser = 'Firefox';
  else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = 'Safari';
  return `${browser} on ${os}`;
}

function maskIpPrefix(rawIp: string): string {
  if (!rawIp) return '';
  const cleaned = rawIp.replace(/^::ffff:/, '').split(',')[0].trim();
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : '';
  }
  return cleaned.split(':').slice(0, 3).join(':') + '::*';
}

export function signSessionToken(userId: string, reqMeta?: { userAgent?: string; ip?: string }): string {
  const jti = crypto.randomBytes(16).toString('hex');
  const payload = JSON.stringify({
    uid: userId,
    jti,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  try {
    const ua = String(reqMeta?.userAgent || '').slice(0, 220);
    const now = nowIso();
    db.prepare(
      `INSERT INTO eco_user_sessions (id, user_id, jti, device_label, user_agent, ip_prefix, created_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(crypto.randomUUID(), userId, jti, summarizeDeviceLabel(ua), ua, maskIpPrefix(reqMeta?.ip || ''), now, now);
  } catch {
    // Non-fatal fallback if session log cannot write
  }
  return `tn1.${encoded}.${sig}`;
}

export function verifySessionTokenDetailed(token: string): { uid: string; jti?: string } | null {
  if (!token.startsWith('tn1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      uid?: string;
      jti?: string;
      exp?: number;
    };
    if (!parsed.uid || !parsed.exp || parsed.exp < Date.now()) return null;
    if (parsed.jti) {
      const sess = db
        .prepare('SELECT revoked_at FROM eco_user_sessions WHERE jti = ? AND user_id = ?')
        .get(parsed.jti, parsed.uid) as { revoked_at: string | null } | undefined;
      if (sess && sess.revoked_at) return null;
    }
    return { uid: parsed.uid, jti: parsed.jti };
  } catch {
    return null;
  }
}

export function verifySessionToken(token: string): string | null {
  const res = verifySessionTokenDetailed(token);
  return res ? res.uid : null;
}

export function generateReferralCode(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'NOVA';
  return `TN-${clean}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function getUserById(id: string): AuthUser | undefined {
  return db
    .prepare(
      `SELECT id, email, full_name, phone, state, focus_role, role, subscription_tier, billing_cycle,
              subscription_status, subscription_expires_at, grace_until, pending_downgrade_tier,
              ai_credits_balance, wallet_balance_ngn, marketplace_earnings_ngn, affiliate_earnings_ngn,
              referral_code, referred_by_user_id
       FROM users WHERE id = ?`
    )
    .get(id) as AuthUser | undefined;
}

export function ensureSubscriptionFreshness(user: AuthUser): AuthUser {
  if (user.subscription_tier === 'free') return user;
  if (!user.subscription_expires_at) return user;
  const now = Date.now();
  const exp = new Date(user.subscription_expires_at).getTime();
  if (Number.isNaN(exp) || exp > now) return user;

  // Check if grace period applies (3 days grace)
  const graceEnd = user.grace_until
    ? new Date(user.grace_until).getTime()
    : exp + 3 * 24 * 60 * 60 * 1000;

  if (now <= graceEnd && user.subscription_status === 'active') {
    const graceIso = new Date(graceEnd).toISOString();
    db.prepare('UPDATE users SET subscription_status = ?, grace_until = ? WHERE id = ?').run(
      'grace_period',
      graceIso,
      user.id
    );
    return { ...user, subscription_status: 'grace_period', grace_until: graceIso };
  }

  if (now > graceEnd && user.subscription_status !== 'expired') {
    const nextTier = user.pending_downgrade_tier || 'free';
    db.prepare(
      'UPDATE users SET subscription_tier = ?, subscription_status = ?, pending_downgrade_tier = NULL WHERE id = ?'
    ).run(nextTier, nextTier === 'free' ? 'expired' : 'active', user.id);
    return {
      ...user,
      subscription_tier: nextTier,
      subscription_status: nextTier === 'free' ? 'expired' : 'active',
      pending_downgrade_tier: null,
    };
  }
  return user;
}

export async function resolveAuthFromHeader(authHeader?: string): Promise<{ user: AuthUser; jti?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // 1. Check custom server HMAC session token
  const detailed = verifySessionTokenDetailed(token);
  if (detailed) {
    const u = getUserById(detailed.uid);
    if (u) {
      const now = nowIso();
      db.prepare('UPDATE users SET last_active_at = ? WHERE id = ?').run(now, u.id);
      if (detailed.jti) {
        try {
          db.prepare('UPDATE eco_user_sessions SET last_seen_at = ? WHERE jti = ? AND user_id = ?').run(
            now,
            detailed.jti,
            u.id
          );
        } catch {
          // non-fatal
        }
      }
      return { user: ensureSubscriptionFreshness(u), jti: detailed.jti };
    }
    return null;
  }

  // 2. Verify Firebase ID Token (requires no IAM!)
  if (firebaseProjectId) {
    try {
      const decoded = await getAuth(getApp()).verifyIdToken(token);
      const email = (decoded.email || '').toLowerCase();
      if (!email) return null;

      let existing = db.prepare('SELECT id FROM users WHERE firebase_uid = ? OR email = ?').get(decoded.uid, email) as
        | { id: string }
        | undefined;

      const isVerifiedAdmin = decoded.email_verified === true && email === INITIAL_ADMIN_EMAIL.toLowerCase();

      if (!existing) {
        const uid = crypto.randomUUID();
        const name = decoded.name || email.split('@')[0];
        const role = isVerifiedAdmin ? 'admin' : 'user';
        db.prepare(
          `INSERT INTO users (id, firebase_uid, email, full_name, role, ai_credits_balance, referral_code, last_active_at, created_at)
           VALUES (?, ?, ?, ?, ?, 25, ?, ?, ?)`
        ).run(uid, decoded.uid, email, name, role, generateReferralCode(name), nowIso(), nowIso());

        if (isVerifiedAdmin) {
          setSetting('admin_claimed', '1');
        }
        writeAuditLog({
          actorUserId: uid,
          actorEmail: email,
          action: 'user_registered_firebase',
          targetType: 'user',
          targetId: uid,
          metadata: { role },
        });
        existing = { id: uid };
      } else {
        if (isVerifiedAdmin) {
          db.prepare('UPDATE users SET firebase_uid = ?, role = ?, last_active_at = ? WHERE id = ?').run(
            decoded.uid,
            'admin',
            nowIso(),
            existing.id
          );
          setSetting('admin_claimed', '1');
        } else {
          db.prepare('UPDATE users SET firebase_uid = ?, last_active_at = ? WHERE id = ?').run(
            decoded.uid,
            nowIso(),
            existing.id
          );
        }
      }

      const hydrated = getUserById(existing.id);
      return hydrated ? { user: ensureSubscriptionFreshness(hydrated) } : null;
    } catch {
      return null;
    }
  }

  return null;
}

export async function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const resolved = await resolveAuthFromHeader(req.headers.authorization);
  req.user = resolved?.user;
  req.sessionJti = resolved?.jti;
  next();
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const resolved = await resolveAuthFromHeader(req.headers.authorization);
  if (!resolved) {
    return res.status(401).json({ success: false, message: 'Sign in required to access your account or payment workspace.' });
  }
  req.user = resolved.user;
  req.sessionJti = resolved.jti;
  next();
}

export async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const resolved = await resolveAuthFromHeader(req.headers.authorization);
  if (!resolved) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (resolved.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator role required.' });
  }
  req.user = resolved.user;
  req.sessionJti = resolved.jti;
  next();
}

export function getAdminBootstrapStatus() {
  const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const claimed = getSetting('admin_claimed', '0') === '1';
  return { envPasscodeSet, claimed };
}
