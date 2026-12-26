import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Key,
  Lock,
  Blocks,
  Copy,
  Unlock,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Play,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type DevTab = 'apihub' | 'vault' | 'web3';

interface ApiKeyRow {
  id: string;
  label: string;
  key_prefix: string;
  scopes: string;
  rate_limit_per_min: number;
  request_count: number;
  revoked: number;
  created_at: string;
}

interface VaultItem {
  id: string;
  title: string;
  category: string;
  recovery_hint: string;
  cipher_payload: string;
  iv_b64: string;
  salt_b64: string;
  updated_at: string;
}

interface Web3Wallet {
  alias: string;
  mock_address: string;
  mock_eth_balance: number;
  mock_nova_balance: number;
  completed_drills_json: string;
  tx_history_json: string;
}

// Browser-side WebCrypto AES-GCM Zero-Knowledge Helpers
async function deriveAesKey(passphrase: string, salt: Uint8Array) {
  const enc = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return window.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: 100000, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function toB64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function fromB64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export const DevForgePage: React.FC<{ initialTab?: DevTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();

  const tabFromUrl = (searchParams.get('tab') as DevTab | null) || initialTab || 'apihub';
  const [activeTab, setActiveTab] = useState<DevTab>(
    ['apihub', 'vault', 'web3'].includes(tabFromUrl) ? tabFromUrl : 'apihub'
  );

  // API Hub
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [keyLabel, setKeyLabel] = useState('');
  const [newKeyPlaintext, setNewKeyPlaintext] = useState('');
  const [testResult, setTestResult] = useState('');

  // Digital Vault (AES-GCM client encrypted)
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [vaultTitle, setVaultTitle] = useState('');
  const [vaultCategory, setVaultCategory] = useState('CAC / Business Record');
  const [vaultSecret, setVaultSecret] = useState('');
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [vaultHint, setVaultHint] = useState('');
  const [decryptedItem, setDecryptedItem] = useState<{ id: string; text: string } | null>(null);

  // Web3 Forge Educational Testnet Sandbox
  const [wallet, setWallet] = useState<Web3Wallet | null>(null);
  const [gasUnits, setGasUnits] = useState('21000');
  const [gweiPrice, setGweiPrice] = useState('18');

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadProtectedData = () => {
    if (!user) return;
    api.get('/eco/apihub/keys').then((r) => setKeys(r.data.keys || [])).catch(() => {});
    api.get('/eco/vault/items').then((r) => setVaultItems(r.data.items || [])).catch(() => {});
    api.get('/eco/web3/sandbox').then((r) => setWallet(r.data.wallet || null)).catch(() => {});
  };

  useEffect(() => {
    loadProtectedData();
  }, [user]);

  useEffect(() => {
    const q = searchParams.get('tab') as DevTab | null;
    if (q && ['apihub', 'vault', 'web3'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: DevTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
    setMsg('');
  };

  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setNewKeyPlaintext('');
    try {
      const res = await api.post('/eco/apihub/keys', { label: keyLabel || 'Default Client Key' });
      setNewKeyPlaintext(res.data.plaintextKeyOnce || '');
      setKeyLabel('');
      setMsg('API key generated. Copy the plaintext secret now — it will never be shown again.');
      loadProtectedData();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in required to create API keys.');
    }
  };

  const handleRevokeKey = async (id: string) => {
    try {
      await api.post(`/eco/apihub/keys/${id}/revoke`);
      loadProtectedData();
      setMsg('API key revoked.');
    } catch {
      setErr('Unable to revoke API key.');
    }
  };

  const testLiveApi = async (endpoint: string) => {
    try {
      const res = await api.get(endpoint);
      setTestResult(JSON.stringify(res.data, null, 2).slice(0, 900));
    } catch (error: any) {
      setTestResult(error?.message || 'Endpoint error');
    }
  };

  const handleEncryptAndStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!vaultTitle || !vaultSecret || vaultPassphrase.length < 6) {
      setErr('Provide a title, content, and passphrase (at least 6 characters).');
      return;
    }
    try {
      const salt = window.crypto.getRandomValues(new Uint8Array(16));
      const iv = window.crypto.getRandomValues(new Uint8Array(12));
      const aesKey = await deriveAesKey(vaultPassphrase, salt);
      const cipherBuf = await window.crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        aesKey,
        new TextEncoder().encode(vaultSecret)
      );
      await api.post('/eco/vault/items', {
        title: vaultTitle,
        category: vaultCategory,
        recoveryHint: vaultHint,
        cipherPayload: toB64(new Uint8Array(cipherBuf)),
        ivB64: toB64(iv),
        saltB64: toB64(salt),
      });
      setVaultTitle('');
      setVaultSecret('');
      setMsg('Encrypted AES-GCM blob saved. Your passphrase never leaves your browser.');
      loadProtectedData();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Encryption or upload failed.');
    }
  };

  const handleDecryptItem = async (item: VaultItem) => {
    setErr('');
    if (!vaultPassphrase) {
      setErr('Enter your vault passphrase in the passphrase field first to decrypt locally.');
      return;
    }
    try {
      const salt = fromB64(item.salt_b64);
      const iv = fromB64(item.iv_b64);
      const cipherBytes = fromB64(item.cipher_payload);
      const aesKey = await deriveAesKey(vaultPassphrase, salt);
      const plainBuf = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv as BufferSource },
        aesKey,
        cipherBytes as BufferSource
      );
      setDecryptedItem({ id: item.id, text: new TextDecoder().decode(plainBuf) });
    } catch {
      setErr('Decryption failed — check that your passphrase matches the one used when encrypting this record.');
    }
  };

  const runSandboxTx = async (txType: string, drillId?: string) => {
    setErr('');
    try {
      const res = await api.post('/eco/web3/sandbox/tx', { txType, drillId });
      setWallet(res.data.wallet);
      setMsg(`Simulated testnet operation completed (${txType}).`);
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to use the persistent Web3 testnet sandbox.');
    }
  };

  const estimatedGasEth = ((Number(gasUnits) || 21000) * (Number(gweiPrice) || 18) * 1e-9).toFixed(6);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
              APIs · Encrypted Vault · Web3 Sandbox
            </div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">API Hub, Digital Vault &amp; Web3 Forge</h1>
            <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
              Manage hashed developer API keys, encrypt sensitive certificates in your browser with AES-GCM, and practise Web3 safety in a clearly labeled simulated testnet.
            </p>
          </div>
          {!user && (
            <Link
              to="/account"
              className="inline-flex min-h-[44px] items-center rounded-lg bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] whitespace-nowrap shrink-0"
            >
              Sign in for Keys &amp; Vault
            </Link>
          )}
        </div>

        <TechTabs
          tabs={[
            { id: 'apihub', label: 'API Hub', icon: Key },
            { id: 'vault', label: 'Encrypted Digital Vault', icon: Lock },
            { id: 'web3', label: 'BlockchainVerse / Web3 Forge', icon: Blocks },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="API Hub, Vault and Web3 sections"
        />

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

        {/* API HUB */}
        {activeTab === 'apihub' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-4">
              <form onSubmit={handleCreateApiKey} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                <h2 className="font-heading text-base font-bold">Issue Developer API Key</h2>
                <input value={keyLabel} onChange={(e) => setKeyLabel(e.target.value)} placeholder="Key label (e.g. POS Webhook Sync)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
                <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                  Generate Secret Key
                </button>
                {newKeyPlaintext && (
                  <div className="rounded-xl border border-[#059669]/30 bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3 flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="truncate">{newKeyPlaintext}</span>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(newKeyPlaintext)}
                      className="shrink-0 p-1.5 cursor-pointer"
                      aria-label="Copy API key"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                )}
              </form>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                <h2 className="font-heading text-base font-bold">Live Endpoint Explorer</h2>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => testLiveApi('/health')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 font-mono text-xs cursor-pointer">
                    <Play size={12} /> GET /api/health
                  </button>
                  <button type="button" onClick={() => testLiveApi('/eco/signals')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 font-mono text-xs cursor-pointer">
                    <Play size={12} /> GET /api/eco/signals
                  </button>
                  <button type="button" onClick={() => testLiveApi('/eco/civictech')} className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 font-mono text-xs cursor-pointer">
                    <Play size={12} /> GET /api/eco/civictech
                  </button>
                </div>
                {testResult && (
                  <pre className="max-h-56 overflow-auto rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 font-mono text-[11px]">
                    {testResult}
                  </pre>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              <div className="border-b border-[#E2E8F0] dark:border-[#1E252E] px-5 py-3.5 text-sm font-bold">
                Active &amp; Revoked Keys ({keys.length})
              </div>
              {keys.length === 0 ? (
                <div className="p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No API keys issued yet. Only SHA-256 hashes are stored server-side.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                  {keys.map((k) => (
                    <div key={k.id} className="p-4 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold">{k.label}</div>
                        <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {k.key_prefix} · {k.rate_limit_per_min} req/min · {k.revoked ? 'REVOKED' : 'ACTIVE'}
                        </div>
                      </div>
                      {!k.revoked && (
                        <button type="button" onClick={() => handleRevokeKey(k.id)} className="text-xs font-semibold text-[#B91C1C] cursor-pointer">
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DIGITAL VAULT */}
        {activeTab === 'vault' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleEncryptAndStore} className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <div className="flex items-center gap-2">
                <ShieldCheck size={16} className="text-[#059669] dark:text-[#10B981]" />
                <h2 className="font-heading text-base font-bold">Client-Encrypted Vault (AES-256-GCM)</h2>
              </div>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                Records are encrypted inside your browser via PBKDF2 + AES-GCM before storage. Keep your passphrase safely — forgotten passphrases cannot be recovered by TECHNOVA.
              </p>
              <input value={vaultTitle} onChange={(e) => setVaultTitle(e.target.value)} placeholder="Record title (e.g. CAC Certificate Number)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <select value={vaultCategory} onChange={(e) => setVaultCategory(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                <option>CAC / Business Record</option>
                <option>Academic Certificate / Transcript</option>
                <option>Project Handover / Domain Details</option>
              </select>
              <textarea rows={3} value={vaultSecret} onChange={(e) => setVaultSecret(e.target.value)} placeholder="Sensitive text, certificate IDs, or recovery reference..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
              <input type="password" value={vaultPassphrase} onChange={(e) => setVaultPassphrase(e.target.value)} placeholder="Encryption passphrase (min 6 chars, stays in browser)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <input value={vaultHint} onChange={(e) => setVaultHint(e.target.value)} placeholder="Optional non-secret recovery hint" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                Encrypt &amp; Store Record
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
                <div className="border-b border-[#E2E8F0] dark:border-[#1E252E] px-5 py-3.5 text-sm font-bold">
                  Stored Ciphertext Records ({vaultItems.length})
                </div>
                {vaultItems.length === 0 ? (
                  <div className="p-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                    No encrypted items stored yet. Enter your passphrase on the left to encrypt and unlock records.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2E8F0] dark:divide-[#1E252E]">
                    {vaultItems.map((it) => (
                      <div key={it.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-semibold">{it.title}</div>
                            <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {it.category} {it.recovery_hint ? `· Hint: ${it.recovery_hint}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDecryptItem(it)}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3 text-xs font-semibold cursor-pointer"
                          >
                            <Unlock size={13} />
                            <span>Decrypt Locally</span>
                          </button>
                        </div>
                        {decryptedItem?.id === it.id && (
                          <pre className="rounded-xl bg-[#ECFDF5] dark:bg-[#10B981]/10 p-3 font-mono text-xs text-[#059669] dark:text-[#34D399] whitespace-pre-wrap">
                            {decryptedItem.text}
                          </pre>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* BLOCKCHAINVERSE / WEB3 FORGE */}
        {activeTab === 'web3' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#B45309]/30 bg-[#FFFBEB] dark:bg-[#F59E0B]/10 p-4 text-xs text-[#92400E] dark:text-[#FCD34D]">
              Educational Simulated Testnet Sandbox — Balances and transactions below are strictly simulated for learning Web3 safety &amp; gas concepts, and are NOT financial advice or real assets. TECHNOVA will NEVER ask for real wallet seed phrases or private keys.
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
                <h2 className="font-heading text-base font-bold">Simulated Testnet Wallet &amp; Safety Drills</h2>
                {wallet ? (
                  <div className="space-y-3 text-xs">
                    <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] break-all">
                      Mock Address: {wallet.mock_address}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-3">
                        <div className="text-[#64748B]">Sim ETH</div>
                        <div className="font-mono text-lg font-bold tabular-nums">{wallet.mock_eth_balance} tETH</div>
                      </div>
                      <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-3">
                        <div className="text-[#64748B]">Sim NOVA</div>
                        <div className="font-mono text-lg font-bold tabular-nums">{wallet.mock_nova_balance} NOVA</div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => runSandboxTx('mint_mock_nft')} className="min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                        Mint Mock Certificate NFT
                      </button>
                      <button type="button" onClick={() => runSandboxTx('swap_eth_to_nova')} className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer">
                        Sim Swap 0.1 tETH → 250 NOVA
                      </button>
                      <button type="button" onClick={() => runSandboxTx('faucet_reset')} className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-4 text-xs font-semibold cursor-pointer">
                        Reset Testnet Faucet
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Sign in to launch your persistent educational testnet sandbox.
                  </p>
                )}
              </div>

              <div className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-4">
                <h2 className="font-heading text-base font-bold">EVM Gas Cost &amp; Wallet Safety Lab</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] mb-1">Gas Units (21,000 base transfer)</label>
                    <input type="number" value={gasUnits} onChange={(e) => setGasUnits(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-mono" />
                  </div>
                  <div>
                    <label className="block text-[11px] mb-1">Gas Price (Gwei)</label>
                    <input type="number" value={gweiPrice} onChange={(e) => setGweiPrice(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-mono" />
                  </div>
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                  Estimated Fee: {estimatedGasEth} ETH
                </div>
                <div className="text-xs text-[#475569] dark:text-[#94A3B8] space-y-1.5 border-t border-[#E2E8F0] dark:border-[#1E252E] pt-3">
                  <div>· Never sign unlimited token approvals (`approve(MAX_UINT256)`) on unfamiliar dApps.</div>
                  <div>· Blockchain transactions are irreversible; inspect target contract addresses character by character.</div>
                  <div>· Never type a 12-word or 24-word recovery seed phrase into any website form.</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default DevForgePage;
