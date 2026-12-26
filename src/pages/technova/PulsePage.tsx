import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Radio,
  Tag,
  Wifi,
  Zap,
  Landmark,
  MapPin,
  Lightbulb,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import TechTabs from '../../components/TechTabs';
import api from '../../services/api';

type PulseTab = 'pulse' | 'pricewatch' | 'netpulse' | 'powerpulse' | 'civictech' | 'directory' | 'innovation';

interface SignalRow {
  id: string;
  author_name: string;
  signal_type: string;
  state_location: string;
  lga_area: string;
  subject: string;
  value_text: string;
  price_ngn: number | null;
  source_note: string;
  confidence_note: string;
  created_at: string;
}

interface DirectoryRow {
  id: string;
  business_name: string;
  category: string;
  state_location: string;
  city: string;
  skills: string;
  phone_masked: string;
  website: string;
  verification_status: string;
  verification_note: string;
}

interface InnovationChallenge {
  id: string;
  org_name: string;
  title: string;
  sector: string;
  prize_ngn: number;
  deadline: string;
  brief: string;
}

interface CivicPortal {
  id: string;
  agency: string;
  service: string;
  officialUrl: string;
  feeGuidance: string;
  checklist: string[];
}

export const PulsePage: React.FC<{ initialTab?: PulseTab }> = ({ initialTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();

  const tabFromUrl = (searchParams.get('tab') as PulseTab | null) || initialTab || 'pulse';
  const [activeTab, setActiveTab] = useState<PulseTab>(
    ['pulse', 'pricewatch', 'netpulse', 'powerpulse', 'civictech', 'directory', 'innovation'].includes(tabFromUrl)
      ? tabFromUrl
      : 'pulse'
  );

  const [signals, setSignals] = useState<SignalRow[]>([]);
  const [directory, setDirectory] = useState<DirectoryRow[]>([]);
  const [challenges, setChallenges] = useState<InnovationChallenge[]>([]);
  const [civicPortals, setCivicPortals] = useState<CivicPortal[]>([]);

  // Live latency test in NetPulse
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [pingLoading, setPingLoading] = useState(false);

  // PowerPulse Inverter Calculator
  const [loadWatts, setLoadWatts] = useState('450');
  const [backupHours, setBackupHours] = useState('6');
  const [batteryVolts, setBatteryVolts] = useState('12');

  // Shared signal submit form (PriceWatch, NetPulse, PowerPulse)
  const [sigState, setSigState] = useState('Lagos');
  const [sigArea, setSigArea] = useState('');
  const [sigSubject, setSigSubject] = useState('');
  const [sigValue, setSigValue] = useState('');
  const [sigPrice, setSigPrice] = useState('');
  const [sigSource, setSigSource] = useState('');

  // Directory submit
  const [dirName, setDirName] = useState('');
  const [dirCat, setDirCat] = useState('Laptop & Phone Repair');
  const [dirState, setDirState] = useState('Akwa Ibom');
  const [dirCity, setDirCity] = useState('Uyo');
  const [dirSkills, setDirSkills] = useState('');
  const [dirPhone, setDirPhone] = useState('');

  // Innovation submit
  const [selChallengeId, setSelChallengeId] = useState('');
  const [solTitle, setSolTitle] = useState('');
  const [solSummary, setSolSummary] = useState('');

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = () => {
    api.get('/eco/signals').then((r) => setSignals(r.data.signals || [])).catch(() => {});
    api.get('/eco/directory').then((r) => setDirectory(r.data.listings || [])).catch(() => {});
    api.get('/eco/civictech').then((r) => setCivicPortals(r.data.portals || [])).catch(() => {});
    api
      .get('/eco/innovation')
      .then((r) => {
        const list = (r.data.challenges || []) as InnovationChallenge[];
        setChallenges(list);
        if (list.length && !selChallengeId) setSelChallengeId(list[0].id);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const q = searchParams.get('tab') as PulseTab | null;
    if (q && ['pulse', 'pricewatch', 'netpulse', 'powerpulse', 'civictech', 'directory', 'innovation'].includes(q)) {
      setActiveTab(q);
    } else if (!q && initialTab) {
      setActiveTab(initialTab);
    }
  }, [searchParams, initialTab]);

  const switchTab = (t: PulseTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
    setErr('');
    setMsg('');
  };

  const runLiveLatency = async () => {
    setPingLoading(true);
    try {
      const start = performance.now();
      await api.get('/eco/ping');
      const end = performance.now();
      setPingMs(Math.round(end - start));
    } catch {
      setErr('Unable to measure latency right now.');
    } finally {
      setPingLoading(false);
    }
  };

  const submitSignal = async (signalType: string, e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/eco/signals', {
        signalType,
        stateLocation: sigState,
        lgaArea: sigArea,
        subject: sigSubject,
        valueText: sigValue,
        priceNgn: sigPrice ? Number(sigPrice) : null,
        sourceNote: sigSource || 'Crowdsourced entry',
      });
      setSigSubject('');
      setSigValue('');
      setSigPrice('');
      setMsg('Community signal recorded.');
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Unable to submit signal.');
    }
  };

  const submitDirectory = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/eco/directory', {
        businessName: dirName,
        category: dirCat,
        stateLocation: dirState,
        city: dirCity,
        skills: dirSkills,
        phoneMasked: dirPhone,
      });
      setDirName('');
      setDirSkills('');
      setMsg('Directory listing added (marked Self-Listed).');
      loadAll();
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to register in Local Tech Directory.');
    }
  };

  const submitInnovation = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.post('/eco/innovation/submit', {
        challengeId: selChallengeId,
        solutionTitle: solTitle,
        summary: solSummary,
      });
      setSolTitle('');
      setSolSummary('');
      setMsg('Innovation challenge proposal submitted.');
    } catch (error: any) {
      setErr(error?.response?.data?.message || 'Sign in first to submit a challenge solution.');
    }
  };

  // Inverter battery calculation (real formula: Ah = (W * Hours) / (V * 0.85 inverter eff * 0.8 usable DoD))
  const wNum = Math.max(50, Number(loadWatts) || 0);
  const hNum = Math.max(1, Number(backupHours) || 1);
  const vNum = Math.max(12, Number(batteryVolts) || 12);
  const requiredAh = Math.ceil((wNum * hNum) / (vNum * 0.68));

  const filteredSignals = signals.filter((s) =>
    activeTab === 'pulse'
      ? s.signal_type === 'news_advisory'
      : activeTab === 'pricewatch'
        ? s.signal_type === 'pricewatch'
        : activeTab === 'netpulse'
          ? s.signal_type === 'netpulse'
          : activeTab === 'powerpulse'
            ? s.signal_type === 'powerpulse'
            : true
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
      <Header />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 lg:px-8 space-y-6 pb-24 md:pb-10">
        <div>
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
            Signals · Infrastructure · Civic Directory
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">Pulse, PriceWatch, Net &amp; Power, CivicTech</h1>
          <p className="text-xs sm:text-sm text-[#475569] dark:text-[#94A3B8]">
            Nigeria-first crowdsourced telemetry, Naira price quotes, latency &amp; inverter sizing tools, official .gov.ng guides, local directory, and innovation bounties.
          </p>
        </div>

        <TechTabs
          tabs={[
            { id: 'pulse', label: 'TECHNOVA Pulse', icon: Radio },
            { id: 'pricewatch', label: 'PriceWatch (₦)', icon: Tag },
            { id: 'netpulse', label: 'NetPulse', icon: Wifi },
            { id: 'powerpulse', label: 'PowerPulse', icon: Zap },
            { id: 'civictech', label: 'CivicTech (.gov.ng)', icon: Landmark },
            { id: 'directory', label: 'Local Tech Directory', icon: MapPin },
            { id: 'innovation', label: 'Open Innovation', icon: Lightbulb },
          ]}
          activeId={activeTab}
          onChange={switchTab}
          ariaLabel="Pulse, PriceWatch, NetPulse, PowerPulse and CivicTech sections"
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

        {/* PULSE / PRICEWATCH / NETPULSE / POWERPULSE */}
        {['pulse', 'pricewatch', 'netpulse', 'powerpulse'].includes(activeTab) && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-4">
              {activeTab === 'netpulse' && (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                  <h2 className="font-heading text-base font-bold">Real Browser Latency Test</h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Measures real HTTP round-trip response time from your current connection to TECHNOVA.
                  </p>
                  <button
                    type="button"
                    onClick={runLiveLatency}
                    disabled={pingLoading}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-4 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer"
                  >
                    <Wifi size={14} />
                    <span>{pingLoading ? 'Measuring...' : 'Run Live Latency Ping'}</span>
                  </button>
                  {pingMs !== null && (
                    <div className="font-mono text-lg font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                      Round-trip Latency: {pingMs} ms
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'powerpulse' && (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                  <h2 className="font-heading text-base font-bold">Inverter &amp; Battery Sizing Calculator</h2>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] mb-1">Load (Watts)</label>
                      <input type="number" value={loadWatts} onChange={(e) => setLoadWatts(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2.5 text-xs font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1">Hours</label>
                      <input type="number" value={backupHours} onChange={(e) => setBackupHours(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2.5 text-xs font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] mb-1">System (V)</label>
                      <select value={batteryVolts} onChange={(e) => setBatteryVolts(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-2 text-xs font-mono">
                        <option value="12">12V</option>
                        <option value="24">24V</option>
                        <option value="48">48V</option>
                      </select>
                    </div>
                  </div>
                  <div className="font-mono text-sm font-bold tabular-nums text-[#059669] dark:text-[#10B981]">
                    Estimated Battery Bank: ~{requiredAh} Ah @ {vNum}V (lithium/tubular sizing)
                  </div>
                </div>
              )}

              <form
                onSubmit={(e) =>
                  submitSignal(activeTab === 'pulse' ? 'news_advisory' : activeTab, e)
                }
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
              >
                <h2 className="font-heading text-base font-bold">
                  Log {activeTab === 'pricewatch' ? 'PriceWatch Quote' : activeTab === 'netpulse' ? 'ISP Report' : activeTab === 'powerpulse' ? 'Grid / Feeder Update' : 'Verified Advisory'}
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <input value={sigState} onChange={(e) => setSigState(e.target.value)} placeholder="State" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                  <input value={sigArea} onChange={(e) => setSigArea(e.target.value)} placeholder="LGA / City" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                </div>
                <input value={sigSubject} onChange={(e) => setSigSubject(e.target.value)} placeholder="Item, ISP, Feeder, or Topic" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
                {activeTab === 'pricewatch' && (
                  <input type="number" value={sigPrice} onChange={(e) => setSigPrice(e.target.value)} placeholder="Observed Price (₦)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-mono" />
                )}
                <textarea rows={2} value={sigValue} onChange={(e) => setSigValue(e.target.value)} placeholder="Details, specs, latency, or supply note..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
                <input value={sigSource} onChange={(e) => setSigSource(e.target.value)} placeholder="Source vendor / context" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                  Submit Report
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              {filteredSignals.map((sig) => (
                <div key={sig.id} className="p-5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-heading text-sm font-bold">{sig.subject}</div>
                    {sig.price_ngn !== null && (
                      <span className="font-mono text-sm font-bold tabular-nums text-[#059669] dark:text-[#10B981] shrink-0">
                        ₦{sig.price_ngn.toLocaleString('en-NG')}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{sig.value_text}</p>
                  <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    {sig.state_location} {sig.lga_area ? `(${sig.lga_area})` : ''} · {sig.source_note} · {sig.confidence_note}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CIVICTECH NAVIGATOR */}
        {activeTab === 'civictech' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#B45309]/30 bg-[#FFFBEB] dark:bg-[#F59E0B]/10 p-4 text-xs text-[#92400E] dark:text-[#FCD34D]">
              Official Public Resource Directory — TECHNOVA does NOT impersonate any government agency. Always complete filings only on official `.gov.ng` domains.
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {civicPortals.map((cp) => (
                <div key={cp.id} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3">
                  <div className="font-mono text-[11px] text-[#059669] dark:text-[#10B981]">{cp.agency}</div>
                  <h2 className="font-heading text-base font-bold">{cp.service}</h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{cp.feeGuidance}</p>
                  <ul className="space-y-1.5 text-xs text-[#475569] dark:text-[#94A3B8]">
                    {cp.checklist.map((c) => (
                      <li key={c}>· {c}</li>
                    ))}
                  </ul>
                  <a
                    href={cp.officialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[#059669] dark:text-[#10B981] hover:underline"
                  >
                    <span>Visit Official Portal ({cp.officialUrl})</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LOCAL TECH DIRECTORY */}
        {activeTab === 'directory' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={submitDirectory} className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Add Your Tech Service / Studio</h2>
              <input value={dirName} onChange={(e) => setDirName(e.target.value)} placeholder="Business or Practitioner Name" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input value={dirCat} onChange={(e) => setDirCat(e.target.value)} placeholder="Category" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
                <input value={dirState} onChange={(e) => setDirState(e.target.value)} placeholder="State" className="min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              </div>
              <input value={dirCity} onChange={(e) => setDirCity(e.target.value)} placeholder="City / Area" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <input value={dirSkills} onChange={(e) => setDirSkills(e.target.value)} placeholder="Core skills (e.g. Board repair, React, Inverter setup)" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <input value={dirPhone} onChange={(e) => setDirPhone(e.target.value)} placeholder="Contact phone or website" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs" />
              <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                Publish Directory Listing
              </button>
            </form>

            <div className="lg:col-span-7 divide-y divide-[#E2E8F0] dark:divide-[#1E252E] rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden h-fit">
              {directory.map((d) => (
                <div key={d.id} className="p-5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-heading text-sm font-bold">{d.business_name}</div>
                    <span className="font-mono text-[11px] text-[#059669] dark:text-[#10B981]">{d.verification_status}</span>
                  </div>
                  <div className="text-xs text-[#475569] dark:text-[#94A3B8]">
                    {d.category} · {d.city}, {d.state_location} · {d.skills}
                  </div>
                  <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">{d.verification_note}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* OPEN INNOVATION EXCHANGE */}
        {activeTab === 'innovation' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-3">
              {challenges.map((ch) => (
                <div key={ch.id} className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading text-base font-bold">{ch.title}</h2>
                    <span className="font-mono text-sm font-bold tabular-nums text-[#059669] dark:text-[#10B981] shrink-0">
                      ₦{ch.prize_ngn.toLocaleString('en-NG')}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Sponsor: {ch.org_name} · Sector: {ch.sector} · Deadline: {ch.deadline}
                  </div>
                  <p className="text-xs text-[#475569] dark:text-[#94A3B8] leading-relaxed">{ch.brief}</p>
                </div>
              ))}
            </div>

            <form onSubmit={submitInnovation} className="lg:col-span-6 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 h-fit">
              <h2 className="font-heading text-base font-bold">Submit Team Solution</h2>
              <select value={selChallengeId} onChange={(e) => setSelChallengeId(e.target.value)} className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs">
                {challenges.map((ch) => (
                  <option key={ch.id} value={ch.id}>{ch.title}</option>
                ))}
              </select>
              <input value={solTitle} onChange={(e) => setSolTitle(e.target.value)} placeholder="Solution name" className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-sm" />
              <textarea rows={3} value={solSummary} onChange={(e) => setSolSummary(e.target.value)} placeholder="Architecture summary, bandwidth size, and impact..." className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] p-3 text-xs" />
              <button type="submit" className="inline-flex min-h-[44px] items-center rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-xs font-semibold text-white dark:text-[#06150E] cursor-pointer">
                Submit Innovation Entry
              </button>
            </form>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default PulsePage;
