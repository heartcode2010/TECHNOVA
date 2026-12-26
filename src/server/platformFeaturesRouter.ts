import express from 'express';
import crypto from 'crypto';
import dns from 'dns';
import net from 'net';
import { db, nowIso, writeAuditLog } from './commerceDb';
import { requireAuth, optionalAuth, hashPassword, type AuthedRequest } from './authService';

// Bootstrap platform feature tables in the live SQLite database
db.exec(`
  CREATE TABLE IF NOT EXISTS eco_user_totp (
    user_id TEXT PRIMARY KEY,
    secret_b32 TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 0,
    backup_codes_json TEXT NOT NULL DEFAULT '[]',
    verified_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_user_bookmarks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    item_type TEXT NOT NULL DEFAULT 'tool',
    item_id TEXT NOT NULL,
    title TEXT NOT NULL,
    route TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'Sparkles',
    created_at TEXT NOT NULL,
    UNIQUE(user_id, item_id)
  );
  CREATE INDEX IF NOT EXISTS idx_eco_bookmarks_user ON eco_user_bookmarks(user_id);

  CREATE TABLE IF NOT EXISTS eco_guardian_webhooks (
    id TEXT PRIMARY KEY,
    monitor_id TEXT,
    user_id TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT 'Alert Webhook',
    webhook_url TEXT NOT NULL,
    tls_warn_days INTEGER NOT NULL DEFAULT 14,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_triggered_at TEXT,
    last_status TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_eco_webhooks_user ON eco_guardian_webhooks(user_id);

  CREATE TABLE IF NOT EXISTS eco_activity_events (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    category TEXT NOT NULL DEFAULT 'system',
    title TEXT NOT NULL,
    detail TEXT NOT NULL,
    route TEXT NOT NULL DEFAULT '/',
    severity TEXT NOT NULL DEFAULT 'info',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_eco_activity_created ON eco_activity_events(created_at DESC);
`);

// ─── RFC 6238 TOTP Helpers (Zero external dependencies) ─────────────────────
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(str: string): Buffer {
  const clean = str.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpAtCounter(secretB32: string, counter: number): string {
  const key = base32Decode(secretB32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretB32: string, code: string): boolean {
  const cleaned = String(code || '').replace(/\D/g, '');
  if (cleaned.length !== 6) return false;
  const step = Math.floor(Date.now() / 30000);
  const candBuf = Buffer.from(cleaned);
  for (let drift = -1; drift <= 1; drift++) {
    const expected = generateTotpAtCounter(secretB32, step + drift);
    const expBuf = Buffer.from(expected);
    if (candBuf.length === expBuf.length && crypto.timingSafeEqual(candBuf, expBuf)) {
      return true;
    }
  }
  return false;
}

// ─── SSRF-Safe Public URL Guard for Guardian Alert Hooks ────────────────────
function isPublicIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  const family = net.isIP(normalized);
  if (family === 4) {
    const [a, b, c] = normalized.split('.').map(Number);
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return false;
    }
    return true;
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
    if (mapped) return isPublicIp(mapped[1]);
    return true;
  }
  return false;
}

async function assertSafeWebhookUrl(rawUrl: string): Promise<URL> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) throw new Error('Webhook URL is required.');
  const parsed = new URL(trimmed);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only HTTP and HTTPS webhook URLs are allowed.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    throw new Error('Private, loopback, or internal webhook hosts are blocked for security.');
  }
  const literal = net.isIP(hostname);
  const resolved = literal
    ? [{ address: hostname }]
    : await dns.promises.lookup(hostname, { all: true, verbatim: true });
  if (!resolved.length || resolved.some((r) => !isPublicIp(r.address))) {
    throw new Error('Webhook destination resolves to a private, loopback, or restricted IP address.');
  }
  return parsed;
}

