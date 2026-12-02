import React, { useState } from 'react';
import {
  FolderOpen,
  HardDrive,
  Play,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Wrench,
} from 'lucide-react';
import { formatRelativeTime } from '../api';
import type {
  AssistantStatus,
  AuditEntry,
  BuilderAppInfo,
  DisksResponse,
  WorkspaceMode,
} from '../types';

interface ContextInspectorProps {
  mode: WorkspaceMode;
  status: AssistantStatus | null;
  disks: DisksResponse | null;
  apps: BuilderAppInfo[];
  audit: AuditEntry[];
  busy: boolean;
  onRefresh: () => void;
  onQuickPrompt: (prompt: string, targetMode?: WorkspaceMode) => void;
  onLaunchApp: (name: string) => void;
  onOpenAppsFolder: (name?: string) => void;
}

export const ContextInspector: React.FC<ContextInspectorProps> = ({
  mode,
  status,
  disks,
  apps,
  audit,
  busy,
  onRefresh,
  onQuickPrompt,
  onLaunchApp,
  onOpenAppsFolder,
}) => {
  const [tab, setTab] = useState<'context' | 'audit'>('context');
  const ov = status?.overview;

  return (
    <aside className="w-[330px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131F] flex flex-col h-full overflow-hidden">
      {/* Segmented Inspector Tabs */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('context')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'context'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {mode === 'rescue' ? 'Drives & Rescue' : mode === 'builder' ? 'Local Apps' : 'System Health'}
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'audit'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Audit Log
          </button>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          title="Refresh system snapshot"
          aria-label="Refresh system snapshot"
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === 'audit' ? (
          <div className="space-y-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Every system change or file write is logged locally on this PC.
            </div>
            {audit.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No system actions have been approved or declined yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                {audit.map((entry) => (
                  <div key={entry.id} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {entry.summary}
                      </span>
                      <span
                        className={`shrink-0 font-mono-num text-[11px] ${
                          entry.status === 'succeeded'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : entry.status === 'failed'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-500'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                    <div className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {entry.command_or_path}
                    </div>
                    <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {entry.requires_admin ? 'Admin' : 'User'}
                      {entry.snapshot_taken ? ' · Snapshot saved' : ''}
                      {' · '}
                      {formatRelativeTime(entry.created_at)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : mode === 'rescue' ? (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Environment
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {ov?.is_live_usb
                  ? 'Live USB session detected. Mount your installed Goshawk partition read-only to inspect its failed boot logs and repair it safely.'
                  : 'Running on installed Goshawk OS. You can still inspect disks, boot entries, and Btrfs snapshots from here.'}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                One-Click Rescue Workflows
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Scan my drives, find my installed Goshawk OS Btrfs root and EFI /boot partitions, propose mounting them read-only under /mnt/goshawk-rescue, and inspect the previous failed boot journal to diagnose why it failed to boot.',
                      'rescue',
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Diagnose Unbootable Goshawk Drive
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Detect NVMe/Btrfs partitions, mount read-only, read failed boot log
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Check if my installed kernel modules in /usr/lib/modules match my /boot loader entries and /etc/fstab UUIDs, and tell me if there is a mismatch.',
                      'rescue',
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Verify Kernel & /boot Sync
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Compare kernel modules against systemd-boot entries
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'List my available Timeshift Btrfs snapshots and show me how to safely roll back if needed.',
                      'rescue',
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">
                    Inspect Timeshift Snapshots
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Find clean Btrfs restore points
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Detected Partitions
              </div>
              {disks && disks.partitions.length > 0 ? (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                  {disks.partitions.map((p) => (
                    <div key={p.path} className="py-2 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                          {p.path}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                          {p.fstype} · {p.size}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {p.label ? `${p.label} · ` : ''}
                        {p.mountpoints.length > 0 ? p.mountpoints.join(', ') : 'Not mounted'}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 dark:text-slate-400">No partitions detected yet.</div>
              )}
            </div>
          </div>
        ) : mode === 'builder' ? (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Built Apps (~/GoshawkApps)
                </span>
                <button
                  type="button"
                  onClick={() => onOpenAppsFolder('')}
                  className="inline-flex items-center gap-1 text-[11.5px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <FolderOpen size={12} />
                  <span>Open Folder</span>
                </button>
              </div>

              {apps.length === 0 ? (
                <div className="py-6 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  No custom apps built yet. Describe an app you want in the chat and Gemini will write, test, and install it directly into <span className="font-mono-num">~/GoshawkApps</span>.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
                  {apps.map((app) => (
                    <div key={app.name} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {app.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {app.file_count} file{app.file_count === 1 ? '' : 's'} · {formatRelativeTime(app.updated_at)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLaunchApp(app.name)}
                          title={`Launch ${app.name}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-blue-600 hover:bg-blue-500 text-white cursor-pointer whitespace-nowrap"
                        >
                          <Play size={11} />
                          <span>Run</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAppsFolder(app.name)}
                          title="Open in Dolphin"
                          aria-label={`Open ${app.name} folder`}
                          className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <FolderOpen size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Starter Ideas
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Build a clean standalone desktop app in ~/GoshawkApps/quick-notes that lets me organize local Markdown notes with search, folders, and a KDE Start Menu shortcut.',
                      'builder',
                    )
                  }
                  className="w-full text-left px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  Build a local Markdown Notes app
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Build a sleek desktop System Monitor app in ~/GoshawkApps/goshawk-stats showing live CPU, RAM, NVMe temperature, and GPU stats with zero telemetry.',
                      'builder',
                    )
                  }
                  className="w-full text-left px-3 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                >
                  Build a Hardware Stats Monitor app
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Troubleshoot Mode: System Health Snapshot */
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Machine Snapshot
              </div>
              <dl className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800 text-xs">
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">System</dt>
                  <dd className="text-slate-900 dark:text-slate-100 font-medium truncate">{ov?.os_name || 'Goshawk OS'}</dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Session</dt>
                  <dd className="text-slate-900 dark:text-slate-100 font-medium">
                    {ov?.is_live_usb ? 'Live USB Rescue' : 'Installed OS'}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Kernel</dt>
                  <dd className="font-mono-num text-slate-900 dark:text-slate-100 truncate">{ov?.kernel || '—'}</dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Memory</dt>
                  <dd className="font-mono-num text-slate-900 dark:text-slate-100">
                    {ov ? `${ov.mem_avail_gb} / ${ov.mem_total_gb} GB free` : '—'}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Root Disk</dt>
                  <dd className="font-mono-num text-slate-900 dark:text-slate-100">{ov?.root_disk || '—'}</dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Failed Services</dt>
                  <dd
                    className={`font-mono-num font-medium ${
                      (ov?.failed_units.length || 0) > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {ov ? (ov.failed_units.length === 0 ? 'None (0)' : `${ov.failed_units.length} failed`) : '—'}
                  </dd>
                </div>
                <div className="py-2 flex items-center justify-between gap-2">
                  <dt className="text-slate-500 dark:text-slate-400">Kernel Sync</dt>
                  <dd
                    className={`font-medium ${
                      ov?.kernel_module_mismatch
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {ov?.kernel_module_mismatch ? 'Mismatch detected' : 'Synchronized'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Quick Diagnostics
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Run a full read-only health check on my Goshawk OS: inspect failed services, recent boot errors, kernel-vs-modules sync, and disk usage, then summarize anything that needs fixing in plain English.',
                      'troubleshoot',
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <Wrench size={13} className="text-blue-600 dark:text-blue-400" />
                    <span>Full System Health Check</span>
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Logs, failed services, kernel sync & disk health
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Inspect my boot logs and /boot loader entries to confirm my next reboot will succeed cleanly.',
                      'troubleshoot',
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <HardDrive size={13} className="text-blue-600 dark:text-blue-400" />
                    <span>Verify Reboot Safety</span>
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Check /boot, fstab, and kernel module match
                  </div>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    onQuickPrompt(
                      'Check my audio (PipeWire), graphics driver, and network status and report any errors from this boot.',
                      'troubleshoot',
                    )
                  }
                  className="w-full text-left px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <Terminal size={13} className="text-blue-600 dark:text-blue-400" />
                    <span>Check Audio, GPU & Network</span>
                  </div>
                  <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Scan current boot warnings for hardware issues
                  </div>
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 text-[11.5px] text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
                <span>Privacy & Safety Active</span>
              </div>
              <p className="leading-relaxed">
                Zero background telemetry. Private keys, passwords, and browser logins are blocked from AI reads. Admin actions require Polkit approval.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
