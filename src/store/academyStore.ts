import { create } from 'zustand';
import api from '../services/api';

export type AcademySection =
  | 'training'
  | 'tutor'
  | 'phishing-lab'
  | 'labs'
  | 'challenges'
  | 'certifications'
  | 'org-dashboard'
  | 'threat-hub'
  | 'scam-detector'
  | 'safety-scorecard'
  | 'sme-toolkit'
  | 'incident-response'
  | 'career-hub'
  | 'curriculum'
  | 'knowledge'
  | 'campaign-builder'
  | 'threat-feed';

export interface AcademyProgress {
  level: number;
  totalXP: number;
  modulesCompleted: number;
  totalModules: number;
  completedIds: string[];
  badgesEarned: string[];
  certificatesEarned: string[];
}

interface AcademyStoreState {
  progress: AcademyProgress;
  loadFromLocalStorage: () => void;
  awardXP: (amount: number, moduleId?: string, badge?: string) => void;
}

const STORAGE_KEY = 'heartcode_academy_progress';

const DEFAULT_PROGRESS: AcademyProgress = {
  level: 1,
  totalXP: 0,
  modulesCompleted: 0,
  totalModules: 17,
  completedIds: [],
  badgesEarned: [],
  certificatesEarned: [],
};

export const useAcademyStore = create<AcademyStoreState>((set, get) => ({
  progress: DEFAULT_PROGRESS,

  loadFromLocalStorage: () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AcademyProgress>;
        set({
          progress: {
            ...DEFAULT_PROGRESS,
            ...parsed,
            completedIds: Array.isArray(parsed.completedIds) ? parsed.completedIds : [],
            badgesEarned: Array.isArray(parsed.badgesEarned) ? parsed.badgesEarned : [],
            certificatesEarned: Array.isArray(parsed.certificatesEarned) ? parsed.certificatesEarned : [],
          },
        });
      }
    } catch {
      // ignore invalid storage
    }

    // Merge server progress if authenticated
    if (localStorage.getItem('technova_auth_token')) {
      api
        .get('/academy/progress')
        .then((res) => {
          const sp = res.data?.progress;
          if (!sp) return;
          const cur = get().progress;
          const mergedCompleted = Array.from(new Set([...cur.completedIds, ...(sp.completedIds || [])]));
          const mergedBadges = Array.from(new Set([...cur.badgesEarned, ...(sp.badgesEarned || [])]));
          const mergedCerts = Array.from(new Set([...cur.certificatesEarned, ...(sp.certificatesEarned || [])]));
          const totalXP = Math.max(cur.totalXP, Number(sp.totalXP || 0));
          const updated: AcademyProgress = {
            ...cur,
            totalXP,
            level: Math.floor(totalXP / 500) + 1,
            completedIds: mergedCompleted,
            modulesCompleted: mergedCompleted.length,
            badgesEarned: mergedBadges,
            certificatesEarned: mergedCerts,
          };
          set({ progress: updated });
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          } catch {
            // ignore
          }
        })
        .catch(() => {});
    }
  },

  awardXP: (amount, moduleId, badge) => {
    const current = get().progress;
    const alreadyDone = Boolean(moduleId && current.completedIds.includes(moduleId));
    const totalXP = current.totalXP + (alreadyDone ? 0 : amount);
    const level = Math.floor(totalXP / 500) + 1;
    const completedIds =
      moduleId && !current.completedIds.includes(moduleId)
        ? [...current.completedIds, moduleId]
        : current.completedIds;
    const badgesEarned =
      badge && !current.badgesEarned.includes(badge)
        ? [...current.badgesEarned, badge]
        : current.badgesEarned;
    const certificatesEarned =
      completedIds.length >= 3 && !current.certificatesEarned.includes('Cyber Fundamentals Ready')
        ? [...current.certificatesEarned, 'Cyber Fundamentals Ready']
        : current.certificatesEarned;

    const updated: AcademyProgress = {
      ...current,
      totalXP,
      level,
      completedIds,
      modulesCompleted: completedIds.length,
      badgesEarned,
      certificatesEarned,
    };

    set({ progress: updated });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore storage quota errors
    }

    if (localStorage.getItem('technova_auth_token')) {
      api
        .post('/academy/progress', {
          totalXP: updated.totalXP,
          completedIds: updated.completedIds,
          badgesEarned: updated.badgesEarned,
          certificatesEarned: updated.certificatesEarned,
        })
        .catch(() => {});
    }
  },
}));
