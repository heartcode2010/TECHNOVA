import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type { VulnFinding, ScanSummary } from './scannerModules';

export type ExplainerLanguage = 'english' | 'pidgin' | 'ibibio';

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const LANGUAGE_GUIDES: Record<ExplainerLanguage, string> = {
  english:
    'Write in clear, practical English suitable for both a website/business owner and a developer. Explain what each issue is, the real-world risk (data theft, phishing, account takeover, financial loss), and exact defensive steps to fix it.',
  pidgin:
    'Write in natural, authentic, easy-to-understand Nigerian Pidgin English (the way everyday tech builders and business people in Lagos, Abuja, Uyo, or Port Harcourt speak). Keep technical terms like HTTPS, CSP, Cookie, API Key, and XSS clear, and explain wetin fit happen if bad people (hackers/Yahoo boys) exploit am, plus step-by-step how to lock am down.',
  ibibio:
    'Write in clear, respectful, natural Ibibio language (Akwa Ibom Ibibio). Use accurate Ibibio sentence structure, greetings, and everyday expressions (such as explaining what the problem means for a person or business, the danger/risk "ndiọk-nkpo / mfịna", and how to protect the site "se akpanamde ndikpeme"). Where modern technical terms (HTTPS, CSP, Cookie, API Key, XSS, CORS) have no direct single Ibibio word, keep the standard technical term and explain its meaning clearly in Ibibio so both non-technical owners and developers understand.',
};

export async function explainScanFindings(params: {
  url: string;
  language: ExplainerLanguage;
  findings: VulnFinding[];
  summary?: ScanSummary;
  targetFinding?: VulnFinding;
  question?: string;
}): Promise<{ explanation: string; model: string; language: ExplainerLanguage }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'Gemini API key is not configured on the server. Set the GEMINI_API_KEY environment variable to enable multilingual AI vulnerability explanations.'
    );
  }

  const { url, language, findings, summary, targetFinding, question } = params;

  const systemInstruction = `You are a defensive cybersecurity advisor for the HEARTCODE / TECHNOVA Vulnerability Scanner.
Your job is to explain passive security scan findings, real-world risks, and defensive remediations accurately without inventing findings that were not provided.
Never provide exploit payloads or offensive attack instructions. Focus strictly on risk awareness and defensive fixes.

LANGUAGE REQUIREMENT:
${LANGUAGE_GUIDES[language]}

Format your response cleanly with short headings and bullet points:
1. Summary of Risk (what this means in real life)
2. Why It Matters (impact on users, money, trust, or data)
3. How to Fix It (prioritized defensive steps)`;

  const findingsContext = targetFinding
    ? `Selected Finding:\n${JSON.stringify(targetFinding, null, 2)}`
    : `Overall Scan Summary: ${
        summary
          ? `Score ${summary.score}/100 (Grade ${summary.grade}), ${summary.totalChecksRun} checks run, Counts: ${JSON.stringify(summary.counts)}`
          : 'N/A'
      }\nTop Detected Findings (${findings.length} total):\n${JSON.stringify(findings.slice(0, 12), null, 2)}`;

  const prompt = `Target URL: ${url}
${findingsContext}
${question ? `\nUser Question (${language}): ${question}` : `\nPlease explain these findings and their risks clearly in ${language.toUpperCase()}.`}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const text = response.text?.trim();
  if (!text) {
    throw new Error('The AI explainer returned an empty response. Please try again.');
  }

  return {
    explanation: text,
    model: 'gemini-4-hydrogen',
    language,
  };
}
