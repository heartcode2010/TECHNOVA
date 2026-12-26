import axios from 'axios';
import * as dns from 'dns';

export type ProviderCategory = 'infrastructure' | 'threat_intel' | 'web_intel' | 'additional';

export interface ProviderDefinition {
  id: string;
  name: string;
  category: ProviderCategory;
  envKeys: string[];
  keylessAvailable: boolean;
  pricingAndPermissions: string;
  docsUrl: string;
  capabilities: string[];
}

export interface ProviderStatus extends ProviderDefinition {
  configured: boolean;
  missingEnvKeys: string[];
  operationalMode: 'active_keyless' | 'active_authenticated' | 'requires_credentials';
}

export const PROVIDER_CATALOG: ProviderDefinition[] = [
  // INFRASTRUCTURE (Keyless first)
  {
    id: 'shodan_internetdb',
    name: 'Shodan InternetDB',
    category: 'infrastructure',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free, no API key required for public IP open ports, CPE tags, and CVE correlation.',
    docsUrl: 'https://internetdb.shodan.io/',
    capabilities: ['IP open ports', 'CPE software fingerprints', 'Known CVE mapping'],
  },
  {
    id: 'hackertarget',
    name: 'HackerTarget Public Recon',
    category: 'infrastructure',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free keyless community API quota for passive host search & reverse-IP lookups.',
    docsUrl: 'https://hackertarget.com/ip-tools/',
    capabilities: ['Passive subdomain hostsearch', 'Reverse IP co-hosted domains'],
  },
  {
    id: 'ripestat',
    name: 'RIPEstat Network Telemetry',
    category: 'infrastructure',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free, open RIPE NCC REST API requiring zero credentials.',
    docsUrl: 'https://stat.ripe.net/docs/02.data-api/',
    capabilities: ['BGP announced prefix', 'ASN routing authority'],
  },
  {
    id: 'greynoise',
    name: 'GreyNoise',
    category: 'infrastructure',
    envKeys: ['GREYNOISE_API_KEY'],
    keylessAvailable: true,
    pricingAndPermissions: 'Community IP check works keyless; key unlocks Enterprise/RIOT context.',
    docsUrl: 'https://docs.greynoise.io/reference/get_v3-community-ip',
    capabilities: ['Mass internet scanner classification', 'Benign RIOT vs Noise IP checks'],
  },
  {
    id: 'ipinfo',
    name: 'IPinfo / IPwho.is Geo & ASN',
    category: 'infrastructure',
    envKeys: ['IPINFO_TOKEN'],
    keylessAvailable: true,
    pricingAndPermissions: 'Keyless public lookup works immediately; optional IPinfo token raises quota.',
    docsUrl: 'https://ipinfo.io/developers',
    capabilities: ['ASN lookup', 'Geolocation', 'Hosting/cloud network detection'],
  },
  {
    id: 'shodan',
    name: 'Shodan API (Full Banners)',
    category: 'infrastructure',
    envKeys: ['SHODAN_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional commercial upgrade for full host service banners beyond InternetDB.',
    docsUrl: 'https://developer.shodan.io/api',
    capabilities: ['Full host banners', 'Service history', 'SSL & ASN host search'],
  },
  {
    id: 'censys',
    name: 'Censys Search v2',
    category: 'infrastructure',
    envKeys: ['CENSYS_API_ID', 'CENSYS_API_SECRET'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional community/enterprise key (250 queries/mo free tier).',
    docsUrl: 'https://search.censys.io/api',
    capabilities: ['Host certificates', 'Exposed services', 'IPv4 metadata'],
  },
  {
    id: 'binaryedge',
    name: 'BinaryEdge',
    category: 'infrastructure',
    envKeys: ['BINARYEDGE_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional paid API token for deep host & exposure telemetry.',
    docsUrl: 'https://docs.binaryedge.io/api-v2/',
    capabilities: ['Host ports & banners', 'Subdomain & exposure telemetry'],
  },
  {
    id: 'leakix',
    name: 'LeakIX',
    category: 'infrastructure',
    envKeys: ['LEAKIX_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional API key for programmatic host/service/leak lookup.',
    docsUrl: 'https://leakix.net/api-docs',
    capabilities: ['Exposed databases', 'Misconfigured services', 'TLS/Host index'],
  },
  {
    id: 'securitytrails',
    name: 'SecurityTrails',
    category: 'infrastructure',
    envKeys: ['SECURITYTRAILS_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional developer key (50 calls/mo) for historical DNS archive.',
    docsUrl: 'https://docs.securitytrails.com/reference/',
    capabilities: ['Subdomain enumeration', 'Historical DNS & A/MX/NS records'],
  },
  {
    id: 'project_honeypot',
    name: 'Project Honey Pot (http:BL)',
    category: 'infrastructure',
    envKeys: ['PROJECT_HONEYPOT_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free http:BL DNS access key upon account verification.',
    docsUrl: 'https://www.projecthoneypot.org/httpbl_api.php',
    capabilities: ['DNSBL spammer/harvester/suspicious IP reputation'],
  },

  // THREAT INTELLIGENCE (Keyless first)
  {
    id: 'cisa_kev',
    name: 'CISA KEV Exploited Catalog',
    category: 'threat_intel',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free, official US CISA public JSON feed requiring zero authentication.',
    docsUrl: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog',
    capabilities: ['Actively exploited CVE flagging', 'Ransomware & federal remediation advisories'],
  },
  {
    id: 'abusech_urlhaus',
    name: 'Abuse.ch URLhaus Feed',
    category: 'threat_intel',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free public malware distribution feed operated by abuse.ch (CC0).',
    docsUrl: 'https://urlhaus.abuse.ch/api/',
    capabilities: ['Active malware-hosting domain & URL matching'],
  },
  {
    id: 'spamhaus_dnsbl',
    name: 'Spamhaus ZEN DNSBL',
    category: 'threat_intel',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free public DNS-based blocklist reputation lookup for IPv4 hosts.',
    docsUrl: 'https://www.spamhaus.org/zen/',
    capabilities: ['Real-time spam/botnet/exploit IP reputation'],
  },
  {
    id: 'alienvault_otx',
    name: 'AlienVault OTX',
    category: 'threat_intel',
    envKeys: ['OTX_API_KEY'],
    keylessAvailable: true,
    pricingAndPermissions: 'Free community threat pulses work keyless; optional OTX key increases quota.',
    docsUrl: 'https://otx.alienvault.com/api',
    capabilities: ['Threat pulses', 'Malware indicators', 'Passive DNS associations'],
  },
  {
    id: 'hibp_pwnedpasswords',
    name: 'HIBP k-Anonymity Password Range',
    category: 'threat_intel',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free keyless SHA-1 k-Anonymity check (never transmits full hash or password).',
    docsUrl: 'https://haveibeenpwned.com/API/v3#PwnedPasswords',
    capabilities: ['Live breached password prevalence check via 5-char hash prefix'],
  },
  {
    id: 'virustotal',
    name: 'VirusTotal API v3',
    category: 'threat_intel',
    envKeys: ['VIRUSTOTAL_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free non-commercial key (500 req/day) or paid tier.',
    docsUrl: 'https://docs.virustotal.com/reference/overview',
    capabilities: ['Domain reputation', 'IP multi-engine analysis', 'URL/File hash verdicts'],
  },
  {
    id: 'abuseipdb',
    name: 'AbuseIPDB',
    category: 'threat_intel',
    envKeys: ['ABUSEIPDB_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free tier grants 1,000 IP checks/day.',
    docsUrl: 'https://docs.abuseipdb.com/',
    capabilities: ['Abuse confidence score', 'Crowd-reported malicious IP activity'],
  },
  {
    id: 'ibm_xforce',
    name: 'IBM X-Force Exchange',
    category: 'threat_intel',
    envKeys: ['XFORCE_API_KEY', 'XFORCE_API_PASS'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free non-commercial API key/pass.',
    docsUrl: 'https://api.xforce.ibmcloud.com/doc/',
    capabilities: ['IP risk scores', 'URL categorization', 'Malware intelligence'],
  },
  {
    id: 'pulsedive',
    name: 'Pulsedive',
    category: 'threat_intel',
    envKeys: ['PULSEDIVE_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free limited API key for indicator scoring.',
    docsUrl: 'https://pulsedive.com/api/',
    capabilities: ['Indicator risk scoring', 'Threat feed correlation'],
  },
  {
    id: 'metadefender',
    name: 'OPSWAT MetaDefender',
    category: 'threat_intel',
    envKeys: ['METADEFENDER_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional evaluation/commercial key for file/IP multi-AV.',
    docsUrl: 'https://docs.opswat.com/mdcloud/',
    capabilities: ['File hash multi-AV check', 'IP/domain threat lookup'],
  },
  {
    id: 'intelx',
    name: 'Intelligence X (IntelX)',
    category: 'threat_intel',
    envKeys: ['INTELX_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional trial/paid license for darknet/paste index search.',
    docsUrl: 'https://github.com/IntelligenceX/SDK',
    capabilities: ['Public leak & paste index search', 'Domain email & credential metadata'],
  },
  {
    id: 'hibp',
    name: 'Have I Been Pwned (Email v3)',
    category: 'threat_intel',
    envKeys: ['HIBP_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional paid API key for per-email breached account lookup.',
    docsUrl: 'https://haveibeenpwned.com/API/v3',
    capabilities: ['Email & domain data breach exposure checks'],
  },

  // WEB INTELLIGENCE (Keyless first)
  {
    id: 'urlscan',
    name: 'URLScan.io',
    category: 'web_intel',
    envKeys: ['URLSCAN_API_KEY'],
    keylessAvailable: true,
    pricingAndPermissions: 'Public historical scan search works keyless; optional key allows live submissions.',
    docsUrl: 'https://urlscan.io/docs/api/',
    capabilities: ['Historical web scans', 'DOM/ASN/URL verdict telemetry'],
  },
  {
    id: 'wayback_cdx',
    name: 'Wayback Machine CDX',
    category: 'web_intel',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free public Internet Archive CDX index requiring no key.',
    docsUrl: 'https://archive.org/developers/wayback-cdx-server.html',
    capabilities: ['Historical archived URLs', 'Legacy subdomain & endpoint discovery'],
  },
  {
    id: 'builtwith',
    name: 'BuiltWith',
    category: 'web_intel',
    envKeys: ['BUILTWITH_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional commercial key (local Wappalyzer-style header/DOM fingerprinting runs keyless).',
    docsUrl: 'https://api.builtwith.com/',
    capabilities: ['CMS, analytics, CDN, and commerce stack history'],
  },
  {
    id: 'whatcms',
    name: 'WhatCMS',
    category: 'web_intel',
    envKeys: ['WHATCMS_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional key (built-in HTML/header CMS fingerprinting already runs keyless).',
    docsUrl: 'https://whatcms.org/API',
    capabilities: ['CMS & web framework identification'],
  },
  {
    id: 'hunter',
    name: 'Hunter.io',
    category: 'web_intel',
    envKeys: ['HUNTER_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free tier (25 searches/mo) for corporate email pattern discovery.',
    docsUrl: 'https://hunter.io/api-documentation/v2',
    capabilities: ['Public corporate email pattern & address discovery'],
  },
  {
    id: 'publicwww',
    name: 'PublicWWW',
    category: 'web_intel',
    envKeys: ['PUBLICWWW_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional paid plan for global HTML/JS snippet search.',
    docsUrl: 'https://publicwww.com/api.html',
    capabilities: ['Source-code snippet & tracker discovery'],
  },
  {
    id: 'dnsdumpster',
    name: 'DNSDumpster',
    category: 'web_intel',
    envKeys: ['DNSDUMPSTER_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional API key (keyless DNS + crt.sh + HackerTarget already run automatically).',
    docsUrl: 'https://dnsdumpster.com/',
    capabilities: ['Passive DNS mapping & host discovery'],
  },

  // ADDITIONAL SOURCES
  {
    id: 'circl_cve',
    name: 'CIRCL CVE / Vulnerability-Lookup',
    category: 'additional',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free & open-source REST API for public CVE intelligence.',
    docsUrl: 'https://cve.circl.lu/',
    capabilities: ['CVE CVSS severity & vulnerability descriptions'],
  },
  {
    id: 'crtsh',
    name: 'Certificate Transparency (crt.sh)',
    category: 'additional',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free public Certificate Transparency search operated by Sectigo.',
    docsUrl: 'https://crt.sh/',
    capabilities: ['Subdomain enumeration via TLS certificates', 'Issuer & validity tracking'],
  },
  {
    id: 'rdap',
    name: 'ICANN RDAP WHOIS Registry',
    category: 'additional',
    envKeys: [],
    keylessAvailable: true,
    pricingAndPermissions: 'Free public IETF RDAP JSON standard for domain/IP registration data.',
    docsUrl: 'https://about.rdap.org/',
    capabilities: ['Registrar, abuse contact, nameservers & domain lifecycle'],
  },
  {
    id: 'wigle',
    name: 'WiGLE',
    category: 'additional',
    envKeys: ['WIGLE_API_NAME', 'WIGLE_API_TOKEN'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional free registered account API token for wireless SSID queries.',
    docsUrl: 'https://api.wigle.net/',
    capabilities: ['Authorized wireless SSID/BSSID geolocation lookup'],
  },
  {
    id: 'ipstack',
    name: 'IPstack',
    category: 'additional',
    envKeys: ['IPSTACK_API_KEY'],
    keylessAvailable: false,
    pricingAndPermissions: 'Optional API key (keyless geolocation runs via IPwho.is & RIPEstat).',
    docsUrl: 'https://ipstack.com/documentation',
    capabilities: ['IP geolocation, timezone & threat module'],
  },
  {
    id: 'google_cse',
    name: 'Google Custom Search API (Retired Jan 2027)',
    category: 'additional',
    envKeys: ['GOOGLE_CSE_API_KEY', 'GOOGLE_CSE_CX'],
    keylessAvailable: true,
    pricingAndPermissions: 'DEPRECATED: Google discontinued the Custom Search JSON API on January 1, 2027. TECHNOVA automatically utilizes server-side Gemini Search Grounding and keyless crt.sh/Wayback CDX archives instead.',
    docsUrl: 'https://cloud.google.com/blog',
    capabilities: ['Replaced by native Gemini Search Grounding & keyless CT logs'],
  },
  {
    id: 'bing_search',
    name: 'Bing Web Search API (Retired Aug 2025)',
    category: 'additional',
    envKeys: ['BING_SEARCH_API_KEY'],
    keylessAvailable: true,
    pricingAndPermissions: 'DEPRECATED: Microsoft retired Bing Search APIs on August 11, 2025. TECHNOVA automatically utilizes HackerTarget and Wayback CDX historical search instead.',
    docsUrl: 'https://learn.microsoft.com',
    capabilities: ['Replaced by HackerTarget & Wayback CDX historical indexer'],
  },
];

export function getProviderStatuses(): ProviderStatus[] {
  return PROVIDER_CATALOG.map((p) => {
    const missingEnvKeys = p.envKeys.filter((k) => !process.env[k]?.trim());
    const hasAllKeys = p.envKeys.length > 0 && missingEnvKeys.length === 0;
    const operationalMode: ProviderStatus['operationalMode'] = hasAllKeys
      ? 'active_authenticated'
      : p.keylessAvailable
      ? 'active_keyless'
      : 'requires_credentials';

    return {
      ...p,
      configured: hasAllKeys,
      missingEnvKeys,
      operationalMode,
    };
  });
}

// In-memory 15-minute caches for large keyless public feeds (CISA KEV & Abuse.ch URLhaus)
let urlhausCache: { fetchedAt: number; hosts: Set<string>; sampleCount: number } = {
  fetchedAt: 0,
  hosts: new Set<string>(),
  sampleCount: 0,
};

let kevCache: {
  fetchedAt: number;
  byCve: Map<string, { vendorProject: string; product: string; vulnerabilityName: string; dateAdded: string; knownRansomwareCampaignUse: string }>;
} = {
  fetchedAt: 0,
  byCve: new Map(),
};

export async function getCisaKevCatalog() {
  const now = Date.now();
  if (kevCache.byCve.size > 0 && now - kevCache.fetchedAt < 15 * 60 * 1000) {
    return kevCache.byCve;
  }
  try {
    const res = await axios.get('https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', {
      timeout: 8000,
      headers: { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
    });
    const list = (res.data?.vulnerabilities || []) as Array<{
      cveID?: string;
      vendorProject?: string;
      product?: string;
      vulnerabilityName?: string;
      dateAdded?: string;
      knownRansomwareCampaignUse?: string;
    }>;
    const nextMap = new Map<
      string,
      { vendorProject: string; product: string; vulnerabilityName: string; dateAdded: string; knownRansomwareCampaignUse: string }
    >();
    for (const v of list) {
      if (v.cveID) {
        nextMap.set(v.cveID.toUpperCase(), {
          vendorProject: String(v.vendorProject || ''),
          product: String(v.product || ''),
          vulnerabilityName: String(v.vulnerabilityName || ''),
          dateAdded: String(v.dateAdded || ''),
          knownRansomwareCampaignUse: String(v.knownRansomwareCampaignUse || 'Unknown'),
        });
      }
    }
    if (nextMap.size > 0) {
      kevCache = { fetchedAt: now, byCve: nextMap };
    }
  } catch {
    // retain previous cache if transiently unavailable
  }
  return kevCache.byCve;
}

async function getUrlhausBlockedHosts(): Promise<{ hosts: Set<string>; count: number }> {
  const now = Date.now();
  if (urlhausCache.hosts.size > 0 && now - urlhausCache.fetchedAt < 15 * 60 * 1000) {
    return { hosts: urlhausCache.hosts, count: urlhausCache.sampleCount };
  }
  try {
    const res = await axios.get<string>('https://urlhaus.abuse.ch/downloads/text_online/', {
      timeout: 7000,
      responseType: 'text',
      headers: { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
    });
    const hostSet = new Set<string>();
    const lines = String(res.data || '').split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      try {
        const u = new URL(trimmed);
        hostSet.add(u.hostname.toLowerCase());
      } catch {
        // skip non-url lines
      }
    }
    urlhausCache = { fetchedAt: now, hosts: hostSet, sampleCount: hostSet.size };
  } catch {
    // keep existing cache on error
  }
  return { hosts: urlhausCache.hosts, count: urlhausCache.sampleCount };
}

export type ThreatSignalItem = {
  eventType: string;
  value: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  metadata: Record<string, unknown>;
};

export type ProviderQueryResult = {
  providerId: string;
  providerName: string;
  status: 'completed' | 'skipped_missing_key' | 'error';
  detail: string;
  signals: ThreatSignalItem[];
};

export async function queryConfiguredThreatAndIntel(params: {
  domain?: string;
  ip?: string;
  email?: string;
  discoveredCves?: string[];
}): Promise<ProviderQueryResult[]> {
  const results: ProviderQueryResult[] = [];
  const { domain, ip, email, discoveredCves = [] } = params;

  // 1. KEYLESS: HackerTarget Passive Subdomains + Reverse IP
  if (domain) {
    try {
      const res = await axios.get<string>(`https://api.hackertarget.com/hostsearch/`, {
        params: { q: domain },
        timeout: 6500,
        responseType: 'text',
        headers: { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
      });
      const text = String(res.data || '').trim();
      if (text && !text.startsWith('error check') && !text.startsWith('API count exceeded')) {
        const lines = text.split('\n').filter((l) => l.includes(','));
        const signals: ThreatSignalItem[] = [];
        for (const line of lines.slice(0, 20)) {
          const [host, hostIp] = line.split(',').map((s) => s.trim());
          if (host && (host === domain || host.endsWith(`.${domain}`))) {
            signals.push({
              eventType: host === domain ? 'DOMAIN_NAME' : 'SUBDOMAIN',
              value: host,
              severity: 'info',
              metadata: { ip: hostIp, provider: 'HackerTarget HostSearch' },
            });
          }
        }
        results.push({
          providerId: 'hackertarget',
          providerName: 'HackerTarget Public Recon',
          status: 'completed',
          detail: `Discovered ${lines.length} DNS host record(s) passively without an API key.`,
          signals,
        });
      } else {
        results.push({
          providerId: 'hackertarget',
          providerName: 'HackerTarget Public Recon',
          status: 'completed',
          detail: text.includes('API count') ? 'Community daily quota reached on shared IP; crt.sh covered subdomains.' : 'No extra host records listed.',
          signals: [],
        });
      }
    } catch (err) {
      results.push({
        providerId: 'hackertarget',
        providerName: 'HackerTarget Public Recon',
        status: 'error',
        detail: err instanceof Error ? err.message : 'HackerTarget request unavailable.',
        signals: [],
      });
    }
  }

  // 2. KEYLESS: Wayback Machine CDX Historical Endpoints & Subdomains
  if (domain) {
    try {
      const res = await axios.get(`https://web.archive.org/cdx/search/cdx`, {
        params: {
          url: `*.${domain}/*`,
          output: 'json',
          fl: 'original,statuscode,mimetype',
          collapse: 'urlkey',
          limit: 18,
        },
        timeout: 7000,
        headers: { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
      });
      const rows = Array.isArray(res.data) ? (res.data.slice(1) as string[][]) : [];
      const seenHosts = new Set<string>();
      const signals: ThreatSignalItem[] = [];
      for (const row of rows) {
        const orig = row[0];
        if (!orig) continue;
        try {
          const u = new URL(orig);
          const h = u.hostname.toLowerCase();
          if (h !== domain && h.endsWith(`.${domain}`) && !seenHosts.has(h)) {
            seenHosts.add(h);
            signals.push({
              eventType: 'SUBDOMAIN',
              value: h,
              severity: 'info',
              metadata: { archiveUrl: orig, status: row[1], provider: 'Wayback CDX' },
            });
          }
        } catch {
          // ignore malformed historical url
        }
      }
      results.push({
        providerId: 'wayback_cdx',
        providerName: 'Wayback Machine CDX',
        status: 'completed',
        detail: `Inspected ${rows.length} archived URL snapshot(s); extracted ${seenHosts.size} unique historical subdomain(s).`,
        signals,
      });
    } catch (err) {
      results.push({
        providerId: 'wayback_cdx',
        providerName: 'Wayback Machine CDX',
        status: 'error',
        detail: err instanceof Error ? err.message : 'Wayback CDX archive timed out.',
        signals: [],
      });
    }
  }

  // 3. KEYLESS: Abuse.ch URLhaus Active Malware Host Correlation
  if (domain || ip) {
    const { hosts, count } = await getUrlhausBlockedHosts();
    const matchedDomain = domain ? hosts.has(domain.toLowerCase()) : false;
    const matchedIp = ip ? hosts.has(ip.toLowerCase()) : false;
    const flagged = matchedDomain || matchedIp;
    results.push({
      providerId: 'abusech_urlhaus',
      providerName: 'Abuse.ch URLhaus Feed',
      status: 'completed',
      detail: flagged
        ? `ALERT: ${domain || ip} matches active malware payload URL in Abuse.ch URLhaus (${count} active hosts checked).`
        : `Clean across ${count.toLocaleString()} active URLhaus malware distribution hosts.`,
      signals: flagged
        ? [
            {
              eventType: 'THREAT_SIGNAL',
              value: `Abuse.ch URLhaus Match: ${domain || ip} flagged in active malware distribution feed`,
              severity: 'critical',
              metadata: { provider: 'Abuse.ch URLhaus', matchedDomain, matchedIp },
            },
          ]
        : [],
    });
  }

  // 4. KEYLESS: CISA Known Exploited Vulnerabilities (KEV) Correlation
  if (discoveredCves.length > 0) {
    const kevMap = await getCisaKevCatalog();
    const matchedKevs = discoveredCves
      .map((cve) => ({ cve, info: kevMap.get(cve.toUpperCase()) }))
      .filter((x) => Boolean(x.info));
    results.push({
      providerId: 'cisa_kev',
      providerName: 'CISA KEV Exploited Catalog',
      status: 'completed',
      detail:
        matchedKevs.length > 0
          ? `${matchedKevs.length} CVE(s) appear in CISA Known Exploited Vulnerabilities catalog.`
          : `Checked ${discoveredCves.length} CVE(s) against ${kevMap.size.toLocaleString()} CISA KEV entries — none flagged as actively exploited.`,
      signals: matchedKevs.map((m) => ({
        eventType: 'THREAT_SIGNAL',
        value: `CISA KEV Active Exploit: ${m.cve} (${m.info!.vendorProject} ${m.info!.product})`,
        severity: 'critical',
        metadata: { provider: 'CISA KEV', ...m.info },
      })),
    });
  }

  // 5. KEYLESS: Spamhaus ZEN Public DNSBL Reputation
  if (ip && /^\d+\.\d+\.\d+\.\d+$/.test(ip)) {
    try {
      const rev = ip.split('.').reverse().join('.');
      const dnsRes = await dns.promises.resolve4(`${rev}.zen.spamhaus.org`);
      results.push({
        providerId: 'spamhaus_dnsbl',
        providerName: 'Spamhaus ZEN DNSBL',
        status: 'completed',
        detail: `Listed in Spamhaus ZEN (${dnsRes.join(', ')}) — verify shared hosting vs abuse activity.`,
        signals: [
          {
            eventType: 'THREAT_SIGNAL',
            value: `Spamhaus ZEN DNSBL hit for ${ip}: ${dnsRes.join(', ')}`,
            severity: 'medium',
            metadata: { ip, codes: dnsRes, provider: 'Spamhaus ZEN' },
          },
        ],
      });
    } catch {
      results.push({
        providerId: 'spamhaus_dnsbl',
        providerName: 'Spamhaus ZEN DNSBL',
        status: 'completed',
        detail: `${ip} is clean (not listed on Spamhaus ZEN public DNSBL).`,
        signals: [],
      });
    }
  }

  // 6. KEYLESS: RIPEstat BGP Prefix & Routing Telemetry
  if (ip) {
    try {
      const res = await axios.get(`https://stat.ripe.net/data/network-info/data.json`, {
        params: { resource: ip },
        timeout: 6000,
      });
      const prefix = res.data?.data?.prefix;
      const asns = (res.data?.data?.asns || []) as string[];
      results.push({
        providerId: 'ripestat',
        providerName: 'RIPEstat Network Telemetry',
        status: 'completed',
        detail: prefix ? `Announced prefix ${prefix} via AS${asns.join(', AS')}` : `Queried RIPEstat routing registry for ${ip}.`,
        signals: prefix
          ? [
              {
                eventType: 'ASN_INFO',
                value: `BGP Prefix ${prefix} (AS${asns.join(', AS') || '?'})`,
                severity: 'info',
                metadata: { ip, prefix, asns, provider: 'RIPEstat' },
              },
            ]
          : [],
      });
    } catch (err) {
      results.push({
        providerId: 'ripestat',
        providerName: 'RIPEstat Network Telemetry',
        status: 'error',
        detail: err instanceof Error ? err.message : 'RIPEstat query failed.',
        signals: [],
      });
    }
  }

  // 7. KEYLESS: AlienVault OTX
  if (domain || ip) {
    const otxKey = process.env.OTX_API_KEY?.trim();
    try {
      const endpoint = domain
        ? `https://otx.alienvault.com/api/v1/indicators/domain/${encodeURIComponent(domain)}/general`
        : `https://otx.alienvault.com/api/v1/indicators/IPv4/${encodeURIComponent(ip!)}/general`;
      const res = await axios.get(endpoint, {
        headers: otxKey ? { 'X-OTX-API-KEY': otxKey } : { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
        timeout: 6500,
      });
      const pulseCount = Number(res.data?.pulse_info?.count || 0);
      results.push({
        providerId: 'alienvault_otx',
        providerName: 'AlienVault OTX',
        status: 'completed',
        detail: `${pulseCount} threat pulse(s) referencing ${domain || ip}`,
        signals:
          pulseCount > 0
            ? [
                {
                  eventType: 'THREAT_SIGNAL',
                  value: `AlienVault OTX: ${pulseCount} threat intelligence pulse(s) found`,
                  severity: pulseCount >= 5 ? 'high' : 'medium',
                  metadata: {
                    provider: 'AlienVault OTX',
                    pulseCount,
                    pulses: (res.data?.pulse_info?.pulses || []).slice(0, 5).map((p: { name?: string }) => p.name),
                  },
                },
              ]
            : [],
      });
    } catch (err) {
      results.push({
        providerId: 'alienvault_otx',
        providerName: 'AlienVault OTX',
        status: 'error',
        detail: err instanceof Error ? err.message : 'OTX lookup failed or rate-limited.',
        signals: [],
      });
    }
  }

  // 8. KEYLESS: GreyNoise Community IP
  if (ip) {
    const gnKey = process.env.GREYNOISE_API_KEY?.trim();
    try {
      const res = await axios.get(`https://api.greynoise.io/v3/community/${encodeURIComponent(ip)}`, {
        headers: gnKey ? { key: gnKey } : { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
        timeout: 6000,
        validateStatus: (s) => s === 200 || s === 404,
      });
      if (res.status === 200) {
        const cls = String(res.data?.classification || 'unknown');
        results.push({
          providerId: 'greynoise',
          providerName: 'GreyNoise',
          status: 'completed',
          detail: `Classification: ${cls} (Noise: ${Boolean(res.data?.noise)}, RIOT: ${Boolean(res.data?.riot)})`,
          signals: [
            {
              eventType: 'THREAT_SIGNAL',
              value: `GreyNoise (${ip}): ${cls}${res.data?.name ? ` (${res.data.name})` : ''}`,
              severity: cls === 'malicious' ? 'high' : 'info',
              metadata: res.data,
            },
          ],
        });
      } else {
        results.push({
          providerId: 'greynoise',
          providerName: 'GreyNoise',
          status: 'completed',
          detail: `${ip} not observed in GreyNoise mass-scanning sensors.`,
          signals: [],
        });
      }
    } catch (err) {
      results.push({
        providerId: 'greynoise',
        providerName: 'GreyNoise',
        status: 'error',
        detail: err instanceof Error ? err.message : 'GreyNoise query failed.',
        signals: [],
      });
    }
  }

  // 9. KEYLESS: URLScan.io Public Search
  if (domain) {
    try {
      const urlScanKey = process.env.URLSCAN_API_KEY?.trim();
      const res = await axios.get(`https://urlscan.io/api/v1/search/`, {
        params: { q: `domain:${domain}`, size: 5 },
        headers: urlScanKey ? { 'API-Key': urlScanKey } : { 'User-Agent': 'TECHNOVA-CyberVerse/1.0' },
        timeout: 6500,
      });
      const hits = (res.data?.results || []) as Array<{
        task?: { url?: string; time?: string };
        page?: { ip?: string; server?: string; country?: string };
      }>;
      results.push({
        providerId: 'urlscan',
        providerName: 'URLScan.io',
        status: 'completed',
        detail: `${hits.length} historical public scan(s) returned by urlscan.io.`,
        signals: hits.slice(0, 5).map((h) => ({
          eventType: 'HTTP_SERVICE',
          value: `URLScan snapshot: ${h.task?.url || domain} (${h.page?.server || 'unknown server'})`,
          severity: 'info',
          metadata: { task: h.task, page: h.page },
        })),
      });
    } catch (err) {
      results.push({
        providerId: 'urlscan',
        providerName: 'URLScan.io',
        status: 'error',
        detail: err instanceof Error ? err.message : 'URLScan search failed.',
        signals: [],
      });
    }
  }

  // 10. OPTIONAL COMMERCIAL PROVIDERS (executed automatically whenever user provides keys in Secrets)
  if ((domain || ip) && process.env.VIRUSTOTAL_API_KEY?.trim()) {
    try {
      const vtKey = process.env.VIRUSTOTAL_API_KEY.trim();
      const endpoint = domain
        ? `https://www.virustotal.com/api/v3/domains/${encodeURIComponent(domain)}`
        : `https://www.virustotal.com/api/v3/ip_addresses/${encodeURIComponent(ip!)}`;
      const res = await axios.get(endpoint, { headers: { 'x-apikey': vtKey }, timeout: 7000 });
      const stats = res.data?.data?.attributes?.last_analysis_stats || {};
      const malicious = Number(stats.malicious || 0);
      const suspicious = Number(stats.suspicious || 0);
      results.push({
        providerId: 'virustotal',
        providerName: 'VirusTotal API v3',
        status: 'completed',
        detail: `Malicious: ${malicious}, Suspicious: ${suspicious}, Harmless: ${stats.harmless || 0}`,
        signals: [
          {
            eventType: 'THREAT_SIGNAL',
            value: `VirusTotal (${domain || ip}): ${malicious} malicious / ${suspicious} suspicious engines`,
            severity: malicious > 0 ? 'high' : suspicious > 0 ? 'medium' : 'info',
            metadata: { provider: 'VirusTotal', stats },
          },
        ],
      });
    } catch (err) {
      results.push({
        providerId: 'virustotal',
        providerName: 'VirusTotal API v3',
        status: 'error',
        detail: err instanceof Error ? err.message : 'VirusTotal query failed.',
        signals: [],
      });
    }
  }

  if (ip && process.env.ABUSEIPDB_API_KEY?.trim()) {
    try {
      const res = await axios.get('https://api.abuseipdb.com/api/v2/check', {
        params: { ipAddress: ip, maxAgeInDays: 90 },
        headers: { Key: process.env.ABUSEIPDB_API_KEY.trim(), Accept: 'application/json' },
        timeout: 6500,
      });
      const d = res.data?.data || {};
      const score = Number(d.abuseConfidenceScore || 0);
      results.push({
        providerId: 'abuseipdb',
        providerName: 'AbuseIPDB',
        status: 'completed',
        detail: `Confidence: ${score}%, Reports: ${d.totalReports || 0}`,
        signals: [
          {
            eventType: 'THREAT_SIGNAL',
            value: `AbuseIPDB (${ip}): ${score}% abuse confidence (${d.totalReports || 0} reports)`,
            severity: score >= 50 ? 'high' : score > 10 ? 'medium' : 'info',
            metadata: d,
          },
        ],
      });
    } catch (err) {
      results.push({
        providerId: 'abuseipdb',
        providerName: 'AbuseIPDB',
        status: 'error',
        detail: err instanceof Error ? err.message : 'AbuseIPDB request failed.',
        signals: [],
      });
    }
  }

  if (ip && process.env.SHODAN_API_KEY?.trim()) {
    try {
      const res = await axios.get(`https://api.shodan.io/shodan/host/${encodeURIComponent(ip)}`, {
        params: { key: process.env.SHODAN_API_KEY.trim() },
        timeout: 7000,
      });
      const ports = (res.data?.ports || []) as number[];
      results.push({
        providerId: 'shodan',
        providerName: 'Shodan API (Full Banners)',
        status: 'completed',
        detail: `Shodan host org: ${res.data?.org || 'N/A'}, ${ports.length} port(s) observed.`,
        signals: ports.slice(0, 12).map((p) => ({
          eventType: 'EXPOSED_PORT',
          value: `Port ${p} on ${ip} (Shodan)`,
          severity: [21, 22, 23, 3389, 5900, 6379, 27017].includes(p) ? 'medium' : 'info',
          metadata: { ip, port: p, org: res.data?.org },
        })),
      });
    } catch (err) {
      results.push({
        providerId: 'shodan',
        providerName: 'Shodan API (Full Banners)',
        status: 'error',
        detail: err instanceof Error ? err.message : 'Shodan API request failed.',
        signals: [],
      });
    }
  }

  if (domain && process.env.HUNTER_API_KEY?.trim()) {
    try {
      const res = await axios.get('https://api.hunter.io/v2/domain-search', {
        params: { domain, api_key: process.env.HUNTER_API_KEY.trim(), limit: 10 },
        timeout: 7000,
      });
      const emails = (res.data?.data?.emails || []) as Array<{ value: string; type?: string }>;
      results.push({
        providerId: 'hunter',
        providerName: 'Hunter.io',
        status: 'completed',
        detail: `Discovered ${emails.length} public corporate email(s).`,
        signals: emails.map((em) => ({
          eventType: 'EMAIL_ADDRESS',
          value: em.value,
          severity: 'info',
          metadata: { type: em.type || 'corporate', provider: 'Hunter.io' },
        })),
      });
    } catch (err) {
      results.push({
        providerId: 'hunter',
        providerName: 'Hunter.io',
        status: 'error',
        detail: err instanceof Error ? err.message : 'Hunter.io lookup failed.',
        signals: [],
      });
    }
  }

  if (email && process.env.HIBP_API_KEY?.trim()) {
    try {
      const res = await axios.get(
        `https://haveibeenpwned.com/api/v3/breachedaccount/${encodeURIComponent(email)}`,
        {
          headers: { 'hibp-api-key': process.env.HIBP_API_KEY.trim(), 'user-agent': 'TECHNOVA-CyberVerse' },
          params: { truncateResponse: false },
          timeout: 7000,
          validateStatus: (s) => s === 200 || s === 404,
        }
      );
      if (res.status === 200 && Array.isArray(res.data)) {
        results.push({
          providerId: 'hibp',
          providerName: 'Have I Been Pwned (Email v3)',
          status: 'completed',
          detail: `Found ${res.data.length} breach record(s) for ${email}.`,
          signals: res.data.slice(0, 10).map((b: { Name: string; BreachDate?: string; DataClasses?: string[] }) => ({
            eventType: 'BREACH_INDICATOR',
            value: `${b.Name} (${b.BreachDate || 'Unknown date'})`,
            severity: 'high',
            metadata: { breach: b.Name, date: b.BreachDate, dataClasses: b.DataClasses },
          })),
        });
      } else {
        results.push({
          providerId: 'hibp',
          providerName: 'Have I Been Pwned (Email v3)',
          status: 'completed',
          detail: `No known breaches found in HIBP for ${email}.`,
          signals: [],
        });
      }
    } catch (err) {
      results.push({
        providerId: 'hibp',
        providerName: 'Have I Been Pwned (Email v3)',
        status: 'error',
        detail: err instanceof Error ? err.message : 'HIBP request failed.',
        signals: [],
      });
    }
  }

  return results;
}
