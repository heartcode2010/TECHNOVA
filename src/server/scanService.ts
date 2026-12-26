import axios from 'axios';
import * as dns from 'dns';
import * as net from 'net';
import * as http from 'http';
import * as https from 'https';
import { runAllPassiveVulnerabilityModules, type VulnFinding, type ScanSummary } from './scannerModules';

export type { VulnFinding, ScanSummary };

type ResolvedAddress = { address: string; family: number };

const isPublicAddress = (address: string): boolean => {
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
    if (mapped) return isPublicAddress(mapped[1]);

    const mappedHex = normalized.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const high = parseInt(mappedHex[1], 16);
      const low = parseInt(mappedHex[2], 16);
      return isPublicAddress([high >> 8, high & 255, low >> 8, low & 255].join('.'));
    }
    return true;
  }

  return false;
};

const resolvePublicAddresses = async (hostname: string): Promise<ResolvedAddress[]> => {
  const literal = net.isIP(hostname);
  const addresses: ResolvedAddress[] = literal
    ? [{ address: hostname, family: literal }]
    : await dns.promises.lookup(hostname, { all: true, verbatim: true });

  if (!addresses.length || addresses.some((item) => !isPublicAddress(item.address))) {
    throw new Error("Security Restriction: Can't scan internal system node. Access Denied.");
  }
  return addresses;
};

export interface ScanStats {
  size: string;
  lines: number;
  tagsCount: number;
  scriptsCount: number;
  stylesCount: number;
  imagesCount: number;
}

export interface AISignal {
  fired: boolean;
  weight: number;
  icon: string;
  label: string;
  detail: string;
}

export interface AIDetectionResult {
  score: number;
  signals: AISignal[];
  tools: string[];
}

export interface TechEntry {
  name: string;
  category: string;
  confidence: 'high' | 'medium';
  evidence: string;
}

export interface StoredScan {
  id: string;
  url: string;
  htmlSource: string;
  headers: Record<string, string>;
  stats: ScanStats;
  ip: string;
  robotsTxt?: string | null;
  securityTxtPresent?: boolean | null;
  lastFindings?: VulnFinding[];
  lastSummary?: ScanSummary;
  createdAt: number;
}

const scanStore = new Map<string, StoredScan>();

export class ScanService {
  static saveScan(scan: StoredScan): void {
    if (scanStore.size > 50) {
      const oldestKey = scanStore.keys().next().value;
      if (oldestKey) scanStore.delete(oldestKey);
    }
    scanStore.set(scan.id, scan);
  }

  static getScan(id: string): StoredScan | undefined {
    return scanStore.get(id);
  }

  static async fetchTargetData(url: string): Promise<{
    html: string;
    headers: Record<string, string>;
    ip: string;
    normalizedUrl: string;
    robotsTxt: string | null;
    securityTxtPresent: boolean;
  }> {
    const input = url.trim();
    if (!input || input.length > 2048) {
      throw new Error('Please provide a valid target URL (maximum 2048 characters).');
    }

    let parsed: URL;
    try {
      parsed = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    } catch {
      throw new Error('The target URL is invalid.');
    }

    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error('Only public HTTP or HTTPS URLs without embedded credentials can be scanned.');
    }

