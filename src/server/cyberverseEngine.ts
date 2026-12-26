import axios from 'axios';
import * as dns from 'dns';
import * as net from 'net';
import * as http from 'http';
import * as https from 'https';
import * as tls from 'tls';
import crypto from 'crypto';
import { db, nowIso } from './commerceDb';
import { queryConfiguredThreatAndIntel } from './cyberverseProviders';
import { ScanService } from './scanService';

export interface OsintModuleMeta {
  id: string;
  name: string;
  category: 'infrastructure' | 'dns_cert' | 'web_tech' | 'threat_intel';
  description: string;
  consumes: string[];
  emits: string[];
  requiresKey: boolean;
}

export const OSINT_MODULES: OsintModuleMeta[] = [
  {
    id: 'dns_intel',
    name: 'DNS & Mail Authentication (A/AAAA/MX/TXT/NS/SPF/DMARC)',
    category: 'dns_cert',
    description: 'Resolves public DNS records, nameservers, mail exchangers, SPF, and DMARC policies.',
    consumes: ['DOMAIN_NAME'],
    emits: ['IP_ADDRESS', 'DNS_RECORD', 'MISCONFIGURATION'],
    requiresKey: false,
  },
  {
    id: 'crtsh_subdomains',
    name: 'Certificate Transparency Subdomain Enumeration (crt.sh)',
    category: 'dns_cert',
    description: 'Queries public Sectigo Certificate Transparency logs to discover subdomains and historical TLS certificates.',
    consumes: ['DOMAIN_NAME'],
    emits: ['SUBDOMAIN', 'SSL_CERTIFICATE'],
    requiresKey: false,
  },
  {
    id: 'rdap_whois',
    name: 'ICANN RDAP Registration & Organization Intel',
    category: 'infrastructure',
    description: 'Fetches public registrar, lifecycle dates, nameserver delegation, and abuse contacts via IETF RDAP.',
    consumes: ['DOMAIN_NAME', 'IP_ADDRESS'],
    emits: ['ORGANIZATION', 'EMAIL_ADDRESS', 'DNS_RECORD'],
    requiresKey: false,
  },
  {
    id: 'tls_inspect',
    name: 'Live TLS Protocol & Certificate Chain Inspector',
    category: 'dns_cert',
    description: 'Inspects negotiated TLS version, cipher suite, SAN coverage, and expiration window over port 443.',
    consumes: ['DOMAIN_NAME'],
    emits: ['SSL_CERTIFICATE', 'MISCONFIGURATION'],
    requiresKey: false,
  },
  {
    id: 'ip_asn',
    name: 'IP Geolocation, ASN & Hosting Provider Lookup',
    category: 'infrastructure',
    description: 'Resolves Autonomous System Number (ASN), ISP/cloud organization, and country for discovered IPs.',
    consumes: ['IP_ADDRESS'],
    emits: ['ASN_INFO', 'ORGANIZATION'],
    requiresKey: false,
  },
  {
    id: 'shodan_internetdb',
    name: 'Shodan InternetDB Port, CPE & CVE Correlation',
    category: 'infrastructure',
    description: 'Queries keyless Shodan InternetDB for open ports, CPE tags, and associated CVEs on public IPs.',
    consumes: ['IP_ADDRESS'],
    emits: ['EXPOSED_PORT', 'TECHNOLOGY', 'CVE_VULNERABILITY'],
    requiresKey: false,
  },
  {
    id: 'circl_cve',
    name: 'CIRCL CVE Vulnerability Enrichment',
    category: 'threat_intel',
    description: 'Enriches CVE identifiers found during host inspection with CVSS severity and summaries via cve.circl.lu.',
    consumes: ['CVE_VULNERABILITY'],
    emits: ['CVE_VULNERABILITY'],
    requiresKey: false,
  },
  {
    id: 'http_fingerprint',
    name: 'HTTP Surface, Tech Stack, Security Headers & Email Extractor',
    category: 'web_tech',
    description: 'Inspects public HTTP headers, technologies, security.txt, robots.txt, and public contact emails.',
    consumes: ['DOMAIN_NAME', 'URL'],
    emits: ['HTTP_SERVICE', 'TECHNOLOGY', 'EMAIL_ADDRESS', 'MISCONFIGURATION'],
    requiresKey: false,
  },
  {
    id: 'threat_intel_feeds',
    name: 'Multi-Provider Threat Intelligence & Recon Feeds',
    category: 'threat_intel',
    description: 'Runs keyless public feeds (HackerTarget, Wayback CDX, CISA KEV, Abuse.ch URLhaus, Spamhaus ZEN, RIPEstat, OTX, URLScan, GreyNoise) plus configured Secrets.',
    consumes: ['DOMAIN_NAME', 'IP_ADDRESS', 'EMAIL_ADDRESS'],
    emits: ['THREAT_SIGNAL', 'SUBDOMAIN', 'ASN_INFO', 'HTTP_SERVICE', 'BREACH_INDICATOR', 'EXPOSED_PORT', 'EMAIL_ADDRESS'],
    requiresKey: false,
  },
];

