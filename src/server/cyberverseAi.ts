import { ThinkingLevel, Type } from '@google/genai';
import { getGeminiClient } from './geminiClient';

export interface CyberverseAiReport {
  executiveSummary: string;
  riskRating: 'Low' | 'Moderate' | 'High' | 'Critical';
  correlations: string[];
  prioritizedRisks: Array<{
    title: string;
    severity: string;
    evidence: string;
    remediation: string;
  }>;
  limitations: string[];
}

export async function analyzeInvestigationWithAi(params: {
  targetInput: string;
  entities: Array<{ event_type: string; value: string; severity: string; confidence: string; source_module: string }>;
  moduleLogs: Array<{ module_name: string; status: string; detail: string }>;
  pentestFindings?: Array<{ title: string; severity: string; status: string; evidence: string }>;
}): Promise<CyberverseAiReport> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Set the GEMINI_API_KEY environment variable to enable the AI Security Analyst.'
    );
  }

  const systemInstruction = `You are the TECHNOVA CyberVerse AI Security Analyst.
You analyze ONLY the real OSINT entities, module execution logs, and non-destructive security checks provided in the prompt.
STRICT GROUNDING RULES:
1. NEVER fabricate vulnerabilities, open ports, breaches, or threat detections that are not in the input evidence.
2. Clearly distinguish verified direct observations (TLS, DNS, HTTP headers) from external threat feeds and skipped modules.
3. Explicitly list limitations in the "limitations" array whenever modules were skipped (e.g., missing API keys) or could not reach the host.
4. Provide purely defensive remediation steps; never generate offensive exploit payloads or attack instructions.`;

  const prompt = `Target Investigated: ${params.targetInput}

Module Execution Logs:
${JSON.stringify(params.moduleLogs, null, 2)}

Collected Entities (${params.entities.length} total, showing up to 50):
${JSON.stringify(params.entities.slice(0, 50), null, 2)}

${
  params.pentestFindings && params.pentestFindings.length > 0
    ? `Authorized Non-Destructive Assessment Findings:\n${JSON.stringify(params.pentestFindings.slice(0, 25), null, 2)}`
    : 'No separate active pentest run attached.'
}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          executiveSummary: { type: Type.STRING },
          riskRating: { type: Type.STRING, enum: ['Low', 'Moderate', 'High', 'Critical'] },
          correlations: { type: Type.ARRAY, items: { type: Type.STRING } },
          prioritizedRisks: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                severity: { type: Type.STRING },
                evidence: { type: Type.STRING },
                remediation: { type: Type.STRING },
              },
              required: ['title', 'severity', 'evidence', 'remediation'],
            },
          },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['executiveSummary', 'riskRating', 'correlations', 'prioritizedRisks', 'limitations'],
      },
    },
  });

  const raw = (response.text || '{}').trim();
  return JSON.parse(raw) as CyberverseAiReport;
}
