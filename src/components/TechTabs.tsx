import React from 'react';
import type { LucideIcon } from 'lucide-react';

export interface TechTabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: LucideIcon;
  count?: number | string;
}

interface TechTabsProps<T extends string = string> {
  tabs: Array<TechTabItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}

export function TechTabs<T extends string = string>({
  tabs,
  activeId,
  onChange,
  ariaLabel = 'Module sections',
}: TechTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex overflow-x-auto no-scrollbar items-center gap-1 border-b border-[#E2E8F0] dark:border-[#1E252E]"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeId === tab.id;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex min-h-[44px] items-center gap-2 px-3.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
              active
                ? 'text-[#059669] dark:text-[#10B981]'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
            }`}
          >
            {Icon && <Icon size={14} className="shrink-0" />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span className="font-mono text-[11px] tabular-nums opacity-70">{tab.count}</span>
            )}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-2 -bottom-px h-[2px] bg-[#059669] dark:bg-[#10B981]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export default TechTabs;
