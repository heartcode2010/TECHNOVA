import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAcademyStore } from '../../store/academyStore';

export const BackBar: React.FC<{ title: string; moduleId?: string }> = ({ title, moduleId }) => {
  const navigate = useNavigate();
  const { progress } = useAcademyStore();
  const done = moduleId ? progress.completedIds.includes(moduleId) : false;

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
      <button
        type="button"
        onClick={() => navigate('/academy')}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400 cursor-pointer"
      >
        <ArrowLeft size={14} />
        Back to Cyber Academy
      </button>
      <div className="flex items-center gap-2.5">
        {done && (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
            <CheckCircle2 size={12} />
            Completed
          </span>
        )}
        <h2 className="font-display text-sm font-bold tracking-wider text-white uppercase">{title}</h2>
      </div>
    </div>
  );
};

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