export function isPublicIpAddress(address: string): boolean {
  const normalized = address.toLowerCase().split('%')[0];
  const family = net.isIP(normalized);
  if (family === 4) {
    const octets = normalized.split('.').map(Number);
    const [a, b, c] = octets;
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 255 && b === 255 && c === 255)
    );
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
    if (mapped) return isPublicIpAddress(mapped[1]);
    return true;
  }
  return false;
}

export async function assertPublicTarget(rawTarget: string): Promise<{
  targetType: 'domain' | 'ip' | 'url' | 'email';
  hostname: string;
  resolvedIps: Array<{ address: string; family: number }>;
  normalizedUrl?: string;
  email?: string;
}> {
  const input = rawTarget.trim();
  if (!input || input.length > 512) {
    throw new Error('Provide a valid public domain, IP address, URL, or email.');
  }

  let targetType: 'domain' | 'ip' | 'url' | 'email' = 'domain';
  let hostname = '';
  let normalizedUrl: string | undefined;
  let email: string | undefined;

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input)) {
    targetType = 'email';
    email = input.toLowerCase();
    hostname = email.split('@')[1];
  } else if (net.isIP(input)) {
    targetType = 'ip';
    hostname = input;
  } else if (/^https?:\/\//i.test(input)) {
    targetType = 'url';
    const u = new URL(input);
    hostname = u.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
    normalizedUrl = u.toString();
  } else {
    targetType = 'domain';
    hostname = input.toLowerCase().replace(/\/.*$/, '').replace(/\.$/, '');
  }

  const protectedHosts = ['localhost', 'heartcode.io', 'heartcode.vercel.app', 'heartcode.dev', 'technova.io'];
  if (
    !hostname ||
    protectedHosts.some((h) => hostname === h || hostname.endsWith(`.${h}`)) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error("Security Restriction: Can't scan internal system node. Access Denied.");
  }

  if (net.isIP(hostname)) {
    if (!isPublicIpAddress(hostname)) {
      throw new Error("Security Restriction: Can't scan internal system node. Access Denied.");
    }
    return { targetType, hostname, resolvedIps: [{ address: hostname, family: net.isIP(hostname) }], normalizedUrl, email };
  }

  let resolvedIps: Array<{ address: string; family: number }> = [];
  try {
    resolvedIps = await dns.promises.lookup(hostname, { all: true, verbatim: true });
    if (resolvedIps.some((a) => !isPublicIpAddress(a.address))) {
      throw new Error("Security Restriction: Can't scan internal system node. Access Denied.");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('Security Restriction')) {
      throw err;
    }
    // Domain may not resolve yet (e.g., parked or email-only); continue with passive checks
    resolvedIps = [];
  }

  return { targetType, hostname, resolvedIps, normalizedUrl, email };
}

function addEntityAndEdge(params: {
  investigationId: string;
  eventType: string;
  value: string;
  sourceModule: string;
  severity?: 'info' | 'low' | 'medium' | 'high' | 'critical';
  confidence?: 'verified' | 'observed' | 'external_feed';
  metadata?: Record<string, unknown>;
  parentEntityId?: string | null;
  relationship?: string;
}): string {
  const existing = db
    .prepare('SELECT id FROM cyberverse_entities WHERE investigation_id = ? AND event_type = ? AND value = ?')
    .get(params.investigationId, params.eventType, params.value) as { id: string } | undefined;

  const entityId = existing?.id || crypto.randomUUID();
  const now = nowIso();
  if (!existing) {
    db.prepare(
      `INSERT INTO cyberverse_entities (id, investigation_id, event_type, value, source_module, severity, confidence, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      entityId,
      params.investigationId,
      params.eventType,
      params.value,
      params.sourceModule,
      params.severity || 'info',
      params.confidence || 'observed',
      JSON.stringify(params.metadata || {}),
      now
    );
  }

  if (params.parentEntityId && params.parentEntityId !== entityId) {
    const edgeExists = db
      .prepare(
        'SELECT id FROM cyberverse_edges WHERE investigation_id = ? AND source_entity_id = ? AND target_entity_id = ? AND relationship = ?'
      )
      .get(params.investigationId, params.parentEntityId, entityId, params.relationship || 'discovered');
    if (!edgeExists) {
      db.prepare(
        `INSERT INTO cyberverse_edges (id, investigation_id, source_entity_id, target_entity_id, relationship, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), params.investigationId, params.parentEntityId, entityId, params.relationship || 'discovered', now);
    }
  }
  return entityId;
}

