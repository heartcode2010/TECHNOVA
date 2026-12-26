import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  Sparkles,
  Layers,
  Code2,
  FileCode2,
  AlertTriangle,
  Languages,
  Download,
  Send,
  Search,
} from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import Scanner from '../components/Scanner';
import useScanStore, { type FindingSeverity, type ScanFinding } from '../store/scanStore';
import api from '../services/api';

type ExplainerLanguage = 'english' | 'pidgin' | 'ibibio';

const LANGUAGE_LABELS: Record<ExplainerLanguage, { label: string; subtitle: string }> = {
  english: { label: 'English', subtitle: 'Clear executive & developer explanation' },
  pidgin: { label: 'Nigerian Pidgin', subtitle: 'Simple Naija breakdown of risk & fix' },
  ibibio: { label: 'Ibibio', subtitle: 'Akwa Ibom Ibibio explanation of risk & safety' },
};

export const ScannerPage: React.FC = () => {
  const {
    scanId,
    url,
    htmlSource,
    stats,
    summary,
    statusType,
    statusText,
    toast,
    findings,
    aiAnalysis,
    techStack,
    activePanel,
    setActivePanel,
    setFindings,
    setTechStack,
    setScanResult,
    setStatus,
    showToast,
  } = useScanStore();

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedHtml, setPastedHtml] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  // Filters
  const [severityFilter, setSeverityFilter] = useState<'all' | FindingSeverity>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Multilingual AI Explainer State
  const [language, setLanguage] = useState<ExplainerLanguage>('english');
  const [aiQuestion, setAiQuestion] = useState('');
  const [explaining, setExplaining] = useState(false);
  const [explanationText, setExplanationText] = useState<string | null>(null);
  const [explanationError, setExplanationError] = useState<string | null>(null);
  const [explainedFinding, setExplainedFinding] = useState<ScanFinding | null>(null);

  const handleTriggerScan = async (type: 'vuln' | 'ai' | 'tech') => {
    if (!scanId) return;
    setActivePanel(type);
    setAnalyzing(true);
    setStatus('working', `Running ${type.toUpperCase()} analysis…`);
    try {
      const res = await api.post(`/scans/${scanId}/analyze`, { type });
      if (type === 'vuln' && res.data?.findings) {
        setFindings(res.data.findings, undefined, res.data.summary || null);
      } else if (type === 'ai' && res.data?.aiAnalysis) {
        setFindings(findings, res.data.aiAnalysis);
      } else if (type === 'tech' && res.data?.techStack) {
        setTechStack(res.data.techStack);
      }
      setStatus('ok', `${type.toUpperCase()} analysis complete`);
      showToast('✓', `${type.toUpperCase()} scan complete`);
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } }; message?: string };
      setStatus('fail', 'Analysis failed');
      showToast('⚠️', errObj.response?.data?.message || errObj.message || 'Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePasteInspect = async () => {
    if (!pastedHtml.trim()) return;
    try {
      const res = await api.post('/scans/paste', { html: pastedHtml, url: 'pasted://source.html' });
      if (res.data?.success && res.data.scan) {
        setScanResult(res.data.scan);
        setStatus('ok', 'Pasted source loaded');
        setPasteOpen(false);
        setPastedHtml('');
        setExplanationText(null);
        setExplanationError(null);
        showToast('✓', 'Pasted HTML scanned — review vulnerabilities or ask AI');
      }
    } catch {
      showToast('⚠️', 'Failed to load pasted HTML');
    }
  };

  const requestAIExplanation = async (opts?: {
    targetLanguage?: ExplainerLanguage;
    finding?: ScanFinding | null;
    question?: string;
  }) => {
    if (!scanId) return;
    const chosenLang = opts?.targetLanguage ?? language;
    const targetFinding = opts?.finding ?? null;
    setActivePanel('advisor');
    setExplaining(true);
    setExplanationError(null);
    setExplainedFinding(targetFinding);

    try {
      const res = await api.post(`/scans/${scanId}/explain`, {
        language: chosenLang,
        findingId: targetFinding?.id,
        question: opts?.question,
      });
      if (res.data?.success && res.data.explanation) {
        setExplanationText(res.data.explanation);
      } else {
        throw new Error(res.data?.message || 'No explanation returned.');
      }
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { message?: string } }; message?: string };
      setExplanationError(
        errObj.response?.data?.message ||
          errObj.message ||
          'Failed to generate AI vulnerability explanation.'
      );
    } finally {
      setExplaining(false);
    }
  };

  const handleExportReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      targetUrl: url,
      stats,
      summary,
      findings,
      techStack,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = `heartcode-scan-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(dlUrl);
  };

  const categories = useMemo(() => {
    return Array.from(new Set(findings.map((f) => f.category)));
  }, [findings]);

  const filteredFindings = useMemo(() => {
    return findings.filter((f) => {
      if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
      if (categoryFilter !== 'all' && f.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${f.name} ${f.description} ${f.category} ${f.cwe || ''} ${f.owasp || ''} ${f.evidence}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [findings, severityFilter, categoryFilter, searchQuery]);

  const severityBadge = (sev: string) => {
    const map: Record<string, string> = {
      critical: 'bg-red-500/20 text-red-300 border-red-500/50',
      high: 'bg-orange-500/20 text-orange-300 border-orange-500/50',
      medium: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
      low: 'bg-sky-500/20 text-sky-300 border-sky-500/50',
      info: 'bg-zinc-500/20 text-zinc-300 border-zinc-500/50',
    };
    return map[sev] || map.info;
  };

  const gradeColor = (grade?: string) => {
    if (grade === 'A+' || grade === 'A') return 'text-[#00ffcc] border-[#00c896]/50 bg-[#00c896]/10';
    if (grade === 'B') return 'text-sky-300 border-sky-500/40 bg-sky-500/10';
    if (grade === 'C') return 'text-amber-300 border-amber-500/40 bg-amber-500/10';
    return 'text-[#ff5c72] border-[#e02840]/50 bg-[#e02840]/15';
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a0b] text-[#e8e2e2]">
      <Header variant="protected" />

      {/* CyberVerse / Vulnerability Scanner Header Bar */}
      <div className="border-b border-[#25181c] bg-[#0d0d10] px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold tracking-[0.18em] text-[#e02840]">HEARTCODE // CYBERVERSE SCANNER</span>
            <span className="rounded border border-[#2a2a32] bg-[#141418] px-2 py-0.5 font-mono text-[0.68rem] text-[#9b9595]">
              45+ Passive Security Checks · Authorised Testing Only
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className={`font-mono text-[0.72rem] ${
                statusType === 'ok'
                  ? 'text-[#00ffcc]'
                  : statusType === 'fail'
                  ? 'text-[#ff3d55]'
                  : statusType === 'working'
                  ? 'text-amber-300'
                  : 'text-[#8d8888]'
              }`}
            >
              ● {statusText}
            </span>
            {scanId && (
              <button
                type="button"
                onClick={handleExportReport}
                className="rounded border border-[#3a3535] bg-[#1c1c1f] px-2.5 py-1 font-mono text-[0.7rem] text-[#d4cfcf] hover:border-[#00c896]"
              >
                <Download size={12} className="inline mr-1" />
                Export JSON
              </button>
            )}
            <button
              type="button"
              onClick={() => setPasteOpen((v) => !v)}
              className="rounded border border-[#3a3535] bg-[#1c1c1f] px-2.5 py-1 font-mono text-[0.7rem] text-[#d4cfcf] hover:border-[#e02840]"
            >
              <FileCode2 size={12} className="inline mr-1" />
              Paste HTML
            </button>
          </div>
        </div>
      </div>

      {pasteOpen && (
        <div className="border-b border-[#5a1e28] bg-[#121216] px-4 py-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl flex flex-col gap-2">
            <textarea
              value={pastedHtml}
              onChange={(e) => setPastedHtml(e.target.value)}
              rows={5}
              placeholder="Paste raw HTML source to inspect locally without network fetch..."
              className="w-full rounded-lg border border-[#3a3535] bg-[#0a0a0b] p-3 font-mono text-xs text-[#e8e2e2] outline-none focus:border-[#e02840]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                className="rounded-lg border border-[#3a3535] px-3 py-1.5 text-xs text-[#a39e9e]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePasteInspect}
                className="rounded-lg bg-[#e02840] px-4 py-1.5 text-xs font-semibold text-white"
              >
                Load Pasted Source
              </button>
            </div>
          </div>
        </div>
      )}

      <Scanner onTriggerScan={handleTriggerScan} />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-5">
        {/* Security Posture Summary + Stats */}
        {summary && stats && (
          <div className="grid gap-3 lg:grid-cols-12">
            <div className={`lg:col-span-4 rounded-xl border p-4 flex items-center justify-between ${gradeColor(summary.grade)}`}>
              <div>
                <div className="text-[0.68rem] uppercase tracking-wider opacity-80">Security Posture Score</div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-extrabold">{summary.score}</span>
                  <span className="text-xs opacity-75">/ 100 · {summary.totalChecksRun} passive checks</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[0.65rem] uppercase tracking-wider opacity-80">Grade</div>
                <div className="font-display text-3xl font-extrabold">{summary.grade}</div>
              </div>
            </div>

            <div className="lg:col-span-8 grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {[
                { label: 'Critical', val: summary.counts.critical, cls: 'text-red-300 border-red-500/30' },
                { label: 'High', val: summary.counts.high, cls: 'text-orange-300 border-orange-500/30' },
                { label: 'Medium', val: summary.counts.medium, cls: 'text-amber-300 border-amber-500/30' },
                { label: 'Low', val: summary.counts.low, cls: 'text-sky-300 border-sky-500/30' },
                { label: 'Info', val: summary.counts.info, cls: 'text-zinc-300 border-zinc-600/40' },
                { label: 'Size', val: stats.size, cls: 'text-[#e8e2e2] border-[#25252c]' },
              ].map((box) => (
                <div key={box.label} className={`rounded-xl border bg-[#121216] p-3 flex flex-col justify-center ${box.cls}`}>
                  <div className="text-[0.65rem] uppercase tracking-wider text-[#8d8888]">{box.label}</div>
                  <div className="mt-0.5 font-mono text-base font-bold">{box.val}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Analysis Panel Tabs + Quick Multilingual AI Button */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#25252c] pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'vuln' as const, label: `Vulnerabilities (${findings.length})`, icon: ShieldCheck },
              { id: 'advisor' as const, label: 'AI Risk Explainer (EN / Pidgin / Ibibio)', icon: Languages },
              { id: 'ai' as const, label: `AI Detection (${aiAnalysis ? `${aiAnalysis.score}%` : '—'})`, icon: Sparkles },
              { id: 'tech' as const, label: `Tech Stack (${techStack.length})`, icon: Layers },
              { id: 'source' as const, label: 'HTML Source', icon: Code2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activePanel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActivePanel(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1c1c22] text-white border border-[#e02840]/60'
                      : 'bg-[#121216] text-[#8d8888] border border-[#25252c] hover:text-white'
                  }`}
                >
                  <Icon size={14} />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {scanId && (
            <div className="flex items-center gap-1.5">
              {(['english', 'pidgin', 'ibibio'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setLanguage(lang);
                    requestAIExplanation({ targetLanguage: lang, finding: null });
                  }}
                  className={`rounded-lg border px-2.5 py-1.5 text-[0.7rem] font-semibold capitalize transition-colors cursor-pointer ${
                    language === lang && activePanel === 'advisor'
                      ? 'border-[#00c896] bg-[#00c896]/20 text-[#00ffcc]'
                      : 'border-[#2e2e36] bg-[#141418] text-[#b0a8a8] hover:text-white'
                  }`}
                >
                  Explain in {lang === 'pidgin' ? 'Pidgin' : lang === 'ibibio' ? 'Ibibio' : 'English'}
                </button>
              ))}
            </div>
          )}
        </div>

        {!scanId ? (
          <div className="rounded-xl border border-[#25252c] bg-[#111115] p-8 text-center">
            <AlertTriangle className="mx-auto mb-3 text-[#e02840]" size={26} />
            <h2 className="font-display text-sm font-bold uppercase tracking-widest text-white">
              Load a public target URL or paste HTML source
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-xs text-[#8d8888] leading-relaxed">
              Runs 45+ passive real-world security checks across SSL/TLS transport, HTTP security headers (CSP, HSTS, X-Frame-Options), CORS, cookies, exposed Paystack/Flutterwave/AWS/GitHub/OpenAI keys, DOM XSS sinks, supply chain SRI, authentication forms, and recon metadata — with AI risk explanations in English, Nigerian Pidgin, and Ibibio.
            </p>
          </div>
        ) : analyzing ? (
          <div className="rounded-xl border border-[#25252c] bg-[#111115] p-8 text-center font-mono text-xs text-amber-300">
            Running deep passive inspection…
          </div>
        ) : (
          <>
            {activePanel === 'vuln' && (
              <div className="space-y-4">
                {/* Filter & Search Bar */}
                <div className="flex flex-col md:flex-row gap-2.5 md:items-center md:justify-between rounded-xl border border-[#25252c] bg-[#111115] p-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['all', 'critical', 'high', 'medium', 'low', 'info'] as const).map((sev) => (
                      <button
                        key={sev}
                        type="button"
                        onClick={() => setSeverityFilter(sev)}
                        className={`rounded-md px-2.5 py-1 font-mono text-[0.68rem] uppercase cursor-pointer ${
                          severityFilter === sev
                            ? 'bg-[#e02840] text-white font-bold'
                            : 'bg-[#1a1a20] text-[#9b9595] hover:text-white'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="rounded-lg border border-[#2a2a32] bg-[#0a0a0b] px-2.5 py-1.5 text-xs text-[#d4cfcf] outline-none"
                    >
                      <option value="all">All Categories ({categories.length})</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#2a2a32] bg-[#0a0a0b] px-2.5 py-1.5">
                      <Search size={12} className="text-[#6e6868]" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter findings…"
                        className="bg-transparent text-xs text-white outline-none w-36"
                      />
                    </div>
                  </div>
                </div>

                {filteredFindings.length === 0 ? (
                  <div className="rounded-xl border border-[#25252c] bg-[#111115] p-6 text-xs text-[#9b9595]">
                    No findings match the current filter.
                  </div>
                ) : (
                  filteredFindings.map((f) => (
                    <div key={f.id} className="rounded-xl border border-[#25252d] bg-[#121216] p-4 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="font-semibold text-sm text-white">{f.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.65rem] text-[#8d8888]">
                            <span>{f.category}</span>
                            {f.cwe && <span>· {f.cwe}</span>}
                            {f.owasp && <span>· {f.owasp}</span>}
                          </div>
                        </div>
                        <span className={`rounded border px-2 py-0.5 font-mono text-[0.68rem] uppercase ${severityBadge(f.severity)}`}>
                          {f.severity}
                        </span>
                      </div>

                      <p className="text-xs text-[#b0a8a8] leading-relaxed">{f.description}</p>

                      <div className="rounded bg-[#0a0a0b] p-2.5 font-mono text-[0.7rem] text-[#e02840] break-all">
                        Evidence: {f.evidence}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="text-xs text-[#00ffcc] flex-1">
                          <strong>Fix:</strong> {f.remediation}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(['english', 'pidgin', 'ibibio'] as const).map((lang) => (
                            <button
                              key={lang}
                              type="button"
                              onClick={() => {
                                setLanguage(lang);
                                requestAIExplanation({ targetLanguage: lang, finding: f });
                              }}
                              className="rounded border border-[#2e2e36] bg-[#18181f] px-2 py-1 text-[0.65rem] font-semibold text-[#d4cfcf] hover:border-[#00c896] hover:text-[#00ffcc] cursor-pointer"
                            >
                              AI: {lang === 'pidgin' ? 'Pidgin' : lang === 'ibibio' ? 'Ibibio' : 'EN'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activePanel === 'advisor' && (
              <div className="rounded-xl border border-[#00c896]/35 bg-[#111318] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252832] pb-3">
                  <div>
                    <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#00ffcc]">
                      <Languages size={15} />
                      Multilingual AI Vulnerability &amp; Risk Advisor
                    </div>
                    <p className="mt-1 text-xs text-[#9b9595]">
                      Explains scanned vulnerabilities, business/user risks, and remediation steps in English, Nigerian Pidgin, or Ibibio.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(['english', 'pidgin', 'ibibio'] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          language === lang
                            ? 'bg-[#00c896] text-[#06120e]'
                            : 'border border-[#2e313c] bg-[#171920] text-[#b0a8a8] hover:text-white'
                        }`}
                      >
                        {LANGUAGE_LABELS[lang].label}
                      </button>
                    ))}
                  </div>
                </div>

                {explainedFinding && (
                  <div className="flex items-center justify-between rounded-lg border border-[#2e313c] bg-[#0a0b0e] px-3 py-2 text-xs">
                    <span>
                      Focused on: <strong className="text-white">{explainedFinding.name}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setExplainedFinding(null)}
                      className="text-cyan-300 hover:underline cursor-pointer"
                    >
                      Switch to full report
                    </button>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={aiQuestion}
                    onChange={(e) => setAiQuestion(e.target.value)}
                    placeholder={`Ask a question in ${LANGUAGE_LABELS[language].label} (optional) — or leave blank to explain ${
                      explainedFinding ? 'this finding' : 'the full scan'
                    }...`}
                    className="flex-1 rounded-lg border border-[#2c2f3a] bg-[#0a0a0d] px-3 py-2 text-xs text-white outline-none focus:border-[#00c896]"
                  />
                  <button
                    type="button"
                    disabled={explaining}
                    onClick={() =>
                      requestAIExplanation({
                        targetLanguage: language,
                        finding: explainedFinding,
                        question: aiQuestion.trim() || undefined,
                      })
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00c896] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#06120e] hover:bg-[#00e6ad] disabled:opacity-50 cursor-pointer"
                  >
                    <Send size={13} />
                    {explaining ? 'Explaining…' : `Explain in ${LANGUAGE_LABELS[language].label}`}
                  </button>
                </div>

                {explanationError && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-200">
                    {explanationError}
                  </div>
                )}

                {explanationText && (
                  <div className="rounded-xl border border-[#252a34] bg-[#0a0b0f] p-5 text-xs sm:text-sm text-[#e5e7eb] whitespace-pre-wrap leading-relaxed">
                    {explanationText}
                  </div>
                )}

                {!explanationText && !explanationError && !explaining && (
                  <div className="rounded-lg border border-[#232630] bg-[#0c0d12] p-5 text-xs text-[#8d8888]">
                    Select <strong>English</strong>, <strong>Nigerian Pidgin</strong>, or <strong>Ibibio</strong> and click <strong>Explain</strong> to generate a tailored breakdown of the vulnerabilities found on <code className="text-[#d4cfcf]">{url}</code>.
                  </div>
                )}
              </div>
            )}

            {activePanel === 'ai' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#00c896]/30 bg-[#121216] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-[#8d8888]">AI Generation Signal Score</div>
                    <div className="font-display text-2xl font-bold text-[#00ffcc]">{aiAnalysis?.score ?? 0}%</div>
                  </div>
                  <div className="text-xs text-[#8d8888]">
                    {aiAnalysis?.tools?.length ? `Hints: ${aiAnalysis.tools.join(', ')}` : 'Heuristic signal breakdown'}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {(aiAnalysis?.signals || []).map((s, idx) => (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3 text-xs ${
                        s.fired ? 'border-[#00c896]/50 bg-[#00c896]/10 text-[#e8e2e2]' : 'border-[#25252c] bg-[#111115] text-[#6e6868]'
                      }`}
                    >
                      <div className="font-semibold">
                        {s.icon} {s.label} ({s.fired ? `+${s.weight}` : '0'})
                      </div>
                      <div className="mt-1 opacity-85">{s.detail}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activePanel === 'tech' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {techStack.length === 0 ? (
                  <div className="col-span-full rounded-xl border border-[#25252c] bg-[#111115] p-6 text-xs text-[#9b9595]">
                    No technology signatures matched yet. Click <strong>Detect Technology Stack</strong> above for full header + HTML fingerprinting.
                  </div>
                ) : (
                  techStack.map((t, idx) => (
                    <div key={idx} className="rounded-xl border border-[#22aaff]/30 bg-[#121216] p-4 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-[#22aaff]">{t.name}</span>
                        <span className="font-mono text-[0.65rem] uppercase text-[#8d8888]">{t.confidence}</span>
                      </div>
                      <div className="text-xs text-[#b0a8a8]">{t.category}</div>
                      <div className="font-mono text-[0.7rem] text-[#6e6868] break-all">{t.evidence}</div>
                    </div>
                  ))
                )}
              </div>
            )}

            {activePanel === 'source' && (
              <pre className="max-h-[480px] overflow-auto rounded-xl border border-[#25252c] bg-[#070709] p-4 font-mono text-[0.72rem] text-[#c7c2c2]">
                {htmlSource.slice(0, 60000)}
              </pre>
            )}
          </>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-50 rounded-lg border border-[#3a3535] bg-[#16161b] px-4 py-2.5 text-xs text-white shadow-xl">
          <span className="mr-2">{toast.icon}</span>
          {toast.message}
        </div>
      )}

      <Footer variant="protected" />
    </div>
  );
};

export default ScannerPage;
