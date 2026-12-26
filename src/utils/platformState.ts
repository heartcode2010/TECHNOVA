import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';

// ─── Saved Bookmarks / Pinned Favorites ─────────────────────────────────────
export interface PinnedBookmark {
  itemId: string;
  itemType?: string;
  title: string;
  route: string;
  icon?: string;
  createdAt: string;
}

const BOOKMARKS_KEY = 'technova_pinned_bookmarks_v1';
const BOOKMARKS_EVENT = 'technova:bookmarks-updated';

const DEFAULT_PINS: PinnedBookmark[] = [
  { itemId: 'scamshield', title: 'ScamShield Defense', route: '/scamshield', icon: 'ShieldCheck', createdAt: new Date().toISOString() },
  { itemId: 'eduverse', title: 'WAEC / JAMB CBT', route: '/eduverse', icon: 'GraduationCap', createdAt: new Date().toISOString() },
  { itemId: 'guardian', title: 'Website Guardian', route: '/guardian', icon: 'Activity', createdAt: new Date().toISOString() },
  { itemId: 'launchpad', title: 'Business Launchpad', route: '/launchpad', icon: 'Briefcase', createdAt: new Date().toISOString() },
];

export function loadLocalBookmarks(): PinnedBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return DEFAULT_PINS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_PINS;
  } catch {
    return DEFAULT_PINS;
  }
}

function saveLocalBookmarks(list: PinnedBookmark[]) {
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BOOKMARKS_EVENT));
  }
}

export function useBookmarks(isSignedIn: boolean) {
  const [bookmarks, setBookmarks] = useState<PinnedBookmark[]>(() => loadLocalBookmarks());

  const refresh = useCallback(() => {
    setBookmarks(loadLocalBookmarks());
  }, []);

  useEffect(() => {
    window.addEventListener(BOOKMARKS_EVENT, refresh);
    return () => window.removeEventListener(BOOKMARKS_EVENT, refresh);
  }, [refresh]);

  useEffect(() => {
    if (!isSignedIn) return;
    api
      .get('/eco/platform/bookmarks')
      .then((res) => {
        const remote = (res.data?.bookmarks || []) as Array<{
          item_id: string;
          item_type: string;
          title: string;
          route: string;
          icon: string;
          created_at: string;
        }>;
        if (remote.length > 0) {
          const mapped: PinnedBookmark[] = remote.map((r) => ({
            itemId: r.item_id,
            itemType: r.item_type,
            title: r.title,
            route: r.route,
            icon: r.icon,
            createdAt: r.created_at,
          }));
          saveLocalBookmarks(mapped);
          setBookmarks(mapped);
        }
      })
      .catch(() => {});
  }, [isSignedIn]);

  const isPinned = useCallback(
    (itemId: string) => bookmarks.some((b) => b.itemId === itemId),
    [bookmarks]
  );

  const togglePin = useCallback(
    (item: { itemId: string; title: string; route: string; icon?: string; itemType?: string }) => {
      const current = loadLocalBookmarks();
      const exists = current.some((b) => b.itemId === item.itemId);
      const next = exists
        ? current.filter((b) => b.itemId !== item.itemId)
        : [{ ...item, createdAt: new Date().toISOString() }, ...current].slice(0, 12);
      saveLocalBookmarks(next);
      setBookmarks(next);

      if (isSignedIn) {
        if (exists) {
          api.delete(`/eco/platform/bookmarks/${encodeURIComponent(item.itemId)}`).catch(() => {});
        } else {
          api
            .post('/eco/platform/bookmarks', {
              itemId: item.itemId,
              itemType: item.itemType || 'tool',
              title: item.title,
              route: item.route,
              icon: item.icon || 'Sparkles',
            })
            .catch(() => {});
        }
      }
    },
    [isSignedIn]
  );

  return { bookmarks, isPinned, togglePin };
}

// ─── Cross-Tool Action Pipeline Handoffs ────────────────────────────────────
export type HandoffKey = 'sos_prefill' | 'trustcheck_prefill' | 'freelance_prefill' | 'portfolio_prefill';

export function saveHandoff(key: HandoffKey, payload: Record<string, string | number | undefined>) {
  try {
    sessionStorage.setItem(`technova_handoff_${key}`, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function consumeHandoff<T = Record<string, string>>(key: HandoffKey): T | null {
  try {
    const raw = sessionStorage.getItem(`technova_handoff_${key}`);
    if (!raw) return null;
    sessionStorage.removeItem(`technova_handoff_${key}`);
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function recordActivityEvent(payload: {
  category: 'security' | 'learning' | 'work' | 'system';
  title: string;
  detail: string;
  route: string;
  severity?: 'info' | 'success' | 'warning' | 'danger';
}) {
  api.post('/eco/platform/activity', payload).catch(() => {});
}

// ─── Real CSV Export Helper ─────────────────────────────────────────────────
function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: Array<Array<unknown>>) {
  const csv = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

// ─── Offline Pack Manager & Local Data Sync ─────────────────────────────────
export interface OfflinePack {
  id: string;
  title: string;
  category: 'study' | 'guides' | 'records';
  savedAt: string;
  sizeBytes: number;
  payload: unknown;
}

const OFFLINE_PACKS_KEY = 'technova_offline_packs_v1';

export function listOfflinePacks(): OfflinePack[] {
  try {
    const raw = localStorage.getItem(OFFLINE_PACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflinePack(pack: { id: string; title: string; category: OfflinePack['category']; payload: unknown }) {
  const serialized = JSON.stringify(pack.payload);
  const entry: OfflinePack = {
    id: pack.id,
    title: pack.title,
    category: pack.category,
    savedAt: new Date().toISOString(),
    sizeBytes: new Blob([serialized]).size,
    payload: pack.payload,
  };
  const next = [entry, ...listOfflinePacks().filter((p) => p.id !== pack.id)].slice(0, 20);
  try {
    localStorage.setItem(OFFLINE_PACKS_KEY, JSON.stringify(next));
  } catch {
    throw new Error('Browser storage is full. Remove an older offline pack first.');
  }
  return entry;
}

export function removeOfflinePack(id: string) {
  const next = listOfflinePacks().filter((p) => p.id !== id);
  try {
    localStorage.setItem(OFFLINE_PACKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export const BACKUP_KEYS = [
  'technova_app_state_v2',
  'technova_scamshield_history',
  'technova_fixit_cases',
  'technova_saved_opps',
  'technova_launchpad_invoices',
  'technova_portfolio_projects',
  'technova_pinned_bookmarks_v1',
  'technova_offline_packs_v1',
  'technova_locale_v1',
  'technova_study_progress_v1',
  'heartcode_academy_progress',
];

export function exportAllWorkspaceBackup(): string {
  const snapshot: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'TECHNOVA',
    version: 2,
  };
  for (const key of BACKUP_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) snapshot[key] = JSON.parse(raw);
    } catch {
      // ignore unparseable key
    }
  }
  const text = JSON.stringify(snapshot, null, 2);
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `technova-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  return text;
}

export function importWorkspaceBackup(jsonText: string): number {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  let restored = 0;
  for (const key of BACKUP_KEYS) {
    if (parsed[key] !== undefined) {
      localStorage.setItem(key, JSON.stringify(parsed[key]));
      restored += 1;
    }
  }
  if (restored > 0 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BOOKMARKS_EVENT));
  }
  return restored;
}
