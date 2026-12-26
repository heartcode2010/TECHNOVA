import { create } from 'zustand';

export type FindingSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface ScanFinding {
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

export interface AIAnalysis {
  score: number;
  signals: Array<{ fired: boolean; weight: number; icon: string; label: string; detail: string }>;
  tools: string[];
}

export interface TechItem {
  name: string;
  category: string;
  confidence: 'high' | 'medium';
  evidence: string;
}

export interface ScanStats {
  size: string;
  lines: number;
  tagsCount: number;
  scriptsCount: number;
  stylesCount: number;
  imagesCount: number;
}

export interface ScanResultPayload {
  id: string;
  url: string;
  htmlSource: string;
  headers: Record<string, string>;
  stats: ScanStats;
  findings?: ScanFinding[];
  summary?: ScanSummary;
}

interface ScanStoreState {
  url: string;
  scanId: string | null;
  htmlSource: string;
  headers: Record<string, string>;
  stats: ScanStats | null;
  summary: ScanSummary | null;
  statusType: 'idle' | 'working' | 'ok' | 'fail';
  statusText: string;
  pasteOpen: boolean;
  toast: { icon: string; message: string } | null;
  findings: ScanFinding[];
  aiAnalysis: AIAnalysis | null;
  techStack: TechItem[];
  activePanel: 'vuln' | 'ai' | 'tech' | 'advisor' | 'source';
  setUrl: (url: string) => void;
  setScanResult: (scan: ScanResultPayload) => void;
  setStatus: (type: 'idle' | 'working' | 'ok' | 'fail', text: string) => void;
  clearScan: () => void;
  setPasteOpen: (open: boolean) => void;
  showToast: (icon: string, message: string) => void;
  setFindings: (findings: ScanFinding[], aiAnalysis?: AIAnalysis | null, summary?: ScanSummary | null) => void;
  setTechStack: (techStack: TechItem[]) => void;
  setActivePanel: (panel: 'vuln' | 'ai' | 'tech' | 'advisor' | 'source') => void;
}

const useScanStore = create<ScanStoreState>((set) => ({
  url: '',
  scanId: null,
  htmlSource: '',
  headers: {},
  stats: null,
  summary: null,
  statusType: 'idle',
  statusText: 'Ready',
  pasteOpen: false,
  toast: null,
  findings: [],
  aiAnalysis: null,
  techStack: [],
  activePanel: 'vuln',

  setUrl: (url) => set({ url }),
  setScanResult: (scan) =>
    set({
      scanId: scan.id,
      url: scan.url,
      htmlSource: scan.htmlSource,
      headers: scan.headers || {},
      stats: scan.stats,
      findings: scan.findings || [],
      summary: scan.summary || null,
    }),
  setStatus: (statusType, statusText) => set({ statusType, statusText }),
  clearScan: () =>
    set({
      scanId: null,
      htmlSource: '',
      headers: {},
      stats: null,
      summary: null,
      findings: [],
      aiAnalysis: null,
      techStack: [],
    }),
  setPasteOpen: (pasteOpen) => set({ pasteOpen }),
  showToast: (icon, message) => {
    set({ toast: { icon, message } });
    setTimeout(() => {
      set((state) => (state.toast?.message === message ? { toast: null } : state));
    }, 3500);
  },
  setFindings: (findings, aiAnalysis, summary) =>
    set((state) => ({
      findings,
      aiAnalysis: aiAnalysis !== undefined ? aiAnalysis : state.aiAnalysis,
      summary: summary !== undefined ? summary : state.summary,
    })),
  setTechStack: (techStack) => set({ techStack }),
  setActivePanel: (activePanel) => set({ activePanel }),
}));

export default useScanStore;
