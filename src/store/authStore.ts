import { create } from 'zustand';
import { onAuthStateChanged } from 'firebase/auth';
import api, { setAuthTokenInMemory } from '../services/api';
import { auth, signInWithGooglePopup, signOutFirebase } from '../services/firebase';

export interface BackendUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  state: string;
  focus_role: string;
  role: 'user' | 'seller' | 'org_admin' | 'admin' | string;
  subscription_tier: 'free' | 'plus' | 'pro' | string;
  billing_cycle: 'monthly' | 'yearly' | string;
  subscription_status: 'active' | 'grace_period' | 'expired' | 'cancelled' | string;
  subscription_expires_at: string | null;
  grace_until: string | null;
  pending_downgrade_tier: string | null;
  ai_credits_balance: number;
  wallet_balance_ngn: number;
  marketplace_earnings_ngn: number;
  affiliate_earnings_ngn: number;
  referral_code: string;
  referred_by_user_id: string | null;
}

interface AuthStoreState {
  authReady: boolean;
  loading: boolean;
  user: BackendUser | null;
  adminBootstrap: { envPasscodeSet: boolean; claimed: boolean };
  initAuthListener: () => void;
  refreshMe: () => Promise<void>;
  registerWithEmail: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    state?: string;
    referralCode?: string;
  }) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  claimAdmin: (passcode?: string) => Promise<void>;
}

let listenerBound = false;

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  authReady: false,
  loading: false,
  user: null,
  adminBootstrap: { envPasscodeSet: false, claimed: false },

  initAuthListener: () => {
    if (listenerBound) return;
    listenerBound = true;

    onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const token = await fbUser.getIdToken();
          setAuthTokenInMemory(token);
        } catch {
          setAuthTokenInMemory(null);
        }
      }
      await get().refreshMe();
      set({ authReady: true });
    });
  },

  refreshMe: async () => {
    try {
      const res = await api.get('/auth/me');
      set({
        user: res.data?.user || null,
        adminBootstrap: res.data?.adminBootstrap || { envPasscodeSet: false, claimed: false },
      });
    } catch {
      set({ user: null });
    }
  },

  registerWithEmail: async (payload) => {
    set({ loading: true });
    try {
      const res = await api.post('/auth/register', payload);
      if (res.data?.token) {
        setAuthTokenInMemory(res.data.token);
        set({ user: res.data.user });
      }
    } finally {
      set({ loading: false });
    }
  },

  loginWithEmail: async (email, password) => {
    set({ loading: true });
    try {
      const res = await api.post('/auth/login', { email, password });
      if (res.data?.token) {
        setAuthTokenInMemory(res.data.token);
        set({ user: res.data.user });
      }
    } finally {
      set({ loading: false });
    }
  },

  loginWithGoogle: async () => {
    set({ loading: true });
    try {
      const { idToken } = await signInWithGooglePopup();
      setAuthTokenInMemory(idToken);
      await get().refreshMe();
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    setAuthTokenInMemory(null);
    set({ user: null });
    try {
      await signOutFirebase();
    } catch {
      // ignore if signed in via email session
    }
  },

  claimAdmin: async (passcode) => {
    const res = await api.post('/auth/claim-admin', { passcode });
    if (res.data?.user) {
      set({ user: res.data.user });
    }
  },
}));
