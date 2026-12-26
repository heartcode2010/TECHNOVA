import express from 'express';
import crypto from 'crypto';
import axios from 'axios';
import { ThinkingLevel, Type } from '@google/genai';
import { db, nowIso, writeAuditLog } from './commerceDb';
import { type AuthedRequest, optionalAuth, requireAuth } from './authService';
import { getGeminiClient } from './geminiClient';
import { getCisaKevCatalog } from './cyberverseProviders';

db.exec(`
  CREATE TABLE IF NOT EXISTS academy_user_progress (
    user_id TEXT PRIMARY KEY,
    total_xp INTEGER NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 1,
    completed_ids_json TEXT NOT NULL DEFAULT '[]',
    badges_json TEXT NOT NULL DEFAULT '[]',
    certificates_json TEXT NOT NULL DEFAULT '[]',
    updated_at TEXT NOT NULL
  );
`);

let cachedCves: { fetchedAt: number; items: Array<{ id: string; summary: string; published: string; cvss: number | null }> } = {
  fetchedAt: 0,
  items: [],
};

const REGIONAL_ADVISORIES = [
  {
    id: 'NG-ADV-001',
    title: 'Fake Bank Transfer Alert & Reversal SMS Schemes',
    severity: 'high',
    category: 'Fintech Fraud',
    published: '2026-11-20',
    source: 'TECHNOVA Threat Education Advisory',
    summary:
      'Attackers spoof sender IDs or show forged POS/transfer receipts and pressure merchants into releasing goods or transferring "overpayment refunds" before ledger settlement.',
    action: 'Verify inbound transfers directly inside your official bank or merchant app before releasing goods.',
  },
  {
    id: 'NG-ADV-002',
    title: 'SIM-Swap & Unsolicited OTP Harvesting Calls',
    severity: 'critical',
    category: 'Identity & Telco',
    published: '2026-11-18',
    source: 'TECHNOVA Threat Education Advisory',
    summary:
      'Callers impersonate bank fraud desks or mobile carriers asking for 6-digit OTPs, NIN/BVN details, or USSD forwarding codes (*21*, *61*) that hijack incoming calls and SMS.',
    action: 'Enable SIM lock PINs, activate WhatsApp 2-Step Verification, and never dial unfamiliar call-forwarding codes.',
  },
  {
    id: 'NG-ADV-003',
    title: 'Cloned Scholarship, Grant & Government Portal Lookalikes',
    severity: 'high',
    category: 'Phishing & Social Engineering',
    published: '2026-11-14',
    source: 'TECHNOVA Threat Education Advisory',
    summary:
      'Lookalike domains (.xyz, .top, -portal.com) clone Nigerian youth/grant programmes and request upfront "registration" or "processing" transfers to personal accounts.',
    action: 'Verify every programme against official .gov.ng or verified institutional URLs and treat upfront fees as red flags.',
  },
  {
    id: 'NG-ADV-004',
    title: 'Browser Extension & OAuth Token Phishing targeting SMEs',
    severity: 'medium',
    category: 'Web & SaaS Security',
    published: '2026-11-10',
    source: 'TECHNOVA AppSec Advisory',
    summary:
      'Malicious consent links trick staff into granting broad read/send permissions to cloud mail or social ad accounts.',
    action: 'Review connected third-party OAuth apps quarterly and enforce hardware/app MFA on admin accounts.',
  },
];

