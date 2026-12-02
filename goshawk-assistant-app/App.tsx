import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  HardDrive,
  Loader2,
  Moon,
  PanelRight,
  Plus,
  Send,
  Sun,
  Trash2,
  Wrench,
} from 'lucide-react';
import { api, formatRelativeTime } from './api';
import { ActionApprovalCard } from './components/ActionApprovalCard';
import { ContextInspector } from './components/ContextInspector';
import { SafeMarkdown } from './components/SafeMarkdown';
import type {
  AssistantStatus,
  AuditEntry,
  BuilderAppInfo,
  ChatMessage,
  DisksResponse,
  GeminiModelInfo,
  PendingAction,
  SessionInfo,
  ThemeMode,
  ToolEvent,
  WorkspaceMode,
} from './types';

const MODE_META: Record<
  WorkspaceMode,
  { label: string; headline: string; description: string; placeholder: string }
> = {
  troubleshoot: {
    label: 'Troubleshoot & Repair',
    headline: 'Diagnose and repair Goshawk OS safely',
    description:
      'Describe an issue in plain English. Gemini inspects logs and system state automatically, then asks for your approval before running any admin fix.',
    placeholder: 'Describe a problem (e.g., audio crackling, slow boot, failed update, GPU driver)…',
  },
  rescue: {
    label: 'Live USB Boot Rescue',
    headline: 'Recover an unbootable Goshawk OS drive',
    description:
      'Booted from a Live USB or verifying boot health? Detect your NVMe/Btrfs partitions, inspect the failed boot log read-only, and repair /boot or roll back a snapshot.',
    placeholder: 'Ask to inspect your Goshawk drive, check /boot mismatch, or restore a snapshot…',
  },
  builder: {
    label: 'App Builder',
    headline: 'Build native desktop apps for Goshawk OS',
    description:
      'Describe any app you want—Gemini writes the code locally in ~/GoshawkApps, previews every file for your approval, and lets you run or install it to your Start Menu.',
    placeholder: 'Describe the app you want to build for Goshawk OS…',
  },
};