    const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '');
    const protectedHosts = ['localhost', 'heartcode.io', 'heartcode.vercel.app', 'heartcode.dev', 'technova.io'];
    if (
      protectedHosts.some((host) => hostname === host || hostname.endsWith(`.${host}`)) ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      throw new Error("Security Restriction: Can't scan internal system node. Access Denied.");
    }

    const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('The target URL contains an invalid port.');
    }

    const addresses = await resolvePublicAddresses(hostname);
    const pinnedAddress = addresses[0];
    const pinnedLookup = ((_host: string, options: unknown, callback: (...args: unknown[]) => void) => {
      if (options && typeof options === 'object' && 'all' in options && (options as { all?: boolean }).all) {
        callback(null, [pinnedAddress]);
      } else {
        callback(null, pinnedAddress.address, pinnedAddress.family);
      }
    }) as unknown as NonNullable<http.AgentOptions['lookup']>;

    const httpAgent = new http.Agent({ keepAlive: false, lookup: pinnedLookup });
    const httpsAgent = new https.Agent({ keepAlive: false, lookup: pinnedLookup });

    try {
      const response = await axios.get<string>(parsed.toString(), {
        headers: {
          'User-Agent': 'HEARTCODE-Vulnerability-Scanner/1.0 (+authorised security assessment)',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.5',
        },
        timeout: 12000,
        maxRedirects: 2,
        maxContentLength: 5 * 1024 * 1024,
        maxBodyLength: 5 * 1024 * 1024,
        responseType: 'text',
        proxy: false,
        httpAgent,
        httpsAgent,
      });

      const contentType = String(response.headers['content-type'] || '');
      if (!/^(text\/html|application\/xhtml\+xml)(;|$)/i.test(contentType)) {
        throw new Error('The target did not return an HTML page that the scanner can inspect.');
      }
      if (typeof response.data !== 'string' || !response.data.trim()) {
        throw new Error('The target returned an empty or invalid HTML response.');
      }

      const normalizedHeaders: Record<string, string> = {};
      for (const [key, val] of Object.entries(response.headers)) {
        if (Array.isArray(val)) normalizedHeaders[key.toLowerCase()] = val.join('; ');
        else if (val !== undefined) normalizedHeaders[key.toLowerCase()] = String(val);
      }

      // Passive metadata checks on the same pinned public origin
      const origin = `${parsed.protocol}//${parsed.host}`;
      const [robotsRes, secTxtRes] = await Promise.allSettled([
        axios.get<string>(`${origin}/robots.txt`, {
          timeout: 3500,
          maxRedirects: 0,
          maxContentLength: 256 * 1024,
          responseType: 'text',
          proxy: false,
          httpAgent,
          httpsAgent,
          validateStatus: (s) => s === 200,
        }),
        axios.get<string>(`${origin}/.well-known/security.txt`, {
          timeout: 3500,
          maxRedirects: 0,
          maxContentLength: 64 * 1024,
          responseType: 'text',
          proxy: false,
          httpAgent,
          httpsAgent,
          validateStatus: (s) => s === 200,
        }),
      ]);

      const robotsTxt =
        robotsRes.status === 'fulfilled' && typeof robotsRes.value.data === 'string'
          ? robotsRes.value.data.slice(0, 8000)
          : null;
      const securityTxtPresent =
        secTxtRes.status === 'fulfilled' &&
        typeof secTxtRes.value.data === 'string' &&
        /contact:/i.test(secTxtRes.value.data);

      return {
        html: response.data,
        headers: normalizedHeaders,
        ip: pinnedAddress.address,
        normalizedUrl: parsed.toString(),
        robotsTxt,
        securityTxtPresent,
      };
    } finally {
      httpAgent.destroy();
      httpsAgent.destroy();
    }
  }

  static calculateStats(html: string): ScanStats {
    const bytes = Buffer.byteLength(html, 'utf8');
    const kb = bytes / 1024;
    const size = kb >= 100 ? Math.round(kb) + ' KB' : kb.toFixed(1) + ' KB';
    const lines = html.split('\n').length;
    const tagsCount = (html.match(/<[a-zA-Z]/g) || []).length;
    const scriptsCount = (html.match(/<script/gi) || []).length;
    const stylesCount = (html.match(/<style|<link[^>]+stylesheet/gi) || []).length;
    const imagesCount = (html.match(/<img/gi) || []).length;

    return { size, lines, tagsCount, scriptsCount, stylesCount, imagesCount };
  }

  static runVulnerabilityScan(
    url: string,
    html: string,
    headers: Record<string, string>,
    robotsTxt?: string | null,
    securityTxtPresent?: boolean | null
  ): { findings: VulnFinding[]; summary: ScanSummary } {
    return runAllPassiveVulnerabilityModules({
      url,
      html,
      headers,
      robotsTxt,
      securityTxtPresent,
    });
  }

  static detectTechStack(html: string, headers: Record<string, string>): TechEntry[] {
    const stack: TechEntry[] = [];
    const seen = new Set<string>();
    const add = (name: string, category: string, confidence: 'high' | 'medium', evidence: string) => {
      if (seen.has(name)) return;
      seen.add(name);
      stack.push({ name, category, confidence, evidence });
    };

    const server = headers['server'] || '';
    if (/cloudflare/i.test(server) || headers['cf-ray']) add('Cloudflare', 'CDN / WAF', 'high', headers['cf-ray'] ? 'cf-ray header' : `server: ${server}`);
    if (/nginx/i.test(server)) add('Nginx', 'Web Server', 'high', `server: ${server}`);
    if (/apache/i.test(server)) add('Apache HTTP Server', 'Web Server', 'high', `server: ${server}`);
    if (headers['x-vercel-id']) add('Vercel', 'Hosting / Edge', 'high', 'x-vercel-id header');
    if (headers['x-nf-request-id']) add('Netlify', 'Hosting / Edge', 'high', 'x-nf-request-id header');
    if (headers['x-powered-by']) add(headers['x-powered-by'].slice(0, 30), 'Runtime', 'high', `x-powered-by: ${headers['x-powered-by']}`);

    if (/__NEXT_DATA__|\/_next\/static/i.test(html)) add('Next.js', 'Framework', 'high', '/_next/static or __NEXT_DATA__');
    if (/__NUXT__|\/_nuxt\//i.test(html)) add('Nuxt', 'Framework', 'high', '/_nuxt/ or __NUXT__');
    if (/data-reactroot|_reactListening|react-dom/i.test(html)) add('React', 'UI Library', 'medium', 'React DOM markers');
    if (/ng-version=/i.test(html)) add('Angular', 'Framework', 'high', 'ng-version attribute');
    if (/wp-content|wp-includes/i.test(html)) add('WordPress', 'CMS', 'high', 'wp-content / wp-includes paths');
    if (/cdn\.shopify\.com|Shopify\./i.test(html)) add('Shopify', 'E-Commerce', 'high', 'cdn.shopify.com');
    if (/js\.paystack\.co|paystack/i.test(html)) add('Paystack', 'Payments (NG)', 'high', 'Paystack script/integration');
    if (/checkout\.flutterwave\.com|flutterwave/i.test(html)) add('Flutterwave', 'Payments (NG)', 'high', 'Flutterwave integration');
    if (/tailwindcss|tw-/i.test(html)) add('Tailwind CSS', 'Styling', 'medium', 'Tailwind signature classes/CDN');
    if (/bootstrap/i.test(html)) add('Bootstrap', 'Styling', 'medium', 'Bootstrap asset reference');
    if (/fonts\.googleapis\.com/i.test(html)) add('Google Fonts', 'Typography', 'high', 'fonts.googleapis.com link');
    if (/googletagmanager\.com|gtag\(/i.test(html)) add('Google Analytics / Tag Manager', 'Analytics', 'high', 'googletagmanager.com / gtag');

    const genMeta = html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)["']/i);
    if (genMeta) add(genMeta[1].slice(0, 40), 'Generator', 'high', `<meta name="generator" content="${genMeta[1].slice(0, 40)}">`);

    return stack;
  }

  static runAIDetect(html: string): AIDetectionResult {
    const signals: AISignal[] = [];
    let totalScore = 0;
    const toolHints: string[] = [];
    const lc = html.toLowerCase();

    const check = (fired: boolean, weight: number, icon: string, label: string, detail: string, tool: string | null = null) => {
      signals.push({ fired, weight, icon, label, detail });
      if (fired) {
        totalScore += weight;
        if (tool) toolHints.push(tool);
      }
    };

    const isSelf = /The Coded X-Ray|CODED.*X-RAY|coded.*x-ray|intro-glitch-layer|intro-img-wrap|aidet-panel|techstack-panel|vuln-panel.*scan|coded_scan_history/i.test(html);
    if (isSelf) {
      return {
        score: 50,
        signals: [
          {
            fired: true,
            weight: 50,
            icon: '🪞',
            label: 'Self-Scan Detected',
            detail: 'This tool is scanning its own source code. Score is fixed at 50%.',
          },
        ],
        tools: ['The Coded X-Ray'],
      };
    }

    const genMeta =
      html.match(/<meta[^>]+name\s*=\s*["']generator["'][^>]*content\s*=\s*["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content\s*=\s*["']([^"']+)["'][^>]*name\s*=\s*["']generator["']/i);
    if (genMeta) {
      check(true, 30, '🏷', 'Generator Meta Tag: ' + genMeta[1].substring(0, 40), 'Site openly declares its build tool.', genMeta[1].split(' ')[0]);
    }
    check(/framerusercontent\.com|data-framer-/i.test(html) || (html.match(/class="[^"]*framer-[a-z0-9]{4,}/gi) || []).length > 3, 38, '🖼', 'Framer Fingerprint', 'Framer CDN/class/data-attr signatures.', 'Framer');
    check(/wix-static\.net|parastorage\.com|static\.wixstatic|wixmp\.com/i.test(html), 38, '🌐', 'Wix Platform CDN', 'Wix-specific CDN domains in asset URLs.', 'Wix');
    check(/assets\.website-files\.com|webflow\.com\/|data-wf-page|data-wf-site/i.test(html), 38, '🔷', 'Webflow Platform', 'Webflow CDN/data attributes detected.', 'Webflow');
    check(/squarespace\.com|sqspcdn\.com|squarespace-headers|data-content-field/i.test(html), 35, '⬛', 'Squarespace Platform', 'Squarespace CDN or structural attrs.', 'Squarespace');
    check(/cdn\.builder\.io|builder\.io\/api/i.test(html), 40, '🤖', 'Builder.io AI Visual Editor', 'Builder.io signatures found.', 'Builder.io');
    check(/lovable\.app|lovable\.dev|gpt-engineer|gptengineer\.app/i.test(html), 42, '❤️', 'Lovable / GPT-Engineer Detected', 'Lovable.app/GPT-Engineer signatures found.', 'Lovable');
    check(/bolt\.new|stackblitz\.io.*bolt|bolt-ai/i.test(html), 40, '⚡', 'Bolt.new (StackBlitz AI)', 'Bolt.new AI builder signatures.', 'Bolt.new');
    check(/v0\.dev|vercel\.com\/v0|generated by v0/i.test(html), 40, '▲', 'Vercel v0 AI Generator', 'v0.dev by Vercel signatures detected.', 'v0.dev');
    check(/cursor\.sh|cursor-ai|made with cursor/i.test(html), 35, '💻', 'Cursor AI Editor', 'Cursor AI signatures found.', 'Cursor');
    check(/shopify\.com|Shopify\.|cdn\.shopify/i.test(html), 30, '🛒', 'Shopify', 'Shopify CDN/JS globals.', 'Shopify');

    const hasLargeStyle = /<style[\s\S]{600,}<\/style>/i.test(html);
    const hasLargeScript = /<script[\s\S]{600,}<\/script>/i.test(html);
    const noExtCSS = (html.match(/<link[^>]+stylesheet/gi) || []).length === 0;
    check(hasLargeStyle && hasLargeScript && noExtCSS, 25, '📦', 'Self-Contained Single-File HTML', 'Large inline <style>+<script> with no external CSS.');

    const cssVars = (html.match(/--[a-z][a-z0-9-]+\s*:/g) || []).length;
    const rootBlocks = (html.match(/:root\s*\{/gi) || []).length;
    check(rootBlocks >= 1 && cssVars >= 8, 18, '🎨', 'Systematic CSS Variable Architecture', `${cssVars} CSS custom properties in ${rootBlocks} :root block(s).`);

    const aiSecs = ['hero', 'features', 'about', 'testimonial', 'pricing', 'faq', 'contact', 'footer', 'cta', 'navbar', 'header', 'services', 'portfolio', 'team', 'blog'];
    const secHits = aiSecs.filter((s) => new RegExp('(id|class)=["\'][^"\']*' + s, 'i').test(html));
    check(secHits.length >= 5, 22, '📏', 'Complete Landing Page Structure', `${secHits.length}/15 canonical sections found: ${secHits.join(', ')}`);

    const gradients = (html.match(/linear-gradient|radial-gradient|conic-gradient/gi) || []).length;
    check(gradients >= 6, 14, '🌈', 'Heavy Gradient Usage', `${gradients} gradient declarations detected.`);

    const aiFonts = ['Inter', 'Poppins', 'Montserrat', 'Raleway', 'Nunito', 'DM Sans', 'Space Grotesk', 'Outfit', 'Plus Jakarta', 'Geist'];
    const fontHits = aiFonts.filter((f) => html.includes(f));
    check(fontHits.length >= 2, 14, '🔤', 'Modern Google Font Stack', `Detected: ${fontHits.join(', ')}.`);

    check(/cdn\.tailwindcss\.com|tailwindcss\.com\/cdn|unpkg\.com\/tailwindcss/i.test(html), 16, '🌊', 'Tailwind CDN via Script Tag', 'Tailwind loaded via script tag.');

    const aiPhrases = ['discover the difference', 'unleash your potential', 'seamlessly integrate', 'cutting-edge', 'transform your', 'innovative approach', 'state-of-the-art', 'game-changing', 'empower your', 'elevate your', 'all-in-one', 'everything you need'];
    const phraseHits = aiPhrases.filter((p) => lc.includes(p));
    check(phraseHits.length >= 3, 18, '📝', 'Template Marketing Copywriting', `${phraseHits.length} common template copywriting phrases found.`);

    const placeholders = (html.match(/lorem ipsum|John Doe|Jane Doe|example@email|test@test\.com/gi) || []).length;
    check(placeholders >= 2, 15, '📋', 'Placeholder Content', `${placeholders} placeholder content strings detected.`);

    const maxScore = 360;
    const ratio = Math.min(1, totalScore / maxScore);
    const score = Math.min(100, Math.round(Math.sqrt(ratio * 2.5) * 100));
    const uniqueTools = Array.from(new Set(toolHints));

    return { score, signals, tools: uniqueTools };
  }
}

export default ScanService;