export function attachPlatformFeaturesRoutes(router: express.Router) {
  // ─── 1. Unified Activity Timeline ─────────────────────────────────────────
  router.get('/platform/timeline', optionalAuth, (req: AuthedRequest, res) => {
    const uid = req.user?.id || null;
    const categoryFilter = String(req.query?.category || 'all').toLowerCase();

    type TimelineItem = {
      id: string;
      category: 'security' | 'learning' | 'work' | 'system';
      title: string;
      detail: string;
      route: string;
      severity: 'info' | 'success' | 'warning' | 'danger';
      createdAt: string;
      source: string;
    };

    const items: TimelineItem[] = [];

    // Custom cross-tool activity events (public non-sensitive or owner-scoped)
    try {
      const evRows = (
        uid
          ? db
              .prepare(
                `SELECT id, category, title, detail, route, severity, created_at
                 FROM eco_activity_events
                 WHERE user_id IS NULL OR user_id = ?
                 ORDER BY created_at DESC LIMIT 25`
              )
              .all(uid)
          : db
              .prepare(
                `SELECT id, category, title, detail, route, severity, created_at
                 FROM eco_activity_events
                 WHERE user_id IS NULL
                 ORDER BY created_at DESC LIMIT 15`
              )
              .all()
      ) as Array<Record<string, string>>;
      for (const r of evRows) {
        const cat = (['security', 'learning', 'work', 'system'].includes(r.category)
          ? r.category
          : 'system') as TimelineItem['category'];
        items.push({
          id: `ev-${r.id}`,
          category: cat,
          title: r.title,
          detail: r.detail,
          route: r.route || '/',
          severity: (['info', 'success', 'warning', 'danger'].includes(r.severity)
            ? r.severity
            : 'info') as TimelineItem['severity'],
          createdAt: r.created_at,
          source: 'Activity',
        });
      }
    } catch {
      // ignore if empty
    }

    // Guardian checks (owner-only when authenticated)
    if (uid) {
      try {
        const checks = db
          .prepare(
            `SELECT c.id, c.ok, c.http_status, c.latency_ms, c.tls_days_left, c.checked_at, m.label, m.target_url
             FROM eco_guardian_checks c
             INNER JOIN eco_guardian_monitors m ON c.monitor_id = m.id
             WHERE m.user_id = ?
             ORDER BY c.checked_at DESC LIMIT 12`
          )
          .all(uid) as Array<Record<string, any>>;
        for (const c of checks) {
          const ok = Number(c.ok) === 1;
          const tlsLow = c.tls_days_left !== null && Number(c.tls_days_left) < 14;
          items.push({
            id: `grd-${c.id}`,
            category: 'security',
            title: ok
              ? `${c.label} reachable (HTTP ${c.http_status ?? 'OK'})`
              : `Guardian alert: ${c.label} unreachable`,
            detail: `${c.target_url} · ${c.latency_ms ?? '—'}ms${c.tls_days_left !== null ? ` · TLS ${c.tls_days_left}d left` : ''}`,
            route: '/guardian',
            severity: !ok ? 'danger' : tlsLow ? 'warning' : 'success',
            createdAt: c.checked_at,
            source: 'Website Guardian',
          });
        }
      } catch {
        // ignore
      }

      // SOS incidents (owner-only)
      try {
        const incidents = db
          .prepare(
            `SELECT id, title, severity, status, affected_asset, created_at
             FROM eco_sos_incidents WHERE user_id = ? ORDER BY created_at DESC LIMIT 8`
          )
          .all(uid) as Array<Record<string, string>>;
        for (const inc of incidents) {
          items.push({
            id: `sos-${inc.id}`,
            category: 'security',
            title: `SOS Incident: ${inc.title}`,
            detail: `${inc.affected_asset || 'Affected asset'} · ${inc.severity} · ${inc.status}`,
            route: '/guardian?tab=sos',
            severity: inc.status === 'contained' ? 'success' : 'danger',
            createdAt: inc.created_at,
            source: 'TECHNOVA SOS',
          });
        }
      } catch {
        // ignore
      }
    }

    // Recent QuizVerse / EduVerse attempts (owner-scoped when signed in, otherwise aggregate non-PII)
    try {
      const attempts = (
        uid
          ? db
              .prepare(
                `SELECT id, exam_board, subject_summary, score, total_questions, percentage, created_at
                 FROM eco_quizverse_attempts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`
              )
              .all(uid)
          : db
              .prepare(
                `SELECT id, exam_board, subject_summary, score, total_questions, percentage, created_at
                 FROM eco_quizverse_attempts ORDER BY created_at DESC LIMIT 5`
              )
              .all()
      ) as Array<Record<string, any>>;
      for (const a of attempts) {
        items.push({
          id: `quiz-${a.id}`,
          category: 'learning',
          title: `${a.exam_board} CBT completed (${a.percentage}%)`,
          detail: `${a.subject_summary} · ${a.score}/${a.total_questions} correct`,
          route: '/eduverse',
          severity: Number(a.percentage) >= 70 ? 'success' : 'info',
          createdAt: a.created_at,
          source: 'EduVerse',
        });
      }
    } catch {
      // ignore
    }

    // Open Freelance jobs (public non-sensitive board)
    try {
      const jobs = db
        .prepare(
          `SELECT id, title, category, budget_ngn, escrow_status, created_at
           FROM eco_freelance_jobs ORDER BY created_at DESC LIMIT 6`
        )
        .all() as Array<Record<string, any>>;
      for (const j of jobs) {
        items.push({
          id: `job-${j.id}`,
          category: 'work',
          title: `Freelance brief: ${j.title}`,
          detail: `${j.category} · ₦${Number(j.budget_ngn || 0).toLocaleString('en-NG')} · ${j.escrow_status}`,
          route: '/work',
          severity: 'info',
          createdAt: j.created_at,
          source: 'Freelance Exchange',
        });
      }
    } catch {
      // ignore
    }

    const filtered = items
      .filter((i) => categoryFilter === 'all' || i.category === categoryFilter)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 40);

    return res.json({ success: true, events: filtered, count: filtered.length });
  });

  // Record a lightweight cross-tool activity event
  router.post('/platform/activity', optionalAuth, (req: AuthedRequest, res) => {
    const categoryRaw = String(req.body?.category || 'system').toLowerCase();
    const category = ['security', 'learning', 'work', 'system'].includes(categoryRaw) ? categoryRaw : 'system';
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const detail = String(req.body?.detail || '').trim().slice(0, 280);
    const route = String(req.body?.route || '/').trim().slice(0, 120);
    const sevRaw = String(req.body?.severity || 'info').toLowerCase();
    const severity = ['info', 'success', 'warning', 'danger'].includes(sevRaw) ? sevRaw : 'info';

    if (!title) {
      return res.status(400).json({ success: false, message: 'Event title is required.' });
    }
    if (!route.startsWith('/')) {
      return res.status(400).json({ success: false, message: 'Route must be a relative app path.' });
    }

    const id = crypto.randomUUID();
    const createdAt = nowIso();
    db.prepare(
      `INSERT INTO eco_activity_events (id, user_id, category, title, detail, route, severity, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user?.id || null, category, title, detail, route, severity, createdAt);

    return res.status(201).json({ success: true, id, createdAt });
  });

  // ─── 2. Cloud-Synced Bookmarks / Favorites ────────────────────────────────
  router.get('/platform/bookmarks', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT id, item_type, item_id, title, route, icon, created_at FROM eco_user_bookmarks WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    return res.json({ success: true, bookmarks: rows });
  });

  router.post('/platform/bookmarks', requireAuth, (req: AuthedRequest, res) => {
    const itemId = String(req.body?.itemId || '').trim().slice(0, 80);
    const itemType = String(req.body?.itemType || 'tool').trim().slice(0, 32);
    const title = String(req.body?.title || '').trim().slice(0, 100);
    const route = String(req.body?.route || '/').trim().slice(0, 120);
    const icon = String(req.body?.icon || 'Sparkles').trim().slice(0, 40);

    if (!itemId || !title || !route.startsWith('/')) {
      return res.status(400).json({ success: false, message: 'Valid itemId, title, and relative route are required.' });
    }

    const id = crypto.randomUUID();
    const now = nowIso();
    db.prepare(
      `INSERT INTO eco_user_bookmarks (id, user_id, item_type, item_id, title, route, icon, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, item_id) DO UPDATE SET title = excluded.title, route = excluded.route, icon = excluded.icon`
    ).run(id, req.user!.id, itemType, itemId, title, route, icon, now);

    const saved = db
      .prepare('SELECT id, item_type, item_id, title, route, icon, created_at FROM eco_user_bookmarks WHERE user_id = ? AND item_id = ?')
      .get(req.user!.id, itemId);
    return res.status(201).json({ success: true, bookmark: saved });
  });

  router.delete('/platform/bookmarks/:itemId', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM eco_user_bookmarks WHERE user_id = ? AND (item_id = ? OR id = ?)').run(
      req.user!.id,
      String(req.params.itemId),
      String(req.params.itemId)
    );
    return res.json({ success: true });
  });

  // ─── 3. Two-Factor Auth (RFC 6238 TOTP), Sessions & Audit Log ─────────────
  router.get('/platform/security/status', requireAuth, (req: AuthedRequest, res) => {
    const totp = db
      .prepare('SELECT enabled, verified_at, backup_codes_json FROM eco_user_totp WHERE user_id = ?')
      .get(req.user!.id) as { enabled: number; verified_at: string | null; backup_codes_json: string } | undefined;

    const sessionCountRow = db
      .prepare('SELECT COUNT(*) as cnt FROM eco_user_sessions WHERE user_id = ? AND revoked_at IS NULL')
      .get(req.user!.id) as { cnt: number };

    let backupRemaining = 0;
    try {
      backupRemaining = JSON.parse(totp?.backup_codes_json || '[]').length;
    } catch {
      backupRemaining = 0;
    }

    return res.json({
      success: true,
      totpEnabled: Boolean(totp && Number(totp.enabled) === 1),
      totpVerifiedAt: totp?.verified_at || null,
      backupCodesRemaining: backupRemaining,
      activeSessionsCount: Number(sessionCountRow?.cnt || 0),
    });
  });

  router.post('/platform/security/totp/setup', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const secretB32 = base32Encode(crypto.randomBytes(20));
    const plainBackupCodes = Array.from({ length: 8 }, () =>
      `${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
    );
    const hashedCodes = plainBackupCodes.map((c) => hashPassword(c));

    db.prepare(
      `INSERT INTO eco_user_totp (user_id, secret_b32, enabled, backup_codes_json, verified_at, created_at)
       VALUES (?, ?, 0, ?, NULL, ?)
       ON CONFLICT(user_id) DO UPDATE SET secret_b32 = excluded.secret_b32, enabled = 0, backup_codes_json = excluded.backup_codes_json, verified_at = NULL`
    ).run(user.id, secretB32, JSON.stringify(hashedCodes), nowIso());

    const issuer = 'TECHNOVA';
    const label = encodeURIComponent(`${issuer}:${user.email}`);
    const otpauthUri = `otpauth://totp/${label}?secret=${secretB32}&issuer=${issuer}&digits=6&period=30`;

    return res.json({
      success: true,
      otpauthUri,
      manualKey: secretB32,
      backupCodes: plainBackupCodes,
      notice: 'Save your backup codes safely now — they are hashed on the server and will not be shown again.',
    });
  });

  router.post('/platform/security/totp/verify-enable', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const code = String(req.body?.code || '').trim();
    const row = db
      .prepare('SELECT secret_b32 FROM eco_user_totp WHERE user_id = ?')
      .get(user.id) as { secret_b32: string } | undefined;

    if (!row) {
      return res.status(400).json({ success: false, message: 'Start TOTP setup before verifying a code.' });
    }
    if (!verifyTotpCode(row.secret_b32, code)) {
      return res.status(400).json({ success: false, message: 'Invalid 6-digit authenticator code. Check your device clock and try again.' });
    }

    const verifiedAt = nowIso();
    db.prepare('UPDATE eco_user_totp SET enabled = 1, verified_at = ? WHERE user_id = ?').run(verifiedAt, user.id);

    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'totp_enabled',
      targetType: 'user_security',
      targetId: user.id,
      metadata: { verifiedAt },
    });

    db.prepare(
      `INSERT INTO eco_activity_events (id, user_id, category, title, detail, route, severity, created_at)
       VALUES (?, ?, 'security', 'Two-factor authentication enabled', 'Authenticator app verification is now active on your account.', '/account', 'success', ?)`
    ).run(crypto.randomUUID(), user.id, verifiedAt);

    return res.json({ success: true, totpEnabled: true, verifiedAt });
  });

  router.post('/platform/security/totp/disable', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const code = String(req.body?.code || '').trim();
    const row = db
      .prepare('SELECT secret_b32, enabled FROM eco_user_totp WHERE user_id = ?')
      .get(user.id) as { secret_b32: string; enabled: number } | undefined;

    if (!row || Number(row.enabled) !== 1) {
      return res.status(400).json({ success: false, message: 'Two-factor authentication is not currently enabled.' });
    }
    if (!verifyTotpCode(row.secret_b32, code)) {
      return res.status(400).json({ success: false, message: 'Enter a valid 6-digit authenticator code to disable 2FA.' });
    }

    db.prepare('DELETE FROM eco_user_totp WHERE user_id = ?').run(user.id);
    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'totp_disabled',
      targetType: 'user_security',
      targetId: user.id,
      metadata: {},
    });

    return res.json({ success: true, totpEnabled: false });
  });

  router.get('/platform/security/sessions', requireAuth, (req: AuthedRequest, res) => {
    const sessions = db
      .prepare(
        `SELECT id, jti, device_label, ip_prefix, created_at, last_seen_at, revoked_at
         FROM eco_user_sessions
         WHERE user_id = ?
         ORDER BY COALESCE(revoked_at, '9999') DESC, last_seen_at DESC
         LIMIT 25`
      )
      .all(req.user!.id) as Array<Record<string, any>>;

    return res.json({
      success: true,
      sessions: sessions.map((s) => ({
        id: s.id,
        deviceLabel: s.device_label,
        ipPrefix: s.ip_prefix || 'Local',
        createdAt: s.created_at,
        lastSeenAt: s.last_seen_at,
        revokedAt: s.revoked_at,
        isCurrent: Boolean(req.sessionJti && s.jti === req.sessionJti),
      })),
    });
  });

  router.post('/platform/security/sessions/:id/revoke', requireAuth, (req: AuthedRequest, res) => {
    const sess = db
      .prepare('SELECT id, jti FROM eco_user_sessions WHERE id = ? AND user_id = ?')
      .get(String(req.params.id), req.user!.id) as { id: string; jti: string } | undefined;

    if (!sess) {
      return res.status(404).json({ success: false, message: 'Session not found.' });
    }
    const revokedAt = nowIso();
    db.prepare('UPDATE eco_user_sessions SET revoked_at = ? WHERE id = ? AND user_id = ?').run(
      revokedAt,
      sess.id,
      req.user!.id
    );
    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'session_revoked',
      targetType: 'session',
      targetId: sess.id,
      metadata: {},
    });
    return res.json({ success: true, revokedAt });
  });

  router.post('/platform/security/sessions/revoke-others', requireAuth, (req: AuthedRequest, res) => {
    const revokedAt = nowIso();
    if (req.sessionJti) {
      db.prepare(
        'UPDATE eco_user_sessions SET revoked_at = ? WHERE user_id = ? AND jti != ? AND revoked_at IS NULL'
      ).run(revokedAt, req.user!.id, req.sessionJti);
    } else {
      db.prepare('UPDATE eco_user_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
        revokedAt,
        req.user!.id
      );
    }
    writeAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'sessions_revoked_others',
      targetType: 'user_security',
      targetId: req.user!.id,
      metadata: {},
    });
    return res.json({ success: true, revokedAt });
  });

  router.get('/platform/security/audit', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, action, target_type, target_id, created_at
         FROM audit_logs
         WHERE actor_user_id = ?
         ORDER BY created_at DESC LIMIT 30`
      )
      .all(req.user!.id) as Array<Record<string, string>>;

    const sessions = db
      .prepare(
        `SELECT id, device_label, ip_prefix, created_at, revoked_at
         FROM eco_user_sessions
         WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 15`
      )
      .all(req.user!.id) as Array<Record<string, string>>;

    const combined = [
      ...rows.map((r) => ({
        id: `aud-${r.id}`,
        action: r.action.replace(/_/g, ' '),
        target: `${r.target_type}${r.target_id ? ` · ${r.target_id.slice(0, 8)}` : ''}`,
        createdAt: r.created_at,
      })),
      ...sessions.map((s) => ({
        id: `ses-${s.id}`,
        action: s.revoked_at ? 'session revoked' : 'signed in',
        target: `${s.device_label}${s.ip_prefix ? ` (${s.ip_prefix})` : ''}`,
        createdAt: s.revoked_at || s.created_at,
      })),
    ]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 35);

    return res.json({ success: true, audit: combined });
  });

  // ─── 4. Guardian Alert Hooks (SSRF-Guarded Outbound Webhooks) ──────────────
  router.get('/platform/guardian/webhooks', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT id, monitor_id, label, webhook_url, tls_warn_days, enabled, last_triggered_at, last_status, created_at
         FROM eco_guardian_webhooks
         WHERE user_id = ?
         ORDER BY created_at DESC LIMIT 20`
      )
      .all(req.user!.id);
    return res.json({ success: true, webhooks: rows });
  });

  router.post('/platform/guardian/webhooks', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const parsed = await assertSafeWebhookUrl(String(req.body?.webhookUrl || ''));
      const label = String(req.body?.label || 'Guardian Alert Hook').trim().slice(0, 80);
      const monitorId = req.body?.monitorId ? String(req.body.monitorId) : null;
      const tlsWarnDays = Math.min(90, Math.max(1, Number(req.body?.tlsWarnDays) || 14));

      const id = crypto.randomUUID();
      const createdAt = nowIso();
      db.prepare(
        `INSERT INTO eco_guardian_webhooks (id, monitor_id, user_id, label, webhook_url, tls_warn_days, enabled, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
      ).run(id, monitorId, req.user!.id, label, parsed.toString(), tlsWarnDays, createdAt);

      const saved = db.prepare('SELECT * FROM eco_guardian_webhooks WHERE id = ?').get(id);
      return res.status(201).json({ success: true, webhook: saved });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Invalid or restricted webhook URL.',
      });
    }
  });

  router.delete('/platform/guardian/webhooks/:id', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM eco_guardian_webhooks WHERE id = ? AND user_id = ?').run(
      String(req.params.id),
      req.user!.id
    );
    return res.json({ success: true });
  });

  router.post('/platform/guardian/webhooks/:id/test', requireAuth, async (req: AuthedRequest, res) => {
    const hook = db
      .prepare('SELECT * FROM eco_guardian_webhooks WHERE id = ? AND user_id = ?')
      .get(String(req.params.id), req.user!.id) as { id: string; label: string; webhook_url: string } | undefined;

    if (!hook) {
      return res.status(404).json({ success: false, message: 'Webhook not found.' });
    }

    try {
      const safeUrl = await assertSafeWebhookUrl(hook.webhook_url);
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5000);
      const resp = await fetch(safeUrl.toString(), {
        method: 'POST',
        redirect: 'manual',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'TECHNOVA-Guardian/1.0' },
        body: JSON.stringify({
          source: 'TECHNOVA Website Guardian',
          event: 'guardian.test_alert',
          hookLabel: hook.label,
          message: 'Test alert: Guardian webhook connection verified cleanly.',
          timestamp: nowIso(),
        }),
        signal: ctrl.signal,
      }).finally(() => clearTimeout(timer));

      const statusText = `HTTP ${resp.status}`;
      db.prepare('UPDATE eco_guardian_webhooks SET last_triggered_at = ?, last_status = ? WHERE id = ?').run(
        nowIso(),
        statusText,
        hook.id
      );

      return res.json({
        success: true,
        delivered: resp.status >= 200 && resp.status < 400,
        status: resp.status,
        statusText,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Webhook test failed.';
      db.prepare('UPDATE eco_guardian_webhooks SET last_triggered_at = ?, last_status = ? WHERE id = ?').run(
        nowIso(),
        `Error: ${msg.slice(0, 80)}`,
        hook.id
      );
      return res.status(400).json({ success: false, message: msg });
    }
  });

  // SSRF-safe direct preflight URL validator/tester (authenticated)
  router.post('/platform/guardian/webhooks/test-url', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const safeUrl = await assertSafeWebhookUrl(String(req.body?.webhookUrl || ''));
      return res.json({ success: true, valid: true, normalizedUrl: safeUrl.toString() });
    } catch (err) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: err instanceof Error ? err.message : 'Blocked or invalid webhook URL.',
      });
    }
  });
}
