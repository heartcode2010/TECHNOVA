export interface ScamIndicator {
  id: string;
  label: string;
  severity: 'high' | 'medium' | 'low';
  evidence: string;
  explanation: string;
}

export interface ScamCheckResult {
  checkedAt: string;
  inputType: 'url' | 'message' | 'payment-request';
  riskBand: 'high-indicators' | 'moderate-indicators' | 'no-known-indicators';
  indicators: ScamIndicator[];
  knownFacts: string[];
  unknowns: string[];
  nextSteps: string[];
  disclaimer: string;
}

const SUSPICIOUS_TLDS = ['.xyz', '.top', '.click', '.tk', '.ml', '.ga', '.cf', '.gq', '.loan', '.work', '.buzz'];
const NIGERIAN_IMPERSONATED_BRANDS = [
  'gtbank',
  'gtb',
  'zenith',
  'accessbank',
  'uba',
  'firstbank',
  'opay',
  'palmpay',
  'moniepoint',
  'kuda',
  'cbn',
  'efcc',
  'nysc',
  'npower',
  'nimc',
  'jamb',
  'waec',
];

export function checkScamInput(rawInput: string): ScamCheckResult {
  const text = rawInput.trim();
  const lower = text.toLowerCase();
  const indicators: ScamIndicator[] = [];
  const knownFacts: string[] = [];

  const urls = text.match(/https?:\/\/[^\s]+/gi) || [];
  const looksLikeUrlOnly = /^https?:\/\/[^\s]+$/i.test(text) || /^[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(text);
  const inputType: ScamCheckResult['inputType'] = looksLikeUrlOnly
    ? 'url'
    : /transfer|account|naira|ngn|₦|pay|fee|invoice|receipt/i.test(text)
    ? 'payment-request'
    : 'message';

  knownFacts.push(`Input length: ${text.length} characters (${inputType}).`);
  if (urls.length > 0) knownFacts.push(`Detected ${urls.length} URL(s) in submission.`);

  if (/\b(otp|bvn|nin|pin|cvv|seed phrase|recovery phrase|12 words|24 words|atm card)\b/i.test(text)) {
    indicators.push({
      id: 'sensitive-credential-request',
      label: 'Requests Sensitive Credentials / OTP / BVN / Seed Phrase',
      severity: 'high',
      evidence: (text.match(/\b(otp|bvn|nin|pin|cvv|seed phrase|recovery phrase|12 words|24 words|atm card)\b/i) || [''])[0],
      explanation: 'Legitimate banks, fintechs, and support teams never ask for your OTP, PIN, BVN, CVV, or wallet recovery phrase.',
    });
  }

  if (/\b(processing fee|activation fee|clearance fee|registration fee|upgrade fee|unlock fee|pay before)\b/i.test(text)) {
    indicators.push({
      id: 'advance-fee-pattern',
      label: 'Advance-Fee / Upfront Payment Pattern',
      severity: 'high',
      evidence: (text.match(/\b(processing fee|activation fee|clearance fee|registration fee|upgrade fee|unlock fee|pay before)\b/i) || [''])[0],
      explanation: 'Requests to pay an upfront fee to claim a grant, job, loan, or prize are a classic Nigerian advance-fee fraud indicator.',
    });
  }

  if (/\b(urgent|within 24 hours|suspended|blocked|deactivated|act now|immediately|last chance)\b/i.test(text)) {
    indicators.push({
      id: 'artificial-urgency',
      label: 'High-Pressure Urgency Framing',
      severity: 'medium',
      evidence: (text.match(/\b(urgent|within 24 hours|suspended|blocked|deactivated|act now|immediately|last chance)\b/i) || [''])[0],
      explanation: 'Scammers manufacture account suspension or countdown panic to stop you from verifying through official channels.',
    });
  }

  if (/credit alert|debit alert|reversal|wrong transfer|mistakenly sent/i.test(text)) {
    indicators.push({
      id: 'fake-alert-reversal',
      label: 'Transfer Alert / Reversal Claim',
      severity: 'medium',
      evidence: (text.match(/credit alert|debit alert|reversal|wrong transfer|mistakenly sent/i) || [''])[0],
      explanation: 'SMS alerts can be spoofed. Confirm settled funds directly inside your official banking app before releasing goods or refunding money.',
    });
  }

  const brandHits = NIGERIAN_IMPERSONATED_BRANDS.filter((b) => lower.includes(b));
  for (const rawUrl of urls.length ? urls : looksLikeUrlOnly ? [text.startsWith('http') ? text : `https://${text}`] : []) {
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.toLowerCase();
      knownFacts.push(`Parsed host: ${host} (${parsed.protocol.replace(':', '')})`);

      if (parsed.protocol === 'http:') {
        indicators.push({
          id: 'unencrypted-link',
          label: 'Unencrypted HTTP Link',
          severity: 'medium',
          evidence: rawUrl.slice(0, 80),
          explanation: 'Link uses plain HTTP instead of HTTPS.',
        });
      }

      if (SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld))) {
        indicators.push({
          id: 'suspicious-tld',
          label: 'High-Abuse Top-Level Domain',
          severity: 'high',
          evidence: host,
          explanation: 'Domain uses a low-cost TLD frequently seen in disposable phishing campaigns.',
        });
      }

      if (/bit\.ly|tinyurl\.com|t\.co|cutt\.ly|rb\.gy/i.test(host)) {
        indicators.push({
          id: 'url-shortener',
          label: 'Obfuscated Shortened URL',
          severity: 'medium',
          evidence: host,
          explanation: 'URL shorteners hide the final destination domain.',
        });
      }

      if (host.includes('xn--')) {
        indicators.push({
          id: 'punycode-domain',
          label: 'Punycode / Lookalike Character Domain',
          severity: 'high',
          evidence: host,
          explanation: 'Punycode domains can mimic legitimate brand names using lookalike characters.',
        });
      }

      if (brandHits.length > 0 && !/(\.gov\.ng|\.edu\.ng|gtbank\.com|zenithbank\.com|accessbankplc\.com|ubagroup\.com|firstbanknigeria\.com|opayweb\.com|kuda\.com|moniepoint\.com)$/.test(host)) {
        indicators.push({
          id: 'brand-domain-mismatch',
          label: 'Brand Mentioned With Unverified External Domain',
          severity: 'high',
          evidence: `${brandHits.join(', ')} → ${host}`,
          explanation: 'The text references a Nigerian financial or public institution alongside a non-official domain.',
        });
      }
    } catch {
      indicators.push({
        id: 'malformed-url',
        label: 'Malformed URL',
        severity: 'low',
        evidence: rawUrl.slice(0, 60),
        explanation: 'Could not parse URL cleanly.',
      });
    }
  }

  const highCount = indicators.filter((i) => i.severity === 'high').length;
  const riskBand: ScamCheckResult['riskBand'] =
    highCount > 0 || indicators.length >= 3
      ? 'high-indicators'
      : indicators.length > 0
      ? 'moderate-indicators'
      : 'no-known-indicators';

  return {
    checkedAt: new Date().toISOString(),
    inputType,
    riskBand,
    indicators,
    knownFacts,
    unknowns: [
      'Heuristic text/URL checks cannot verify sender identity, live bank ledger settlement, or real-time domain reputation.',
      'This check did not execute or log into any external page.',
    ],
    nextSteps: [
      'Never share passwords, OTPs, BVN, PINs, card CVV, or seed phrases.',
      'Verify payment claims inside your official bank/fintech mobile app, never from SMS screenshots.',
      'Contact the institution directly using the phone number on your debit card or official website.',
    ],
    disclaimer:
      'Absence of matched indicators is NOT proof that a message, business, or URL is safe. Always verify independently.',
  };
}
