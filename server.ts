import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import ScanService from './src/server/scanService';
import AcademyService from './src/server/academyService';
import { checkScamInput } from './src/server/scamShieldService';
import { explainScanFindings, type ExplainerLanguage } from './src/server/geminiClient';
import { createCommerceRouter, deductAiCreditsIdempotent } from './src/server/commerceRoutes';
import { createCyberverseRouter } from './src/server/cyberverseRoutes';
import { createAcademyRouter } from './src/server/academyRoutes';
import { createEcosystemRouter } from './src/server/ecosystemRouter';
import { optionalAuth, type AuthedRequest } from './src/server/authService';
import { getSetting } from './src/server/commerceDb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

const VERIFIED_OPPORTUNITIES = [
  {
    id: 'nitda-3mtt',
    title: '3MTT Nigeria (Federal Ministry of Communications, Innovation & Digital Economy)',
    organization: 'FMCIDE / NITDA',
    category: 'Training & Fellowship',
    eligibility: 'Nigerian citizens across all 36 states & FCT',
    location: 'Nigeria (Hybrid / Local Applied Learning Clusters)',
    value: 'Sponsored technical training & placement pathway',
    sourceUrl: 'https://3mtt.nitda.gov.ng/',
    verifiedDate: '2026-11-21',
    deadline: 'Rolling cohort cycles — check official portal',
    status: 'Check official portal for current cohort dates',
  },
  {
    id: 'alx-africa-tech',
    title: 'ALX Africa Software, Data & Cyber Pathways',
    organization: 'ALX Africa',
    category: 'Fellowship / Training',
    eligibility: 'African youth (18–34) with internet & laptop access',
    location: 'Remote + Lagos/Abuja hubs',
    value: 'Sponsored/subsidized cohort access (check current fee terms)',
    sourceUrl: 'https://www.alxafrica.com/',
    verifiedDate: '2026-11-21',
    deadline: 'Cohort-based — verify current intake',
    status: 'Check official portal for active intake',
  },
  {
    id: 'tef-entrepreneurship',
    title: 'Tony Elumelu Foundation Entrepreneurship Programme',
    organization: 'Tony Elumelu Foundation',
    category: 'Grant & Mentorship',
    eligibility: 'African entrepreneurs with early-stage ideas or businesses (0–5 years)',
    location: 'Pan-African / Nigeria',
    value: 'Training, mentorship & non-refundable seed capital (per official cycle rules)',
    sourceUrl: 'https://www.tonyelumelufoundation.org/',
    verifiedDate: '2026-11-21',
    deadline: 'Annual cycle — check TEFConnect',
    status: 'Verify open/closed cycle on official site',
  },
  {
    id: 'google-africa-dev',
    title: 'Google Developer Groups & Cloud Skills Boost Africa',
    organization: 'Google Developers',
    category: 'Skills & Community',
    eligibility: 'Developers & learners across Nigeria',
    location: 'Remote & GDG chapter cities (Lagos, Abuja, PH, Kano, Enugu, Ibadan)',
    value: 'Free learning tracks & community events',
    sourceUrl: 'https://developers.google.com/community/gdg',
    verifiedDate: '2026-11-21',
    deadline: 'Ongoing',
    status: 'Active community directory',
  },
];

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'technova-runtime',
      aiConfigured: AcademyService.hasConfiguredLLM(),
      submodulesInitialized: false,
    });
  });

  // Commercial Platform APIs (Auth, Subscriptions, Credits, Payments, Marketplace, Affiliates, Education, Orgs, Admin)
  app.use('/api', createCommerceRouter());

  // Protected HEARTCODE Scanner API
  app.post('/api/scans/inspect', async (req, res) => {
    try {
      const targetUrl = String(req.body?.url || '').trim();
      if (!targetUrl) {
        return res.status(400).json({ success: false, message: 'Please provide a target URL.' });
      }
      const { html, headers, ip, normalizedUrl, robotsTxt, securityTxtPresent } = await ScanService.fetchTargetData(targetUrl);
      const stats = ScanService.calculateStats(html);
      const vulnResult = ScanService.runVulnerabilityScan(normalizedUrl, html, headers, robotsTxt, securityTxtPresent);
      const id = crypto.randomUUID();
      ScanService.saveScan({
        id,
        url: normalizedUrl,
        htmlSource: html,
        headers,
        stats,
        ip,
        robotsTxt,
        securityTxtPresent,
        lastFindings: vulnResult.findings,
        lastSummary: vulnResult.summary,
        createdAt: Date.now(),
      });
      return res.json({
        success: true,
        scan: {
          id,
          url: normalizedUrl,
          htmlSource: html,
          headers,
          stats,
          findings: vulnResult.findings,
          summary: vulnResult.summary,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to inspect target URL.';
      return res.status(400).json({ success: false, message });
    }
  });

  app.post('/api/scans/paste', (req, res) => {
    const html = String(req.body?.html || '');
    const url = String(req.body?.url || 'pasted://source.html');
    if (!html.trim()) {
      return res.status(400).json({ success: false, message: 'Please paste HTML source to inspect.' });
    }
    const stats = ScanService.calculateStats(html);
    const vulnResult = ScanService.runVulnerabilityScan(url, html, {}, null, null);
    const id = crypto.randomUUID();
    ScanService.saveScan({
      id,
      url,
      htmlSource: html,
      headers: {},
      stats,
      ip: 'local-paste',
      lastFindings: vulnResult.findings,
      lastSummary: vulnResult.summary,
      createdAt: Date.now(),
    });
    return res.json({
      success: true,
      scan: {
        id,
        url,
        htmlSource: html,
        headers: {},
        stats,
        findings: vulnResult.findings,
        summary: vulnResult.summary,
      },
    });
  });

  app.post('/api/scans/:id/analyze', (req, res) => {
    const scan = ScanService.getScan(req.params.id);
    if (!scan) {
      return res.status(404).json({ success: false, message: 'Scan session expired or not found. Re-inspect target.' });
    }
    const type = String(req.body?.type || 'vuln');
    if (type === 'vuln') {
      const { findings, summary } = ScanService.runVulnerabilityScan(
        scan.url,
        scan.htmlSource,
        scan.headers,
        scan.robotsTxt,
        scan.securityTxtPresent
      );
      scan.lastFindings = findings;
      scan.lastSummary = summary;
      return res.json({ success: true, type, findings, summary });
    }
    if (type === 'ai') {
      const aiAnalysis = ScanService.runAIDetect(scan.htmlSource);
      return res.json({ success: true, type, aiAnalysis });
    }
    if (type === 'tech') {
      const techStack = ScanService.detectTechStack(scan.htmlSource, scan.headers);
      return res.json({ success: true, type, techStack });
    }
    return res.status(400).json({ success: false, message: 'Unsupported analysis type.' });
  });

  // Multilingual AI Vulnerability Explainer (English, Nigerian Pidgin, Ibibio) with metered credit tracking when authenticated
  app.post('/api/scans/:id/explain', optionalAuth, async (req: AuthedRequest, res) => {
    const scan = ScanService.getScan(String(req.params.id || ''));
    if (!scan) {
      return res.status(404).json({ success: false, message: 'Scan session expired or not found. Re-inspect target first.' });
    }

    const rawLang = String(req.body?.language || 'english').toLowerCase();
    const language: ExplainerLanguage =
      rawLang === 'pidgin' || rawLang === 'ibibio' ? rawLang : 'english';
    const findingId = req.body?.findingId ? String(req.body.findingId) : undefined;
    const question = req.body?.question ? String(req.body.question).trim().slice(0, 800) : undefined;

    const currentVuln =
      scan.lastFindings && scan.lastSummary
        ? { findings: scan.lastFindings, summary: scan.lastSummary }
        : ScanService.runVulnerabilityScan(
            scan.url,
            scan.htmlSource,
            scan.headers,
            scan.robotsTxt,
            scan.securityTxtPresent
          );

    const targetFinding = findingId
      ? currentVuln.findings.find((f) => f.id === findingId)
      : undefined;

    if (findingId && !targetFinding) {
      return res.status(404).json({ success: false, message: 'Selected vulnerability finding not found.' });
    }

    let creditInfo: { cost: number; remaining: number } | undefined;
    if (req.user) {
      const cost = Number(getSetting('ai_cost_scanner_explain', '2'));
      const idemKey = String(req.body?.idempotencyKey || `explain-${scan.id}-${language}-${findingId || 'all'}-${Date.now()}`);
      const deduct = deductAiCreditsIdempotent({
        userId: req.user.id,
        cost,
        verse: 'CyberVerse',
        idempotencyKey: idemKey,
        description: `AI Vulnerability Explainer (${language}) on ${scan.url}`,
      });
      if (!deduct.ok) {
        return res.status(402).json({ success: false, message: deduct.message, remainingCredits: deduct.remaining });
      }
      creditInfo = { cost, remaining: deduct.remaining };
    }

    try {
      const result = await explainScanFindings({
        url: scan.url,
        language,
        findings: currentVuln.findings,
        summary: currentVuln.summary,
        targetFinding,
        question,
      });
      return res.json({ success: true, ...result, creditInfo });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate AI vulnerability explanation.';
      return res.status(502).json({ success: false, message });
    }
  });

  // Protected HEARTCODE Academy AI Tutor endpoint with optional metered credit deduction when authenticated
  app.post('/api/academy/tutor', optionalAuth, async (req: AuthedRequest, res) => {
    try {
      const message = String(req.body?.message || '').trim();
      const mode = (['beginner', 'intermediate', 'advanced'].includes(req.body?.mode)
        ? req.body.mode
        : 'beginner') as 'beginner' | 'intermediate' | 'advanced';
      if (!message) {
        return res.status(400).json({ success: false, message: 'Message is required.' });
      }

      let creditInfo: { cost: number; remaining: number } | undefined;
      if (req.user) {
        const cost = Number(getSetting('ai_cost_academy_tutor', '1'));
        const idemKey = String(req.body?.idempotencyKey || `tutor-${req.user.id}-${Date.now()}`);
        const deduct = deductAiCreditsIdempotent({
          userId: req.user.id,
          cost,
          verse: 'Cyber Academy',
          idempotencyKey: idemKey,
          description: `AI Cyber Tutor (${mode}) query`,
        });
        if (!deduct.ok) {
          return res.status(402).json({ success: false, message: deduct.message, remainingCredits: deduct.remaining });
        }
        creditInfo = { cost, remaining: deduct.remaining };
      }

      const result = await AcademyService.getTutorResponse(message, mode, req.body?.scanContext || null);
      return res.json({ success: true, ...result, creditInfo });
    } catch (err) {
      return res.status(502).json({
        success: false,
        message: err instanceof Error ? err.message : 'Tutor service error.',
      });
    }
  });

  // TECHNOVA Wave 1: ScamShield endpoint
  app.post('/api/technova/scamshield/check', (req, res) => {
    const input = String(req.body?.input || '').trim();
    if (!input) {
      return res.status(400).json({ success: false, message: 'Paste a URL, SMS, WhatsApp text, or payment claim to inspect.' });
    }
    if (input.length > 10000) {
      return res.status(400).json({ success: false, message: 'Input exceeds 10,000 characters.' });
    }
    const result = checkScamInput(input);
    return res.json({ success: true, result });
  });

  // TECHNOVA Wave 1: Opportunity Radar (verified dated entries)
  app.get('/api/technova/opportunities', (_req, res) => {
    res.json({ success: true, opportunities: VERIFIED_OPPORTUNITIES });
  });

  // CyberVerse Advanced OSINT, ASM & Authorised Penetration Testing API
  app.use('/api/cyberverse', createCyberverseRouter());

  // Live Cyber Academy Progress, Certificates, Threat Feed, Curriculum & Campaign APIs
  app.use('/api/academy', createAcademyRouter());

  // TECHNOVA Complete Ecosystem Suite APIs (Build-to-Launch, TechLabs, Arena, Work, EduVerse, Guardian, SOS, Signals, API Hub, Vault, Web3)
  app.use('/api/eco', createEcosystemRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`TECHNOVA server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TECHNOVA server:', err);
  process.exit(1);
});