export function createAcademyRouter() {
  const router = express.Router();

  // 1. Server-Persisted Academy Progress (merged safely with client progress)
  router.get('/progress', requireAuth, (req: AuthedRequest, res) => {
    const row = db
      .prepare('SELECT * FROM academy_user_progress WHERE user_id = ?')
      .get(req.user!.id) as
      | {
          total_xp: number;
          level: number;
          completed_ids_json: string;
          badges_json: string;
          certificates_json: string;
        }
      | undefined;

    if (!row) {
      return res.json({
        success: true,
        progress: {
          level: 1,
          totalXP: 0,
          completedIds: [],
          badgesEarned: [],
          certificatesEarned: [],
        },
      });
    }

    return res.json({
      success: true,
      progress: {
        level: row.level,
        totalXP: row.total_xp,
        completedIds: JSON.parse(row.completed_ids_json || '[]'),
        badgesEarned: JSON.parse(row.badges_json || '[]'),
        certificatesEarned: JSON.parse(row.certificates_json || '[]'),
      },
    });
  });

  router.post('/progress', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const totalXP = Math.max(0, Math.min(1000000, Number(req.body?.totalXP || 0)));
    const completedIds = Array.isArray(req.body?.completedIds) ? req.body.completedIds.map(String).slice(0, 200) : [];
    const badgesEarned = Array.isArray(req.body?.badgesEarned) ? req.body.badgesEarned.map(String).slice(0, 100) : [];
    const certificatesEarned = Array.isArray(req.body?.certificatesEarned)
      ? req.body.certificatesEarned.map(String).slice(0, 50)
      : [];
    const level = Math.floor(totalXP / 500) + 1;

    db.prepare(
      `INSERT INTO academy_user_progress (user_id, total_xp, level, completed_ids_json, badges_json, certificates_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         total_xp = MAX(academy_user_progress.total_xp, excluded.total_xp),
         level = MAX(academy_user_progress.level, excluded.level),
         completed_ids_json = excluded.completed_ids_json,
         badges_json = excluded.badges_json,
         certificates_json = excluded.certificates_json,
         updated_at = excluded.updated_at`
    ).run(userId, totalXP, level, JSON.stringify(completedIds), JSON.stringify(badgesEarned), JSON.stringify(certificatesEarned), nowIso());

    return res.json({ success: true, level, totalXP });
  });

  // 2. Claim Real Verifiable Cyber Academy Certificate (verifiable at /verify/:code)
  router.post('/certifications/claim', requireAuth, (req: AuthedRequest, res) => {
    const user = req.user!;
    const trackTitle = String(req.body?.trackTitle || 'Cyber Academy Fundamentals Ready').trim();
    const score = Math.round(Number(req.body?.score || 0));

    if (score < 70 || score > 100) {
      return res.status(400).json({
        success: false,
        message: 'A passing assessment score of at least 70% is required to issue a verified Academy certificate.',
      });
    }

    const offeringId = trackTitle.toLowerCase().includes('practitioner')
      ? 'acad-practitioner-cert'
      : 'acad-fundamentals-cert';

    const existing = db
      .prepare('SELECT * FROM certificates WHERE user_id = ? AND offering_id = ? AND revoked = 0')
      .get(user.id, offeringId) as
      | { id: string; verification_code: string; offering_title: string; score: number; issued_at: string }
      | undefined;

    if (existing) {
      return res.json({ success: true, certificate: existing });
    }

    const code = `TN-ACAD-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const certId = crypto.randomUUID();
    const now = nowIso();

    db.prepare(
      `INSERT INTO certificates (id, verification_code, user_id, recipient_name, offering_id, offering_title, score, issued_at, revoked)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(certId, code, user.id, user.full_name, offeringId, trackTitle, score, now);

    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'academy_certificate_issued',
      targetType: 'certificate',
      targetId: code,
      metadata: { trackTitle, score },
    });

    return res.status(201).json({
      success: true,
      certificate: {
        id: certId,
        verification_code: code,
        recipient_name: user.full_name,
        offering_title: trackTitle,
        score,
        issued_at: now,
      },
    });
  });

  // 3. Live Threat Intelligence Feed (Regional Advisories + Live CIRCL Recent CVEs)
  router.get('/threat-feed', async (_req, res) => {
    const nowMs = Date.now();
    let liveCves = cachedCves.items;
    let cveFeedStatus: 'live' | 'cached' | 'unavailable' = cachedCves.items.length > 0 ? 'cached' : 'unavailable';

    if (nowMs - cachedCves.fetchedAt > 5 * 60 * 1000) {
      try {
        const cveRes = await axios.get('https://cve.circl.lu/api/last/8', {
          timeout: 5500,
          headers: { 'User-Agent': 'TECHNOVA-CyberAcademy/1.0' },
        });
        if (Array.isArray(cveRes.data)) {
          liveCves = (cveRes.data as Array<{
            id?: string;
            cveMetadata?: { cveId?: string; datePublished?: string };
            aliases?: string[];
            summary?: string;
            details?: string;
            issue?: string;
            packages?: string[];
            Published?: string;
            published?: string;
            modified?: string;
            cvss?: number;
            containers?: { cna?: { descriptions?: Array<{ value?: string }> } };
          }>)
            .map((item) => {
              const cveAlias = Array.isArray(item.aliases) ? item.aliases.find((a) => /^CVE-/i.test(a)) : undefined;
              const id = String(cveAlias || item.cveMetadata?.cveId || item.id || '');
              const cnaDesc = item.containers?.cna?.descriptions?.[0]?.value;
              const pkgList = Array.isArray(item.packages)
                ? item.packages.slice(0, 3)
                : item.packages && typeof item.packages === 'object'
                ? Object.keys(item.packages as Record<string, unknown>).slice(0, 3)
                : [];
              const fallbackPkg = item.issue
                ? `Tracked issue: ${typeof item.issue === 'string' ? item.issue : 'Advisory'}${pkgList.length > 0 ? ` (${pkgList.join(', ')})` : ''}`
                : '';
              const summary = String(item.summary || item.details || cnaDesc || fallbackPkg || '').slice(0, 320);
              const publishedRaw = item.Published || item.published || item.cveMetadata?.datePublished || item.modified;
              return {
                id,
                summary,
                published: publishedRaw ? String(publishedRaw).slice(0, 10) : 'Recent',
                cvss: typeof item.cvss === 'number' ? item.cvss : null,
              };
            })
            .filter((item) => item.id && item.summary)
            .slice(0, 8);
          cachedCves = { fetchedAt: nowMs, items: liveCves };
          cveFeedStatus = 'live';
        }
      } catch {
        cveFeedStatus = cachedCves.items.length > 0 ? 'cached' : 'unavailable';
      }
    }

    let kevItems: Array<{ cveID: string; vendorProject: string; product: string; vulnerabilityName: string; dateAdded: string; ransomware: string }> = [];
    try {
      const kevMap = await getCisaKevCatalog();
      kevItems = Array.from(kevMap.entries())
        .map(([cveID, v]) => ({
          cveID,
          vendorProject: v.vendorProject,
          product: v.product,
          vulnerabilityName: v.vulnerabilityName,
          dateAdded: v.dateAdded,
          ransomware: v.knownRansomwareCampaignUse,
        }))
        .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
        .slice(0, 6);
    } catch {
      kevItems = [];
    }

    res.json({
      success: true,
      advisories: REGIONAL_ADVISORIES,
      cves: liveCves,
      cisaKev: kevItems,
      cveFeedStatus,
    });
  });

  // 3b. Privacy-Preserving Keyless HIBP k-Anonymity Password Exposure Check (5-char SHA-1 prefix only)
  router.get('/pwned-check/:prefix', async (req, res) => {
    const prefix = String(req.params.prefix || '').trim().toUpperCase();
    if (!/^[0-9A-F]{5}$/.test(prefix)) {
      return res.status(400).json({ success: false, message: 'Provide exactly a 5-character hex SHA-1 prefix.' });
    }
    try {
      const resp = await axios.get<string>(`https://api.pwnedpasswords.com/range/${prefix}`, {
        timeout: 6000,
        responseType: 'text',
        headers: {
          'Add-Padding': 'true',
          'User-Agent': 'TECHNOVA-CyberAcademy/1.0',
        },
      });
      return res.json({ success: true, prefix, rangeText: resp.data });
    } catch {
      return res.status(502).json({ success: false, message: 'HIBP k-Anonymity service temporarily unavailable.' });
    }
  });

  // 4. Curriculum Generator (AI-powered via Gemini when set, structured curriculum fallback clearly labeled)
  router.post('/curriculum/generate', optionalAuth, async (req, res) => {
    const audience = String(req.body?.audience || 'Secondary School Cyber Club').trim();
    const weeks = Math.max(2, Math.min(12, Number(req.body?.weeks || 4)));
    const focus = String(req.body?.focus || 'Digital Safety, Phishing Defense & Web Security').trim();

    const ai = getGeminiClient();
    if (ai) {
      try {
        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Create a ${weeks}-week defensive cybersecurity curriculum for "${audience}" focusing on "${focus}" tailored to Nigerian learners, schools, and practical safe exercises.`,
          config: {
            systemInstruction:
              'You are a cybersecurity curriculum designer. Produce practical, defensive, age-appropriate lessons and classroom activities. Return valid JSON.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                learningOutcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
                modules: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      week: { type: Type.INTEGER },
                      topic: { type: Type.STRING },
                      objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
                      handsOnActivity: { type: Type.STRING },
                    },
                    required: ['week', 'topic', 'objectives', 'handsOnActivity'],
                  },
                },
              },
              required: ['title', 'learningOutcomes', 'modules'],
            },
          },
        });
        const parsed = JSON.parse((resp.text || '{}').trim());
        return res.json({ success: true, source: 'gemini', curriculum: parsed });
      } catch {
        // Fall through cleanly to deterministic syllabus builder
      }
    }

    const baseTopics = [
      { topic: 'Passwords, Passphrases & Multi-Factor Authentication', act: 'Score 5 sample passwords and set up 2-step verification.' },
      { topic: 'Spotting Phishing, Fake Bank Alerts & Lookalike Domains', act: 'Complete 4 scenarios in the Cyber Academy Phishing Lab.' },
      { topic: 'SIM-Swap Protection, Privacy Settings & Mobile Hygiene', act: 'Audit phone app permissions and configure SIM lock PIN.' },
      { topic: 'Safe Browsing, HTTPS Certificates & Cookie Security', act: 'Inspect a public website TLS certificate and HTTP headers.' },
      { topic: 'SME & School Incident Response and Backups', act: 'Run a tabletop simulation for a compromised account.' },
      { topic: 'Defensive Web Engineering (CSP, XSS & Input Validation)', act: 'Patch a sample HTML sink vulnerability in Learning Labs.' },
    ];

    const modules = Array.from({ length: weeks }, (_, idx) => {
      const pick = baseTopics[idx % baseTopics.length];
      return {
        week: idx + 1,
        topic: `${pick.topic} (${focus.split(',')[0].trim()})`,
        objectives: [
          `Explain key risks around ${pick.topic.toLowerCase()} for ${audience}.`,
          'Verify suspicious claims using official channels before acting.',
        ],
        handsOnActivity: pick.act,
      };
    });

    return res.json({
      success: true,
      source: 'structured_curriculum_builder',
      curriculum: {
        title: `${weeks}-Week Cybersecurity Syllabus: ${audience}`,
        learningOutcomes: [
          'Identify common phishing, fake payment alert, and account-takeover tactics.',
          'Apply layered account protection (MFA, unique passphrases, SIM lock).',
          'Follow structured incident containment and verification checklists.',
        ],
        modules,
      },
    });
  });

  // 5. Community Awareness Campaign Generator
  router.post('/campaign/generate', optionalAuth, async (req, res) => {
    const topic = String(req.body?.topic || 'Fake Bank Alerts & OTP Scams').trim();
    const audience = String(req.body?.audience || 'Traders, SMEs & Students').trim();
    const language = String(req.body?.language || 'English').trim();

    const ai = getGeminiClient();
    if (ai) {
      try {
        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Create a practical public cyber awareness campaign about "${topic}" for "${audience}" written naturally in ${language}. Include a flyer headline, a short WhatsApp broadcast script, and 3 concise safety rules.`,
          config: {
            systemInstruction:
              'You create accurate, calm, protective community security awareness messages without fearmongering.',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                whatsappBroadcast: { type: Type.STRING },
                smsAlert: { type: Type.STRING },
                keyRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['headline', 'whatsappBroadcast', 'smsAlert', 'keyRules'],
            },
          },
        });
        const parsed = JSON.parse((resp.text || '{}').trim());
        return res.json({ success: true, source: 'gemini', campaign: parsed });
      } catch {
        // fall through to structured builder
      }
    }

    const isPidgin = language.toLowerCase().includes('pidgin');
    const isIbibio = language.toLowerCase().includes('ibibio');

    const headline = isPidgin
      ? `SHINE YOUR EYE: No Fall for ${topic}!`
      : isIbibio
      ? `Kpeme Idem Fo: ${topic}`
      : `Stay Safe: Protect Yourself Against ${topic}`;

    const whatsappBroadcast = isPidgin
      ? `📢 COMMUNITY SAFETY ALERT (${audience}):\nIf anybody call or message you say make you send OTP, BVN, PIN, or confirm fake bank alert sharp-sharp — NA SCAM! Always open your real bank app check balance before you release goods or press any link.`
      : isIbibio
      ? `📢 NTỌT MKPỌ MME ${audience}:\nKûyak owo ndomokiet ọbọ fi OTP, PIN, mme nọmba bank. Dọk app bank fo ke idem fo se mbemiso anamde mkpọ ndomokiet.`
      : `📢 DIGITAL SAFETY NOTICE FOR ${audience.toUpperCase()}:\nBe alert to ${topic}. Never share OTPs, ATM PINs, or wallet recovery phrases with any caller or link. Always confirm incoming transfers directly inside your official bank app before releasing goods.`;

    const smsAlert = isPidgin
      ? `TECHNOVA Alert: Bank no dey ask for OTP or PIN. Check your real bank app confirm money before you sell!`
      : `Security Reminder: Never share OTPs or PINs. Confirm every credit alert inside your official banking app.`;

    const keyRules = [
      'Your bank or mobile carrier will never call asking for your 6-digit OTP or PIN.',
      'Confirm alerts directly inside your banking app before handing over goods or services.',
      'Inspect domain names closely and verify official links before signing in.',
    ];

    return res.json({
      success: true,
      source: 'structured_campaign_builder',
      campaign: { headline, whatsappBroadcast, smsAlert, keyRules },
    });
  });

  return router;
}
