import { ThinkingLevel } from '@google/genai';
import { getGeminiClient } from './geminiClient';

export interface ScanContext {
  url: string;
  findingsCount: number;
  findings: Array<{ name: string; severity?: string; evidence?: string }>;
}

export class AcademyService {
  static hasConfiguredLLM(): boolean {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
  }

  static async getTutorResponse(
    message: string,
    mode: 'beginner' | 'intermediate' | 'advanced',
    scanContext?: ScanContext | null
  ): Promise<{ reply: string; source: 'gemini' }> {
    const ai = getGeminiClient();
    if (!ai) {
      throw new Error(
        'Gemini API key is not configured on the server. Set GEMINI_API_KEY in Settings > Secrets to use the AI Cyber Tutor.'
      );
    }

    let contextString = '';
    if (scanContext) {
      contextString = `The user has scanned "${scanContext.url}" finding ${scanContext.findingsCount} issues. Key findings: ${scanContext.findings
        .slice(0, 3)
        .map((f) => `${f.name} (Severity: ${f.severity || 'Medium'})`)
        .join(', ')}.`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `User proficiency level: ${mode.toUpperCase()}.\n${contextString}\nUser question: "${message}"`,
      config: {
        systemInstruction:
          'You are an expert defensive AI Cyber Security Tutor for the HEARTCODE Cyber Academy. Teach cybersecurity, web security, privacy protection, and defensive remediation clearly in Markdown. Never generate offensive exploit payloads.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      throw new Error('AI Cyber Tutor returned an empty response.');
    }

    return { reply, source: 'gemini' };
  }
}

export default AcademyService;
