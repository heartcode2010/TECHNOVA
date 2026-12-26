import express from 'express';
import crypto from 'crypto';
import { db, nowIso } from './commerceDb';
import { requireAuth, optionalAuth, type AuthedRequest } from './authService';

// Bootstrap tables for Public Profiles, Guardian Status Pages, and Community Q&A
db.exec(`
  CREATE TABLE IF NOT EXISTS eco_public_profiles (
    user_id TEXT PRIMARY KEY,
    handle TEXT UNIQUE NOT NULL,
    headline TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    skills_json TEXT NOT NULL DEFAULT '[]',
    projects_json TEXT NOT NULL DEFAULT '[]',
    website_url TEXT NOT NULL DEFAULT '',
    is_public INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS eco_status_pages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    monitor_ids_json TEXT NOT NULL DEFAULT '[]',
    is_public INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_eco_status_pages_user ON eco_status_pages(user_id);

  CREATE TABLE IF NOT EXISTS eco_qa_questions (
    id TEXT PRIMARY KEY,
    author_user_id TEXT,
    author_name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    tags_json TEXT NOT NULL DEFAULT '[]',
    upvotes INTEGER NOT NULL DEFAULT 0,
    accepted_answer_id TEXT,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_eco_qa_questions_cat ON eco_qa_questions(category);

  CREATE TABLE IF NOT EXISTS eco_qa_answers (
    id TEXT PRIMARY KEY,
    question_id TEXT NOT NULL,
    author_user_id TEXT,
    author_name TEXT NOT NULL,
    body TEXT NOT NULL,
    upvotes INTEGER NOT NULL DEFAULT 0,
    is_accepted INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_eco_qa_answers_q ON eco_qa_answers(question_id);

  CREATE TABLE IF NOT EXISTS eco_qa_votes (
    voter_key TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (voter_key, target_type, target_id)
  );
`);

// Seed 4 helpful reference Q&As on first run so the board is immediately useful
try {
  const cnt = db.prepare('SELECT COUNT(*) as c FROM eco_qa_questions').get() as { c: number };
  if (cnt.c === 0) {
    const now = nowIso();
    const seeds = [
      {
        id: 'qa-seed-physics-power',
        category: 'Exams & Study',
        title: 'How do I know which electrical power formula (IV, I²R, or V²/R) to pick in JAMB/WAEC?',
        body: 'In CBT questions I keep mixing up P = IV, P = I²R, and P = V²/R when calculating heat or bulb power in series vs parallel circuits.',
        tags: ['physics', 'waec', 'jamb', 'electricity'],
        answer:
          'Match the formula to whichever quantity is CONSTANT in the circuit:\n\n• Series connection → Current (I) is the same across every resistor, so use P = I²R (higher resistance gets more power).\n• Parallel connection → Voltage (V) is the same across every branch, so use P = V²/R (lower resistance gets more power).\n• When both voltage and current are given directly → use P = IV.\n\nQuick check: remember Energy E = P × t (in Joules if t is in seconds, or kWh if P is in kW and t is in hours).',
      },
      {
        id: 'qa-seed-fake-alerts',
        category: 'Cybersecurity',
        title: 'What are the fastest checks to spot a fake bank transfer SMS alert before releasing goods?',
        body: 'A walk-in buyer showed an SMS credit alert claiming payment had cleared, but our phone network was slow. What should staff verify every time?',
        tags: ['scamshield', 'sme', 'fraud'],
        answer:
          'Never release goods based solely on an SMS, screenshot, or emailed PDF receipt:\n\n1. Open your OWN bank app or official USSD balance menu and verify the available balance actually increased.\n2. Confirm the sender ID matches your bank’s usual alert channel and has no trailing phone numbers.\n3. Check that the narration, date, and amount match the exact invoice ID.\n4. Keep the Launchpad invoice marked "Pending" until funds settle in your account, or use ScamShield to inspect suspicious SMS text.',
      },
      {
        id: 'qa-seed-cors',
        category: 'Coding & TechLabs',
        title: 'How do I fix a CORS error between my Vite frontend and Express API without weakening security?',
        body: 'During local dev and deployment, requests fail with "blocked by CORS policy". People say to put Access-Control-Allow-Origin: *, is that safe?',
        tags: ['cors', 'express', 'vite', 'security'],
        answer:
          'Avoid pairing wildcard `*` with authenticated requests. Instead:\n\n• In development, configure a `/api` proxy in `vite.config.ts` so requests stay same-origin.\n• In production, compare `req.headers.origin` against an explicit HTTPS allowlist Set and set `Vary: Origin`.\n• Only send `Access-Control-Allow-Credentials: true` for origins inside that exact allowlist.',
      },
      {
        id: 'qa-seed-freelance-milestones',
        category: 'Business & Freelance',
        title: 'How should a Nigerian freelancer structure Naira milestones to prevent scope creep?',
        body: 'Clients often keep adding extra pages midway through a website build. What milestone structure works fairly for both sides?',
        tags: ['freelance', 'invoices', 'ngn'],
        answer:
          'Split deliverables into 3 clear gates with written acceptance criteria:\n\n• 40% Discovery & UI Sign-off (wireframe + scope locked in writing)\n• 40% Working Staging Build (tested on mobile & desktop)\n• 20% Final Launch & Handover (credentials, source export, short guide)\n\nAny request outside the agreed list gets quoted as a separate mini-invoice in Launchpad rather than quietly added to the current milestone.',
      },
    ];
    for (const s of seeds) {
      const ansId = `${s.id}-ans`;
      db.prepare(
        `INSERT INTO eco_qa_questions (id, author_user_id, author_name, category, title, body, tags_json, upvotes, accepted_answer_id, created_at)
         VALUES (?, NULL, 'TECHNOVA Guide Team', ?, ?, ?, ?, 12, ?, ?)`
      ).run(s.id, s.category, s.title, s.body, JSON.stringify(s.tags), ansId, now);
      db.prepare(
        `INSERT INTO eco_qa_answers (id, question_id, author_user_id, author_name, body, upvotes, is_accepted, created_at)
         VALUES (?, ?, NULL, 'TECHNOVA Guide Team', ?, 9, 1, ?)`
      ).run(ansId, s.id, s.answer, now);
    }
  }
} catch {
  // ignore seed conflict
}