function logModuleRun(params: {
  investigationId: string;
  moduleId: string;
  moduleName: string;
  status: string;
  itemsFound: number;
  detail: string;
  durationMs: number;
}) {
  db.prepare(
    `INSERT INTO cyberverse_module_logs (id, investigation_id, module_id, module_name, status, items_found, detail, duration_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    params.investigationId,
    params.moduleId,
    params.moduleName,
    params.status,
    params.itemsFound,
    params.detail,
    params.durationMs,
    nowIso()
  );
}

export function startInvestigationAsync(investigationId: string): void {
  setImmediate(() => {
    void executeInvestigation(investigationId);
  });
}

async function executeInvestigation(investigationId: string): Promise<void> {
  const inv = db.prepare('SELECT * FROM cyberverse_investigations WHERE id = ?').get(investigationId) as
    | {
        id: string;
        user_id: string;
        target_input: string;
        target_type: string;
        authorized_owner: string;
        selected_modules_json: string;
      }
    | undefined;
  if (!inv) return;

  try {
    db.prepare("UPDATE cyberverse_investigations SET status = 'running', started_at = ?, progress_percent = 5, current_step = 'Validating scope & public target' WHERE id = ?").run(
      nowIso(),
      investigationId
    );

    const validated = await assertPublicTarget(inv.target_input);
    const selectedModules = JSON.parse(inv.selected_modules_json || '[]') as string[];
    const rootId = addEntityAndEdge({
      investigationId,
      eventType: 'ROOT_TARGET',
      value: inv.target_input,
      sourceModule: 'core',
      confidence: 'verified',
      metadata: { targetType: validated.targetType, hostname: validated.hostname },
    });

    const domainHost = validated.targetType === 'ip' ? undefined : validated.hostname;
    const discoveredIps = new Set<string>(validated.resolvedIps.map((r) => r.address));
    const discoveredCves = new Set<string>();
    const discoveredEmails = new Set<string>(validated.email ? [validated.email] : []);

    const ipEntityMap = new Map<string, string>();
    for (const ip of discoveredIps) {
      const id = addEntityAndEdge({
        investigationId,
        eventType: 'IP_ADDRESS',
        value: ip,
        sourceModule: 'dns_lookup',
        confidence: 'verified',
        parentEntityId: rootId,
        relationship: 'resolves_to',
      });
      ipEntityMap.set(ip, id);
    }

    const totalSteps = Math.max(1, selectedModules.length);
    let stepIndex = 0;

    const updateProgress = (stepName: string) => {
      stepIndex += 1;
      const pct = Math.min(92, Math.round((stepIndex / totalSteps) * 85) + 8);
      db.prepare('UPDATE cyberverse_investigations SET progress_percent = ?, current_step = ? WHERE id = ?').run(
        pct,
        stepName,
        investigationId
      );
    };

    // MODULE 1: DNS & MAIL AUTH
    if (selectedModules.includes('dns_intel') && domainHost) {
      const t0 = Date.now();
      updateProgress('Running DNS & Mail Authentication checks');
      let count = 0;
      try {
        const [aRecs, aaaaRecs, mxRecs, nsRecs, txtRecs] = await Promise.allSettled([
          dns.promises.resolve4(domainHost),
          dns.promises.resolve6(domainHost),
          dns.promises.resolveMx(domainHost),
          dns.promises.resolveNs(domainHost),
          dns.promises.resolveTxt(domainHost),
        ]);

        if (aRecs.status === 'fulfilled') {
          for (const ip of aRecs.value.filter(isPublicIpAddress)) {
            discoveredIps.add(ip);
            const eid = addEntityAndEdge({
              investigationId,
              eventType: 'IP_ADDRESS',
              value: ip,
              sourceModule: 'dns_intel',
              confidence: 'verified',
              metadata: { recordType: 'A' },
              parentEntityId: rootId,
              relationship: 'A_record',
            });
            ipEntityMap.set(ip, eid);
            count += 1;
          }
        }
        if (aaaaRecs.status === 'fulfilled') {
          for (const ip6 of aaaaRecs.value.filter(isPublicIpAddress)) {
            discoveredIps.add(ip6);
            const eid = addEntityAndEdge({
              investigationId,
              eventType: 'IP_ADDRESS',
              value: ip6,
              sourceModule: 'dns_intel',
              confidence: 'verified',
              metadata: { recordType: 'AAAA' },
              parentEntityId: rootId,
              relationship: 'AAAA_record',
            });
            ipEntityMap.set(ip6, eid);
            count += 1;
          }
        }
        if (mxRecs.status === 'fulfilled') {
          for (const mx of mxRecs.value) {
            addEntityAndEdge({
              investigationId,
              eventType: 'DNS_RECORD',
              value: `MX ${mx.priority} ${mx.exchange}`,
              sourceModule: 'dns_intel',
              confidence: 'verified',
              metadata: mx as unknown as Record<string, unknown>,
              parentEntityId: rootId,
              relationship: 'mail_exchanger',
            });
            count += 1;
          }
        }
        if (nsRecs.status === 'fulfilled') {
          for (const ns of nsRecs.value) {
            addEntityAndEdge({
              investigationId,
              eventType: 'DNS_RECORD',
              value: `NS ${ns}`,
              sourceModule: 'dns_intel',
              confidence: 'verified',
              parentEntityId: rootId,
              relationship: 'nameserver',
            });
            count += 1;
          }
        }
        let hasSpf = false;
        if (txtRecs.status === 'fulfilled') {
          for (const chunks of txtRecs.value) {
            const val = chunks.join('');
            if (/v=spf1/i.test(val)) hasSpf = true;
            addEntityAndEdge({
              investigationId,
              eventType: 'DNS_RECORD',
              value: `TXT ${val.slice(0, 140)}`,
              sourceModule: 'dns_intel',
              confidence: 'verified',
              parentEntityId: rootId,
              relationship: 'txt_record',
            });
            count += 1;
          }
        }
        if (!hasSpf) {
          addEntityAndEdge({
            investigationId,
            eventType: 'MISCONFIGURATION',
            value: `Missing SPF TXT record on ${domainHost}`,
            sourceModule: 'dns_intel',
            severity: 'medium',
            confidence: 'verified',
            metadata: { remediation: 'Publish a v=spf1 TXT policy to limit domain email spoofing.' },
            parentEntityId: rootId,
            relationship: 'email_posture',
          });
          count += 1;
        }
        // DMARC check
        try {
          const dmarc = await dns.promises.resolveTxt(`_dmarc.${domainHost}`);
          const dmarcVal = dmarc.map((c) => c.join('')).join('; ');
          addEntityAndEdge({
            investigationId,
            eventType: 'DNS_RECORD',
            value: `DMARC ${dmarcVal.slice(0, 140)}`,
            sourceModule: 'dns_intel',
            confidence: 'verified',
            parentEntityId: rootId,
            relationship: 'dmarc_policy',
          });
          count += 1;
        } catch {
          addEntityAndEdge({
            investigationId,
            eventType: 'MISCONFIGURATION',
            value: `Missing _dmarc.${domainHost} policy record`,
            sourceModule: 'dns_intel',
            severity: 'medium',
            confidence: 'verified',
            metadata: { remediation: 'Configure _dmarc TXT policy (p=quarantine or p=reject).' },
            parentEntityId: rootId,
            relationship: 'email_posture',
          });
          count += 1;
        }

        logModuleRun({
          investigationId,
          moduleId: 'dns_intel',
          moduleName: 'DNS & Mail Auth',
          status: 'completed',
          itemsFound: count,
          detail: `Collected ${count} DNS & email authentication records.`,
          durationMs: Date.now() - t0,
        });
      } catch (err) {
        logModuleRun({
          investigationId,
          moduleId: 'dns_intel',
          moduleName: 'DNS & Mail Auth',
          status: 'error',
          itemsFound: count,
          detail: err instanceof Error ? err.message : 'DNS lookup error.',
          durationMs: Date.now() - t0,
        });
      }
    }

    // MODULE 2: CERTIFICATE TRANSPARENCY SUBDOMAINS (crt.sh)
    if (selectedModules.includes('crtsh_subdomains') && domainHost) {
      const t0 = Date.now();
      updateProgress('Querying Certificate Transparency logs (crt.sh)');
      let count = 0;
      try {
        const res = await axios.get(`https://crt.sh/?q=${encodeURIComponent(`%.${domainHost}`)}&output=json`, {
          timeout: 9000,
          headers: { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
        });
        const rows = Array.isArray(res.data) ? (res.data as Array<{ name_value?: string; issuer_name?: string; not_after?: string }>) : [];
        const subdomains = new Set<string>();
        for (const r of rows) {
          const names = String(r.name_value || '').split(/\s+/);
          for (const raw of names) {
            const clean = raw.replace(/^\*\./, '').trim().toLowerCase();
            if (clean && (clean === domainHost || clean.endsWith(`.${domainHost}`))) {
              subdomains.add(clean);
            }
          }
        }
        for (const sub of Array.from(subdomains).slice(0, 60)) {
          addEntityAndEdge({
            investigationId,
            eventType: sub === domainHost ? 'DOMAIN_NAME' : 'SUBDOMAIN',
            value: sub,
            sourceModule: 'crtsh_subdomains',
            confidence: 'observed',
            parentEntityId: rootId,
            relationship: 'ct_subdomain',
          });
          count += 1;
        }
        logModuleRun({
          investigationId,
          moduleId: 'crtsh_subdomains',
          moduleName: 'crt.sh Subdomain Discovery',
          status: 'completed',
          itemsFound: count,
          detail: `Discovered ${subdomains.size} unique hostname(s) in public CT logs (saved top ${count}).`,
          durationMs: Date.now() - t0,
        });
      } catch (err) {
        logModuleRun({
          investigationId,
          moduleId: 'crtsh_subdomains',
          moduleName: 'crt.sh Subdomain Discovery',
          status: 'error',
          itemsFound: 0,
          detail: err instanceof Error ? err.message : 'crt.sh rate-limited or unreachable.',
          durationMs: Date.now() - t0,
        });
      }
    }

    // MODULE 3: RDAP WHOIS
    if (selectedModules.includes('rdap_whois')) {
      const t0 = Date.now();
      updateProgress('Fetching ICANN RDAP registration intelligence');
      let count = 0;
      try {
        const rdapUrl =
          validated.targetType === 'ip'
            ? `https://rdap.org/ip/${encodeURIComponent(validated.hostname)}`
            : `https://rdap.org/domain/${encodeURIComponent(validated.hostname)}`;
        const res = await axios.get(rdapUrl, { timeout: 8000, headers: { Accept: 'application/rdap+json, application/json' } });
        const entities = (res.data?.entities || []) as Array<{ roles?: string[]; vcardArray?: unknown[] }>;
        for (const ent of entities.slice(0, 6)) {
          const roles = (ent.roles || []).join(', ');
          const str = JSON.stringify(ent.vcardArray || []);
          const fnMatch = /"fn",\{\},"text","([^"]+)"/.exec(str);
          const emMatch = /"email",\{\},"text","([^"]+)"/.exec(str);
          if (fnMatch) {
            addEntityAndEdge({
              investigationId,
              eventType: 'ORGANIZATION',
              value: `${fnMatch[1]} (${roles || 'contact'})`,
              sourceModule: 'rdap_whois',
              confidence: 'verified',
              parentEntityId: rootId,
              relationship: 'rdap_entity',
            });
            count += 1;
          }
          if (emMatch && !discoveredEmails.has(emMatch[1].toLowerCase())) {
            discoveredEmails.add(emMatch[1].toLowerCase());
            addEntityAndEdge({
              investigationId,
              eventType: 'EMAIL_ADDRESS',
              value: emMatch[1].toLowerCase(),
              sourceModule: 'rdap_whois',
              confidence: 'verified',
              metadata: { role: roles },
              parentEntityId: rootId,
              relationship: 'abuse_or_admin_contact',
            });
            count += 1;
          }
        }
        const events = (res.data?.events || []) as Array<{ eventAction?: string; eventDate?: string }>;
        for (const ev of events.slice(0, 4)) {
          if (ev.eventAction && ev.eventDate) {
            addEntityAndEdge({
              investigationId,
              eventType: 'DNS_RECORD',
              value: `RDAP ${ev.eventAction}: ${ev.eventDate.slice(0, 10)}`,
              sourceModule: 'rdap_whois',
              confidence: 'verified',
              parentEntityId: rootId,
              relationship: 'registration_lifecycle',
            });
            count += 1;
          }
        }
        logModuleRun({
          investigationId,
          moduleId: 'rdap_whois',
          moduleName: 'ICANN RDAP WHOIS',
          status: 'completed',
          itemsFound: count,
          detail: `Collected ${count} registration & organization attribute(s).`,
          durationMs: Date.now() - t0,
        });
      } catch (err) {
        logModuleRun({
          investigationId,
          moduleId: 'rdap_whois',
          moduleName: 'ICANN RDAP WHOIS',
          status: 'error',
          itemsFound: 0,
          detail: err instanceof Error ? err.message : 'RDAP query unavailable.',
          durationMs: Date.now() - t0,
        });
      }
    }

    // MODULE 4: LIVE TLS CERTIFICATE INSPECTOR
    if (selectedModules.includes('tls_inspect') && discoveredIps.size > 0 && domainHost) {
      const t0 = Date.now();
      updateProgress('Inspecting live TLS handshake & certificate chain');
      let count = 0;
      const firstIp = Array.from(discoveredIps)[0];
      try {
        const tlsInfo = await new Promise<{
          protocol: string | null;
          cipher: string;
          subjectCN: string;
          issuerO: string;
          validTo: string;
          daysRemaining: number;
          authorized: boolean;
        }>((resolve, reject) => {
          const socket = tls.connect(
            {
              host: firstIp,
              port: 443,
              servername: domainHost,
              rejectUnauthorized: false,
              timeout: 6000,
            },
            () => {
              const cert = socket.getPeerCertificate();
              const protocol = socket.getProtocol();
              const cipherObj = socket.getCipher();
              const validToMs = cert?.valid_to ? Date.parse(cert.valid_to) : 0;
              const daysRemaining = validToMs ? Math.floor((validToMs - Date.now()) / 86400000) : 0;
              const out = {
                protocol,
                cipher: cipherObj?.name || 'unknown',
                subjectCN: Array.isArray(cert?.subject?.CN) ? cert.subject.CN.join(', ') : String(cert?.subject?.CN || domainHost),
                issuerO: Array.isArray(cert?.issuer?.O)
                  ? cert.issuer.O.join(', ')
                  : String(cert?.issuer?.O || (Array.isArray(cert?.issuer?.CN) ? cert.issuer.CN.join(', ') : cert?.issuer?.CN) || 'Unknown CA'),
                validTo: cert?.valid_to || 'Unknown',
                daysRemaining,
                authorized: socket.authorized,
              };
              socket.end();
              resolve(out);
            }
          );
          socket.on('error', reject);
          socket.on('timeout', () => {
            socket.destroy();
            reject(new Error('TLS connection timeout'));
          });
        });

        addEntityAndEdge({
          investigationId,
          eventType: 'SSL_CERTIFICATE',
          value: `TLS ${tlsInfo.protocol || '?'} · ${tlsInfo.issuerO} · Expires in ${tlsInfo.daysRemaining}d`,
          sourceModule: 'tls_inspect',
          severity: tlsInfo.daysRemaining < 14 ? 'medium' : 'info',
          confidence: 'verified',
          metadata: tlsInfo,
          parentEntityId: rootId,
          relationship: 'serves_tls',
        });
        count += 1;

        if (!tlsInfo.authorized || tlsInfo.daysRemaining <= 0) {
          addEntityAndEdge({
            investigationId,
            eventType: 'MISCONFIGURATION',
            value: `Untrusted or expired TLS certificate (${tlsInfo.daysRemaining}d remaining)`,
            sourceModule: 'tls_inspect',
            severity: 'high',
            confidence: 'verified',
            metadata: tlsInfo,
            parentEntityId: rootId,
            relationship: 'tls_issue',
          });
          count += 1;
        }
        logModuleRun({
          investigationId,
          moduleId: 'tls_inspect',
          moduleName: 'TLS Certificate Inspector',
          status: 'completed',
          itemsFound: count,
          detail: `Negotiated ${tlsInfo.protocol} (${tlsInfo.cipher}), issuer ${tlsInfo.issuerO}.`,
          durationMs: Date.now() - t0,
        });
      } catch (err) {
        logModuleRun({
          investigationId,
          moduleId: 'tls_inspect',
          moduleName: 'TLS Certificate Inspector',
          status: 'error',
          itemsFound: 0,
          detail: err instanceof Error ? err.message : 'Port 443 TLS check failed.',
          durationMs: Date.now() - t0,
        });
      }
    }

    // MODULE 5: IP / ASN GEOLOCATION
    if (selectedModules.includes('ip_asn') && discoveredIps.size > 0) {
      const t0 = Date.now();
      updateProgress('Resolving IP Geolocation & ASN organizations');
      let count = 0;
      for (const ip of Array.from(discoveredIps).slice(0, 4)) {
        try {
          const res = await axios.get(`https://ipwho.is/${encodeURIComponent(ip)}`, { timeout: 6000 });
          if (res.data?.success !== false && res.data?.connection) {
            const asn = res.data.connection.asn ? `AS${res.data.connection.asn}` : 'AS?';
            const org = res.data.connection.org || res.data.connection.isp || 'Unknown ISP';
            const country = res.data.country_code || '';
            addEntityAndEdge({
              investigationId,
              eventType: 'ASN_INFO',
              value: `${asn} · ${org} (${country})`,
              sourceModule: 'ip_asn',
              confidence: 'observed',
              metadata: { ip, asn, org, country: res.data.country, city: res.data.city },
              parentEntityId: ipEntityMap.get(ip) || rootId,
              relationship: 'announced_by',
            });
            count += 1;
          }
        } catch {
          // continue next IP
        }
      }
      logModuleRun({
        investigationId,
        moduleId: 'ip_asn',
        moduleName: 'IP & ASN Intelligence',
        status: 'completed',
        itemsFound: count,
        detail: `Resolved ASN/ISP context for ${count} public IP(s).`,
        durationMs: Date.now() - t0,
      });
    }

    // MODULE 6: SHODAN INTERNETDB (Keyless Ports, CPEs, CVEs)
    if (selectedModules.includes('shodan_internetdb') && discoveredIps.size > 0) {
      const t0 = Date.now();
      updateProgress('Querying Shodan InternetDB for exposed ports & CVEs');
      let count = 0;
      for (const ip of Array.from(discoveredIps).slice(0, 4)) {
        try {
          const res = await axios.get(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, {
            timeout: 6500,
            validateStatus: (s) => s === 200 || s === 404,
          });
          if (res.status === 200) {
            const ports = (res.data?.ports || []) as number[];
            const vulns = (res.data?.vulns || []) as string[];
            const cpes = (res.data?.cpes || []) as string[];
            const parentIpId = ipEntityMap.get(ip) || rootId;

            for (const p of ports.slice(0, 15)) {
              const highRiskPort = [21, 22, 23, 445, 3306, 3389, 5432, 6379, 27017].includes(p);
              addEntityAndEdge({
                investigationId,
                eventType: 'EXPOSED_PORT',
                value: `${ip}:${p}`,
                sourceModule: 'shodan_internetdb',
                severity: highRiskPort ? 'medium' : 'info',
                confidence: 'external_feed',
                metadata: { ip, port: p, tags: res.data?.tags || [] },
                parentEntityId: parentIpId,
                relationship: 'exposes_port',
              });
              count += 1;
            }
            for (const cpe of cpes.slice(0, 8)) {
              addEntityAndEdge({
                investigationId,
                eventType: 'TECHNOLOGY',
                value: cpe,
                sourceModule: 'shodan_internetdb',
                confidence: 'external_feed',
                parentEntityId: parentIpId,
                relationship: 'runs_cpe',
              });
              count += 1;
            }
            for (const cve of vulns.slice(0, 12)) {
              discoveredCves.add(cve);
              addEntityAndEdge({
                investigationId,
                eventType: 'CVE_VULNERABILITY',
                value: cve,
                sourceModule: 'shodan_internetdb',
                severity: 'high',
                confidence: 'external_feed',
                metadata: { ip, source: 'Shodan InternetDB' },
                parentEntityId: parentIpId,
                relationship: 'associated_cve',
              });
              count += 1;
            }
          }
        } catch {
          // continue
        }
      }
      logModuleRun({
        investigationId,
        moduleId: 'shodan_internetdb',
        moduleName: 'Shodan InternetDB',
        status: 'completed',
        itemsFound: count,
        detail: `Collected ${count} port, CPE, and CVE correlation record(s).`,
        durationMs: Date.now() - t0,
      });
    }

    // MODULE 7: CIRCL CVE ENRICHMENT
    if (selectedModules.includes('circl_cve')) {
      const t0 = Date.now();
      updateProgress('Enriching CVE records via CIRCL Vulnerability-Lookup');
      let count = 0;
      for (const cve of Array.from(discoveredCves).slice(0, 5)) {
        try {
          const res = await axios.get(`https://cve.circl.lu/api/cve/${encodeURIComponent(cve)}`, { timeout: 6000 });
          if (res.data?.summary) {
            db.prepare(
              `UPDATE cyberverse_entities SET metadata_json = ? WHERE investigation_id = ? AND event_type = 'CVE_VULNERABILITY' AND value = ?`
            ).run(
              JSON.stringify({
                cvss: res.data.cvss ?? null,
                summary: String(res.data.summary).slice(0, 350),
                published: res.data.Published,
                source: 'CIRCL CVE',
              }),
              investigationId,
              cve
            );
            count += 1;
          }
        } catch {
          // ignore
        }
      }
      logModuleRun({
        investigationId,
        moduleId: 'circl_cve',
        moduleName: 'CIRCL CVE Enrichment',
        status: discoveredCves.size === 0 ? 'completed' : 'completed',
        itemsFound: count,
        detail:
          discoveredCves.size === 0
            ? 'No candidate CVEs discovered from IP correlation to enrich.'
            : `Enriched ${count} CVE(s) with CVSS & summaries from cve.circl.lu.`,
        durationMs: Date.now() - t0,
      });
    }

    // MODULE 8: HTTP SERVICE, HEADERS & TECH FINGERPRINT (using pinned public fetcher)
    if (selectedModules.includes('http_fingerprint') && domainHost) {
      const t0 = Date.now();
      updateProgress('Fingerprinting HTTP service headers, security.txt & tech stack');
      let count = 0;
      try {
        const fetched = await ScanService.fetchTargetData(validated.normalizedUrl || `https://${domainHost}`);
        const tech = ScanService.detectTechStack(fetched.html, fetched.headers);
        const httpId = addEntityAndEdge({
          investigationId,
          eventType: 'HTTP_SERVICE',
          value: fetched.normalizedUrl,
          sourceModule: 'http_fingerprint',
          confidence: 'verified',
          metadata: {
            server: fetched.headers['server'] || 'hidden',
            securityTxtPresent: fetched.securityTxtPresent,
          },
          parentEntityId: rootId,
          relationship: 'serves_http',
        });
        count += 1;

        for (const t of tech.slice(0, 12)) {
          addEntityAndEdge({
            investigationId,
            eventType: 'TECHNOLOGY',
            value: `${t.name} (${t.category})`,
            sourceModule: 'http_fingerprint',
            confidence: 'observed',
            metadata: t as unknown as Record<string, unknown>,
            parentEntityId: httpId,
            relationship: 'uses_tech',
          });
          count += 1;
        }

        // Security header posture summary
        const missingHeaders = ['strict-transport-security', 'content-security-policy', 'x-frame-options', 'x-content-type-options'].filter(
          (h) => !fetched.headers[h]
        );
        for (const mh of missingHeaders) {
          addEntityAndEdge({
            investigationId,
            eventType: 'MISCONFIGURATION',
            value: `Missing HTTP security header: ${mh}`,
            sourceModule: 'http_fingerprint',
            severity: mh === 'content-security-policy' ? 'medium' : 'low',
            confidence: 'verified',
            parentEntityId: httpId,
            relationship: 'header_posture',
          });
          count += 1;
        }

        // Extract mailto emails on public landing page
        const mailMatches = fetched.html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
        for (const em of Array.from(new Set(mailMatches.map((m) => m.toLowerCase()))).slice(0, 8)) {
          if (!em.endsWith('.png') && !em.endsWith('.jpg') && !em.endsWith('.svg')) {
            discoveredEmails.add(em);
            addEntityAndEdge({
              investigationId,
              eventType: 'EMAIL_ADDRESS',
              value: em,
              sourceModule: 'http_fingerprint',
              confidence: 'observed',
              parentEntityId: httpId,
              relationship: 'public_email',
            });
            count += 1;
          }
        }

        logModuleRun({
          investigationId,
          moduleId: 'http_fingerprint',
          moduleName: 'HTTP & Tech Fingerprinter',
          status: 'completed',
          itemsFound: count,
          detail: `Detected ${tech.length} technologies and ${missingHeaders.length} missing security headers.`,
          durationMs: Date.now() - t0,
        });
      } catch (err) {
        logModuleRun({
          investigationId,
          moduleId: 'http_fingerprint',
          moduleName: 'HTTP & Tech Fingerprinter',
          status: 'error',
          itemsFound: 0,
          detail: err instanceof Error ? err.message : 'HTTP fetch failed or non-HTML target.',
          durationMs: Date.now() - t0,
        });
      }
    }

    // MODULE 9: THREAT INTEL PROVIDERS
    if (selectedModules.includes('threat_intel_feeds')) {
      const t0 = Date.now();
      updateProgress('Correlating multi-provider threat intelligence feeds');
      const firstIp = Array.from(discoveredIps)[0];
      const firstEmail = Array.from(discoveredEmails)[0];
      const providerResults = await queryConfiguredThreatAndIntel({
        domain: domainHost,
        ip: firstIp,
        email: firstEmail,
        discoveredCves: Array.from(discoveredCves),
      });

      for (const pr of providerResults) {
        for (const sig of pr.signals) {
          addEntityAndEdge({
            investigationId,
            eventType: sig.eventType,
            value: sig.value,
            sourceModule: pr.providerId,
            severity: sig.severity,
            confidence: 'external_feed',
            metadata: sig.metadata,
            parentEntityId: rootId,
            relationship: `intel_${pr.providerId}`,
          });
        }
        logModuleRun({
          investigationId,
          moduleId: pr.providerId,
          moduleName: pr.providerName,
          status: pr.status,
          itemsFound: pr.signals.length,
          detail: pr.detail,
          durationMs: Date.now() - t0,
        });
      }
    }

    // Compute Totals & Save Attack-Surface Snapshot
    const entityCount = (
      db.prepare('SELECT COUNT(*) as c FROM cyberverse_entities WHERE investigation_id = ?').get(investigationId) as { c: number }
    ).c;
    const findingCount = (
      db
        .prepare(
          "SELECT COUNT(*) as c FROM cyberverse_entities WHERE investigation_id = ? AND severity IN ('low', 'medium', 'high', 'critical')"
        )
        .get(investigationId) as { c: number }
    ).c;

    // ASM Asset Snapshot & Historical Diffing
    const subs = (
      db
        .prepare("SELECT value FROM cyberverse_entities WHERE investigation_id = ? AND event_type = 'SUBDOMAIN'")
        .all(investigationId) as Array<{ value: string }>
    ).map((r) => r.value);
    const ips = Array.from(discoveredIps);
    const ports = (
      db
        .prepare("SELECT value FROM cyberverse_entities WHERE investigation_id = ? AND event_type = 'EXPOSED_PORT'")
        .all(investigationId) as Array<{ value: string }>
    ).map((r) => r.value);
    const misconfigs = (
      db
        .prepare("SELECT value FROM cyberverse_entities WHERE investigation_id = ? AND event_type IN ('MISCONFIGURATION', 'CVE_VULNERABILITY')")
        .all(investigationId) as Array<{ value: string }>
    ).map((r) => r.value);

    const existingAsset = db
      .prepare('SELECT * FROM cyberverse_assets WHERE user_id = ? AND domain_or_ip = ?')
      .get(inv.user_id, validated.hostname) as { id: string; last_snapshot_id: string | null } | undefined;

    const now = nowIso();
    const assetId = existingAsset?.id || crypto.randomUUID();
    const snapshotId = crypto.randomUUID();

    let diffObj: { addedSubdomains: string[]; removedSubdomains: string[]; addedPorts: string[]; newFindings: string[] } | null = null;
    if (existingAsset?.last_snapshot_id) {
      const prevSnap = db
        .prepare('SELECT summary_json FROM cyberverse_snapshots WHERE id = ?')
        .get(existingAsset.last_snapshot_id) as { summary_json: string } | undefined;
      if (prevSnap) {
        const prev = JSON.parse(prevSnap.summary_json) as { subdomains?: string[]; ports?: string[]; misconfigs?: string[] };
        const prevSubs = new Set(prev.subdomains || []);
        const prevPorts = new Set(prev.ports || []);
        const prevMisc = new Set(prev.misconfigs || []);
        diffObj = {
          addedSubdomains: subs.filter((s) => !prevSubs.has(s)),
          removedSubdomains: (prev.subdomains || []).filter((s) => !subs.includes(s)),
          addedPorts: ports.filter((p) => !prevPorts.has(p)),
          newFindings: misconfigs.filter((m) => !prevMisc.has(m)),
        };
      }
    }

    db.prepare(
      `INSERT INTO cyberverse_assets (id, user_id, domain_or_ip, asset_type, authorization_ref, last_snapshot_id, subdomains_count, ips_count, ports_count, misconfigs_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, domain_or_ip) DO UPDATE SET
         last_snapshot_id = excluded.last_snapshot_id,
         subdomains_count = excluded.subdomains_count,
         ips_count = excluded.ips_count,
         ports_count = excluded.ports_count,
         misconfigs_count = excluded.misconfigs_count,
         updated_at = excluded.updated_at`
    ).run(
      assetId,
      inv.user_id,
      validated.hostname,
      validated.targetType,
      inv.authorized_owner,
      snapshotId,
      subs.length,
      ips.length,
      ports.length,
      misconfigs.length,
      now,
      now
    );

    db.prepare(
      `INSERT INTO cyberverse_snapshots (id, asset_id, investigation_id, summary_json, diff_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      snapshotId,
      assetId,
      investigationId,
      JSON.stringify({ subdomains: subs, ips, ports, misconfigs }),
      diffObj ? JSON.stringify(diffObj) : null,
      now
    );

    db.prepare(
      `UPDATE cyberverse_investigations
       SET status = 'completed', progress_percent = 100, current_step = 'Completed', entity_count = ?, finding_count = ?, completed_at = ?
       WHERE id = ?`
    ).run(entityCount, findingCount, now, investigationId);
  } catch (err) {
    db.prepare(
      `UPDATE cyberverse_investigations
       SET status = 'failed', progress_percent = 100, current_step = 'Blocked / Failed', error_message = ?, completed_at = ?
       WHERE id = ?`
    ).run(err instanceof Error ? err.message : 'Investigation failed.', nowIso(), investigationId);
  }
}
