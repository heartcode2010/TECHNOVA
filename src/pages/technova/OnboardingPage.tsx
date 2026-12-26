import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, GraduationCap, Briefcase, Radar, ArrowRight, Check } from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import { useAppStore, type UserGoal } from '../../store/appStore';
import heroIllustration from '../../assets/images/technova_onboarding_hero_1796769602323.jpg';

const NIGERIAN_STATES = [
  'Lagos',
  'FCT Abuja',
  'Rivers',
  'Akwa Ibom',
  'Oyo',
  'Kano',
  'Enugu',
  'Ogun',
  'Kaduna',
  'Anambra',
  'Edo',
  'Cross River',
  'Delta',
  'Other State',
];

const GOALS: Array<{ id: UserGoal; title: string; detail: string; route: string; icon: React.ElementType }> = [
  {
    id: 'protect',
    title: 'Protect phone, bank alerts & websites',
    detail: 'Start with ScamShield fraud checks and the HEARTCODE Scanner.',
    route: '/scamshield',
    icon: ShieldCheck,
  },
  {
    id: 'learn',
    title: 'Learn practical cybersecurity skills',
    detail: 'Build XP and complete Phishing Lab drills in Cyber Academy.',
    route: '/academy',
    icon: GraduationCap,
  },
  {
    id: 'business',
    title: 'Manage Naira invoices & small business',
    detail: 'Track customer orders and WhatsApp summaries in Launchpad.',
    route: '/launchpad',
    icon: Briefcase,
  },
  {
    id: 'opportunities',
    title: 'Find verified fellowships & grants',
    detail: 'Save real opportunities and build proof-of-work evidence.',
    route: '/opportunities',
    icon: Radar,
  },
];

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { account, primaryGoal, lowDataMode, setLowDataMode, completeOnboarding, addNotification, triggerHaptic } =
    useAppStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<UserGoal>(primaryGoal);
  const [fullName, setFullName] = useState(account.fullName);
  const [state, setState] = useState(account.state);
  const [imgFailed, setImgFailed] = useState(false);

  const handleFinish = () => {
    triggerHaptic();
    completeOnboarding(goal, {
      fullName: fullName.trim() || 'TECHNOVA User',
      state,
    });
    addNotification({
      title: 'Workspace personalized',
      detail: `Primary goal set to "${GOALS.find((g) => g.id === goal)?.title}". Saved locally on this device.`,
      category: 'security',
      route: GOALS.find((g) => g.id === goal)?.route || '/',
    });
    navigate(GOALS.find((g) => g.id === goal)?.route || '/');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-2xl px-4 py-6 sm:py-10 space-y-6">
        {/* Step Progress Indicator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            <span>Step {step} of 3</span>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-[#059669] dark:text-[#10B981] font-semibold cursor-pointer min-h-[36px]"
            >
              Skip for now
            </button>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0] dark:bg-[#1E252E]">
            <div
              className="h-full bg-[#059669] dark:bg-[#10B981] transition-all duration-200"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] overflow-hidden">
          {step === 1 && (
            <div>
              {!lowDataMode && !imgFailed && (
                <div className="h-52 sm:h-64 w-full bg-[#F1F5F9] dark:bg-[#151B24]">
                  <img
                    src={heroIllustration}
                    alt="TECHNOVA guided onboarding artwork"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="p-6 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#059669] dark:text-[#10B981]">
                  Nigeria-First Digital Ecosystem
                </div>
                <h1 className="font-heading text-2xl font-bold">From digital survival to lasting outcomes.</h1>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  TECHNOVA brings fraud defence, practical cybersecurity education, technical support, verified grants, and Naira business ledgers into one fast mobile workspace.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setStep(2);
                  }}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  <span>Choose Your First Goal</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="p-6 space-y-5">
              <div>
                <h1 className="font-heading text-xl font-bold">What brings you to TECHNOVA today?</h1>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  You can still access every tool freely at any time.
                </p>
              </div>

              <div className="space-y-2.5">
                {GOALS.map((g) => {
                  const Icon = g.icon;
                  const selected = goal === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic();
                        setGoal(g.id);
                      }}
                      className={`w-full text-left flex min-h-[64px] items-start gap-3.5 rounded-xl border p-4 transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#059669] dark:border-[#10B981] bg-[#ECFDF5] dark:bg-[#10B981]/10'
                          : 'border-[#E2E8F0] dark:border-[#1E252E] hover:bg-[#F8FAFC] dark:hover:bg-[#151B24]'
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FFFFFF] dark:bg-[#090B0E] border border-[#E2E8F0] dark:border-[#1E252E] text-[#059669] dark:text-[#10B981]">
                        <Icon size={17} />
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold">{g.title}</div>
                        <div className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">{g.detail}</div>
                      </div>
                      {selected && <Check size={18} className="shrink-0 text-[#059669] dark:text-[#10B981] mt-1" />}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] text-sm font-medium cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic();
                    setStep(3);
                  }}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="p-6 space-y-5">
              <div>
                <h1 className="font-heading text-xl font-bold">Local preferences</h1>
                <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Stored locally on your device. No server registration required to start.
                </p>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Display Name</span>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Adaeze Okafor"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Nigerian State</span>
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                  >
                    {NIGERIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex min-h-[52px] items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] p-3.5 cursor-pointer">
                  <div>
                    <div className="text-sm font-semibold">Low-Data Mode</div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                      Skip large editorial banners to save mobile data
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={lowDataMode}
                    onChange={(e) => setLowDataMode(e.target.checked)}
                    className="h-5 w-5 accent-[#059669]"
                  />
                </label>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="min-h-[48px] px-4 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] text-sm font-medium cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  <Check size={16} />
                  <span>Start Using TECHNOVA</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default OnboardingPage;
