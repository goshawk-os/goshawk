import React, { useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Loader2,
  CheckCircle2,
  XCircle,
  Terminal,
} from 'lucide-react';
import type { CondorJob } from '../types';

interface ActivityDrawerProps {
  jobs: CondorJob[];
}

export const ActivityDrawer: React.FC<ActivityDrawerProps> = ({ jobs }) => {
  const [expanded, setExpanded] = useState(false);

  if (jobs.length === 0) return null;

  const latest = jobs[0];
  const runningCount = jobs.filter((j) => j.status === 'running').length;

  return (
    <div className="shrink-0 border-t border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0F141F]">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-5 py-2.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {latest.status === 'running' ? (
            <Loader2 className="w-4 h-4 text-blue-500 animate-spin shrink-0" />
          ) : latest.status === 'completed' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
          )}
          <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
            {latest.title}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
            · {latest.message}
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono-num">
            {runningCount > 0 ? `${runningCount} active` : `${jobs.length} recent`}
          </span>
          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-medium">
            <Terminal className="w-3.5 h-3.5" />
            {expanded ? 'Hide Log' : 'View Log'}
            {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="max-h-56 overflow-y-auto px-5 pb-4 pt-2 border-t border-slate-200/70 dark:border-white/[0.06] space-y-3 bg-slate-50 dark:bg-[#090D15]">
          {jobs.slice(0, 6).map((job) => (
            <div
              key={job.id}
              className="rounded-xl p-3 bg-white dark:bg-[#0F141F] border border-slate-200/80 dark:border-white/[0.07]"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                  {job.status === 'running' ? (
                    <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                  ) : job.status === 'completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                  )}
                  <span>{job.title}</span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{job.message}</span>
              </div>

              {job.logs.length > 0 && (
                <pre className="mt-2 p-2.5 rounded-lg bg-slate-950 text-slate-300 font-mono-num text-[11px] leading-relaxed overflow-x-auto max-h-28 overflow-y-auto whitespace-pre-wrap">
                  {job.logs.slice(-16).join('\n')}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