function sanitizeHandle(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function safePublicWebsiteUrl(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function attachGrowthFeaturesRoutes(router: express.Router) {
  // ─── #1 Public Builder & Student Profile (/u/:handle) ─────────────────────
  router.get('/profiles/me', requireAuth, (req: AuthedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM eco_public_profiles WHERE user_id = ?')
      .get(req.user!.id) as Record<string, any> | undefined;
    if (!row) {
      return res.json({ success: true, profile: null });
    }
    return res.json({
      success: true,
      profile: {
        handle: row.handle,
        headline: row.headline,
        bio: row.bio,
        location: row.location,
        skills: JSON.parse(row.skills_json || '[]'),
        projects: JSON.parse(row.projects_json || '[]'),
        websiteUrl: row.website_url,
        isPublic: Number(row.is_public) === 1,
        updatedAt: row.updated_at,
      },
    });
  });

  router.put('/profiles/me', requireAuth, (req: AuthedRequest, res) => {
    const handle = sanitizeHandle(req.body?.handle || '');
    if (!/^[a-z0-9][a-z0-9-]{2,31}$/.test(handle)) {
      return res.status(400).json({
        success: false,
        message: 'Handle must be 3–32 characters using lowercase letters, numbers, or hyphens.',
      });
    }

    const conflict = db
      .prepare('SELECT user_id FROM eco_public_profiles WHERE handle = ? AND user_id != ?')
      .get(handle, req.user!.id);
    if (conflict) {
      return res.status(409).json({ success: false, message: 'That public handle is already taken.' });
    }

    const headline = String(req.body?.headline || '').trim().slice(0, 120);
    const bio = String(req.body?.bio || '').trim().slice(0, 800);
    const location = String(req.body?.location || req.user!.state || '').trim().slice(0, 60);
    const skills = Array.isArray(req.body?.skills)
      ? req.body.skills.map((s: unknown) => String(s).trim().slice(0, 32)).filter(Boolean).slice(0, 16)
      : String(req.body?.skills || '')
          .split(',')
          .map((s) => s.trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 16);
    const projects = Array.isArray(req.body?.projects)
      ? req.body.projects
          .map((p: any) => ({
            title: String(p?.title || '').trim().slice(0, 80),
            summary: String(p?.summary || '').trim().slice(0, 240),
            url: safePublicWebsiteUrl(String(p?.url || '')),
          }))
          .filter((p: any) => p.title)
          .slice(0, 8)
      : [];
    const websiteUrl = safePublicWebsiteUrl(String(req.body?.websiteUrl || ''));
    const isPublic = req.body?.isPublic === false ? 0 : 1;
    const now = nowIso();

    db.prepare(
      `INSERT INTO eco_public_profiles (user_id, handle, headline, bio, location, skills_json, projects_json, website_url, is_public, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         handle = excluded.handle,
         headline = excluded.headline,
         bio = excluded.bio,
         location = excluded.location,
         skills_json = excluded.skills_json,
         projects_json = excluded.projects_json,
         website_url = excluded.website_url,
         is_public = excluded.is_public,
         updated_at = excluded.updated_at`
    ).run(
      req.user!.id,
      handle,
      headline,
      bio,
      location,
      JSON.stringify(skills),
      JSON.stringify(projects),
      websiteUrl,
      isPublic,
      now
    );

    return res.json({
      success: true,
      profile: { handle, headline, bio, location, skills, projects, websiteUrl, isPublic: isPublic === 1, updatedAt: now },
    });
  });

  router.get('/profiles/public/:handle', (req, res) => {
    const handle = sanitizeHandle(String(req.params.handle || ''));
    const row = db
      .prepare(
        `SELECT p.*, u.full_name, u.focus_role, u.created_at as member_since
         FROM eco_public_profiles p
         INNER JOIN users u ON p.user_id = u.id
         WHERE p.handle = ? AND p.is_public = 1`
      )
      .get(handle) as Record<string, any> | undefined;

    if (!row) {
      return res.status(404).json({ success: false, message: 'Public profile not found or currently private.' });
    }

    const certificates = db
      .prepare(
        `SELECT verification_code, offering_title, score, issued_at
         FROM certificates
         WHERE user_id = ? AND revoked = 0
         ORDER BY issued_at DESC LIMIT 12`
      )
      .all(row.user_id) as Array<Record<string, any>>;

    const arenaScores = db
      .prepare(
        `SELECT challenge_title, track, score, max_score, duration_sec, created_at
         FROM eco_arena_submissions
         WHERE user_id = ? AND verified = 1
         ORDER BY score DESC, duration_sec ASC LIMIT 8`
      )
      .all(row.user_id) as Array<Record<string, any>>;

    const quizSummary = db
      .prepare(
        `SELECT COUNT(*) as attempts, ROUND(AVG(percentage)) as avg_pct
         FROM eco_quizverse_attempts
         WHERE user_id = ?`
      )
      .get(row.user_id) as { attempts: number; avg_pct: number | null };

    return res.json({
      success: true,
      profile: {
        handle: row.handle,
        fullName: row.full_name,
        headline: row.headline || row.focus_role || 'TECHNOVA Builder & Learner',
        bio: row.bio,
        location: row.location,
        skills: JSON.parse(row.skills_json || '[]'),
        projects: JSON.parse(row.projects_json || '[]'),
        websiteUrl: row.website_url,
        memberSince: row.member_since,
        certificates,
        arenaScores,
        quizAttempts: Number(quizSummary?.attempts || 0),
        quizAvgPct: quizSummary?.avg_pct ?? null,
      },
    });
  });

  // ─── #4 Public Uptime Status Pages from Guardian (/status/:slug) ──────────
  router.get('/status-pages/mine', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare('SELECT * FROM eco_status_pages WHERE user_id = ? ORDER BY updated_at DESC LIMIT 10')
      .all(req.user!.id) as Array<Record<string, any>>;
    return res.json({
      success: true,
      pages: rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        description: r.description,
        monitorIds: JSON.parse(r.monitor_ids_json || '[]'),
        isPublic: Number(r.is_public) === 1,
        updatedAt: r.updated_at,
      })),
    });
  });

  router.post('/status-pages', requireAuth, (req: AuthedRequest, res) => {
    const slug = sanitizeHandle(req.body?.slug || '');
    if (!/^[a-z0-9][a-z0-9-]{2,31}$/.test(slug)) {
      return res.status(400).json({
        success: false,
        message: 'Status slug must be 3–32 characters (lowercase letters, numbers, hyphens).',
      });
    }
    const title = String(req.body?.title || '').trim().slice(0, 90);
    if (!title) {
      return res.status(400).json({ success: false, message: 'Status page title is required.' });
    }
    const description = String(req.body?.description || '').trim().slice(0, 280);
    const requestedIds = Array.isArray(req.body?.monitorIds)
      ? req.body.monitorIds.map((x: unknown) => String(x)).slice(0, 20)
      : [];

    // Ensure owner actually owns every monitor attached to the status page
    const ownedRows = db
      .prepare('SELECT id FROM eco_guardian_monitors WHERE user_id = ?')
      .all(req.user!.id) as Array<{ id: string }>;
    const ownedSet = new Set(ownedRows.map((o) => o.id));
    const safeMonitorIds = requestedIds.filter((id: string) => ownedSet.has(id));

    const existing = db
      .prepare('SELECT id, user_id FROM eco_status_pages WHERE slug = ?')
      .get(slug) as { id: string; user_id: string } | undefined;

    if (existing && existing.user_id !== req.user!.id) {
      return res.status(409).json({ success: false, message: 'That status page URL slug is already taken.' });
    }

    const now = nowIso();
    const isPublic = req.body?.isPublic === false ? 0 : 1;
    if (existing) {
      db.prepare(
        `UPDATE eco_status_pages
         SET title = ?, description = ?, monitor_ids_json = ?, is_public = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(title, description, JSON.stringify(safeMonitorIds), isPublic, now, existing.id, req.user!.id);
      return res.json({
        success: true,
        page: { id: existing.id, slug, title, description, monitorIds: safeMonitorIds, isPublic: isPublic === 1, updatedAt: now },
      });
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO eco_status_pages (id, user_id, slug, title, description, monitor_ids_json, is_public, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user!.id, slug, title, description, JSON.stringify(safeMonitorIds), isPublic, now, now);

    return res.status(201).json({
      success: true,
      page: { id, slug, title, description, monitorIds: safeMonitorIds, isPublic: isPublic === 1, updatedAt: now },
    });
  });

  router.delete('/status-pages/:id', requireAuth, (req: AuthedRequest, res) => {
    const result = db
      .prepare('DELETE FROM eco_status_pages WHERE id = ? AND user_id = ?')
      .run(String(req.params.id), req.user!.id);
    if (result.changes === 0) {
      return res.status(404).json({ success: false, message: 'Status page not found or not owned by your account.' });
    }
    return res.json({ success: true });
  });

  router.get('/status-pages/public/:slug', (req, res) => {
    const slug = sanitizeHandle(String(req.params.slug || ''));
    const page = db
      .prepare('SELECT * FROM eco_status_pages WHERE slug = ? AND is_public = 1')
      .get(slug) as Record<string, any> | undefined;

    if (!page) {
      return res.status(404).json({ success: false, message: 'Status page not found or private.' });
    }

    const monitorIds = JSON.parse(page.monitor_ids_json || '[]') as string[];
    const monitors: Array<Record<string, any>> = [];
    let overallOnline = 0;

    for (const mid of monitorIds.slice(0, 20)) {
      const m = db
        .prepare(
          'SELECT id, label, target_url, last_status, last_http_code, last_latency_ms, tls_days_left, last_checked_at FROM eco_guardian_monitors WHERE id = ? AND user_id = ?'
        )
        .get(mid, page.user_id) as Record<string, any> | undefined;
      if (!m) continue;

      const checks = db
        .prepare(
          'SELECT ok, latency_ms, http_status, checked_at FROM eco_guardian_checks WHERE monitor_id = ? ORDER BY checked_at DESC LIMIT 24'
        )
        .all(m.id) as Array<{ ok: number; latency_ms: number | null; http_status: number | null; checked_at: string }>;

      const okCount = checks.filter((c) => Number(c.ok) === 1).length;
      const uptimePct = checks.length > 0 ? Math.round((okCount / checks.length) * 1000) / 10 : m.last_status === 'online' ? 100 : 0;
      if (m.last_status === 'online') overallOnline += 1;

      monitors.push({
        id: m.id,
        label: m.label,
        status: m.last_status,
        httpCode: m.last_http_code,
        latencyMs: m.last_latency_ms,
        tlsDaysLeft: m.tls_days_left,
        lastCheckedAt: m.last_checked_at,
        uptimePct,
        recentChecks: checks.reverse(),
      });
    }

    const overallStatus =
      monitors.length === 0
        ? 'no_monitors'
        : overallOnline === monitors.length
        ? 'operational'
        : overallOnline === 0
        ? 'outage'
        : 'degraded';

    return res.json({
      success: true,
      page: {
        slug: page.slug,
        title: page.title,
        description: page.description,
        updatedAt: page.updated_at,
        overallStatus,
        monitors,
      },
    });
  });

  // ─── #8 Community Q&A & Accepted Fixes Board (/qa) ────────────────────────
  router.get('/community/qa', optionalAuth, (req: AuthedRequest, res) => {
    const category = String(req.query?.category || 'All');
    const q = String(req.query?.q || '').trim().toLowerCase();

    const rows = db
      .prepare(
        `SELECT q.*,
                (SELECT COUNT(*) FROM eco_qa_answers a WHERE a.question_id = q.id) as answer_count
         FROM eco_qa_questions q
         ORDER BY q.created_at DESC
         LIMIT 60`
      )
      .all() as Array<Record<string, any>>;

    const filtered = rows
      .filter((r) => category === 'All' || r.category === category)
      .filter(
        (r) =>
          !q ||
          String(r.title).toLowerCase().includes(q) ||
          String(r.body).toLowerCase().includes(q) ||
          String(r.tags_json).toLowerCase().includes(q)
      )
      .map((r) => ({
        id: r.id,
        authorName: r.author_name,
        category: r.category,
        title: r.title,
        body: r.body,
        tags: JSON.parse(r.tags_json || '[]'),
        upvotes: Number(r.upvotes || 0),
        acceptedAnswerId: r.accepted_answer_id,
        answerCount: Number(r.answer_count || 0),
        createdAt: r.created_at,
      }));

    return res.json({ success: true, questions: filtered });
  });

  router.get('/community/qa/:id', (req, res) => {
    const q = db
      .prepare('SELECT * FROM eco_qa_questions WHERE id = ?')
      .get(String(req.params.id)) as Record<string, any> | undefined;
    if (!q) {
      return res.status(404).json({ success: false, message: 'Question not found.' });
    }
    const answers = db
      .prepare(
        'SELECT * FROM eco_qa_answers WHERE question_id = ? ORDER BY is_accepted DESC, upvotes DESC, created_at ASC'
      )
      .all(q.id) as Array<Record<string, any>>;

    return res.json({
      success: true,
      question: {
        id: q.id,
        authorUserId: q.author_user_id,
        authorName: q.author_name,
        category: q.category,
        title: q.title,
        body: q.body,
        tags: JSON.parse(q.tags_json || '[]'),
        upvotes: Number(q.upvotes || 0),
        acceptedAnswerId: q.accepted_answer_id,
        createdAt: q.created_at,
      },
      answers: answers.map((a) => ({
        id: a.id,
        questionId: a.question_id,
        authorName: a.author_name,
        body: a.body,
        upvotes: Number(a.upvotes || 0),
        isAccepted: Number(a.is_accepted) === 1,
        createdAt: a.created_at,
      })),
    });
  });

  router.post('/community/qa', optionalAuth, (req: AuthedRequest, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const body = String(req.body?.body || '').trim().slice(0, 2000);
    const category = String(req.body?.category || 'Exams & Study').trim().slice(0, 40);
    const authorName = req.user?.full_name || String(req.body?.authorName || 'Community Member').trim().slice(0, 48) || 'Community Member';
    const tags = String(req.body?.tags || '')
      .split(',')
      .map((s) => s.trim().toLowerCase().slice(0, 20))
      .filter(Boolean)
      .slice(0, 6);

    if (title.length < 8 || body.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please add a clear question title and at least a short description.',
      });
    }

    const id = crypto.randomUUID();
    const now = nowIso();
    db.prepare(
      `INSERT INTO eco_qa_questions (id, author_user_id, author_name, category, title, body, tags_json, upvotes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(id, req.user?.id || null, authorName, category, title, body, JSON.stringify(tags), now);

    return res.status(201).json({
      success: true,
      question: {
        id,
        authorName,
        category,
        title,
        body,
        tags,
        upvotes: 0,
        acceptedAnswerId: null,
        answerCount: 0,
        createdAt: now,
      },
    });
  });

  router.post('/community/qa/:id/answers', optionalAuth, (req: AuthedRequest, res) => {
    const q = db
      .prepare('SELECT id FROM eco_qa_questions WHERE id = ?')
      .get(String(req.params.id));
    if (!q) return res.status(404).json({ success: false, message: 'Question not found.' });

    const body = String(req.body?.body || '').trim().slice(0, 2500);
    if (body.length < 8) {
      return res.status(400).json({ success: false, message: 'Answer must be at least 8 characters long.' });
    }
    const authorName = req.user?.full_name || String(req.body?.authorName || 'Helper').trim().slice(0, 48) || 'Helper';
    const id = crypto.randomUUID();
    const now = nowIso();

    db.prepare(
      `INSERT INTO eco_qa_answers (id, question_id, author_user_id, author_name, body, upvotes, is_accepted, created_at)
       VALUES (?, ?, ?, ?, ?, 0, 0, ?)`
    ).run(id, String(req.params.id), req.user?.id || null, authorName, body, now);

    return res.status(201).json({
      success: true,
      answer: { id, questionId: String(req.params.id), authorName, body, upvotes: 0, isAccepted: false, createdAt: now },
    });
  });

  router.post('/community/qa/vote', optionalAuth, (req: AuthedRequest, res) => {
    const targetType = String(req.body?.targetType || 'question');
    const targetId = String(req.body?.targetId || '');
    if ((targetType !== 'question' && targetType !== 'answer') || !targetId) {
      return res.status(400).json({ success: false, message: 'Invalid vote target.' });
    }
    const voterKey = req.user?.id
      ? `u:${req.user.id}`
      : `ip:${crypto.createHash('sha256').update(String(req.headers['x-forwarded-for'] || req.ip || 'anon')).digest('hex').slice(0, 16)}`;

    const existing = db
      .prepare('SELECT 1 FROM eco_qa_votes WHERE voter_key = ? AND target_type = ? AND target_id = ?')
      .get(voterKey, targetType, targetId);

    if (existing) {
      return res.json({ success: true, alreadyVoted: true });
    }

    db.prepare('INSERT INTO eco_qa_votes (voter_key, target_type, target_id, created_at) VALUES (?, ?, ?, ?)').run(
      voterKey,
      targetType,
      targetId,
      nowIso()
    );

    if (targetType === 'question') {
      db.prepare('UPDATE eco_qa_questions SET upvotes = upvotes + 1 WHERE id = ?').run(targetId);
      const row = db.prepare('SELECT upvotes FROM eco_qa_questions WHERE id = ?').get(targetId) as { upvotes: number } | undefined;
      return res.json({ success: true, upvotes: Number(row?.upvotes || 0) });
    } else {
      db.prepare('UPDATE eco_qa_answers SET upvotes = upvotes + 1 WHERE id = ?').run(targetId);
      const row = db.prepare('SELECT upvotes FROM eco_qa_answers WHERE id = ?').get(targetId) as { upvotes: number } | undefined;
      return res.json({ success: true, upvotes: Number(row?.upvotes || 0) });
    }
  });

  router.post('/community/qa/:id/accept/:answerId', requireAuth, (req: AuthedRequest, res) => {
    const q = db
      .prepare('SELECT id, author_user_id FROM eco_qa_questions WHERE id = ?')
      .get(String(req.params.id)) as { id: string; author_user_id: string | null } | undefined;

    if (!q) return res.status(404).json({ success: false, message: 'Question not found.' });
    if (q.author_user_id !== req.user!.id && req.user!.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the question author or an admin can mark the accepted fix.' });
    }

    db.prepare('UPDATE eco_qa_answers SET is_accepted = 0 WHERE question_id = ?').run(q.id);
    db.prepare('UPDATE eco_qa_answers SET is_accepted = 1 WHERE id = ? AND question_id = ?').run(
      String(req.params.answerId),
      q.id
    );
    db.prepare('UPDATE eco_qa_questions SET accepted_answer_id = ? WHERE id = ?').run(
      String(req.params.answerId),
      q.id
    );
    return res.json({ success: true, acceptedAnswerId: String(req.params.answerId) });
  });
}
