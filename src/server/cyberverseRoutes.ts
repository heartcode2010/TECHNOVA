import express from 'express';
import crypto from 'crypto';
import './cyberverseDb';
import { db, nowIso, getSetting, writeAuditLog } from './commerceDb';
import { type AuthedRequest, requireAuth } from './authService';
import { deductAiCreditsIdempotent } from './commerceRoutes';
import { getProviderStatuses } from './cyberverseProviders';
import { OSINT_MODULES, assertPublicTarget, startInvestigationAsync } from './cyberverseEngine';
import { PENTEST_CHECKS, runAuthorizedNonDestructivePentest } from './cyberversePentest';
import { analyzeInvestigationWithAi } from './cyberverseAi';

export function createCyberverseRouter() {
  const router = express.Router();

  // Honest live server-side Provider Integration Registry + Module Metadata
  router.get('/providers', (_req, res) => {
    const providers = getProviderStatuses();
    res.json({
      success: true,
      providers,
      modules: OSINT_MODULES,
      pentestChecks: PENTEST_CHECKS,
      aiAnalystCostCredits: Number(getSetting('ai_cost_scanner_explain', '2')),
    });
  });

  // List User Investigations
  router.get('/investigations', requireAuth, (req: AuthedRequest, res) => {
    const list = db
      .prepare('SELECT * FROM cyberverse_investigations WHERE user_id = ? ORDER BY created_at DESC LIMIT 40')
      .all(req.user!.id);
    res.json({ success: true, investigations: list });
  });

  // Launch New OSINT Investigation (Background Engine)
  router.post('/investigations', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.user!;
    const title = String(req.body?.title || '').trim();
    const targetInput = String(req.body?.targetInput || '').trim();
    const authorizedOwner = String(req.body?.authorizedOwner || '').trim();
    const selectedModules = Array.isArray(req.body?.selectedModules)
      ? req.body.selectedModules.map(String)
      : OSINT_MODULES.map((m) => m.id);

    if (title.length < 3 || !targetInput || !authorizedOwner) {
      return res.status(400).json({
        success: false,
        message: 'Investigation title, target domain/IP/URL/email, and authorized owner attestation are required.',
      });
    }

    try {
      const validated = await assertPublicTarget(targetInput);
      const id = `INV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const now = nowIso();

      db.prepare(
        `INSERT INTO cyberverse_investigations (
          id, user_id, title, target_input, target_type, authorized_owner,
          selected_modules_json, status, progress_percent, current_step, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', 0, 'Queued for execution', ?)`
      ).run(id, user.id, title, targetInput, validated.targetType, authorizedOwner, JSON.stringify(selectedModules), now);

      writeAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        action: 'cyberverse_investigation_started',
        targetType: 'investigation',
        targetId: id,
        metadata: { targetInput, modulesCount: selectedModules.length },
      });

      startInvestigationAsync(id);
      const created = db.prepare('SELECT * FROM cyberverse_investigations WHERE id = ?').get(id);
      return res.status(201).json({ success: true, investigation: created });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Unable to initialize investigation.',
      });
    }
  });

  // Get Full Investigation Results (Entities, Correlation Graph Edges, Module Execution Logs)
  router.get('/investigations/:id', requireAuth, (req: AuthedRequest, res) => {
    const invId = String(req.params.id || '');
    const inv = db
      .prepare('SELECT * FROM cyberverse_investigations WHERE id = ? AND user_id = ?')
      .get(invId, req.user!.id);
    if (!inv) {
      return res.status(404).json({ success: false, message: 'Investigation not found.' });
    }
    const entities = db
      .prepare('SELECT * FROM cyberverse_entities WHERE investigation_id = ? ORDER BY created_at ASC')
      .all(invId);
    const edges = db.prepare('SELECT * FROM cyberverse_edges WHERE investigation_id = ?').all(invId);
    const moduleLogs = db
      .prepare('SELECT * FROM cyberverse_module_logs WHERE investigation_id = ? ORDER BY created_at ASC')
      .all(invId);

    return res.json({ success: true, investigation: inv, entities, edges, moduleLogs });
  });

  // AI Security Analyst Correlation on Collected Evidence (Metered AI Credits)
  router.post('/investigations/:id/analyze', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.user!;
    const invId = String(req.params.id || '');
    const inv = db
      .prepare('SELECT * FROM cyberverse_investigations WHERE id = ? AND user_id = ?')
      .get(invId, user.id) as { id: string; target_input: string; status: string } | undefined;

    if (!inv) {
      return res.status(404).json({ success: false, message: 'Investigation not found.' });
    }
    if (inv.status !== 'completed') {
      return res.status(400).json({ success: false, message: 'Wait for investigation collection to complete before running AI analysis.' });
    }

    const cost = Number(getSetting('ai_cost_scanner_explain', '2'));
    const idemKey = `cyb-ai-${invId}-${Math.floor(Date.now() / 10000)}`;
    const deduct = deductAiCreditsIdempotent({
      userId: user.id,
      cost,
      verse: 'CyberVerse OSINT Analyst',
      idempotencyKey: idemKey,
      description: `CyberVerse AI evidence correlation for ${inv.target_input}`,
    });
    if (!deduct.ok) {
      return res.status(402).json({ success: false, message: deduct.message, creditsRemaining: deduct.remaining });
    }

    try {
      const entities = db
        .prepare('SELECT event_type, value, severity, confidence, source_module FROM cyberverse_entities WHERE investigation_id = ?')
        .all(invId) as Array<{ event_type: string; value: string; severity: string; confidence: string; source_module: string }>;
      const moduleLogs = db
        .prepare('SELECT module_name, status, detail FROM cyberverse_module_logs WHERE investigation_id = ?')
        .all(invId) as Array<{ module_name: string; status: string; detail: string }>;

      const report = await analyzeInvestigationWithAi({
        targetInput: inv.target_input,
        entities,
        moduleLogs,
      });

      db.prepare('UPDATE cyberverse_investigations SET ai_analysis_json = ? WHERE id = ?').run(
        JSON.stringify(report),
        invId
      );

      return res.json({ success: true, analysis: report, creditsRemaining: deduct.remaining });
    } catch (err) {
      return res.status(503).json({
        success: false,
        message: err instanceof Error ? err.message : 'AI Security Analyst failed.',
      });
    }
  });

  // Attack-Surface Management (ASM) Asset Inventory & Historical Snapshots
  router.get('/assets', requireAuth, (req: AuthedRequest, res) => {
    const assets = db
      .prepare('SELECT * FROM cyberverse_assets WHERE user_id = ? ORDER BY updated_at DESC')
      .all(req.user!.id) as Array<{ id: string }>;

    const enriched = assets.map((a) => ({
      ...a,
      snapshots: db
        .prepare('SELECT * FROM cyberverse_snapshots WHERE asset_id = ? ORDER BY created_at DESC LIMIT 8')
        .all(a.id),
    }));
    res.json({ success: true, assets: enriched });
  });

  // Authorized Penetration Testing Engagements & Non-Destructive Runs
  router.get('/engagements', requireAuth, (req: AuthedRequest, res) => {
    const engagements = db
      .prepare('SELECT * FROM cyberverse_engagements WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.user!.id);
    const runs = db
      .prepare('SELECT * FROM cyberverse_pentest_runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 25')
      .all(req.user!.id);
    res.json({ success: true, engagements, runs });
  });

  router.post('/engagements', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.user!;
    const name = String(req.body?.name || '').trim();
    const rawTargets = Array.isArray(req.body?.allowlistedTargets)
      ? req.body.allowlistedTargets
      : String(req.body?.allowlistedTargets || '')
          .split(/[\n,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
    const authorizedBy = String(req.body?.authorizedBy || '').trim();
    const authorizationReference = String(req.body?.authorizationReference || '').trim();
    const rulesOfEngagement = String(req.body?.rulesOfEngagement || '').trim();
    const windowStart = String(req.body?.windowStart || nowIso().slice(0, 10));
    const windowEnd = String(req.body?.windowEnd || '');
    const attestationAccepted = Boolean(req.body?.attestationAccepted);

    if (!name || rawTargets.length === 0 || !authorizedBy || !authorizationReference || !attestationAccepted) {
      return res.status(400).json({
        success: false,
        message:
          'Engagement name, allowlisted targets, authorizing owner, authorization reference, and signed scope attestation are required.',
      });
    }

    // Validate no internal/protected targets are added to allowlist
    try {
      for (const t of rawTargets) {
        const clean = String(t).replace(/^\*\./, '');
        await assertPublicTarget(clean);
      }
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Allowlist contains prohibited target.',
      });
    }

    const id = `ENG-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    db.prepare(
      `INSERT INTO cyberverse_engagements (
        id, user_id, name, allowlisted_targets_json, authorized_by, authorization_reference,
        rules_of_engagement, window_start, window_end, non_destructive_only, attestation_accepted, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'active', ?)`
    ).run(
      id,
      user.id,
      name,
      JSON.stringify(rawTargets),
      authorizedBy,
      authorizationReference,
      rulesOfEngagement || 'Non-destructive passive and HTTP/TLS configuration validation only.',
      windowStart,
      windowEnd || 'Ongoing',
      nowIso()
    );

    writeAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'cyberverse_engagement_created',
      targetType: 'engagement',
      targetId: id,
      metadata: { allowlistedTargets: rawTargets, authorizationReference },
    });

    return res.status(201).json({
      success: true,
      engagement: db.prepare('SELECT * FROM cyberverse_engagements WHERE id = ?').get(id),
    });
  });

  router.post('/pentest/run', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.user!;
    const engagementId = String(req.body?.engagementId || '');
    const targetUrl = String(req.body?.targetUrl || '').trim();
    const checksSelected = Array.isArray(req.body?.checksSelected)
      ? req.body.checksSelected.map(String)
      : PENTEST_CHECKS.map((c) => c.id);

    if (!engagementId || !targetUrl) {
      return res.status(400).json({ success: false, message: 'Select an active authorized engagement and target URL.' });
    }

    try {
      const result = await runAuthorizedNonDestructivePentest({
        engagementId,
        userId: user.id,
        targetUrl,
        checksSelected,
      });

      writeAuditLog({
        actorUserId: user.id,
        actorEmail: user.email,
        action: 'cyberverse_pentest_run',
        targetType: 'pentest_run',
        targetId: result.runId,
        metadata: { engagementId, targetUrl, findingsCount: result.summary.findingsCount },
      });

      return res.status(201).json({ success: true, ...result });
    } catch (err) {
      return res.status(400).json({
        success: false,
        message: err instanceof Error ? err.message : 'Authorized assessment could not run.',
      });
    }
  });

  return router;
}
