import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  LogOut,
  Settings,
  UserCheck,
  Shield,
  CreditCard,
  ShoppingBag,
  Users,
  GraduationCap,
  Building2,
  KeyRound,
} from 'lucide-react';
import Header from '../../components/Header';
import Footer from '../../components/Footer';
import api from '../../services/api';
import { useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import SecurityControlsPanel from '../../components/SecurityControlsPanel';
import PublicProfileEditor from '../../components/PublicProfileEditor';
import avatarDefault from '../../assets/images/profile_avatar_default_1796769602545.jpg';

const STATES = [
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
  'Delta',
  'Other State',
];

export const AccountPage: React.FC = () => {
  const { updateAccount, addNotification, triggerHaptic } = useAppStore();
  const { user, loading, adminBootstrap, registerWithEmail, loginWithEmail, loginWithGoogle, logout, refreshMe, claimAdmin } =
    useAuthStore();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('+234 ');
  const [authState, setAuthState] = useState('Lagos');
  const [authReferral, setAuthReferral] = useState('');
  const [authError, setAuthError] = useState('');

  // Profile fields when authenticated
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+234 ');
  const [state, setState] = useState('Lagos');
  const [focusRole, setFocusRole] = useState('Builder & Learner');
  const [savedNotice, setSavedNotice] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Admin claim
  const [adminPasscode, setAdminPasscode] = useState('');
  const [adminClaimMsg, setAdminClaimMsg] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      setAuthReferral(ref.toUpperCase());
      setAuthMode('register');
    }
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || '');
      setPhone(user.phone || '+234 ');
      setState(user.state || 'Lagos');
      setFocusRole(user.focus_role || 'Builder & Learner');
      updateAccount({
        signedIn: true,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
        state: user.state,
        role: user.focus_role,
      });
    }
  }, [user, updateAccount]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    triggerHaptic();
    try {
      if (authMode === 'register') {
        await registerWithEmail({
          email: authEmail,
          password: authPassword,
          fullName: authName,
          phone: authPhone,
          state: authState,
          referralCode: authReferral || undefined,
        });
        addNotification({
          title: 'Welcome to TECHNOVA',
          detail: 'Account created with 25 starter AI credits.',
          category: 'security',
          route: '/billing',
        });
      } else {
        await loginWithEmail(authEmail, authPassword);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Authentication failed.');
      setAuthError(msg);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    triggerHaptic();
    try {
      await loginWithGoogle();
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    triggerHaptic();
    try {
      await api.patch('/auth/profile', {
        fullName,
        phone,
        state,
        focusRole,
      });
      await refreshMe();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not update profile.';
      setProfileError(msg);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminClaimMsg('');
    try {
      await claimAdmin(adminPasscode || undefined);
      setAdminClaimMsg('Administrator role granted.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Could not claim administrator access.';
      setAdminClaimMsg(msg);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#090B0E] text-[#0F172A] dark:text-[#F8FAFC]">
      <Header />

      <main className="animate-screen-enter flex-1 mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 space-y-6">
        {/* Identity Summary Header */}
        <section className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#E2E8F0] dark:border-[#1E252E] bg-[#ECFDF5] dark:bg-[#10B981]/15 flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src={avatarDefault}
                  alt={user?.full_name || 'TECHNOVA User'}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-heading text-lg font-bold text-[#059669] dark:text-[#10B981]">
                  {(user?.full_name || 'T').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-heading text-lg font-bold truncate">
                {user ? user.full_name : 'Sign in to TECHNOVA'}
              </h1>
              {user ? (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                  {user.email} · Tier: {user.subscription_tier.toUpperCase()} · {user.ai_credits_balance} AI Credits
                  {user.role === 'admin' ? ' · Administrator' : ''}
                </p>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  One account across Subscriptions, AI Credits, Marketplace, Affiliates &amp; Certifications
                </p>
              )}
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic();
                void logout();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] px-3.5 text-xs font-semibold text-[#B91C1C] dark:text-[#EF4444] hover:bg-[#FEF2F2] dark:hover:bg-[#EF4444]/10 cursor-pointer shrink-0"
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          )}
        </section>

        {!user ? (
          <section className="grid gap-6 md:grid-cols-12 items-start">
            <div className="md:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F8FAFC] dark:bg-[#090B0E]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                  }}
                  className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    authMode === 'login'
                      ? 'bg-[#FFFFFF] dark:bg-[#11151B] text-[#0F172A] dark:text-white shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                  }}
                  className={`flex-1 min-h-[40px] rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    authMode === 'register'
                      ? 'bg-[#FFFFFF] dark:bg-[#11151B] text-[#0F172A] dark:text-white shadow-sm'
                      : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3.5">
                {authMode === 'register' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Full Name</span>
                    <input
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      required
                      placeholder="Adaeze Okafor"
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                    />
                  </label>
                )}

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Email Address</span>
                  <input
                    type="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                    Password {authMode === 'register' ? '(min 8 characters)' : ''}
                  </span>
                  <input
                    type="password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    required
                    minLength={authMode === 'register' ? 8 : 1}
                    placeholder="••••••••"
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
                  />
                </label>

                {authMode === 'register' && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Phone (+234)</span>
                      <input
                        type="tel"
                        value={authPhone}
                        onChange={(e) => setAuthPhone(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 font-mono text-xs outline-none focus:border-[#059669]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">State</span>
                      <select
                        value={authState}
                        onChange={(e) => setAuthState(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]"
                      >
                        {STATES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                )}

                {authMode === 'register' && (
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                      Affiliate Referral Code (Optional)
                    </span>
                    <input
                      value={authReferral}
                      onChange={(e) => setAuthReferral(e.target.value.toUpperCase())}
                      placeholder="TN-XXXXXX"
                      className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 font-mono text-xs outline-none focus:border-[#059669]"
                    />
                  </label>
                )}

                {authError && (
                  <p className="rounded-xl border border-[#B91C1C]/30 bg-[#FEF2F2] dark:bg-[#EF4444]/10 p-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] rounded-xl bg-[#059669] dark:bg-[#10B981] text-sm font-semibold text-white dark:text-[#06150E] disabled:opacity-50 cursor-pointer"
                >
                  {loading
                    ? 'Please wait...'
                    : authMode === 'register'
                    ? 'Create Account (+25 Free AI Credits)'
                    : 'Sign In with Email'}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#E2E8F0] dark:border-[#1E252E]" />
                <span className="mx-3 shrink-0 text-[11px] text-[#64748B] dark:text-[#94A3B8]">or continue with</span>
                <div className="flex-grow border-t border-[#E2E8F0] dark:border-[#1E252E]" />
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleLogin}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] text-sm font-semibold hover:border-[#059669]/50 cursor-pointer"
              >
                <span>Continue with Google</span>
              </button>
            </div>

            <div className="md:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3 text-xs text-[#475569] dark:text-[#94A3B8]">
              <h2 className="font-heading text-sm font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                Included on Free Signup
              </h2>
              <ul className="space-y-2 leading-relaxed">
                <li>· 25 monthly free AI credits for CyberVerse explanations &amp; Cyber Academy tutoring.</li>
                <li>· Server-verified wallet ledger &amp; unique affiliate referral code.</li>
                <li>· Access to manual bank transfer checkout for Plus, Pro, Credit Packs, Courses &amp; Marketplace items.</li>
                <li>· Genuine verifiable certificates recorded cleanly under your identity.</li>
              </ul>
            </div>
          </section>
        ) : (
          <>
            {/* Wallet & Commercial Quick Strips */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Subscription Tier</div>
                <div className="mt-1 font-heading text-base font-bold uppercase text-[#059669] dark:text-[#10B981]">
                  {user.subscription_tier}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">AI Credits</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">{user.ai_credits_balance}</div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Wallet Balance</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  ₦{user.wallet_balance_ngn.toLocaleString('en-NG')}
                </div>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-4">
                <div className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">Affiliate + Sales</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums">
                  ₦{(user.affiliate_earnings_ngn + user.marketplace_earnings_ngn).toLocaleString('en-NG')}
                </div>
              </div>
            </section>

            {/* Profile Edit Form */}
            <form
              onSubmit={handleProfileSave}
              className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 sm:p-6 space-y-4"
            >
              <div className="font-heading text-base font-bold">Profile &amp; Account Details</div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Full Name</span>
                  <input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Nigerian Phone</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm font-mono outline-none focus:border-[#059669]"
                  />
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">State</span>
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]"
                  >
                    {STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Primary Role / Focus</span>
                  <input
                    value={focusRole}
                    onChange={(e) => setFocusRole(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3.5 text-sm outline-none focus:border-[#059669]"
                  />
                </label>
              </div>

              {profileError && <p className="text-xs text-[#B91C1C]">{profileError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] dark:text-[#10B981]">
                    <CheckCircle2 size={15} /> Updated on server
                  </span>
                ) : (
                  <span className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Referral Code: {user.referral_code}
                  </span>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[#059669] dark:bg-[#10B981] px-5 text-sm font-semibold text-white dark:text-[#06150E] cursor-pointer"
                >
                  Save Profile
                </button>
              </div>
            </form>

            {/* Admin Bootstrap Card (if not admin yet & unclaimed or passcode enabled) */}
            {user.role !== 'admin' && (!adminBootstrap.claimed || adminBootstrap.envPasscodeSet) && (
              <form
                onSubmit={handleClaimAdmin}
                className="rounded-2xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] p-5 space-y-3"
              >
                <div className="flex items-center gap-2 font-heading text-sm font-bold">
                  <KeyRound size={16} className="text-[#059669] dark:text-[#10B981]" />
                  <span>First-Run Administrator Setup</span>
                </div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {adminBootstrap.envPasscodeSet
                    ? 'Enter your configured server ADMIN_PASSCODE to unlock the Administrator Control Centre.'
                    : 'No administrator has claimed this instance yet. Claim primary administrator access to manage bank accounts, verify manual transfers, and configure pricing.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {adminBootstrap.envPasscodeSet && (
                    <input
                      type="password"
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      placeholder="ADMIN_PASSCODE"
                      className="min-h-[42px] rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#090B0E] px-3 text-xs font-mono"
                    />
                  )}
                  <button
                    type="submit"
                    className="min-h-[42px] rounded-xl border border-[#059669] dark:border-[#10B981] px-4 text-xs font-semibold text-[#059669] dark:text-[#10B981] cursor-pointer"
                  >
                    Claim Administrator Role
                  </button>
                </div>
                {adminClaimMsg && <p className="text-xs font-medium">{adminClaimMsg}</p>}
              </form>
            )}

            {/* Ecosystem Navigation */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { to: '/billing', label: 'Billing & Wallet', sub: 'Plans, AI credits & transfers', icon: CreditCard },
                { to: '/marketplace', label: 'Marketplace', sub: 'Courses, code & digital products', icon: ShoppingBag },
                { to: '/affiliates', label: 'Affiliate Network', sub: 'Referral link & 20% payouts', icon: Users },
                { to: '/education', label: 'Courses & Certificates', sub: 'Exams & verifiable credentials', icon: GraduationCap },
                { to: '/organizations', label: 'Organizations', sub: 'Schools, academies & SME teams', icon: Building2 },
                { to: '/portfolio', label: 'Proof-of-Work Portfolio', sub: 'Projects & Academy credentials', icon: UserCheck },
                { to: '/settings', label: 'Preferences & Data', sub: 'Theme, Low-Data mode, JSON export', icon: Settings },
                ...(user.role === 'admin'
                  ? [{ to: '/admin', label: 'Admin Control Centre', sub: 'Verify payments & analytics', icon: Shield }]
                  : []),
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex min-h-[60px] items-center gap-3 rounded-xl border border-[#E2E8F0] dark:border-[#1E252E] bg-[#FFFFFF] dark:bg-[#11151B] px-4 py-3 hover:border-[#059669]/40"
                  >
                    <Icon size={18} className="shrink-0 text-[#059669] dark:text-[#10B981]" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.label}</div>
                      <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{item.sub}</div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {/* Public Builder & Student Profile (/u/:handle) */}
            <PublicProfileEditor defaultName={user.full_name} defaultState={user.state} />

            {/* Security: TOTP 2FA, Active Devices & Personal Audit Log */}
            <SecurityControlsPanel />
          </>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default AccountPage;
