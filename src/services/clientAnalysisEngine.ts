export interface ClientAnalysisOutput {
  findings: Array<{
    id: string;
    name: string;
    severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
    category: string;
    description: string;
    evidence: string;
    remediation: string;
  }>;
  aiAnalysis: {
    score: number;
    signals: Array<{ fired: boolean; weight: number; icon: string; label: string; detail: string }>;
    tools: string[];
  };
  techStack: Array<{
    name: string;
    category: string;
    confidence: 'high' | 'medium';
    evidence: string;
  }>;
}

export function runClientSideAnalysis(html: string, url: string): ClientAnalysisOutput {
  const findings: ClientAnalysisOutput['findings'] = [];
  if (url.startsWith('http://')) {
    findings.push({
      id: 'client-http',
      name: 'Insecure HTTP Transport',
      severity: 'high',
      category: 'Transport',
      description: 'Target URL uses unencrypted HTTP.',
      evidence: url,
      remediation: 'Redirect HTTP to HTTPS with valid TLS.',
    });
  }
  if (/<form[^>]+action\s*=\s*["']http:\/\//i.test(html)) {
    findings.push({
      id: 'client-http-form',
      name: 'Form Submitting Over HTTP',
      severity: 'high',
      category: 'Forms',
      description: 'An HTML form submits data to an unencrypted HTTP endpoint.',
      evidence: '<form action="http://...">',
      remediation: 'Use an HTTPS action URL.',
    });
  }
  if (/target\s*=\s*["']_blank["'](?![^>]*rel\s*=\s*["'][^"']*noopener)/i.test(html)) {
    findings.push({
      id: 'client-noopener',
      name: 'External Link Missing rel="noopener"',
      severity: 'low',
      category: 'DOM Security',
      description: 'Links with target="_blank" should include rel="noopener noreferrer".',
      evidence: 'target="_blank" without rel="noopener"',
      remediation: 'Add rel="noopener noreferrer".',
    });
  }

  const techStack: ClientAnalysisOutput['techStack'] = [];
  if (/__NEXT_DATA__|\/_next\//i.test(html)) {
    techStack.push({ name: 'Next.js', category: 'Framework', confidence: 'high', evidence: '/_next/ or __NEXT_DATA__' });
  }
  if (/react/i.test(html)) {
    techStack.push({ name: 'React', category: 'UI Library', confidence: 'medium', evidence: 'React markers in HTML' });
  }
  if (/tailwindcss|tw-/i.test(html)) {
    techStack.push({ name: 'Tailwind CSS', category: 'Styling', confidence: 'medium', evidence: 'Tailwind markers' });
  }
  if (/wp-content/i.test(html)) {
    techStack.push({ name: 'WordPress', category: 'CMS', confidence: 'high', evidence: 'wp-content path' });
  }

  const hasInlineCss = /<style[\s\S]{500,}<\/style>/i.test(html);
  const signals = [
    {
      fired: hasInlineCss,
      weight: 25,
      icon: '📦',
      label: 'Large Inline Style Block',
      detail: hasInlineCss ? 'Substantial inline <style> detected.' : 'External stylesheets or minimal inline styles.',
    },
    {
      fired: /cdn\.tailwindcss\.com/i.test(html),
      weight: 20,
      icon: '🌊',
      label: 'Tailwind CDN Script',
      detail: 'Tailwind loaded via CDN script tag.',
    },
  ];
  const score = signals.filter((s) => s.fired).reduce((acc, s) => acc + s.weight, 0);

  return {
    findings,
    aiAnalysis: { score, signals, tools: [] },
    techStack,
  };
}
