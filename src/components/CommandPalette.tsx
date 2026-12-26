import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, X } from 'lucide-react';
import { NAV_GROUPS, NAV_ITEMS } from '../data/navCatalog';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.desc.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
    );
  }, [query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[selectedIdx]) {
        e.preventDefault();
        navigate(filtered[selectedIdx].to);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, selectedIdx, navigate, onClose]);

  if (!open) return null;

  const groupLabel = (gid: string) => NAV_GROUPS.find((g) => g.id === gid)?.label || gid;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-3 sm:px-4">
      <div
        className="fixed inset-0 bg-[#090B0E]/70 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick Tool Switcher"
        className="relative w-full max-w-xl overflow-hidden rounded-xl border border-[#CBD5E1] dark:border-[#262E38] bg-[#FFFFFF] dark:bg-[#11151B] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-[#E2E8F0] dark:border-[#1E252E] px-4 h-12">
          <Search size={16} className="text-[#64748B] dark:text-[#94A3B8] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tool, CBT exam, sandbox, Pidgin AI, Vault..."
            className="flex-1 bg-transparent text-sm text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command switcher"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#F1F5F9] dark:divide-[#1A2029]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
              No matching TECHNOVA module for &quot;{query}&quot;. Try &quot;scanner&quot;, &quot;vault&quot;, &quot;jamb&quot;, or &quot;pidgin&quot;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    navigate(item.to);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#ECFDF5] dark:bg-[#10B981]/10'
                      : 'hover:bg-[#F8FAFC] dark:hover:bg-[#161B22]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
                        {item.label}
                      </span>
                      <span className="font-mono text-[10px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                        · {groupLabel(item.group)}
                      </span>
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{item.desc}</div>
                  </div>
                  <ArrowRight
                    size={14}
                    className={`shrink-0 ${
                      active ? 'text-[#059669] dark:text-[#10B981]' : 'text-[#94A3B8]'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        <div className="hidden sm:flex items-center justify-between border-t border-[#E2E8F0] dark:border-[#1E252E] bg-[#F8FAFC] dark:bg-[#0D1015] px-4 py-2 font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          <span>↑↓ Navigate · ↵ Open · Esc Close</span>
          <span>{filtered.length} modules</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
