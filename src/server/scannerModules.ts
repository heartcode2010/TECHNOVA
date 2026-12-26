export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface VulnFinding {
  id: string;
  name: string;
  severity: FindingSeverity;
  category: string;
  cwe?: string;
  owasp?: string;
  description: string;
  evidence: string;
  remediation: string;
}

export interface ScanSummary {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  totalChecksRun: number;
  counts: Record<FindingSeverity, number>;
  categories: Record<string, number>;
}

export interface PassiveTargetContext {
  url: string;
  html: string;
  headers: Record<string, string>;
  robotsTxt?: string | null;
  securityTxtPresent?: boolean | null;
}

const SENSITIVE_PATH_REGEX = /\/(admin|wp-admin|phpmyadmin|backup|db|dump|\.git|\.env|config|internal|staging|secret|private)/i;

export function runAllPassiveVulnerabilityModules(ctx: PassiveTargetContext): {
  findings: VulnFinding[];
  summary: ScanSummary;
} {
  const findings: VulnFinding[] = [];
  const seenIds = new Set<string>();
  const add = (f: VulnFinding) => {
    if (seenIds.has(f.id)) return;
    seenIds.add(f.id);
    findings.push(f);
  };

  const { url, html, headers, robotsTxt, securityTxtPresent } = ctx;
  const lowerHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    lowerHeaders[k.toLowerCase()] = v;
  }
  const hasHeaders = Object.keys(lowerHeaders).length > 0;
  const isHttps = url.startsWith('https://');
  let totalChecksRun = 0;

  // ── 1. SSL / TLS & Transport Security ─────────────────────────────────────
  totalChecksRun += 5;
  if (url.startsWith('http://')) {
    add({
      id: 'ssl-plain-http',
      name: 'Unencrypted HTTP Transport (No TLS)',
      severity: 'high',
      category: 'Transport & SSL/TLS',
      cwe: 'CWE-319',
      owasp: 'A02:2021 Cryptographic Failures',
      description: 'The target page was served over plain HTTP without TLS encryption. Credentials, session cookies, and data can be intercepted or modified on public Wi-Fi or ISP networks.',
      evidence: `Scheme: http:// (${url.slice(0, 60)})`,
      remediation: 'Install a valid TLS certificate (e.g., Let’s Encrypt) and enforce 301 redirects from HTTP to HTTPS.',
    });
  }

  const activeMixedScripts = html.match(/<script[^>]+src\s*=\s*["']http:\/\/[^"']+["'][^>]*>/gi) || [];
  if (isHttps && activeMixedScripts.length > 0) {
    add({
      id: 'ssl-active-mixed-content',
      name: 'Active Mixed Content (HTTP Scripts on HTTPS Page)',
      severity: 'high',
      category: 'Transport & SSL/TLS',
      cwe: 'CWE-319',
      owasp: 'A02:2021 Cryptographic Failures',
      description: `${activeMixedScripts.length} external script(s) load over unencrypted http:// inside an HTTPS page, enabling man-in-the-middle script injection.`,
      evidence: (activeMixedScripts[0] ?? '').slice(0, 140),
      remediation: 'Load all scripts exclusively over HTTPS or bundle them locally.',
    });
  }

  const passiveMixedAssets = html.match(/<(?:img|link|iframe|video|audio)[^>]+(?:src|href)\s*=\s*["']http:\/\/[^"']+["'][^>]*>/gi) || [];
  if (isHttps && passiveMixedAssets.length > 0) {
    add({
      id: 'ssl-passive-mixed-content',
      name: 'Passive Mixed Content Assets (HTTP Media/Stylesheets)',
      severity: 'medium',
      category: 'Transport & SSL/TLS',
      cwe: 'CWE-319',
      owasp: 'A05:2021 Security Misconfiguration',
      description: `${passiveMixedAssets.length} stylesheet, iframe, or media asset(s) reference http:// on an HTTPS page.`,
      evidence: (passiveMixedAssets[0] ?? '').slice(0, 140),
      remediation: 'Upgrade all asset URLs to https:// and add upgrade-insecure-requests to your CSP.',
    });
  }

  const insecureForms = html.match(/<form[^>]+action\s*=\s*["']http:\/\/[^"']+["'][^>]*>/gi) || [];
  if (insecureForms.length > 0) {
    add({
      id: 'ssl-insecure-form-action',
      name: 'Form Submitting Data Over Plain HTTP',
      severity: 'high',
      category: 'Transport & SSL/TLS',
      cwe: 'CWE-319',
      owasp: 'A02:2021 Cryptographic Failures',
      description: 'An HTML form sends user-submitted data to an unencrypted http:// endpoint.',
      evidence: (insecureForms[0] ?? '').slice(0, 140),
      remediation: 'Change form action targets to HTTPS endpoints.',
    });
  }

  const insecureWs = html.match(/wss?:\/\/[^\s"'`]+/gi)?.filter((u) => u.startsWith('ws://')) || [];
  if (insecureWs.length > 0) {
    add({
      id: 'ssl-unencrypted-ws',
      name: 'Unencrypted WebSocket Connection (ws://)',
      severity: 'medium',
      category: 'Transport & SSL/TLS',
      cwe: 'CWE-319',
      owasp: 'A02:2021 Cryptographic Failures',
      description: 'Client code references an unencrypted ws:// WebSocket endpoint instead of wss://.',
      evidence: insecureWs[0].slice(0, 120),
      remediation: 'Migrate WebSocket connections to TLS-encrypted wss://.',
    });
  }

  // ── 2. HTTP Security Headers ──────────────────────────────────────────────
  if (hasHeaders) {
    totalChecksRun += 10;
    const hsts = lowerHeaders['strict-transport-security'];
    if (isHttps && !hsts) {
      add({
        id: 'hdr-missing-hsts',
        name: 'Missing Strict-Transport-Security (HSTS) Header',
        severity: 'medium',
        category: 'Security Headers',
        cwe: 'CWE-523',
        owasp: 'A05:2021 Security Misconfiguration',
        description: 'Without HSTS, visitors typing the domain without https:// are vulnerable to SSL-stripping downgrade attacks on first connection.',
        evidence: 'Header strict-transport-security absent',
        remediation: 'Set Strict-Transport-Security: max-age=31536000; includeSubDomains; preload.',
      });
    } else if (hsts) {
      const maxAgeMatch = hsts.match(/max-age=(\d+)/i);
      const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
      if (maxAge < 15768000) {
        add({
          id: 'hdr-weak-hsts-maxage',
          name: 'Short HSTS max-age (< 6 Months)',
          severity: 'low',
          category: 'Security Headers',
          cwe: 'CWE-523',
          owasp: 'A05:2021 Security Misconfiguration',
          description: 'HSTS max-age is shorter than the recommended 15,768,000 seconds (6 months) or 1 year.',
          evidence: `strict-transport-security: ${hsts}`,
          remediation: 'Increase HSTS max-age to at least 31536000 (1 year).',
        });
      }
      if (!/includesubdomains/i.test(hsts)) {
        add({
          id: 'hdr-hsts-no-subdomains',
          name: 'HSTS Missing includeSubDomains Directive',
          severity: 'info',
          category: 'Security Headers',
          cwe: 'CWE-523',
          description: 'HSTS protects the apex host but does not cover subdomains.',
          evidence: `strict-transport-security: ${hsts}`,
          remediation: 'Append ; includeSubDomains if all subdomains support HTTPS.',
        });
      }
    }

    const csp = lowerHeaders['content-security-policy'];
    if (!csp) {
      add({
        id: 'hdr-missing-csp',
        name: 'Missing Content-Security-Policy (CSP) Header',
        severity: 'medium',
        category: 'Security Headers',
        cwe: 'CWE-693',
        owasp: 'A05:2021 Security Misconfiguration',
        description: 'No Content-Security-Policy header is present to mitigate Cross-Site Scripting (XSS) and unauthorized script execution.',
        evidence: 'Header content-security-policy absent',
        remediation: "Configure a strict Content-Security-Policy (e.g., default-src 'self'; script-src 'self'; object-src 'none').",
      });
    } else {
      if (/'unsafe-inline'/i.test(csp)) {
        add({
          id: 'hdr-csp-unsafe-inline',
          name: "Content-Security-Policy Allows 'unsafe-inline'",
          severity: 'medium',
          category: 'Security Headers',
          cwe: 'CWE-693',
          owasp: 'A03:2021 Injection',
          description: "CSP contains 'unsafe-inline', allowing inline scripts/styles which severely weakens XSS protection.",
          evidence: csp.slice(0, 180),
          remediation: "Replace 'unsafe-inline' with cryptographic nonces or SHA-256 hashes.",
        });
      }
      if (/'unsafe-eval'/i.test(csp)) {
        add({
          id: 'hdr-csp-unsafe-eval',
          name: "Content-Security-Policy Allows 'unsafe-eval'",
          severity: 'medium',
          category: 'Security Headers',
          cwe: 'CWE-95',
          owasp: 'A03:2021 Injection',
          description: "CSP permits 'unsafe-eval', enabling dynamic code execution via eval() or new Function().",
          evidence: csp.slice(0, 180),
          remediation: "Remove 'unsafe-eval' from script-src.",
        });
      }
      if (/(?:default-src|script-src)[^;]*\*/i.test(csp)) {
        add({
          id: 'hdr-csp-wildcard',
          name: 'Overly Permissive Wildcard (*) in CSP',
          severity: 'medium',
          category: 'Security Headers',
          cwe: 'CWE-693',
          description: 'CSP allows loading scripts or resources from any arbitrary origin via wildcard *.',
          evidence: csp.slice(0, 180),
          remediation: 'Restrict CSP sources to explicit trusted domains.',
        });
      }
      if (!/object-src/i.test(csp)) {
        add({
          id: 'hdr-csp-missing-object-src',
          name: "CSP Missing object-src 'none'",
          severity: 'low',
          category: 'Security Headers',
          cwe: 'CWE-693',
          description: 'Without object-src, legacy plugin/object embeds may bypass script restrictions if default-src is absent or broad.',
          evidence: csp.slice(0, 160),
          remediation: "Add object-src 'none'; base-uri 'self' to your CSP.",
        });
      }
    }

    const xfo = lowerHeaders['x-frame-options'];
    const hasFrameAncestors = Boolean(csp && /frame-ancestors/i.test(csp));
    if (!xfo && !hasFrameAncestors) {
      add({
        id: 'hdr-clickjacking',
        name: 'Missing Clickjacking Protection (X-Frame-Options / frame-ancestors)',
        severity: 'medium',
        category: 'Security Headers',
        cwe: 'CWE-1021',
        owasp: 'A04:2021 Insecure Design',
        description: 'The site can be embedded inside hidden iframes on malicious domains to trick users into unintended clicks.',
        evidence: 'Neither x-frame-options nor CSP frame-ancestors is set',
        remediation: "Add X-Frame-Options: SAMEORIGIN and CSP frame-ancestors 'self'.",
      });
    }

    if (!lowerHeaders['x-content-type-options']) {
      add({
        id: 'hdr-missing-nosniff',
        name: 'Missing X-Content-Type-Options: nosniff',
        severity: 'low',
        category: 'Security Headers',
        cwe: 'CWE-16',
        owasp: 'A05:2021 Security Misconfiguration',
        description: 'Browsers may MIME-sniff non-script files as executable JavaScript/HTML.',
        evidence: 'Header x-content-type-options absent',
        remediation: 'Set X-Content-Type-Options: nosniff.',
      });
    }

    const referrer = lowerHeaders['referrer-policy'];
    if (!referrer || /unsafe-url/i.test(referrer)) {
      add({
        id: 'hdr-weak-referrer-policy',
        name: referrer ? 'Insecure Referrer-Policy: unsafe-url' : 'Missing Referrer-Policy Header',
        severity: referrer ? 'medium' : 'low',
        category: 'Privacy & Headers',
        cwe: 'CWE-200',
        description: 'Sensitive URL paths or query tokens may leak in Referer headers when navigating to third-party links.',
        evidence: referrer ? `referrer-policy: ${referrer}` : 'Header referrer-policy absent',
        remediation: 'Set Referrer-Policy: strict-origin-when-cross-origin.',
      });
    }

    if (!lowerHeaders['permissions-policy']) {
      add({
        id: 'hdr-missing-permissions-policy',
        name: 'Missing Permissions-Policy Header',
        severity: 'info',
        category: 'Security Headers',
        cwe: 'CWE-16',
        description: 'Browser features like camera, microphone, geolocation, and payment APIs are not explicitly restricted.',
        evidence: 'Header permissions-policy absent',
        remediation: 'Add Permissions-Policy: camera=(), microphone=(), geolocation=().',
      });
    }

    if (!lowerHeaders['cross-origin-opener-policy']) {
      add({
        id: 'hdr-missing-coop',
        name: 'Missing Cross-Origin-Opener-Policy (COOP)',
        severity: 'info',
        category: 'Security Headers',
        cwe: 'CWE-346',
        description: 'Without COOP, cross-origin popups may share browsing context groups.',
        evidence: 'Header cross-origin-opener-policy absent',
        remediation: 'Set Cross-Origin-Opener-Policy: same-origin where compatible with OAuth popups.',
      });
    }
  }

  // ── 3. CORS & API Exposure ────────────────────────────────────────────────
  totalChecksRun += 5;
  const acao = lowerHeaders['access-control-allow-origin'];
  const acac = lowerHeaders['access-control-allow-credentials'];
  if (acao === '*' && /^true$/i.test(acac || '')) {
    add({
      id: 'cors-wildcard-credentials',
      name: 'Critical CORS Misconfiguration (Wildcard Origin + Credentials)',
      severity: 'critical',
      category: 'CORS & API Security',
      cwe: 'CWE-942',
      owasp: 'A01:2021 Broken Access Control',
      description: 'Server returns Access-Control-Allow-Origin: * alongside Access-Control-Allow-Credentials: true.',
      evidence: `acao=${acao}, acac=${acac}`,
      remediation: 'Allowlist specific trusted origins when credentials are enabled; never combine * with credentials.',
    });
  } else if (acao === '*') {
    add({
      id: 'cors-wildcard-origin',
      name: 'Permissive CORS Policy (Access-Control-Allow-Origin: *)',
      severity: 'low',
      category: 'CORS & API Security',
      cwe: 'CWE-942',
      description: 'Any external website can read responses from this endpoint via XHR/fetch.',
      evidence: `access-control-allow-origin: ${acao}`,
      remediation: 'Restrict CORS origins if responses contain non-public or user-specific data.',
    });
  }

  const localhostRefs = html.match(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(?::\d+)?[^\s"'`]*/gi) || [];
  if (localhostRefs.length > 0) {
    add({
      id: 'api-localhost-leak',
      name: 'Internal / Localhost URLs Referenced in Production HTML',
      severity: 'medium',
      category: 'CORS & API Security',
      cwe: 'CWE-200',
      owasp: 'A05:2021 Security Misconfiguration',
      description: 'Client source contains references to localhost or private IP addresses.',
      evidence: (localhostRefs[0] ?? '').slice(0, 120),
      remediation: 'Remove development/internal endpoints from production client builds.',
    });
  }

  const graphqlOrSwagger = html.match(/\/(?:graphql|graphiql|swagger|api-docs|openapi\.json|v1\/admin)/i);
  if (graphqlOrSwagger) {
    add({
      id: 'api-schema-discovery',
      name: 'API Documentation / GraphQL Endpoint Reference Exposed',
      severity: 'info',
      category: 'CORS & API Security',
      cwe: 'CWE-200',
      description: 'Client code references API schema, GraphQL, or admin API paths.',
      evidence: graphqlOrSwagger[0],
      remediation: 'Ensure GraphQL introspection, Swagger UI, and admin APIs require authentication in production.',
    });
  }

  // ── 4. Cookie & Session Security ──────────────────────────────────────────
  totalChecksRun += 4;
  const setCookie = lowerHeaders['set-cookie'];
  if (setCookie) {
    if (!/httponly/i.test(setCookie)) {
      add({
        id: 'cookie-missing-httponly',
        name: 'Cookie Missing HttpOnly Flag',
        severity: /session|sess|token|auth|jwt|sid/i.test(setCookie) ? 'high' : 'medium',
        category: 'Cookie & Session Security',
        cwe: 'CWE-1004',
        owasp: 'A07:2021 Identification and Authentication Failures',
        description: 'Cookies without HttpOnly can be stolen by JavaScript (document.cookie) if an XSS bug exists.',
        evidence: setCookie.slice(0, 140),
        remediation: 'Set the HttpOnly attribute on all session and authentication cookies.',
      });
    }
    if (isHttps && !/secure/i.test(setCookie)) {
      add({
        id: 'cookie-missing-secure',
        name: 'Cookie Missing Secure Flag on HTTPS Site',
        severity: 'medium',
        category: 'Cookie & Session Security',
        cwe: 'CWE-614',
        owasp: 'A02:2021 Cryptographic Failures',
        description: 'Cookies without the Secure flag may be transmitted over plaintext HTTP on subdomain or downgrade requests.',
        evidence: setCookie.slice(0, 140),
        remediation: 'Add the Secure flag to all cookies.',
      });
    }
    if (!/samesite/i.test(setCookie)) {
      add({
        id: 'cookie-missing-samesite',
        name: 'Cookie Missing SameSite Attribute (CSRF Exposure)',
        severity: 'medium',
        category: 'Cookie & Session Security',
        cwe: 'CWE-1275',
        owasp: 'A01:2021 Broken Access Control',
        description: 'Cookies without SameSite=Lax or Strict increase exposure to Cross-Site Request Forgery (CSRF).',
        evidence: setCookie.slice(0, 140),
        remediation: 'Set SameSite=Lax or SameSite=Strict on session cookies.',
      });
    } else if (/samesite=none/i.test(setCookie) && !/secure/i.test(setCookie)) {
      add({
        id: 'cookie-samesite-none-insecure',
        name: 'SameSite=None Cookie Without Secure Flag',
        severity: 'high',
        category: 'Cookie & Session Security',
        cwe: 'CWE-1275',
        description: 'SameSite=None requires Secure; otherwise modern browsers reject or mis-scope the cookie.',
        evidence: setCookie.slice(0, 140),
        remediation: 'Combine SameSite=None with Secure, or switch to SameSite=Lax.',
      });
    }
  }

  // ── 5. Secret & Credential Leaks (Global + Nigerian Payment Gateways) ─────
  const secretSpecs: Array<{
    id: string;
    name: string;
    severity: FindingSeverity;
    regex: RegExp;
    desc: string;
  }> = [
    { id: 'sec-aws-key', name: 'Exposed AWS Access Key ID', severity: 'critical', regex: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, desc: 'An AWS IAM access key identifier appears in client-facing source.' },
    { id: 'sec-private-key', name: 'Exposed Private Key PEM Block', severity: 'critical', regex: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/, desc: 'A private cryptographic key block was found in public HTML/JS.' },
    { id: 'sec-stripe-live', name: 'Exposed Stripe Live Secret / Restricted Key', severity: 'critical', regex: /\b(?:sk_live|rk_live)_[0-9a-zA-Z]{16,}\b/, desc: 'A Stripe live secret key is embedded in client source code.' },
    { id: 'sec-paystack-secret', name: 'Exposed Paystack Secret Key Pattern', severity: 'critical', regex: /\bsk_(?:live|test)_[0-9a-f]{32,}\b/i, desc: 'A Paystack secret key pattern is visible in client HTML/JS. Secret keys must stay server-side.' },
    { id: 'sec-flutterwave-secret', name: 'Exposed Flutterwave Secret Key Pattern', severity: 'critical', regex: /\bFLWSECK(?:_TEST)?-[0-9a-fA-F]{16,}-X\b/, desc: 'A Flutterwave secret key pattern appears in client code.' },
    { id: 'sec-github-pat', name: 'Exposed GitHub Personal Access Token', severity: 'critical', regex: /\b(?:ghp_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{40,})\b/, desc: 'A GitHub PAT is exposed in browser-delivered code.' },
    { id: 'sec-slack-token', name: 'Exposed Slack Token', severity: 'high', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/, desc: 'A Slack API token pattern appears in client source.' },
    { id: 'sec-openai-key', name: 'Exposed OpenAI API Key Pattern', severity: 'critical', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/, desc: 'An OpenAI API secret key pattern appears in client source.' },
    { id: 'sec-google-api', name: 'Exposed Google / Firebase API Key Pattern', severity: 'medium', regex: /\bAIza[0-9A-Za-z_-]{35}\b/, desc: 'A Google/Firebase key was found. Ensure strict HTTP referrer and API quota restrictions are enforced.' },
    { id: 'sec-db-uri', name: 'Exposed Database Connection URI with Credentials', severity: 'critical', regex: /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis):\/\/[^:\s"']+:[^@\s"']+@[^\s"']+/, desc: 'A database connection string containing username/password credentials is present in client code.' },
    { id: 'sec-jwt-hardcoded', name: 'Hardcoded Bearer JWT Token in Client Source', severity: 'high', regex: /Bearer\s+eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, desc: 'A hardcoded Authorization Bearer JWT token was detected in client source.' },
  ];

  totalChecksRun += secretSpecs.length;
  for (const spec of secretSpecs) {
    const m = html.match(spec.regex);
    if (m) {
      add({
        id: spec.id,
        name: spec.name,
        severity: spec.severity,
        category: 'Secrets & Credential Leaks',
        cwe: 'CWE-798',
        owasp: 'A07:2021 Identification and Authentication Failures',
        description: spec.desc,
        evidence: `${m[0].slice(0, 12)}...[redacted]`,
        remediation: 'Revoke/rotate the exposed credential immediately and move all secret-bearing API calls to a backend server.',
      });
    }
  }

  // ── 6. DOM XSS Sinks & Behavioral Risks ───────────────────────────────────
  totalChecksRun += 8;

  const evalMatch = html.match(/\beval\s*\([^)]{1,60}/);
  if (evalMatch) {
    add({
      id: 'dom-eval-sink',
      name: 'Dangerous JavaScript Sink: eval()',
      severity: 'medium',
      category: 'DOM & Client-Side Security',
      cwe: 'CWE-95',
      owasp: 'A03:2021 Injection',
      description: 'Client scripts invoke eval(), which can execute injected attacker strings and violate strict CSP.',
      evidence: evalMatch[0].slice(0, 100),
      remediation: 'Replace eval() with JSON.parse() or safe structured logic.',
    });
  }

  const docWriteMatch = html.match(/document\.write(?:ln)?\s*\([^)]{0,60}/);
  if (docWriteMatch) {
    add({
      id: 'dom-document-write',
      name: 'Unsafe DOM Injection Sink: document.write()',
      severity: 'medium',
      category: 'DOM & Client-Side Security',
      cwe: 'CWE-79',
      owasp: 'A03:2021 Injection',
      description: 'document.write() directly injects raw markup into the DOM and is a classic DOM-based XSS sink.',
      evidence: docWriteMatch[0].slice(0, 100),
      remediation: 'Use document.createElement() and textContent instead of document.write().',
    });
  }

  const innerHtmlMatch = html.match(/\.(?:innerHTML|outerHTML)\s*=\s*[^;]{1,60}/);
  if (innerHtmlMatch) {
    add({
      id: 'dom-innerhtml-sink',
      name: 'Potential DOM XSS Sink: innerHTML / outerHTML Assignment',
      severity: 'low',
      category: 'DOM & Client-Side Security',
      cwe: 'CWE-79',
      owasp: 'A03:2021 Injection',
      description: 'Direct assignment to innerHTML/outerHTML can cause Cross-Site Scripting if fed unsanitized input.',
      evidence: innerHtmlMatch[0].slice(0, 100),
      remediation: 'Prefer textContent or sanitize HTML with DOMPurify before rendering.',
    });
  }

  const postMsgWildcard = html.match(/\.postMessage\s*\([^,]+,\s*['"]\*['"]\s*\)/);
  if (postMsgWildcard) {
    add({
      id: 'dom-postmessage-wildcard',
      name: "Cross-Origin postMessage Using Wildcard Target ('*')",
      severity: 'medium',
      category: 'DOM & Client-Side Security',
      cwe: 'CWE-345',
      owasp: 'A01:2021 Broken Access Control',
      description: "window.postMessage(..., '*') broadcasts messages to any embedded origin without verifying the receiver.",
      evidence: postMsgWildcard[0].slice(0, 100),
      remediation: 'Specify the exact expected targetOrigin instead of "*".',
    });
  }

  const tabnabbingMatches = html.match(/<a[^>]+target\s*=\s*["']_blank["'](?![^>]*rel\s*=\s*["'][^"']*noopener)[^>]*>/gi) || [];
  if (tabnabbingMatches.length > 0) {
    add({
      id: 'dom-reverse-tabnabbing',
      name: 'External Link Missing rel="noopener" (Reverse Tabnabbing)',
      severity: 'low',
      category: 'DOM & Client-Side Security',
      cwe: 'CWE-1022',
      description: `${tabnabbingMatches.length} link(s) use target="_blank" without rel="noopener", exposing window.opener on older browsers.`,
      evidence: (tabnabbingMatches[0] ?? '').slice(0, 120),
      remediation: 'Add rel="noopener noreferrer" to all target="_blank" links.',
    });
  }

  const inlineHandlers = html.match(/\bon(?:click|load|error|mouseover|submit|focus)\s*=\s*["'][^"']*["']/gi) || [];
  if (inlineHandlers.length > 0) {
    add({
      id: 'dom-inline-events',
      name: 'Inline HTML Event Handlers Detected',
      severity: 'info',
      category: 'DOM & Client-Side Security',
      cwe: 'CWE-693',
      description: `${inlineHandlers.length} inline event attribute(s) block strict Content-Security-Policy enforcement without 'unsafe-inline'.`,
      evidence: (inlineHandlers[0] ?? '').slice(0, 100),
      remediation: 'Move event bindings to external scripts via addEventListener().',
    });
  }

  // ── 7. Supply Chain & Third-Party Scripts ─────────────────────────────────
  totalChecksRun += 4;
  const externalScripts = html.match(/<script[^>]+src\s*=\s*["']https?:\/\/[^"']+["'][^>]*>/gi) || [];
  const missingSri = externalScripts.filter((tag) => !/integrity\s*=\s*["']sha(?:256|384|512)-/i.test(tag));
  if (missingSri.length > 0) {
    add({
      id: 'supply-missing-sri',
      name: `External CDN Scripts Missing Subresource Integrity (${missingSri.length})`,
      severity: 'medium',
      category: 'Supply Chain & Dependencies',
      cwe: 'CWE-353',
      owasp: 'A08:2021 Software and Data Integrity Failures',
      description: 'Third-party scripts loaded without SRI integrity hashes could execute tampered code if the CDN is compromised.',
      evidence: missingSri[0].slice(0, 140),
      remediation: 'Add integrity="sha384-..." and crossorigin="anonymous" attributes or self-host static assets.',
    });
  }

  const unpinnedCdn = externalScripts.filter((tag) => /@(?:latest|main|master)\b/i.test(tag));
  if (unpinnedCdn.length > 0) {
    add({
      id: 'supply-unpinned-cdn',
      name: 'Unpinned External Script Version (@latest)',
      severity: 'medium',
      category: 'Supply Chain & Dependencies',
      cwe: 'CWE-829',
      owasp: 'A08:2021 Software and Data Integrity Failures',
      description: 'Scripts loaded with @latest automatically pull upstream changes without verification.',
      evidence: unpinnedCdn[0].slice(0, 140),
      remediation: 'Pin exact semantic versions and pair with Subresource Integrity (SRI).',
    });
  }

  const legacyLibMatch =
    html.match(/jquery[-/](1\.[0-9.]+|2\.[0-9.]+)(?:\.min)?\.js/i) ||
    html.match(/angular(?:\.min)?\.js.*1\.[0-8]/i) ||
    html.match(/bootstrap[-/](3\.[0-9.]+)/i);
  if (legacyLibMatch) {
    add({
      id: 'supply-outdated-library',
      name: 'Potentially Outdated Frontend Library Detected',
      severity: 'medium',
      category: 'Supply Chain & Dependencies',
      cwe: 'CWE-1104',
      owasp: 'A06:2021 Vulnerable and Outdated Components',
      description: 'Detected reference to an end-of-life library version (e.g., jQuery 1.x/2.x, AngularJS 1.x, or Bootstrap 3.x) known for unpatched XSS issues.',
      evidence: legacyLibMatch[0].slice(0, 120),
      remediation: 'Upgrade to a currently maintained library release.',
    });
  }

  const unsandboxedIframes = (html.match(/<iframe[^>]+src\s*=\s*["']https?:\/\/[^"']+["'][^>]*>/gi) || []).filter(
    (tag) => !/\bsandbox\b/i.test(tag)
  );
  if (unsandboxedIframes.length > 0) {
    add({
      id: 'supply-unsandboxed-iframe',
      name: `Third-Party Iframe Missing Sandbox Attribute (${unsandboxedIframes.length})`,
      severity: 'low',
      category: 'Supply Chain & Dependencies',
      cwe: 'CWE-1021',
      description: 'External iframes without sandbox restrictions have broader browser capabilities.',
      evidence: unsandboxedIframes[0].slice(0, 140),
      remediation: 'Apply the sandbox attribute with minimal permissions.',
    });
  }

  // ── 8. Authentication, Forms & Privacy ────────────────────────────────────
  totalChecksRun += 5;
  const passwordInputs = html.match(/<input[^>]+type\s*=\s*["']password["'][^>]*>/gi) || [];
  if (passwordInputs.length > 0 && !isHttps) {
    add({
      id: 'auth-password-over-http',
      name: 'Password Input Field Served Over Unencrypted HTTP',
      severity: 'critical',
      category: 'Authentication & Forms',
      cwe: 'CWE-319',
      owasp: 'A02:2021 Cryptographic Failures',
      description: 'A login/password form is rendered on an unencrypted HTTP page, exposing user passwords in cleartext.',
      evidence: (passwordInputs[0] ?? '').slice(0, 120),
      remediation: 'Serve all authentication pages strictly over HTTPS with HSTS.',
    });
  }

  const forms = html.match(/<form[\s\S]*?<\/form>/gi) || [];
  const postFormsWithoutCsrf = forms.filter(
    (form) => /method\s*=\s*["']post["']/i.test(form) && !/csrf|_token|authenticity_token|xsrf/i.test(form)
  );
  if (postFormsWithoutCsrf.length > 0) {
    add({
      id: 'auth-form-no-csrf-field',
      name: 'POST Form Without Visible Anti-CSRF Hidden Token',
      severity: 'low',
      category: 'Authentication & Forms',
      cwe: 'CWE-352',
      owasp: 'A01:2021 Broken Access Control',
      description: 'A POST form has no obvious CSRF hidden token field. (Note: SPA frameworks may pass CSRF tokens via custom headers.)',
      evidence: (postFormsWithoutCsrf[0] ?? '').slice(0, 140),
      remediation: 'Protect state-changing POST routes with SameSite cookies and unpredictable anti-CSRF tokens.',
    });
  }

  const sensitiveInputs = html.match(/<input[^>]+(?:name|id|placeholder)\s*=\s*["'][^"']*(?:bvn|nin|otp|pin|cvv|card)[^"']*["'][^>]*>/gi) || [];
  const hasThirdPartyTrackers = /googletagmanager\.com|connect\.facebook\.net|static\.hotjar\.com|analytics\.tiktok\.com/i.test(html);
  if (sensitiveInputs.length > 0 && hasThirdPartyTrackers) {
    add({
      id: 'privacy-tracker-on-sensitive-form',
      name: 'Third-Party Analytics Scripts Present Alongside Sensitive Financial/ID Inputs',
      severity: 'medium',
      category: 'Privacy & Data Protection',
      cwe: 'CWE-359',
      description: 'Third-party tracking scripts run on a page containing BVN/NIN/OTP/PIN/card inputs, creating potential data-leakage risk.',
      evidence: (sensitiveInputs[0] ?? '').slice(0, 120),
      remediation: 'Isolate sensitive verification/payment pages from third-party marketing pixels and enforce strict CSP.',
    });
  }

  // ── 9. Information Disclosure & Reconnaissance ────────────────────────────
  totalChecksRun += 7;
  if (lowerHeaders['server'] || lowerHeaders['x-powered-by'] || lowerHeaders['x-aspnet-version']) {
    add({
      id: 'info-server-banner',
      name: 'Server / Framework Technology Banner Disclosure',
      severity: 'info',
      category: 'Information Disclosure',
      cwe: 'CWE-200',
      owasp: 'A05:2021 Security Misconfiguration',
      description: 'HTTP response headers reveal backend server software or framework versions, aiding attacker fingerprinting.',
      evidence: `server=${lowerHeaders['server'] || 'none'}, x-powered-by=${lowerHeaders['x-powered-by'] || 'none'}, x-aspnet-version=${lowerHeaders['x-aspnet-version'] || 'none'}`,
      remediation: 'Disable X-Powered-By and minimize Server response headers.',
    });
  }

  const sourceMapRef = html.match(/\/\/[#@]\s*sourceMappingURL\s*=\s*([^\s'"]+)/i);
  if (sourceMapRef) {
    add({
      id: 'info-sourcemap-exposed',
      name: 'JavaScript Source Map Reference Exposed',
      severity: 'low',
      category: 'Information Disclosure',
      cwe: 'CWE-540',
      description: 'Public sourceMappingURL references allow anyone to reconstruct original unminified frontend source code and comments.',
      evidence: sourceMapRef[0].slice(0, 120),
      remediation: 'Disable public .map generation or restrict access to internal debugging networks.',
    });
  }

  const stackTraceMatch = html.match(/(?:Fatal error:|Uncaught Error:|SQLSTATE\[|PDOException|Traceback \(most recent call last\)|System\.NullReferenceException|at Object\.<anonymous>)/i);
  if (stackTraceMatch) {
    add({
      id: 'info-stack-trace',
      name: 'Verbose Application Stack Trace / Database Error Exposed',
      severity: 'high',
      category: 'Information Disclosure',
      cwe: 'CWE-209',
      owasp: 'A05:2021 Security Misconfiguration',
      description: 'The HTTP HTML output contains raw runtime or SQL stack trace details revealing internal file paths or database technology.',
      evidence: stackTraceMatch[0],
      remediation: 'Disable debug/stack trace output in production and log errors server-side only.',
    });
  }

  if (/<title>\s*Index of \//i.test(html)) {
    add({
      id: 'info-directory-listing',
      name: 'Open Web Directory Listing Enabled ("Index of /")',
      severity: 'high',
      category: 'Information Disclosure',
      cwe: 'CWE-548',
      owasp: 'A05:2021 Security Misconfiguration',
      description: 'Directory indexing is enabled, allowing visitors to browse raw files and folders on the web server.',
      evidence: '<title>Index of /</title>',
      remediation: 'Disable AutoIndex / directory listing in Nginx, Apache, or Express static middleware.',
    });
  }

  const commentLeaks = html.match(/<!--[\s\S]*?(?:TODO|FIXME|password|secret|apikey|api_key|internal|staging)[\s\S]*?-->/i);
  if (commentLeaks) {
    add({
      id: 'info-sensitive-html-comment',
      name: 'Sensitive Keywords Inside HTML Developer Comments',
      severity: 'low',
      category: 'Information Disclosure',
      cwe: 'CWE-615',
      description: 'HTML comments contain internal notes or keywords like TODO/password/secret/staging.',
      evidence: commentLeaks[0].slice(0, 120),
      remediation: 'Strip developer comments during production builds.',
    });
  }

  if (robotsTxt && SENSITIVE_PATH_REGEX.test(robotsTxt)) {
    const line = robotsTxt.split('\n').find((l) => SENSITIVE_PATH_REGEX.test(l)) || '';
    add({
      id: 'info-robots-sensitive-paths',
      name: 'Sensitive Admin / Config Paths Disclosed in robots.txt',
      severity: 'info',
      category: 'Information Disclosure',
      cwe: 'CWE-200',
      description: 'robots.txt lists sensitive paths (e.g., /admin, /backup, /.env, /.git) which acts as a public roadmap for automated scanners.',
      evidence: line.trim().slice(0, 120),
      remediation: 'Do not rely on robots.txt for access control; protect sensitive routes with strong server-side authentication.',
    });
  }

  if (securityTxtPresent === false) {
    add({
      id: 'info-missing-security-txt',
      name: 'Missing /.well-known/security.txt Contact Policy',
      severity: 'info',
      category: 'Governance & Best Practice',
      cwe: 'CWE-1059',
      description: 'No RFC 9116 security.txt was found for ethical security researchers to report vulnerabilities responsibly.',
      evidence: 'GET /.well-known/security.txt returned non-200 or absent',
      remediation: 'Publish /.well-known/security.txt with a security contact email and policy.',
    });
  }

  // Sort findings by severity
  const order: Record<FindingSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts: Record<FindingSeverity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  const categories: Record<string, number> = {};
  for (const f of findings) {
    counts[f.severity]++;
    categories[f.category] = (categories[f.category] || 0) + 1;
  }

  // Weighted security posture score (start at 100, deduct by severity)
  const penalty =
    counts.critical * 24 +
    counts.high * 14 +
    counts.medium * 7 +
    counts.low * 3 +
    counts.info * 1;
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const grade: ScanSummary['grade'] =
    score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 35 ? 'D' : 'F';

  return {
    findings,
    summary: {
      score,
      grade,
      totalChecksRun,
      counts,
      categories,
    },
  };
}
