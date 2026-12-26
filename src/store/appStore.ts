import { create } from 'zustand';

export type AppTheme = 'light' | 'dark';
export type UserGoal = 'protect' | 'learn' | 'business' | 'opportunities';

export interface UserAccount {
  signedIn: boolean;
  fullName: string;
  email: string;
  phone: string;
  state: string;
  role: string;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  category: 'security' | 'academy' | 'business' | 'opportunity';
  createdAt: string;
  read: boolean;
  route?: string;
}

interface AppStoreState {
  theme: AppTheme;
  lowDataMode: boolean;
  hapticsEnabled: boolean;
  quietHours: boolean;
  onboardingCompleted: boolean;
  primaryGoal: UserGoal;
  account: UserAccount;
  notifications: AppNotification[];
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
  setLowDataMode: (val: boolean) => void;
  setHapticsEnabled: (val: boolean) => void;
  setQuietHours: (val: boolean) => void;
  completeOnboarding: (goal: UserGoal, accountPatch?: Partial<UserAccount>) => void;
  updateAccount: (patch: Partial<UserAccount>) => void;
  signOut: () => void;
  addNotification: (item: Omit<AppNotification, 'id' | 'createdAt' | 'read'>) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  triggerHaptic: () => void;
}

const STORAGE_KEY = 'technova_app_state_v2';

const DEFAULT_ACCOUNT: UserAccount = {
  signedIn: false,
  fullName: 'Adaeze Okafor',
  email: '',
  phone: '+234 ',
  state: 'Lagos',
  role: 'Builder & SME Owner',
};

const DEFAULT_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'welcome-1',
    title: 'Welcome to TECHNOVA One',
    detail: 'Run a ScamShield message check, inspect a public site in the Scanner, or earn XP in Cyber Academy.',
    category: 'security',
    createdAt: 'Today',
    read: false,
    route: '/scamshield',
  },
];

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function persistState(partial: Record<string, unknown>) {
  try {
    const prev = loadSavedState() || {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...partial }));
  } catch {
    // ignore quota errors
  }
}

function applyThemeToDom(theme: AppTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

const saved = loadSavedState();
const initialTheme: AppTheme = saved?.theme === 'light' ? 'light' : 'dark';
applyThemeToDom(initialTheme);

export const useAppStore = create<AppStoreState>((set, get) => ({
  theme: initialTheme,
  lowDataMode: Boolean(saved?.lowDataMode),
  hapticsEnabled: saved?.hapticsEnabled !== undefined ? Boolean(saved.hapticsEnabled) : true,
  quietHours: Boolean(saved?.quietHours),
  onboardingCompleted: Boolean(saved?.onboardingCompleted),
  primaryGoal: saved?.primaryGoal || 'protect',
  account: { ...DEFAULT_ACCOUNT, ...(saved?.account || {}) },
  notifications: Array.isArray(saved?.notifications) ? saved.notifications : DEFAULT_NOTIFICATIONS,

  setTheme: (theme) => {
    applyThemeToDom(theme);
    set({ theme });
    persistState({ theme });
  },

  toggleTheme: () => {
    const next: AppTheme = get().theme === 'light' ? 'dark' : 'light';
    applyThemeToDom(next);
    set({ theme: next });
    persistState({ theme: next });
  },

  setLowDataMode: (lowDataMode) => {
    set({ lowDataMode });
    persistState({ lowDataMode });
  },

  setHapticsEnabled: (hapticsEnabled) => {
    set({ hapticsEnabled });
    persistState({ hapticsEnabled });
  },

  setQuietHours: (quietHours) => {
    set({ quietHours });
    persistState({ quietHours });
  },

  completeOnboarding: (primaryGoal, accountPatch) => {
    const account = { ...get().account, ...(accountPatch || {}), signedIn: true };
    set({ onboardingCompleted: true, primaryGoal, account });
    persistState({ onboardingCompleted: true, primaryGoal, account });
  },

  updateAccount: (patch) => {
    const account = { ...get().account, ...patch };
    set({ account });
    persistState({ account });
  },

  signOut: () => {
    const account = { ...get().account, signedIn: false };
    set({ account });
    persistState({ account });
  },

  addNotification: (item) => {
    const entry: AppNotification = {
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false,
    };
    const next = [entry, ...get().notifications].slice(0, 25);
    set({ notifications: next });
    persistState({ notifications: next });
  },

  markAllNotificationsRead: () => {
    const next = get().notifications.map((n) => ({ ...n, read: true }));
    set({ notifications: next });
    persistState({ notifications: next });
  },

  clearNotifications: () => {
    set({ notifications: [] });
    persistState({ notifications: [] });
  },

  triggerHaptic: () => {
    if (!get().hapticsEnabled) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // ignore unsupported browsers
      }
    }
  },
}));
