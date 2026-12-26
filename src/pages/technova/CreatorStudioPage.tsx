import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Clapperboard,
  FileText,
  Languages,
  Cpu,
  Download,
  Volume2,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';

type CreatorTab = 'nexora' | 'docs' | 'localvoice' | 'devicecare';

export const CreatorStudioPage: React.FC<{ initialTab?: CreatorTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const tabFromUrl = (searchParams.get('tab') as CreatorTab | null) || initialTab || 'nexora';
  const [activeTab, setActiveTab] = useState<CreatorTab>(
    ['nexora', 'docs', 'localvoice', 'devicecare'].includes(tabFromUrl) ? tabFromUrl : 'nexora'
  );

  // Nexora AI Creator Studio
  const [creatorGoal, setCreatorGoal] = useState('Brand Strategy & 60s Launch Video Script');
  const [creatorPrompt, setCreatorPrompt] = useState('');
  const [creatorOutput, setCreatorOutput] = useState('');
  const [creatorNotice, setCreatorNotice] = useState('');
  const [creatorLoading, setCreatorLoading] = useState(false);

  // AI Document Studio
  const [docType, setDocType] = useState('Business Proposal');
  const [docTitle, setDocTitle] = useState('TECHNOVA Service Proposal');
  const [docBrief, setDocBrief] = useState('');
  const [docContent, setDocContent] = useState(
    'EXECUTIVE SUMMARY\n\nPrepared by: [Your Name / Business]\nDate: November 2026\n\n1. Project Objective\nDescribe the concrete business or customer outcome...\n\n2. Scope & Timeline\nWeek 1: Discovery · Week 2: Build · Week 3: Launch\n\n3. Pricing (NGN)\nTotal: ₦150,000'
  );
  const [docLoading, setDocLoading] = useState(false);

  // LocalVoice
  const [voiceLang, setVoiceLang] = useState<'English' | 'Nigerian Pidgin' | 'Ibibio' | 'Yoruba' | 'Igbo' | 'Hausa'>('Nigerian Pidgin');
  const [voiceQuery, setVoiceQuery] = useState('');
  const [voiceAnswer, setVoiceAnswer] = useState('');
  const [voiceLoading, setVoiceLoading] = useState(false);

  // DeviceCare real browser diagnostics
  const [storageInfo, setStorageInfo] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const [deviceFacts, setDeviceFacts] = useState<{
    cores: number | string;
    memoryGb: number | string;
    online: boolean;
    connectionType: string;
    downlinkMbps: string;
  }>({
    cores: 'N/A',
    memoryGb: 'N/A',
    online: true,
    connectionType: 'Unknown',
    downlinkMbps: 'N/A',
  });

  const [err, setErr] = useState('');

  useEffect(() => {
    const nav = navigator as any;
    setDeviceFacts({
      cores: nav.hardwareConcurrency || 'N/A',
      memoryGb: nav.deviceMemory ? `${nav.deviceMemory} GB` : 'Not disclosed by browser',
      online: navigator.onLine,
      connectionType: nav.connection?.effectiveType || 'Standard',
      downlinkMbps: nav.connection?.downlink ? `${nav.connection.downlink} Mbps` : 'N/A',
    });
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          setStorageInfo({
            usageMb: Math.round(((est.usage || 0) / (1024 * 1024)) * 10) / 10,
            quotaMb: Math.round(((est.quota || 0) / (1024 * 1024)) * 10) / 10,
          });
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    const q = searchParams.get('tab') as CreatorTab | null;
    if (q && ['nexora', 'docs', 'localvoice', 'devicecare'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: CreatorTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
  };

  const runNexoraAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setCreatorLoading(true);
    try {
      const res = await api.post('/eco/ai/assist', {
        mode: 'nexora_director',
        input: `Goal: ${creatorGoal}\nProject details: ${creatorPrompt}`,
      });
      setCreatorOutput(res.data.output || '');
      setCreatorNotice(res.data.verificationNotice || 'AI-generated creator draft — customize before production.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to run Nexora AI.');
    } finally {
      setCreatorLoading(false);
    }
  };

  const draftDocumentWithAi = async () => {
    if (!docBrief.trim()) {
      setErr('Enter bullet notes or context for the document first.');
      return;
    }
    setErr('');
    setDocLoading(true);
    try {
      const res = await api.post('/eco/ai/assist', {
        mode: 'document_studio',
        input: `Document Type: ${docType}\nTitle: ${docTitle}\nDetails:\n${docBrief}`,
      });
      setDocContent(res.data.output || '');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to draft document with AI.');
    } finally {
      setDocLoading(false);
    }
  };

  const downloadDocument = (ext: 'txt' | 'html') => {
    const body =
      ext === 'html'
        ? `<!doctype html><html><head><meta charset="utf-8"><title>${docTitle}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;line-height:1.6;padding:0 20px;white-space:pre-wrap;}</style></head><body><h1>${docTitle}</h1><pre style="font-family:inherit;white-space:pre-wrap;">${docContent.replace(/</g, '&lt;')}</pre></body></html>`
        : `${docTitle}\n${'='.repeat(docTitle.length)}\n\n${docContent}`;
    const blob = new Blob([body], { type: ext === 'html' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'document'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const askLocalVoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setVoiceLoading(true);
    try {
      const res = await api.post('/eco/ai/assist', {
        mode: 'localvoice',
        language: voiceLang,
        input: voiceQuery,
      });
      setVoiceAnswer(res.data.output || '');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to reach LocalVoice.');
    } finally {
      setVoiceLoading(false);
    }
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 1200));
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div>
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            Creator · Documents · Voice · Diagnostics
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Nexora, AI Document Studio, LocalVoice &amp; DeviceCare</h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
            Produce scripts and brand kits, export real CVs &amp; proposals, get guidance in English/Pidgin/Ibibio/Yoruba/Igbo/Hausa, and inspect browser device health.
          </p>
        </div>

        <TechTabs
          tabs={[
            { id: 'nexora', label: 'Nexora Creator Studio', icon: Clapperboard },
            { id: 'docs', label: 'AI Document Studio', icon: FileText },
            { id: 'localvoice', label: 'LocalVoice Multilingual', icon: Languages },
            { id: 'devicecare', label: 'DeviceCare Diagnostics', icon: Cpu },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="Creator, Documents, Voice and Diagnostics sections"
        />

        {err && (
          <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
            <AlertCircle size={15} />
            <span>{err}</span>
          </div>
        )}

        {/* NEXORA */}
        {activeTab === 'nexora' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={runNexoraAi} className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Nexora AI Director &amp; Brand Builder</h2>
              <select value={creatorGoal} onChange={(e) => setCreatorGoal(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                <option>Brand Strategy &amp; Color/Typography Guide</option>
                <option>60s Launch Video Script &amp; Mobile Shot List</option>
                <option>Content Calendar &amp; Campaign Captions</option>
              </select>
              <textarea
                rows={4}
                value={creatorPrompt}
                onChange={(e) => setCreatorPrompt(e.target.value)}
                placeholder="Describe your product, audience, lighting constraints, or campaign topic..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <button
                type="submit"
                disabled={creatorLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
              >
                <Sparkles size={14} />
                <span>{creatorLoading ? 'Composing...' : 'Generate Production Plan'}</span>
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <h2 className="font-heading text-base font-bold">Script, Shot List &amp; Brand Guide</h2>
              {creatorNotice && <div className="font-mono text-[11px] text-[#B45309] dark:text-[#F59E0B]">{creatorNotice}</div>}
              {creatorOutput ? (
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed">{creatorOutput}</pre>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Generate scene-by-scene shot plans, lighting notes for smartphone shoots, and reusable brand identity guidelines.
                </p>
              )}
            </div>
          </div>
        )}

        {/* AI DOCUMENT STUDIO */}
        {activeTab === 'docs' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Document Details &amp; AI Draft Assistant</h2>
              <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                <option>Business Proposal</option>
                <option>Professional CV / Resume</option>
                <option>Meeting Minutes</option>
                <option>Formal Complaint / Official Letter</option>
              </select>
              <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Document title" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <textarea rows={3} value={docBrief} onChange={(e) => setDocBrief(e.target.value)} placeholder="Key points to draft (or edit directly in the document pane)..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
              <button type="button" onClick={draftDocumentWithAi} disabled={docLoading} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                <Sparkles size={14} />
                <span>{docLoading ? 'Drafting...' : 'Draft with AI'}</span>
              </button>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-base font-bold">Editable Document &amp; Export</h2>
                <div className="flex gap-2">
                  <button type="button" onClick={() => downloadDocument('txt')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer">
                    <Download size={13} />
                    <span>.TXT</span>
                  </button>
                  <button type="button" onClick={() => downloadDocument('html')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer">
                    <Download size={13} />
                    <span>.HTML / Print</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={13}
                value={docContent}
                onChange={(e) => setDocContent(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3.5 text-xs sm:text-sm leading-relaxed"
              />
            </div>
          </div>
        )}

        {/* LOCALVOICE */}
        {activeTab === 'localvoice' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={askLocalVoice} className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Ask in English, Pidgin, Ibibio, Yoruba, Igbo or Hausa</h2>
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as any)}
                className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-semibold"
              >
                <option value="Nigerian Pidgin">Nigerian Pidgin</option>
                <option value="Ibibio">Ibibio</option>
                <option value="Yoruba">Yoruba</option>
                <option value="Igbo">Igbo</option>
                <option value="Hausa">Hausa</option>
                <option value="English">Nigerian English</option>
              </select>
              <textarea
                rows={4}
                value={voiceQuery}
                onChange={(e) => setVoiceQuery(e.target.value)}
                placeholder="Ask how to spot a fake POS alert, register a business on CAC, or fix an HTTP security header..."
                className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-sm"
              />
              <button type="submit" disabled={voiceLoading} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                <Languages size={14} />
                <span>{voiceLoading ? 'Translating & Explaining...' : `Explain in ${voiceLang}`}</span>
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-base font-bold">LocalVoice Response</h2>
                {voiceAnswer && (
                  <button
                    type="button"
                    onClick={() => speakText(voiceAnswer)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer"
                  >
                    <Volume2 size={14} />
                    <span>Read Aloud</span>
                  </button>
                )}
              </div>
              {voiceAnswer ? (
                <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed">{voiceAnswer}</pre>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Every response includes a plain explanation in your chosen language and a short English verification summary.
                </p>
              )}
            </div>
          </div>
        )}

        {/* DEVICECARE */}
        {activeTab === 'devicecare' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">CPU Cores</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">{deviceFacts.cores}</div>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Network Profile</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums uppercase">{deviceFacts.connectionType}</div>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">App Storage Used</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {storageInfo ? `${storageInfo.usageMb} MB` : 'N/A'}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">Browser Quota</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {storageInfo ? `${storageInfo.quotaMb} MB` : 'N/A'}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-2 text-xs leading-relaxed">
              <h2 className="font-heading text-base font-bold">Non-Invasive Device Maintenance Guidance</h2>
              <p>· Keep at least 15% free storage on Android &amp; Windows SSDs so OS security patches complete cleanly.</p>
              <p>· Enable Low-Data Mode inside TECHNOVA Settings when tethering on 3G/limited mobile bundles.</p>
              <p>· Never run unsigned cleaner APKs or registry tweaks downloaded from Telegram/WhatsApp forwards.</p>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default CreatorStudioPage;
