import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ShieldCheck,
  Smartphone,
  Laptop,
  History,
  CheckCircle2,
  AlertCircle,
  Copy,
  LogOut,
  Lock,
} from 'lucide-react';
import api from '../services/api';

interface SecurityStatus {
  totpEnabled: boolean;
  totpVerifiedAt: string | null;
  backupCodesRemaining: number;
  activeSessionsCount: number;
}

interface SessionItem {
  id: string;
  deviceLabel: string;
  ipPrefix: string;
  createdAt: string;
  lastSeenAt: string;
  revokedAt: string | null;
  isCurrent: boolean;
}

interface AuditEntry {
  id: string;
  action: string;
  target: string;
  createdAt: string;
}

export const SecurityControlsPanel: React.FC = () => {
  const [status, setStatus] = useState<SecurityStatus | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const [setupData, setSetupData] = useState<{
    otpauthUri: string;
    manualKey: string;
    backupCodes: string[];
  } | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [disableMode, setDisableMode] = useState(false);

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = () => {
    api
      .get('/eco/platform/security/status')
      .then((r) => setStatus(r.data))
      .catch(() => {});
    api
      .get('/eco/platform/security/sessions')
      .then((r) => setSessions(r.data?.sessions || []))
      .catch(() => {});
    api
      .get('/eco/platform/security/audit')
      .then((r) => setAudit(r.data?.audit || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleStartSetup = async () => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await api.post('/eco/platform/security/totp/setup');
      setSetupData({
        otpauthUri: res.data.otpauthUri,
        manualKey: res.data.manualKey,
        backupCodes: res.data.backupCodes || [],
      });
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Unable to start 2FA setup.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await api.post('/eco/platform/security/totp/verify-enable', { code: codeInput });
      setSetupData(null);
      setCodeInput('');
      setMsg('Two-factor authentication is now enabled on your account.');
      loadAll();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Invalid 6-digit code.');
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await api.post('/eco/platform/security/totp/disable', { code: codeInput });
      setDisableMode(false);
      setCodeInput('');
      setMsg('Two-factor authentication disabled.');
      loadAll();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Enter a valid 6-digit code.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setErr('');
    try {
      await api.post(`/eco/platform/security/sessions/${id}/revoke`);
      setMsg('Device session revoked immediately.');
      loadAll();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Unable to revoke session.');
    }
  };

  const handleRevokeOthers = async () => {
    setErr('');
    try {
      await api.post('/eco/platform/security/sessions/revoke-others');
      setMsg('All other signed-in devices have been signed out.');
      loadAll();
    } catch (e: any) {
      setErr(e?.response?.data?.message || 'Unable to revoke other sessions.');
    }
  };

  return (
    <div className="space-y-5">
      {err && (
        <div className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5] flex items-center gap-2">
          <AlertCircle size={15} />
          <span>{err}</span>
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3.5 text-xs text-[#059669] dark:text-[#34D399] flex items-center gap-2">
          <CheckCircle2 size={15} />
          <span>{msg}</span>
        </div>
      )}

      {/* TOTP Two-Factor Auth Card */}
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
              <Lock size={18} />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold">Two-Factor Authentication (TOTP)</h2>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Protect your account with Google Authenticator, Authy, or any 6-digit TOTP app — works 100% offline.
              </p>
            </div>
          </div>

          <span
            className={`font-mono text-[11px] font-semibold uppercase ${
              status?.totpEnabled ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            {status?.totpEnabled ? 'Active' : 'Off'}
          </span>
        </div>

        {!status?.totpEnabled && !setupData && (
          <button
            type="button"
            disabled={busy}
            onClick={handleStartSetup}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
          >
            <Smartphone size={15} />
            <span>Set Up Authenticator App</span>
          </button>
        )}

        {setupData && (
          <div className="grid gap-5 md:grid-cols-12 pt-2 border-t border-[#E2E8F0] dark:border-[#1E252E]">
            <div className="md:col-span-5 flex flex-col items-center gap-3 rounded-xl bg-[#FFFFFF] p-4 border border-[#E2E8F0]">
              <QRCodeSVG value={setupData.otpauthUri} size={160} level="M" />
              <div className="w-full text-center space-y-1">
                <div className="text-[11px] text-[#64748B]">Manual entry key</div>
                <div className="font-mono text-xs font-bold break-all text-[#0F172A] select-all">
                  {setupData.manualKey}
                </div>
              </div>
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold">One-time backup codes (save somewhere safe)</div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(setupData.backupCodes.join('\n'))}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer"
                  >
                    <Copy size={12} /> Copy
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F8FAFC] dark:bg-[#090B0E] p-3 font-mono text-[11px]">
                  {setupData.backupCodes.map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                </div>
              </div>

              <form onSubmit={handleVerifyEnable} className="flex flex-wrap items-center gap-2.5">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  className="min-h-[44px] w-44 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 font-mono text-sm tracking-[0.2em]"
                />
                <button
                  type="submit"
                  disabled={busy || codeInput.length !== 6}
                  className="min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
                >
                  Verify &amp; Enable
                </button>
                <button
                  type="button"
                  onClick={() => setSetupData(null)}
                  className="min-h-[44px] px-3 text-xs text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            </div>
          </div>
        )}

        {status?.totpEnabled && (
          <div className="space-y-3 pt-1">
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              Backup codes remaining: <strong className="font-mono">{status.backupCodesRemaining}</strong>
              {status.totpVerifiedAt ? ` · Enabled ${new Date(status.totpVerifiedAt).toLocaleDateString()}` : ''}
            </p>
            {!disableMode ? (
              <button
                type="button"
                onClick={() => setDisableMode(true)}
                className="min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] cursor-pointer"
              >
                Disable 2FA
              </button>
            ) : (
              <form onSubmit={handleDisable} className="flex flex-wrap items-center gap-2">
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="6-digit code"
                  className="min-h-[42px] w-40 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 font-mono text-sm"
                />
                <button
                  type="submit"
                  disabled={busy || codeInput.length !== 6}
                  className="min-h-[42px] rounded-xl bg-[#B91C1C] px-4 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Disable
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDisableMode(false);
                    setCodeInput('');
                  }}
                  className="min-h-[42px] px-3 text-xs text-[#64748B] cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Active Sessions */}
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E252E]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
              <Laptop size={15} />
            </span>
            <h2 className="font-heading text-sm font-bold">Active Devices &amp; Sessions</h2>
          </div>
          {sessions.filter((s) => !s.revokedAt && !s.isCurrent).length > 0 && (
            <button
              type="button"
              onClick={handleRevokeOthers}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline cursor-pointer"
            >
              <LogOut size={13} /> Sign out other devices
            </button>
          )}
        </div>

        {sessions.length === 0 ? (
          <div className="p-5 text-xs text-[#64748B] dark:text-[#94A3B8]">
            Your next sign-in will appear here with device details and one-click revoke controls.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
            {sessions.slice(0, 8).map((s) => (
              <div key={s.id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold flex items-center gap-2">
                    <span className="truncate">{s.deviceLabel}</span>
                    {s.isCurrent && (
                      <span className="font-mono text-[10px] text-[#059669] dark:text-[#10B981]">CURRENT</span>
                    )}
                    {s.revokedAt && (
                      <span className="font-mono text-[10px] text-[#94A3B8]">REVOKED</span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8] font-mono">
                    {s.ipPrefix} · Last seen {new Date(s.lastSeenAt).toLocaleString()}
                  </div>
                </div>
                {!s.revokedAt && !s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => handleRevoke(s.id)}
                    className="shrink-0 min-h-[34px] rounded-lg border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-[11px] font-semibold text-[#B91C1C] dark:text-[#F87171] cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Personal Security Audit Log */}
      <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-4 border-b border-[#E2E8F0] dark:border-[#1E252E]">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#ECFDF5] dark:bg-[#10B981]/12 text-[#059669] dark:text-[#10B981]">
            <History size={15} />
          </span>
          <h2 className="font-heading text-sm font-bold">Security Audit Log</h2>
        </div>

        {audit.length === 0 ? (
          <div className="p-5 text-xs text-[#64748B] dark:text-[#94A3B8]">
            Sign-ins, 2FA updates, and session revocations are recorded cleanly here.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
            {audit.slice(0, 12).map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <ShieldCheck size={14} className="shrink-0 text-[#059669] dark:text-[#10B981]" />
                  <span className="font-medium capitalize truncate">{a.action}</span>
                  <span className="text-[#64748B] dark:text-[#94A3B8] truncate">· {a.target}</span>
                </div>
                <span className="font-mono text-[11px] text-[#94A3B8] shrink-0">
                  {new Date(a.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default SecurityControlsPanel;
