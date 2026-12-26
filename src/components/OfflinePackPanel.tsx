import React, { useRef, useState } from 'react';
import {
  WifiOff,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  HardDrive,
} from 'lucide-react';
import {
  exportAllWorkspaceBackup,
  importWorkspaceBackup,
  listOfflinePacks,
  removeOfflinePack,
  saveOfflinePack,
  type OfflinePack,
} from '../utils/platformState';

export const OfflinePackPanel: React.FC = () => {
  const [packs, setPacks] = useState<OfflinePack[]>(() => listOfflinePacks());
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleCacheRecords = () => {
    setErr('');
    try {
      const invoices = JSON.parse(localStorage.getItem('technova_launchpad_invoices') || '[]');
      const scamHistory = JSON.parse(localStorage.getItem('technova_scamshield_history') || '[]');
      const studyProgress = JSON.parse(localStorage.getItem('technova_study_progress_v1') || '{}');
      saveOfflinePack({
        id: 'snapshot-records',
        title: 'Invoices, Scam History & Study Progress',
        category: 'records',
        payload: { invoices, scamHistory, studyProgress, savedAt: new Date().toISOString() },
      });
      setPacks(listOfflinePacks());
      setMsg('Local workspace records cached for offline access.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to save offline snapshot.');
    }
  };

  const handleDelete = (id: string) => {
    setPacks(removeOfflinePack(id));
    setMsg('Offline pack removed.');
  };

  const handleExport = () => {
    exportAllWorkspaceBackup();
    setMsg('Full JSON backup downloaded to your device.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErr('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = importWorkspaceBackup(text);
      setPacks(listOfflinePacks());
      setMsg(`Restored ${count} workspace section(s) from backup.`);
    } catch {
      setErr('That file is not a valid TECHNOVA backup JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const totalKb = (packs.reduce((s, p) => s + (p.sizeBytes || 0), 0) / 1024).toFixed(1);

  return (
    <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
            <WifiOff size={18} />
          </span>
          <div>
            <h2 className="font-heading text-base font-bold">Offline Packs &amp; Backup Sync</h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Keep your study notes, invoices, and scam checks ready even on spotty connections.
            </p>
          </div>
        </div>

        <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
          {packs.length} pack(s) · {totalKb} KB
        </span>
      </div>

      {err && <div className="text-xs font-medium text-[#B91C1C] dark:text-[#F87171]">{err}</div>}
      {msg && (
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669] dark:text-[#10B981]">
          <CheckCircle2 size={14} /> {msg}
        </div>
      )}

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleCacheRecords}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
        >
          <HardDrive size={14} />
          <span>Save Offline Snapshot</span>
        </button>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer"
        >
          <Download size={14} />
          <span>Export Backup JSON</span>
        </button>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer"
        >
          <Upload size={14} />
          <span>Restore Backup</span>
        </button>
        <input ref={fileRef} type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
      </div>

      {packs.length > 0 && (
        <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E] border-t border-[#E2E8F0] dark:border-[#1E252E] pt-2">
          {packs.map((p) => (
            <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
              <div className="min-w-0">
                <div className="font-semibold truncate">{p.title}</div>
                <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                  {p.category} · {(p.sizeBytes / 1024).toFixed(1)} KB · {new Date(p.savedAt).toLocaleDateString()}
                </div>
              </div>
              <button
                type="button"
                aria-label="Delete offline pack"
                onClick={() => handleDelete(p.id)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#B91C1C] cursor-pointer"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default OfflinePackPanel;
