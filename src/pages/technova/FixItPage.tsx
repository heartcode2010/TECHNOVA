import React, { useState } from 'react';
import { Wrench, AlertTriangle, CheckCircle2 } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { useAppStore } from '../../store/appStore';

interface FixCase {
  id: string;
  device: string;
  issue: string;
  resolved: boolean;
  createdAt: string;
}

const PLAYBOOKS: Record<string, { warning?: string; steps: string[] }> = {
  'Android Phone': {
    warning: 'Back up photos and WhatsApp chats before clearing app storage or performing network resets.',
    steps: [
      'Check remaining internal storage (Settings → Storage) — keep at least 15% free.',
      'Test if the issue happens on both mobile data and Wi-Fi.',
      'Force-stop the misbehaving app and clear cache ONLY (do not tap Clear Data for banking/authenticator apps).',
      'Update Android WebView and Google Play Services.',
    ],
  },
  'Windows Laptop': {
    warning: 'Do not run unverified registry cleaners or disable Windows Defender.',
    steps: [
      'Open Task Manager (Ctrl+Shift+Esc) to identify CPU or disk bottlenecks.',
      'Run Windows Update and complete any pending restart cleanly.',
      'Inspect charger wattage and battery health if experiencing sudden power-offs.',
    ],
  },
  'Wi-Fi / Router': {
    warning: 'Record your PPPoE/ISP credentials before using any factory reset pinhole.',
    steps: [
      'Test whether DNS fails by checking another device on the same router.',
      'Power-cycle the router/ONT cleanly for 30 seconds.',
      'Verify cable seating and ISP outage notices before resetting router configuration.',
    ],
  },
  'Website / Code': {
    warning: 'Never paste production API keys, database passwords, or .env secrets into public issue logs.',
    steps: [
      'Check browser DevTools Network tab for HTTP status codes (4xx vs 5xx) and CORS headers.',
      'Inspect server logs for unhandled exceptions or missing environment variables.',
      'Run the protected HEARTCODE Scanner on staging/public URLs to verify CSP/HSTS headers.',
    ],
  },
};

export const FixItPage: React.FC = () => {
  const [device, setDevice] = useState('Android Phone');
  const [issue, setIssue] = useState('');
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const { addNotification, triggerHaptic } = useAppStore();

  const [cases, setCases] = useState<FixCase[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('technova_fixit_cases') || '[]');
    } catch {
      return [];
    }
  });

  const saveCases = (next: FixCase[]) => {
    setCases(next);
    try {
      localStorage.setItem('technova_fixit_cases', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleLogCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue.trim()) return;
    triggerHaptic();
    const item: FixCase = {
      id: String(Date.now()),
      device,
      issue: issue.trim(),
      resolved: false,
      createdAt: new Date().toLocaleDateString(),
    };
    saveCases([item, ...cases]);
    addNotification({
      title: `FixIt case logged (${device})`,
      detail: item.issue,
      category: 'security',
      route: '/fixit',
    });
    setIssue('');
  };

  const toggleResolved = (id: string) => {
    triggerHaptic();
    saveCases(cases.map((c) => (c.id === id ? { ...c, resolved: !c.resolved } : c)));
  };

  const guide = PLAYBOOKS[device];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6">
        <section className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            <Wrench size={15} />
            FixIt Guided Support
          </div>
          <h1 className="font-heading text-2xl font-bold">Safe, Reversible Troubleshooting</h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
            Choose your device or stack, follow ordered reversible checks, and track resolution in local case history.
          </p>
        </section>

        {/* Segmented Device Selector */}
        <div className="flex flex-wrap gap-2">
          {Object.keys(PLAYBOOKS).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                triggerHaptic();
                setDevice(key);
              }}
              className={`min-h-[44px] rounded-xl px-4 text-xs font-semibold transition-colors cursor-pointer ${
                device === key
                  ? 'bg-[#059669] dark:bg-[#10B981] text-white dark:text-[#06150E]'
                  : 'border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        {/* Playbook Checklist */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
          {guide.warning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#FCD34D] dark:border-[#F59E0B]/40 bg-[#FFFBEB] dark:bg-[#F59E0B]/10 p-3.5 text-xs text-[#92400E] dark:text-[#FCD34D]">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold">Safety Warning:</strong> {guide.warning}
              </span>
            </div>
          )}

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
            {guide.steps.map((s, idx) => {
              const key = `${device}-${idx}`;
              const checked = Boolean(completedSteps[key]);
              return (
                <label
                  key={key}
                  className="flex min-h-[48px] items-start gap-3 py-3 text-xs sm:text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      triggerHaptic();
                      setCompletedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
                    }}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#059669]"
                  />
                  <span className={checked ? 'line-through text-[#94A3B8]' : ''}>
                    <strong className="font-mono text-[#059669] dark:text-[#10B981] mr-1.5">{idx + 1}.</strong>
                    {s}
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        {/* Log Case */}
        <form
          onSubmit={handleLogCase}
          className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
        >
          <div className="font-heading text-sm font-bold">Save Case to Local History</div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              placeholder={`Describe your ${device} symptom...`}
              className="flex-1 min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
            <button
              type="submit"
              disabled={!issue.trim()}
              className="min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
            >
              Save Case
            </button>
          </div>
        </form>

        {/* Case History */}
        {cases.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="font-heading text-sm font-bold">Case History</h2>
            <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B]">
              {cases.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-mono text-[#059669] dark:text-[#10B981]">
                      {c.device} · {c.createdAt}
                    </div>
                    <div className={`text-sm font-medium ${c.resolved ? 'line-through text-[#94A3B8]' : ''}`}>
                      {c.issue}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleResolved(c.id)}
                    className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold cursor-pointer ${
                      c.resolved
                        ? 'bg-[#ECFDF5] dark:bg-[#10B981]/15 text-[#059669] dark:text-[#10B981]'
                        : 'border border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8]'
                    }`}
                  >
                    <CheckCircle2 size={14} />
                    <span>{c.resolved ? 'Resolved' : 'Mark Resolved'}</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default FixItPage;