const ToolTraceBlock: React.FC<{ events: ToolEvent[] }> = ({ events }) => {
  const [open, setOpen] = useState(false);
  if (!events.length) return null;

  return (
    <div className="mb-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <span className="font-medium">
          Read-only checks ({events.length}): {events.map((e) => e.summary).join(' · ')}
        </span>
        {open ? <ChevronDown size={14} className="shrink-0 ml-2" /> : <ChevronRight size={14} className="shrink-0 ml-2" />}
      </button>
      {open && (
        <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {events.map((ev) => (
            <div key={ev.id} className="p-3 space-y-1.5">
              <div className="text-[11.5px] font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                {ev.name} — {ev.summary}
              </div>
              <pre className="max-h-48 overflow-auto rounded bg-slate-950 text-slate-200 p-2.5 font-mono-num text-[11px] leading-relaxed whitespace-pre-wrap">
                {typeof ev.output === 'string' ? ev.output : JSON.stringify(ev.output, null, 2).slice(0, 6000)}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const GoshawkAssistantApp: React.FC = () => {
  // Keepalive heartbeat for local desktop server lifecycle
  useEffect(() => {
    const ping = () => {
      api.ping().catch(() => {});
    };
    ping();
    const id = window.setInterval(ping, 10000);
    return () => window.clearInterval(id);
  }, []);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const q = new URLSearchParams(window.location.search).get('theme');
    return q === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const [status, setStatus] = useState<AssistantStatus | null>(null);
  const [models, setModels] = useState<GeminiModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-4-hydrogen');
  const [mode, setMode] = useState<WorkspaceMode>('troubleshoot');
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [disks, setDisks] = useState<DisksResponse | null>(null);
  const [apps, setApps] = useState<BuilderAppInfo[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [input, setInput] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const refreshSystemContext = useCallback(async () => {
    try {
      const [st, dks, appRes, aud] = await Promise.all([
        api.getStatus(),
        api.getDisks().catch(() => null),
        api.getApps().catch(() => ({ apps_dir: '', apps: [] })),
        api.getAudit().catch(() => ({ entries: [] })),
      ]);
      setStatus(st);
      if (dks) setDisks(dks);
      setApps(appRes.apps);
      setAudit(aud.entries);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to connect to local Merlin Assistant server');
    }
  }, []);

  const loadSession = useCallback(async (sid: string) => {
    try {
      const res = await api.getSession(sid);
      setActiveSessionId(res.session.id);
      setMode(res.session.mode);
      setSelectedModel(res.session.model);
      setMessages(res.messages);
      setErrorBanner(null);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not open session');
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [st, modRes, sessRes, dks, appRes, aud] = await Promise.all([
          api.getStatus(),
          api.getModels(),
          api.listSessions(),
          api.getDisks().catch(() => null),
          api.getApps().catch(() => ({ apps_dir: '', apps: [] })),
          api.getAudit().catch(() => ({ entries: [] })),
        ]);
        if (!active) return;
        setStatus(st);
        setModels(modRes.models);
        setSelectedModel(modRes.default_model || 'gemini-4-hydrogen');
        setSessions(sessRes.sessions);
        if (dks) setDisks(dks);
        setApps(appRes.apps);
        setAudit(aud.entries);

        // Automatically switch to Live USB Boot Rescue if booted from Live USB
        if (st.overview.is_live_usb) {
          setMode('rescue');
        }
        if (sessRes.sessions.length > 0) {
          const latest = sessRes.sessions[0];
          const detail = await api.getSession(latest.id);
          if (!active) return;
          setActiveSessionId(detail.session.id);
          setMode(st.overview.is_live_usb ? 'rescue' : detail.session.mode);
          const validIds = new Set(modRes.models.map((m) => m.id));
          setSelectedModel(validIds.has(detail.session.model) ? detail.session.model : (modRes.default_model || 'gemini-4-hydrogen'));
          setMessages(detail.messages);
        }
      } catch (err) {
        if (active) {
          setErrorBanner(err instanceof Error ? err.message : 'Failed to initialize Merlin Assistant');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewSession = async (targetMode: WorkspaceMode = mode) => {
    setErrorBanner(null);
    try {
      const res = await api.createSession(targetMode, selectedModel, 'New Session');
      setSessions((prev) => [res.session, ...prev]);
      setActiveSessionId(res.session.id);
      setMode(targetMode);
      setMessages([]);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not create session');
    }
  };

  const handleDeleteSession = async (sid: string) => {
    try {
      await api.deleteSession(sid);
      setSessions((prev) => prev.filter((s) => s.id !== sid));
      if (activeSessionId === sid) {
        setActiveSessionId(null);
        setMessages([]);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not delete session');
    }
  };

  const handleSend = async (overrideText?: string, overrideMode?: WorkspaceMode) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    const effectiveMode = overrideMode ?? mode;
    if (overrideMode) setMode(overrideMode);
    if (!overrideText) setInput('');
    setErrorBanner(null);
    setSending(true);

    try {
      let sid = activeSessionId;
      if (!sid) {
        const created = await api.createSession(effectiveMode, selectedModel, 'New Session');
        sid = created.session.id;
        setActiveSessionId(sid);
        setSessions((prev) => [created.session, ...prev]);
      }

      // Optimistically render user message immediately
      const tempUserMsg: ChatMessage = {
        id: `temp-${Date.now()}`,
        session_id: sid,
        role: 'user',
        content: text,
        tool_events: [],
        pending_actions: [],
        created_at: Math.floor(Date.now() / 1000),
      };
      setMessages((prev) => [...prev, tempUserMsg]);

      const res = await api.sendMessage(sid, text, effectiveMode, selectedModel);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempUserMsg.id),
        res.user_message,
        res.assistant_message,
      ]);
      setSessions((prev) => [res.session, ...prev.filter((s) => s.id !== res.session.id)]);
      refreshSystemContext();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Gemini request failed');
    } finally {
      setSending(false);
    }
  };

  const handleResolveAction = async (actionId: string, approved: boolean, takeSnapshot: boolean) => {
    if (resolvingId) return;
    setResolvingId(actionId);
    setErrorBanner(null);

    try {
      const res = await api.resolveAction(actionId, approved, takeSnapshot);
      const updatedAction: PendingAction = res.action;
      setMessages((prev) => {
        const patched = prev.map((m) => ({
          ...m,
          pending_actions: m.pending_actions.map((a) => (a.id === actionId ? updatedAction : a)),
        }));
        if (res.assistant_message) {
          return [...patched, res.assistant_message];
        }
        return patched;
      });
      refreshSystemContext();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to resolve action');
    } finally {
      setResolvingId(null);
    }
  };

  const handleLaunchApp = async (name: string) => {
    try {
      const res = await api.launchApp(name);
      setNotice(res.message || `Launched ${name}`);
      window.setTimeout(() => setNotice(null), 3500);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : `Could not launch ${name}`);
    }
  };

  const handleOpenAppsFolder = async (name = '') => {
    try {
      await api.openAppsFolder(name);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Could not open folder');
    }
  };

  const handleModelChange = async (newModel: string) => {
    setSelectedModel(newModel);
    if (activeSessionId) {
      try {
        const res = await api.updateSession(activeSessionId, { model: newModel });
        setSessions((prev) => prev.map((s) => (s.id === res.session.id ? res.session : s)));
      } catch {
        // Non-fatal
      }
    }
  };

  const activeMeta = MODE_META[mode];

  return (
    <div className="h-screen w-screen flex bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 overflow-hidden">
      {/* Left Sidebar (260px) */}
      <aside className="w-[260px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131F] flex flex-col h-full">
        {/* Brand */}
        <div className="h-14 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <img
            src="./merlin-assistant.svg"
            alt="Merlin Assistant"
            className="w-7 h-7 rounded-md shrink-0"
          />
          <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            Merlin Assistant
          </span>
        </div>

        {/* Modes */}
        <div className="p-3 space-y-1 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMode('troubleshoot')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'troubleshoot'
                ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            <Wrench size={15} className="shrink-0" />
            <span>Troubleshoot &amp; Repair</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('rescue')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'rescue'
                ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            <HardDrive size={15} className="shrink-0" />
            <span>Live USB Boot Rescue</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('builder')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'builder'
                ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            <Code2 size={15} className="shrink-0" />
            <span>App Builder</span>
          </button>
        </div>

        {/* Session History */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="px-2 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Recent Sessions
          </div>
          {sessions.length === 0 ? (
            <div className="px-2 py-4 text-xs text-slate-400 dark:text-slate-500">
              Your local conversations appear here.
            </div>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className={`group flex items-center justify-between gap-1 rounded-md px-2.5 py-2 text-xs transition-colors ${
                  activeSessionId === s.id
                    ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-medium'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => loadSession(s.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="truncate">{s.title}</div>
                  <div className="text-[10.5px] text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                    {MODE_META[s.mode]?.label.split(' ')[0]} · {formatRelativeTime(s.updated_at)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSession(s.id)}
                  title="Delete session"
                  aria-label="Delete session"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 transition-opacity cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Quiet local privacy footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
          Local-only history · Zero telemetry · Admin actions gated by Polkit
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Clean Top Header Bar */}
        <header className="h-14 shrink-0 px-5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131F] flex items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Goshawk OS</span>
            <span className="text-slate-400" aria-hidden="true">/</span>
            <span className="font-semibold text-slate-900 dark:text-white truncate">{activeMeta.label}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              value={selectedModel}
              onChange={(e) => handleModelChange(e.target.value)}
              aria-label="Select Gemini model"
              className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {(models.length > 0
                ? models
                : [{ id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', tier: 'Fast', description: '' }]
              ).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title="Toggle light or dark theme"
              aria-label="Toggle theme"
              className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              title="Toggle System Inspector"
              aria-label="Toggle System Inspector"
              className={`p-2 rounded-md transition-colors cursor-pointer ${
                inspectorOpen
                  ? 'text-blue-600 dark:text-blue-400 bg-blue-600/10'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <PanelRight size={15} />
            </button>

            <button
              type="button"
              onClick={() => handleNewSession(mode)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus size={14} />
              <span>New Session</span>
            </button>
          </div>
        </header>

        {/* Body Split: Conversation Stream + Contextual Right Inspector */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main className="flex-1 flex flex-col min-w-0 h-full">
            {/* Setup guidance notice if local GEMINI_API_KEY is not configured yet */}
            {status && !status.api_key_configured && (
              <div className="mx-6 mt-4 px-4 py-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 leading-relaxed flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="font-semibold">One-time local setup needed:</span> Open Konsole on Goshawk OS and run{' '}
                  <code className="font-mono-num px-1.5 py-0.5 rounded bg-black/10 dark:bg-black/35">
                    merlin-assistant --setup
                  </code>{' '}
                  (or right-click Merlin Assistant in the Start Menu → Configure Gemini API Key) to connect your Gemini account privately on this PC.
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {status.overview.is_live_usb && (
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorBanner(null);
                        setNotice(null);
                        try {
                          const res = await api.importKeyFromDrive();
                          setNotice(res.message || 'Imported saved Gemini API key from installed Goshawk drive.');
                          await refreshSystemContext();
                          const modRes = await api.getModels();
                          setModels(modRes.models);
                          if (modRes.default_model) setSelectedModel(modRes.default_model);
                        } catch (err) {
                          setErrorBanner(err instanceof Error ? err.message : 'No saved key found on local drives');
                        }
                      }}
                      className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold transition-colors cursor-pointer"
                    >
                      Import Key from Goshawk Drive
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void refreshSystemContext()}
                    className="px-2.5 py-1 rounded border border-amber-500/50 hover:bg-amber-500/15 font-semibold transition-colors cursor-pointer"
                  >
                    Refresh
                  </button>
                </div>
              </div>
            )}

            {errorBanner && (
              <div className="mx-6 mt-3 px-4 py-2.5 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-[11px] font-semibold underline shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {notice && (
              <div className="mx-6 mt-3 px-4 py-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-700 dark:text-emerald-300">
                {notice}
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              <div className="max-w-3xl mx-auto space-y-6">
                {messages.length === 0 ? (
                  <div className="pt-8 pb-4 space-y-6">
                    <div className="space-y-2">
                      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                        {activeMeta.headline}
                      </h1>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                        {activeMeta.description}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {mode === 'rescue' ? (
                        <>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              handleSend(
                                'Detect my Goshawk OS partitions, mount them read-only under /mnt/goshawk-rescue, and diagnose why my last boot failed.',
                                'rescue',
                              )
                            }
                            className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] hover:border-blue-500/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              Recover Failed Boot from Live USB
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Mount Btrfs root &amp; EFI read-only, read failed boot journal
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              handleSend(
                                'Check if my kernel modules and /boot loader entries match, and check my Btrfs snapshots.',
                                'rescue',
                              )
                            }
                            className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] hover:border-blue-500/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              Audit Kernel, /boot &amp; Snapshots
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Catch kernel-vs-initramfs mismatches before rebooting
                            </div>
                          </button>
                        </>
                      ) : mode === 'builder' ? (
                        <>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              handleSend(
                                'Create a modern standalone Image Resizer & WebP Converter desktop app in ~/GoshawkApps/goshawk-img with drag-and-drop and a run.sh launcher.',
                                'builder',
                              )
                            }
                            className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] hover:border-blue-500/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              Build a Local Image Converter App
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Creates a complete desktop app in ~/GoshawkApps
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              handleSend(
                                'Build a clean Backup Dashboard app in ~/GoshawkApps/goshawk-backup that lets me back up chosen folders to an external drive using rsync.',
                                'builder',
                              )
                            }
                            className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] hover:border-blue-500/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              Build a Folder Backup Utility
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              GUI wrapper around rsync with zero cloud dependencies
                            </div>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              handleSend(
                                'Run a complete read-only health check on my Goshawk OS (failed services, boot warnings, kernel sync, disk space) and explain what you find.',
                                'troubleshoot',
                              )
                            }
                            className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] hover:border-blue-500/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              Run Full System Health Check
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Inspect failed units, journal errors, and kernel status
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={sending}
                            onClick={() =>
                              handleSend(
                                'Check why any recent system updates, PipeWire audio, or NVIDIA/AMD graphics warnings happened in my boot log.',
                                'troubleshoot',
                              )
                            }
                            className="text-left p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111723] hover:border-blue-500/60 transition-colors cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-slate-900 dark:text-white">
                              Check Hardware, Audio &amp; Updates
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              Read current boot warnings and suggest safe fixes
                            </div>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-900 dark:text-slate-200">
                          {msg.role === 'user' ? 'You' : 'Merlin Assistant'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatRelativeTime(msg.created_at)}</span>
                      </div>

                      {msg.role === 'user' ? (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#121927] px-4 py-3 text-[14px] leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                          {msg.content}
                        </div>
                      ) : (
                        <div className="pl-0.5">
                          <ToolTraceBlock events={msg.tool_events} />
                          <SafeMarkdown content={msg.content} />
                          {msg.pending_actions.map((act) => (
                            <ActionApprovalCard
                              key={act.id}
                              action={act}
                              busy={resolvingId === act.id}
                              isLiveUsb={Boolean(status?.overview.is_live_usb)}
                              hasTimeshift={Boolean(status?.overview.has_timeshift)}
                              onResolve={handleResolveAction}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}

                {sending && (
                  <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 py-2">
                    <Loader2 size={15} className="animate-spin text-blue-600 dark:text-blue-400" />
                    <span>Running read-only diagnostics and consulting Gemini…</span>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Composer */}
            <div className="shrink-0 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131F]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="max-w-3xl mx-auto flex items-end gap-3"
              >
                <textarea
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={activeMeta.placeholder}
                  disabled={sending}
                  className="flex-1 resize-none rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>Send</span>
                </button>
              </form>
            </div>
          </main>

          {inspectorOpen && (
            <ContextInspector
              mode={mode}
              status={status}
              disks={disks}
              apps={apps}
              audit={audit}
              busy={sending || Boolean(resolvingId)}
              onRefresh={refreshSystemContext}
              onQuickPrompt={(prompt, targetMode) => handleSend(prompt, targetMode)}
              onLaunchApp={handleLaunchApp}
              onOpenAppsFolder={handleOpenAppsFolder}
            />
          )}
        </div>
      </div>
    </div>
  );
};
