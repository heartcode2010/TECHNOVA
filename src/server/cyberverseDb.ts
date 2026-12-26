import { db } from './commerceDb';

export function initCyberverseSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cyberverse_investigations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      target_input TEXT NOT NULL,
      target_type TEXT NOT NULL, -- domain | ip | url | email
      authorized_owner TEXT NOT NULL,
      selected_modules_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued', -- queued | running | completed | failed
      progress_percent INTEGER NOT NULL DEFAULT 0,
      current_step TEXT DEFAULT 'Initialized',
      entity_count INTEGER NOT NULL DEFAULT 0,
      finding_count INTEGER NOT NULL DEFAULT 0,
      ai_analysis_json TEXT,
      error_message TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cyberverse_entities (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      event_type TEXT NOT NULL, -- SpiderFoot-style typed event: ROOT_TARGET | DOMAIN_NAME | SUBDOMAIN | IP_ADDRESS | ASN_INFO | DNS_RECORD | SSL_CERTIFICATE | HTTP_SERVICE | TECHNOLOGY | EMAIL_ADDRESS | EXPOSED_PORT | CVE_VULNERABILITY | THREAT_SIGNAL | BREACH_INDICATOR | MISCONFIGURATION | ORGANIZATION
      value TEXT NOT NULL,
      source_module TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info', -- info | low | medium | high | critical
      confidence TEXT NOT NULL DEFAULT 'verified', -- verified | observed | external_feed
      metadata_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES cyberverse_investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cyberverse_edges (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      source_entity_id TEXT NOT NULL,
      target_entity_id TEXT NOT NULL,
      relationship TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES cyberverse_investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cyberverse_module_logs (
      id TEXT PRIMARY KEY,
      investigation_id TEXT NOT NULL,
      module_id TEXT NOT NULL,
      module_name TEXT NOT NULL,
      status TEXT NOT NULL, -- completed | skipped_missing_key | skipped_not_applicable | error
      items_found INTEGER NOT NULL DEFAULT 0,
      detail TEXT NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (investigation_id) REFERENCES cyberverse_investigations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cyberverse_assets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      domain_or_ip TEXT NOT NULL,
      asset_type TEXT NOT NULL,
      authorization_ref TEXT NOT NULL,
      last_snapshot_id TEXT,
      subdomains_count INTEGER NOT NULL DEFAULT 0,
      ips_count INTEGER NOT NULL DEFAULT 0,
      ports_count INTEGER NOT NULL DEFAULT 0,
      misconfigs_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, domain_or_ip)
    );

    CREATE TABLE IF NOT EXISTS cyberverse_snapshots (
      id TEXT PRIMARY KEY,
      asset_id TEXT NOT NULL,
      investigation_id TEXT NOT NULL,
      summary_json TEXT NOT NULL,
      diff_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (asset_id) REFERENCES cyberverse_assets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cyberverse_engagements (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      allowlisted_targets_json TEXT NOT NULL,
      authorized_by TEXT NOT NULL,
      authorization_reference TEXT NOT NULL,
      rules_of_engagement TEXT NOT NULL,
      window_start TEXT NOT NULL,
      window_end TEXT NOT NULL,
      non_destructive_only INTEGER NOT NULL DEFAULT 1,
      attestation_accepted INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cyberverse_pentest_runs (
      id TEXT PRIMARY KEY,
      engagement_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      target_url TEXT NOT NULL,
      checks_selected_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed',
      summary_json TEXT NOT NULL,
      findings_json TEXT NOT NULL,
      ai_review_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (engagement_id) REFERENCES cyberverse_engagements(id) ON DELETE CASCADE
    );
  `);
}

initCyberverseSchema();
