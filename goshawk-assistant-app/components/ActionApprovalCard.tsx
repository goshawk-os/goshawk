import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileCode2,
  HardDrive,
  Loader2,
  ShieldAlert,
  Terminal,
  XCircle,
} from 'lucide-react';
import type { PendingAction } from '../types';

interface ActionApprovalCardProps {
  action: PendingAction;
  busy: boolean;
  isLiveUsb: boolean;
  hasTimeshift: boolean;
  onResolve: (actionId: string, approved: boolean, takeSnapshot: boolean) => void;
}

export const ActionApprovalCard: React.FC<ActionApprovalCardProps> = ({
  action,
  busy,
  isLiveUsb,
  hasTimeshift,
  onResolve,
}) => {
  const [takeSnapshot, setTakeSnapshot] = useState<boolean>(
    action.take_snapshot_first && action.requires_admin && !isLiveUsb && hasTimeshift,
  );
  const [showFilePreview, setShowFilePreview] = useState<boolean>(action.tool_name === 'propose_write_file');

  const isCommand = action.tool_name === 'propose_shell_command';
  const isFile = action.tool_name === 'propose_write_file';
  const isMount = action.tool_name === 'propose_mount_rescue_target';

  const actionLabel = isMount
    ? 'Mount Goshawk Rescue Partition (Read-Only)'
    : isFile
      ? action.requires_admin
        ? 'Write System File (Admin)'
        : 'Write Local File'
      : action.requires_admin
        ? 'Run Admin Command (Polkit)'
        : 'Run Local Command';

  const statusMeta =
    action.status === 'succeeded'
      ? { text: 'Completed', cls: 'text-emerald-600 dark:text-emerald-400', Icon: CheckCircle2 }
      : action.status === 'failed'
        ? { text: `Failed (exit ${action.exit_code ?? 1})`, cls: 'text-red-600 dark:text-red-400', Icon: XCircle }
        : action.status === 'declined'
          ? { text: 'Declined', cls: 'text-slate-500 dark:text-slate-400', Icon: XCircle }
          : { text: 'Awaiting your approval', cls: 'text-amber-600 dark:text-amber-400', Icon: ShieldAlert };

  const StatusIcon = statusMeta.Icon;

  return (
    <div className="my-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] overflow-hidden">
      {/* Header row */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-white">
          {isMount ? (
            <HardDrive size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
          ) : isFile ? (
            <FileCode2 size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
          ) : (
            <Terminal size={15} className="text-blue-600 dark:text-blue-400 shrink-0" />
          )}
          <span>{actionLabel}</span>
        </div>
        <div className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusMeta.cls}`}>
          <StatusIcon size={14} />
          <span className="tabular-nums">{statusMeta.text}</span>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        <p className="text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">
          {action.description}
        </p>

        {isCommand && (
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 overflow-x-auto">
            <pre className="font-mono-num text-[12px] leading-relaxed whitespace-pre-wrap break-all">
              {action.requires_admin ? `pkexec bash -lc ${JSON.stringify(action.command)}` : action.command}
            </pre>
          </div>
        )}

        {isMount && (
          <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-2.5 text-xs font-mono-num text-slate-700 dark:text-slate-200 space-y-1">
            <div>Root partition: {action.root_device} -&gt; /mnt/goshawk-rescue (read-only)</div>
            {action.boot_device && (
              <div>Boot partition: {action.boot_device} -&gt; /mnt/goshawk-rescue-boot (read-only)</div>
            )}
          </div>
        )}

        {isFile && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span className="font-mono-num truncate">
                {action.path}
                {action.make_executable ? ' (executable)' : ''}
              </span>
              <button
                type="button"
                onClick={() => setShowFilePreview((v) => !v)}
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline shrink-0 ml-2 cursor-pointer"
              >
                {showFilePreview ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                <span>{showFilePreview ? 'Hide preview' : 'Show preview'}</span>
              </button>
            </div>
            {showFilePreview && (
              <pre className="max-h-60 overflow-auto rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 font-mono-num text-[11.5px] leading-relaxed">
                {action.content.slice(0, 6000)}
                {action.content.length > 6000 ? '\n... (preview truncated)' : ''}
              </pre>
            )}
          </div>
        )}

        {/* Snapshot safeguard toggle for admin commands on installed Goshawk OS */}
        {action.status === 'pending' && action.requires_admin && isCommand && !isLiveUsb && hasTimeshift && (
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={takeSnapshot}
              onChange={(e) => setTakeSnapshot(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 accent-blue-600"
            />
            <span>Create a Timeshift Btrfs rollback snapshot before running this admin command</span>
          </label>
        )}

        {/* Approval controls */}
        {action.status === 'pending' && (
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => onResolve(action.id, true, takeSnapshot)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {busy ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>{action.requires_admin ? 'Approve & Run as Admin' : 'Approve & Apply'}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onResolve(action.id, false, false)}
              className="px-4 py-2 rounded-md text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Decline
            </button>
          </div>
        )}

        {/* Execution result output */}
        {action.output && action.status !== 'pending' && (
          <div className="pt-1">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Execution output{action.snapshot_taken ? ' · Btrfs snapshot saved' : ''}
            </div>
            <pre className="max-h-52 overflow-auto rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-200 p-3 font-mono-num text-[11.5px] leading-relaxed whitespace-pre-wrap">
              {action.output}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
