import React, { useState } from 'react';
import { Download, Moon, Sun, Trash2, CheckCircle2 } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import OfflinePackPanel from '../../components/OfflinePackPanel';
import { LanguageSwitcher } from '../../utils/i18n';
import { useAppStore } from '../../store/appStore';

export const SettingsPage: React.FC = () => {
  const {
    theme,
    setTheme,
    lowDataMode,
    setLowDataMode,
    hapticsEnabled,
    setHapticsEnabled,
    quietHours,
    setQuietHours,
    triggerHaptic,
  } = useAppStore();

  const [confirmReset, setConfirmReset] = useState(false);
  const [exported, setExported] = useState(false);

  const handleExportWorkspace = () => {
    triggerHaptic();
    const keys = [
      'technova_app_state_v2',
      'technova_scamshield_history',
      'technova_fixit_cases',
      'technova_saved_opps',
      'technova_launchpad_invoices',
      'technova_portfolio_projects',
      'heartcode_academy_progress',
    ];
    const snapshot: Record<string, unknown> = { exportedAt: new Date().toISOString() };
    for (const key of keys) {
      try {
        const raw = localStorage.getItem(key);
        if (raw) snapshot[key] = JSON.parse(raw);
      } catch {
        // ignore unparseable entry
      }
    }
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `technova-workspace-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 2500);
  };

  const handleResetLocal = () => {
    triggerHaptic();
    const keys = [
      'technova_scamshield_history',
      'technova_fixit_cases',
      'technova_saved_opps',
      'technova_launchpad_invoices',
      'technova_portfolio_projects',
    ];
    keys.forEach((k) => localStorage.removeItem(k));
    setConfirmReset(false);
    window.location.reload();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 space-y-6">
        <div>
          <h1 className="font-heading text-xl font-bold">Preferences &amp; Data</h1>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
            Appearance, network efficiency, and local workspace backups. Protected Scanner &amp; Cyber Academy preserve their own dedicated dark themes.
          </p>
        </div>

        {/* Appearance Segmented Control */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
          <div className="font-heading text-sm font-bold">TECHNOVA Appearance</div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setTheme('light');
              }}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                theme === 'light'
                  ? 'border-[#059669] bg-[#ECFDF5] text-[#059669]'
                  : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <Sun size={16} />
              <span>Daylight</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                setTheme('dark');
              }}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                theme === 'dark'
                  ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                  : 'border-[#E2E8F0] dark:border-[#1E252E] text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              <Moon size={16} />
              <span>Night</span>
            </button>
          </div>
        </section>

        {/* Language Selector */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-heading text-sm font-bold">Workspace Language</div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Switch core labels between English, Nigerian Pidgin, Ibibio, Yoruba, Igbo, and Hausa.
            </p>
          </div>
          <LanguageSwitcher />
        </section>

        {/* Offline Packs & Sync */}
        <OfflinePackPanel />

        {/* Toggles */}
        <section className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
          <label className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3.5 cursor-pointer">
            <div>
              <div className="text-sm font-semibold">Low-Data Mode</div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Hide large banner images on mobile to reduce bandwidth usage
              </div>
            </div>
            <input
              type="checkbox"
              checked={lowDataMode}
              onChange={(e) => {
                triggerHaptic();
                setLowDataMode(e.target.checked);
              }}
              className="h-5 w-5 accent-[#059669]"
            />
          </label>

          <label className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3.5 cursor-pointer">
            <div>
              <div className="text-sm font-semibold">Subtle Touch Haptics</div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Gentle tap feedback on supported Android browsers
              </div>
            </div>
            <input
              type="checkbox"
              checked={hapticsEnabled}
              onChange={(e) => {
                setHapticsEnabled(e.target.checked);
              }}
              className="h-5 w-5 accent-[#059669]"
            />
          </label>

          <label className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3.5 cursor-pointer">
            <div>
              <div className="text-sm font-semibold">Notification Quiet Hours</div>
              <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Pause non-urgent reminders overnight (22:00–07:00 WAT)
              </div>
            </div>
            <input
              type="checkbox"
              checked={quietHours}
              onChange={(e) => {
                triggerHaptic();
                setQuietHours(e.target.checked);
              }}
              className="h-5 w-5 accent-[#059669]"
            />
          </label>
        </section>

        {/* Data Backup & Reset */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
          <div className="font-heading text-sm font-bold">Workspace Backup &amp; Storage</div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportWorkspace}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
            >
              {exported ? <CheckCircle2 size={15} /> : <Download size={15} />}
              <span>{exported ? 'JSON Backup Exported' : 'Export Local Workspace JSON'}</span>
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold text-[#B91C1C] dark:text-[#EF4444] cursor-pointer"
              >
                <Trash2 size={15} />
                <span>Clear Local Workspace Records</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetLocal}
                  className="min-h-[44px] rounded-xl bg-[#B91C1C] px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default SettingsPage;
