import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { MaintenanceSection, MaintenanceSettings } from '../types';
import { getAuthHeaders } from '../utils/authHeaders';
import {
  Wrench,
  Compass,
  MessagesSquare,
  Upload,
  Bookmark,
  Sun,
  Moon,
  ShieldAlert,
  ShieldCheck,
  Check,
  Clock,
  Eye,
  RotateCcw,
  AlertTriangle,
  ExternalLink,
  Save,
  CheckCircle2,
  Lock,
  Unlock,
  Power,
  Sparkles,
  Server,
  Globe,
  Download,
  HardDrive,
  FileArchive,
  UploadCloud,
  Database,
  FileCheck,
  RefreshCw,
  FileX,
  Trash2,
  X,
  Cloud,
  Smartphone,
  Mail,
  Send,
} from 'lucide-react';

export const AdminMaintenanceSection: React.FC = () => {
  const {
    currentUser,
    maintenanceSettings,
    updateMaintenanceSettings,
    toggleSectionMaintenance,
    toggleLightModeDisabled,
    adminBypassSections,
    toggleAdminBypass,
    setActiveTab,
    setAdminActiveTab,
    setIsUploadModalOpen,
    setIsCollectionsModalOpen,
    setIsAiStudioOpen,
    showToast,
    theme,
  } = useApp();

  // Local editable form state for section customization
  const [editingForm, setEditingForm] = useState<MaintenanceSettings>(() => ({
    ...maintenanceSettings,
  }));

  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<any>(null);
  const [isLoadingStorage, setIsLoadingStorage] = useState(false);
  const [showFileExplorer, setShowFileExplorer] = useState(false);

  // Top-level sub-tab for organizing the maintenance console
  const [maintenanceSubTab, setMaintenanceSubTab] = useState<'sections' | 'storage'>('sections');
  // Storage Suite State (Updates are consolidated on first admin screen)
  const [activeMediaTab, setActiveMediaTab] = useState<'inspector' | 'backups' | 'history'>('inspector');
  const [updateStatus, setUpdateStatus] = useState<any>(null);
  const [isDownloadingBackup, setIsDownloadingBackup] = useState(false);

  const fetchUpdateStatus = () => {
    fetch('/api/admin/update-status', { headers: getAuthHeaders() })
      .then((r) => r.json())
      .then((d) => setUpdateStatus(d))
      .catch(() => {});
  };

  const fetchStorageStatus = () => {
    setIsLoadingStorage(true);
    fetch('/api/admin/storage-status', { headers: getAuthHeaders() })
      .then((r) => r.json())
      .then((d) => {
        setStorageStatus(d);
        setIsLoadingStorage(false);
      })
      .catch(() => setIsLoadingStorage(false));
  };

  const [emailVerificationConfig, setEmailVerificationConfig] = useState<{
    emailVerificationEnabled: boolean;
    provider: string;
  } | null>(null);
  const [testEmailTarget, setTestEmailTarget] = useState<string>(currentUser?.email || 'rtuckwell@gmail.com');
  const [isTestingSmtp, setIsTestingSmtp] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const fetchEmailVerificationConfig = () => {
    fetch('/api/auth/verification-config')
      .then((r) => r.json())
      .then((d) => setEmailVerificationConfig(d))
      .catch(() => {});
  };

  const handleTestSmtpEmail = async () => {
    const target = testEmailTarget.trim();
    if (!target || !target.includes('@')) {
      setSmtpTestResult({ ok: false, message: 'Enter a valid recipient email address first.' });
      return;
    }
    setIsTestingSmtp(true);
    setSmtpTestResult(null);
    try {
      const resp = await fetch('/api/admin/test-smtp', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ email: target }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        const msg = data?.error || 'SMTP test failed.';
        setSmtpTestResult({ ok: false, message: msg });
        showToast({ type: 'error', title: 'SMTP Test Failed', message: msg });
      } else {
        const msg = data.message || `Test verification email sent to ${target}.`;
        setSmtpTestResult({ ok: true, message: msg });
        showToast({ type: 'success', title: 'SMTP Connected!', message: msg });
      }
    } catch (err: any) {
      const msg = err?.message || 'Network error testing SMTP.';
      setSmtpTestResult({ ok: false, message: msg });
    } finally {
      setIsTestingSmtp(false);
    }
  };

  React.useEffect(() => {
    fetchStorageStatus();
    fetchUpdateStatus();
    fetchEmailVerificationConfig();
  }, []);


  const [isNormalizingMedia, setIsNormalizingMedia] = useState(false);
  const [normalizationResult, setNormalizationResult] = useState<string | null>(null);
  const [auditReport, setAuditReport] = useState<{
    total: number;
    verifiedCount: number;
    missingFiles: number;
    missingList: Array<{
      id: string;
      title: string;
      url: string;
      thumbnail: string;
      original_filename: string;
      reason: string;
    }>;
    details: string[];
  } | null>(null);
  const [isMissingInspectorOpen, setIsMissingInspectorOpen] = useState(false);
  const [isCleaningMissing, setIsCleaningMissing] = useState(false);
  const [cleaningTargetId, setCleaningTargetId] = useState<string | null>(null);
  const [repairingItem, setRepairingItem] = useState<{ id: string; title: string } | null>(null);
  const [missingSearchQuery, setMissingSearchQuery] = useState('');
  const repairFileInputRef = useRef<HTMLInputElement>(null);

  const fetchAuditReport = async () => {
    try {
      const resp = await fetch('/api/admin/audit-media', { headers: getAuthHeaders() });
      if (resp.ok) {
        const data = await resp.json();
        setAuditReport(data);
      }
    } catch {}
  };

  useEffect(() => {
    fetchAuditReport();
  }, []);

  const handleNormalizeMediaStorage = async () => {
    setIsNormalizingMedia(true);
    setNormalizationResult(null);
    try {
      const resp = await fetch('/api/admin/normalize-media-storage', {
        method: 'POST',
        headers: getAuthHeaders(),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Failed to normalize media storage');
      }
      setNormalizationResult(data.message);
      setAuditReport({
        total: data.total,
        verifiedCount: data.verifiedCount,
        missingFiles: data.missingFiles,
        missingList: data.missingList || [],
        details: data.details || [],
      });
      showToast({
        type: 'success',
        title: 'Media Synchronized',
        message: data.message,
      });
      fetchStorageStatus();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Media Sync Failed',
        message: err?.message || 'Could not normalize media.',
      });
    } finally {
      setIsNormalizingMedia(false);
    }
  };

  const handleDeleteMissingWallpapers = async (ids?: string[], all?: boolean) => {
    setIsCleaningMissing(true);
    try {
      const resp = await fetch('/api/admin/delete-missing-wallpapers', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ ids, all }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete missing wallpapers');
      }
      showToast({
        type: 'success',
        title: 'Cleaned Ghost Records',
        message: data.message,
      });
      if (all) {
        setIsMissingInspectorOpen(false);
      }
      await fetchAuditReport();
      fetchStorageStatus();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Delete Failed',
        message: err?.message || 'Could not delete missing wallpapers.',
      });
    } finally {
      setIsCleaningMissing(false);
      setCleaningTargetId(null);
    }
  };

  const handleRepairFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !repairingItem) return;
    showToast({
      type: 'info',
      title: 'Uploading Replacement File...',
      message: `Uploading "${file.name}" for "${repairingItem.title}"...`,
    });

    try {
      const uploadRes = await fetch(`/api/upload-wallpaper?filename=${encodeURIComponent(file.name)}`, {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          'X-Filename': encodeURIComponent(file.name),
        },
        body: file,
      });
      const data = await uploadRes.json();
      if (!uploadRes.ok || !data.success) {
        throw new Error(data.error || 'Upload failed');
      }

      // Update wallpaper record
      await fetch('/api/wallpapers', {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          id: repairingItem.id,
          title: repairingItem.title,
          url: data.url,
          thumbnail: data.thumbnailUrl || data.url,
          original_filename: data.filename,
        }),
      });

      showToast({
        type: 'success',
        title: 'Wallpaper Repaired',
        message: `"${repairingItem.title}" image saved to disk in /uploads/wallpapers/.`,
      });
      setRepairingItem(null);
      if (repairFileInputRef.current) repairFileInputRef.current.value = '';
      await fetchAuditReport();
      fetchStorageStatus();
    } catch (err: any) {
      showToast({
        type: 'error',
        title: 'Repair Failed',
        message: err?.message || 'Could not upload replacement file.',
      });
    }
  };

  // Sync editing form when maintenanceSettings updates externally
  React.useEffect(() => {
    setEditingForm(maintenanceSettings);
  }, [maintenanceSettings]);

  const handleFieldChange = (
    section: MaintenanceSection,
    field: 'title' | 'message' | 'estimatedReturn',
    value: string
  ) => {
    setEditingForm((prev) => {
      const sectionObj = prev[section] || {
        enabled: false,
        title: '',
        message: '',
        estimatedReturn: '',
      };
      return {
        ...prev,
        [section]: {
          ...sectionObj,
          [field]: value,
        },
      };
    });
  };

  const handleSaveSection = (section: MaintenanceSection) => {
    setSavingSection(section);
    updateMaintenanceSettings({
      [section]: editingForm[section],
    });
    setTimeout(() => {
      setSavingSection(null);
    }, 600);
  };

  const handleSaveLightModeMessage = () => {
    setSavingSection('lightMode');
    updateMaintenanceSettings({
      lightModeMessage: editingForm.lightModeMessage,
    });
    setTimeout(() => {
      setSavingSection(null);
    }, 600);
  };

  const handleTakeEntireSiteLive = () => {
    if (window.confirm('Restore all sections to LIVE? Wallscan, Clubhouse, Uploads, Collections, AI Studio, and Light Mode will be enabled for all members.')) {
      updateMaintenanceSettings({
        wallscan: { ...maintenanceSettings.wallscan, enabled: false },
        clubhouse: { ...maintenanceSettings.clubhouse, enabled: false },
        uploads: { ...maintenanceSettings.uploads, enabled: false },
        collections: { ...maintenanceSettings.collections, enabled: false },
        aiStudio: { ...(maintenanceSettings.aiStudio || { enabled: false, title: 'AI Wallpaper Studio Under Maintenance', message: 'The AI Studio is currently undergoing scheduled upgrades and tuning. We will be back online shortly.' }), enabled: false },
        apexosDownloads: {
          ...(maintenanceSettings.apexosDownloads || {
            enabled: false,
            title: 'New Goshawk OS Build Uploading',
            message: 'A fresh Goshawk OS ISO build is currently being uploaded to Cloudflare R2 and verified. Direct ISO downloads and Web USB Creators are temporarily paused to prevent partial downloads.',
            estimatedReturn: 'Usually 10–20 minutes',
          }),
          enabled: false,
        },
        disableLightMode: false,
      });
      showToast({
        type: 'success',
        title: 'All Sections Restored Live',
        message: 'The website and AI Studio are fully accessible to all members and visitors.',
      });
    }
  };

  const handlePauseEntireSite = () => {
    if (window.confirm('Turn on maintenance for all sections (Wallscan, Clubhouse, Uploads, Collections, AI Studio)? Visitors will see Under Maintenance pages.')) {
      updateMaintenanceSettings({
        wallscan: { ...maintenanceSettings.wallscan, enabled: true },
        clubhouse: { ...maintenanceSettings.clubhouse, enabled: true },
        uploads: { ...maintenanceSettings.uploads, enabled: true },
        collections: { ...maintenanceSettings.collections, enabled: true },
        aiStudio: { ...(maintenanceSettings.aiStudio || { enabled: true, title: 'AI Wallpaper Studio Under Maintenance', message: 'The AI Studio is currently undergoing scheduled upgrades and tuning. We will be back online shortly.' }), enabled: true },
      });
      showToast({
        type: 'warning',
        title: 'Sections Placed in Maintenance',
        message: 'WallScan, Clubhouse, Uploads, Collections, and AI Studio are now offline for normal members.',
      });
    }
  };

  // Count active maintenance items
  const activeCount = [
    maintenanceSettings.wallscan.enabled,
    maintenanceSettings.clubhouse.enabled,
    maintenanceSettings.uploads.enabled,
    maintenanceSettings.collections.enabled,
    maintenanceSettings.aiStudio?.enabled,
    maintenanceSettings.apexosDownloads?.enabled,
    maintenanceSettings.disableLightMode,
  ].filter(Boolean).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner & Emergency Master Toggles */}
      <div
        className={`p-5 rounded-[12px] border ${
          activeCount > 0
            ? (theme === 'light' || theme === 'passive')
              ? 'bg-amber-50/80 border-amber-300 shadow-sm'
              : 'bg-amber-500/10 border-amber-500/30'
            : (theme === 'light' || theme === 'passive')
            ? 'bg-emerald-50/80 border-emerald-300 shadow-sm'
            : 'bg-emerald-500/10 border-emerald-500/30'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`p-2.5 rounded-[10px] shrink-0 border ${
                activeCount > 0
                  ? 'bg-amber-500/20 text-amber-500 border-amber-500/30'
                  : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
              }`}
            >
              <Wrench className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2
                  className={`text-base sm:text-lg font-bold tracking-tight ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  Site Maintenance & Section Access Controls
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider border ${
                    activeCount > 0
                      ? 'bg-amber-500/20 text-amber-500 border-amber-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  }`}
                >
                  {activeCount > 0
                    ? `${activeCount} item${activeCount > 1 ? 's' : ''} in Maintenance`
                    : 'All Sections Fully Live'}
                </span>
              </div>
              <p
                className={`text-xs mt-1 leading-relaxed max-w-2xl ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Turn off specific sections of the website to display custom Under Maintenance pages to members.
                As an Admin, you can test what members see or bypass maintenance at any time.
              </p>
            </div>
          </div>

          {/* Sub-navigation tabs & Quick Bulk Actions */}
          <div className={`flex flex-col gap-3 pt-3 border-t w-full ${(theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'}`}>
            {/* Top Sub-tabs */}
            <div className={`flex flex-wrap items-center gap-1.5 p-1 rounded-xl border w-fit max-w-full ${
              (theme === 'light' || theme === 'passive') ? 'bg-slate-100/90 border-slate-300' : 'bg-black/40 border-white/10'
            }`}>
              <button
                type="button"
                onClick={() => setMaintenanceSubTab('sections')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  maintenanceSubTab === 'sections'
                    ? 'bg-[#0A84FF] text-white shadow-md'
                    : (theme === 'light' || theme === 'passive')
                    ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Feature &amp; Access Controls</span>
                {activeCount > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMaintenanceSubTab('storage');
                  setActiveMediaTab('inspector');
                }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  maintenanceSubTab === 'storage'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : (theme === 'light' || theme === 'passive')
                    ? 'text-slate-700 hover:text-slate-900 hover:bg-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <HardDrive className="w-3.5 h-3.5" />
                <span>Media Storage &amp; Database Audit</span>
              </button>
            </div>

            {/* Quick Bulk Actions: Moved below the top buttons to prevent sliding off smaller screens */}
            {maintenanceSubTab === 'sections' && (
              <div className="flex flex-wrap items-center gap-2 pt-1 animate-in fade-in duration-150">
                <span className="text-[11px] font-mono font-semibold text-slate-400 uppercase tracking-wider mr-1">
                  Quick Actions:
                </span>
                <button
                  type="button"
                  onClick={handleTakeEntireSiteLive}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                  }`}
                  title="Turn all maintenance OFF across the site"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Enable All (Go Live)</span>
                </button>

                <button
                  type="button"
                  onClick={handlePauseEntireSite}
                  className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-all ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                      : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
                  }`}
                  title="Put all 4 sections into maintenance"
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>Pause All 4 Sections</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SIGN-UP EMAIL VERIFICATION & SMTP TESTER                  */}
      {/* ========================================================= */}
      {maintenanceSubTab === 'sections' && (
        <div
          className={`p-5 rounded-[14px] border shadow-lg animate-in fade-in duration-150 ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-white border-slate-200'
              : 'bg-[#0B152B]/80 border-white/15'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className={`p-2.5 rounded-[10px] border shrink-0 ${
                  emailVerificationConfig?.emailVerificationEnabled
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                }`}
              >
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className={`text-sm font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                    Sign-Up Email Verification (6-Digit Inbox Code)
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase border ${
                      emailVerificationConfig?.emailVerificationEnabled
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                        : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                    }`}
                  >
                    {emailVerificationConfig?.emailVerificationEnabled
                      ? `Active (${String(emailVerificationConfig.provider).toUpperCase()})`
                      : 'MX & Burner Check Only'}
                  </span>
                </div>
                <p className={`text-xs mt-1 leading-relaxed ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
                  {emailVerificationConfig?.emailVerificationEnabled
                    ? 'Live mail credentials detected. New sign-ups must verify a 6-digit code sent to their inbox.'
                    : 'No SMTP or Resend key detected in this server environment. Layer 1 (MX check, burner blocker, anti-bot) is active.'}
                </p>
              </div>
            </div>

            {emailVerificationConfig?.emailVerificationEnabled && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                <input
                  type="email"
                  value={testEmailTarget}
                  onChange={(e) => setTestEmailTarget(e.target.value)}
                  placeholder="Recipient email to test..."
                  className="vault-input px-3 py-1.5 text-xs min-w-[210px]"
                />
                <button
                  type="button"
                  onClick={handleTestSmtpEmail}
                  disabled={isTestingSmtp}
                  className="vault-btn-primary !h-8 px-3 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  {isTestingSmtp ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Test Email</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {smtpTestResult && (
            <div
              className={`mt-3 p-2.5 rounded-lg border text-xs flex items-center gap-2 ${
                smtpTestResult.ok
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-400'
              }`}
            >
              {smtpTestResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{smtpTestResult.message}</span>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* MASTER TOGGLE: GLOBAL SITE-WIDE HOST MIGRATION MODE       */}
      {/* ========================================================= */}
      {maintenanceSubTab === 'sections' && (
        <div
          className={`p-6 rounded-[14px] border transition-all shadow-xl animate-in fade-in duration-150 ${
          maintenanceSettings.siteWide?.enabled
            ? (theme === 'light' || theme === 'passive')
              ? 'bg-rose-50/90 border-rose-300 ring-2 ring-rose-400/30'
              : 'bg-rose-950/20 border-rose-500/40 ring-1 ring-rose-500/30'
            : (theme === 'light' || theme === 'passive')
            ? 'bg-white border-slate-200'
            : 'bg-[#0B152B]/80 border-white/15'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-start gap-3.5">
            <div
              className={`p-3 rounded-[12px] shrink-0 border ${
                maintenanceSettings.siteWide?.enabled
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/30 animate-pulse'
                  : 'bg-amber-500/20 text-amber-400 border-amber-500/30'
              }`}
            >
              <Server className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3
                  className={`text-base sm:text-lg font-black tracking-tight ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  Global Site-Wide Maintenance Mode (Host Migration)
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider border ${
                    maintenanceSettings.siteWide?.enabled
                      ? 'bg-rose-500/25 text-rose-300 border-rose-500/40 shadow-sm'
                      : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {maintenanceSettings.siteWide?.enabled
                    ? '🔴 OFFLINE — PUBLIC ACCESS BLOCKED'
                    : '🟢 LIVE — NORMAL PUBLIC ACCESS'}
                </span>
              </div>
              <p
                className={`text-xs mt-1.5 leading-relaxed max-w-2xl ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Puts the entire site offline for visitors and displays a full-screen &quot;Down for Maintenance &amp; Host Migration&quot; page.
                <strong> None of your new code, wallpapers, or SQLite databases will be deleted or modified.</strong> As the Administrator, you can bypass this screen anytime using your credentials.
              </p>
            </div>
          </div>

          {/* Master Switch Button */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => toggleSectionMaintenance('siteWide')}
              className={`px-4 py-2.5 rounded-[10px] text-xs font-bold cursor-pointer transition-all flex items-center gap-2 shadow-lg ${
                maintenanceSettings.siteWide?.enabled
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30'
                  : 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/30'
              }`}
            >
              <Power className="w-4 h-4 stroke-[2.5]" />
              <span>
                {maintenanceSettings.siteWide?.enabled
                  ? 'Restore Entire Site LIVE'
                  : 'Take Entire Site OFFLINE'}
              </span>
            </button>
          </div>
        </div>

        {/* Customization inputs for the Down For Maintenance Screen */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
          <div className="space-y-3">
            <div>
              <label
                className={`block text-[11px] font-bold mb-1 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                Maintenance Screen Headline
              </label>
              <input
                type="text"
                value={editingForm.siteWide?.title || ''}
                onChange={(e) => handleFieldChange('siteWide', 'title', e.target.value)}
                placeholder="mydesktop.club is Moving to Our New Home"
                className="vault-input w-full px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label
                className={`block text-[11px] font-bold mb-1 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                Estimated Return Time
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={editingForm.siteWide?.estimatedReturn || ''}
                  onChange={(e) => handleFieldChange('siteWide', 'estimatedReturn', e.target.value)}
                  placeholder="e.g. Back online soon, or Within 2 hours"
                  className="vault-input w-full pl-8 pr-3 py-2 text-xs"
                />
                <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label
                className={`block text-[11px] font-bold mb-1 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                Public Message to Visitors
              </label>
              <textarea
                rows={3}
                value={editingForm.siteWide?.message || ''}
                onChange={(e) => handleFieldChange('siteWide', 'message', e.target.value)}
                placeholder="We are currently transferring our infrastructure to our high-performance dedicated server..."
                className="vault-input w-full p-2.5 text-xs resize-y"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => toggleAdminBypass('siteWide')}
                className={`text-xs font-semibold px-3 py-1.5 rounded-[6px] border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  adminBypassSections.siteWide
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10'
                }`}
                title="Toggle between seeing the live site or previewing what public visitors see"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {adminBypassSections.siteWide
                    ? 'Bypassing Maintenance (Viewing Site)'
                    : 'Preview Public Maintenance View'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveSection('siteWide')}
                className="vault-btn-primary !h-8 text-xs flex items-center gap-1.5"
              >
                {savingSection === 'siteWide' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Saved!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Headline &amp; Message</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    )}

      {/* ========================================================= */}
      {/* LOCAL DISK MEDIA STORAGE & COMPLETE BACKUP SUITE          */}
      {/* ========================================================= */}
      {maintenanceSubTab === 'storage' && (
        <div
          className={`p-6 rounded-[14px] border transition-all shadow-xl space-y-5 animate-in fade-in duration-150 ${
          (theme === 'light' || theme === 'passive')
            ? 'bg-emerald-50/70 border-emerald-300'
            : 'bg-[#06152B]/90 border-emerald-500/40 ring-1 ring-emerald-500/20'
        }`}
      >
        {/* Header with Title and Primary Metrics */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-[12px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
              <HardDrive className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3
                  className={`text-base sm:text-lg font-black tracking-tight ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  Local Disk Media Storage &amp; Backup Package
                </h3>
                <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {storageStatus ? `${storageStatus.wallpapersCount} Images Preserved on Disk` : 'Checking disk...'}
                </span>
              </div>
              <p
                className={`text-xs mt-1.5 leading-relaxed max-w-2xl ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                All community wallpapers and thumbnails are stored as genuine binary image files on local disk in{' '}
                <code className="text-emerald-400 font-mono text-[11px]">./uploads/wallpapers/</code> and{' '}
                <code className="text-emerald-400 font-mono text-[11px]">./uploads/thumbnails/</code>.
                Download complete standalone media &amp; database backups, inspect disk files, and audit database links.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleNormalizeMediaStorage}
              disabled={isNormalizingMedia}
              className="p-2.5 rounded-[10px] bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold"
              title="Audit and verify that 100% of wallpapers exist on disk in /uploads/ and links are normalized"
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${isNormalizingMedia ? 'animate-spin' : ''}`} />
              <span>{isNormalizingMedia ? 'Auditing & Downloading Media...' : 'Audit & Sync Local /uploads/'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                fetchStorageStatus();
                fetchUpdateStatus();
              }}
              disabled={isLoadingStorage}
              className="p-2.5 rounded-[10px] bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 cursor-pointer transition-colors disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold"
              title="Refresh disk status & storage information"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isLoadingStorage ? 'animate-spin' : ''}`} />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>

        {normalizationResult && (
          <div className="p-3.5 rounded-[10px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{normalizationResult}</span>
            </div>
            <button
              type="button"
              onClick={() => setNormalizationResult(null)}
              className="text-emerald-400 hover:text-white font-mono text-xs px-2 py-0.5 rounded cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Missing Wallpapers Notice Banner */}
        {auditReport && auditReport.missingFiles > 0 && (
          <div className="p-4 rounded-[12px] bg-gradient-to-r from-rose-950/40 via-amber-950/30 to-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-[8px] bg-rose-500/20 text-rose-400 border border-rose-500/30 shrink-0 mt-0.5 sm:mt-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-white text-sm">
                    {auditReport.missingFiles} Wallpaper{auditReport.missingFiles > 1 ? 's' : ''} Missing from Local Storage
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-rose-500/25 text-rose-300 border border-rose-500/40">
                    {auditReport.verifiedCount} of {auditReport.total} Local
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                  These wallpapers exist in your database, but their images are missing from <code className="text-emerald-400 font-mono">./uploads/wallpapers/</code> (failed upload, broken cloud link, or temporary blob URL).
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setIsMissingInspectorOpen(true)}
                className="w-full sm:w-auto px-4 py-2 rounded-[8px] bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-bold text-xs shadow-md shadow-rose-950/50 flex items-center justify-center gap-2 cursor-pointer transition-all hover:scale-105"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Find &amp; Resolve Missing ({auditReport.missingFiles})</span>
              </button>
            </div>
          </div>
        )}

        {auditReport && auditReport.missingFiles === 0 && auditReport.total > 0 && (
          <div className="p-3 rounded-[10px] bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>100% Verified Local Media:</strong> All {auditReport.total} wallpapers in the database have verified physical files on disk in <code className="font-mono text-emerald-200">./uploads/wallpapers/</code>.
            </span>
          </div>
        )}

        {/* Metrics Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-[10px] bg-black/40 border border-white/10 text-left">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-0.5">
              Wallpapers on Disk
            </span>
            <span className="text-base font-bold text-white font-mono">
              {storageStatus ? `${storageStatus.wallpapersCount} files` : '—'}
            </span>
            <span className="text-[11px] text-emerald-400 block font-mono">
              {storageStatus ? `${storageStatus.wallpapersSizeMb} MB` : ''}
            </span>
          </div>

          <div className="p-3 rounded-[10px] bg-black/40 border border-white/10 text-left">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-0.5">
              Thumbnails on Disk
            </span>
            <span className="text-base font-bold text-white font-mono">
              {storageStatus ? `${storageStatus.thumbnailsCount} files` : '—'}
            </span>
            <span className="text-[11px] text-cyan-400 block font-mono">
              {storageStatus ? `${storageStatus.thumbnailsSizeMb} MB` : ''}
            </span>
          </div>

          <div className="p-3 rounded-[10px] bg-black/40 border border-white/10 text-left">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block mb-0.5">
              SQLite Database
            </span>
            <span className="text-base font-bold text-white font-mono">
              {storageStatus?.dbExists ? 'Active' : 'Missing'}
            </span>
            <span className="text-[11px] text-amber-400 block font-mono">
              {storageStatus ? `${storageStatus.dbSizeMb} MB` : ''}
            </span>
          </div>
        </div>

        {/* Sub-Navigation Pills for Storage & Media Section */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => setActiveMediaTab('inspector')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
              activeMediaTab === 'inspector'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-900/30'
                : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Inspect Local Media Files</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMediaTab('backups')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
              activeMediaTab === 'backups'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Standalone Media & DB Backup</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveMediaTab('history')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 ${
              activeMediaTab === 'history'
                ? 'bg-purple-600 text-white shadow-md shadow-purple-900/30'
                : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10'
            }`}
          >
            <FileArchive className="w-3.5 h-3.5" />
            <span>Update History & Logs</span>
          </button>
        </div>

        {/* TAB: DOWNLOAD STANDALONE MEDIA & DATABASE BACKUP */}
        {activeMediaTab === 'backups' && (
          <div className="p-5 rounded-[12px] bg-black/40 border border-white/15 space-y-4 animate-in fade-in duration-150">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Full Media Backup
                </span>
                <span className="text-[11px] font-mono text-emerald-400">
                  {storageStatus ? `${storageStatus.totalUploadsSizeMb} MB` : ''}
                </span>
              </div>
              <h4 className="text-sm font-bold text-white">Complete Standalone Media & Database Backup (.ZIP)</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Downloads all genuine high-res community wallpapers from <code className="font-mono text-emerald-400">./uploads/wallpapers/</code>, thumbnails from <code className="font-mono text-emerald-400">./uploads/thumbnails/</code>, and the complete <code className="font-mono text-emerald-400">mydesktop.db</code> SQLite database.
              </p>
              <div className="text-[11px] text-slate-400 space-y-1 pt-1 font-mono">
                <div>✓ Wallpapers: {storageStatus ? `${storageStatus.wallpapersCount} images` : '72'}</div>
                <div>✓ Thumbnails: {storageStatus ? `${storageStatus.thumbnailsCount} images` : '72'}</div>
                <div>✓ Database: mydesktop.db (active)</div>
              </div>
            </div>

            <button
              type="button"
              disabled={isDownloadingBackup}
              onClick={async () => {
                setIsDownloadingBackup(true);
                try {
                  const resp = await fetch('/api/admin/download-backup', {
                    headers: getAuthHeaders(),
                  });
                  if (!resp.ok) {
                    const errJson = await resp.json().catch(() => ({}));
                    throw new Error(errJson.error || `Download failed (HTTP ${resp.status})`);
                  }
                  const blob = await resp.blob();
                  const blobUrl = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = blobUrl;
                  a.download = 'mydesktop-complete-standalone-backup.zip';
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
                  showToast({
                    type: 'success',
                    title: 'Backup Downloaded',
                    message: 'Downloaded mydesktop-complete-standalone-backup.zip.',
                  });
                } catch (err: any) {
                  showToast({
                    type: 'error',
                    title: 'Backup Download Failed',
                    message: err?.message || 'Could not download standalone backup.',
                  });
                } finally {
                  setIsDownloadingBackup(false);
                }
              }}
              className="inline-flex py-2.5 px-6 rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/40 items-center justify-center gap-2 cursor-pointer transition-all hover:scale-[1.01] disabled:opacity-50"
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>{isDownloadingBackup ? 'Preparing Backup (.ZIP)...' : 'Download Full Media & DB Backup (.ZIP)'}</span>
            </button>
          </div>
        )}

        {/* TAB 3: INSPECT LOCAL MEDIA FILES */}
        {activeMediaTab === 'inspector' && (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="flex items-center justify-between text-xs text-slate-300 pb-1">
              <span className="font-bold flex items-center gap-1.5 text-white">
                <FileArchive className="w-4 h-4 text-emerald-400" />
                <span>Local Files in ./uploads/wallpapers/ ({storageStatus?.wallpapersCount || 72} total)</span>
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                Click any image to view binary file loaded directly from disk
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 max-h-96 overflow-y-auto pr-1">
              {storageStatus?.sampleFiles?.map((file: any) => (
                <a
                  key={file.name}
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group relative rounded-[8px] overflow-hidden border border-white/10 bg-black/40 hover:border-emerald-500/50 transition-all flex flex-col"
                  title={`Click to open full resolution: ${file.name} (${file.sizeMb} MB)`}
                >
                  <div className="aspect-video w-full bg-slate-900 overflow-hidden relative">
                    <img
                      src={file.thumbnailUrl || file.url}
                      alt={file.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-1.5 text-[10px] font-mono truncate text-slate-300 bg-black/80 flex items-center justify-between">
                    <span className="truncate">{file.name}</span>
                    <span className="text-emerald-400 shrink-0 ml-1">{file.sizeMb}MB</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: UPDATE HISTORY & LOGS */}
        {activeMediaTab === 'history' && (
          <div className="space-y-3 animate-in fade-in duration-150">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-bold text-white flex items-center gap-1.5">
                <FileArchive className="w-4 h-4 text-purple-400" />
                <span>Recent Updates Applied to this Server</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Log file: data/update-history.json
              </span>
            </div>

            {updateStatus?.history && updateStatus.history.length > 0 ? (
              <div className="overflow-x-auto rounded-[10px] border border-white/10">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-white/5 text-slate-300 text-[11px] border-b border-white/10">
                    <tr>
                      <th className="p-2.5">Date &amp; Time</th>
                      <th className="p-2.5">Filename</th>
                      <th className="p-2.5">Files Replaced</th>
                      <th className="p-2.5">Applied By</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
                    {updateStatus.history.map((rec: any) => (
                      <tr key={rec.id} className="hover:bg-white/5">
                        <td className="p-2.5 text-slate-400">
                          {new Date(rec.installedAt).toLocaleString()}
                        </td>
                        <td className="p-2.5 font-bold text-white">{rec.filename}</td>
                        <td className="p-2.5 text-emerald-400">{rec.filesCount} files</td>
                        <td className="p-2.5 text-slate-400">{rec.appliedBy}</td>
                        <td className="p-2.5">
                          <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Success
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 text-center rounded-[10px] bg-black/30 border border-white/10 text-xs text-slate-400">
                No previous update logs recorded yet. When you install an update bundle using the 1-Click ZIP Updater, logs will appear here.
              </div>
            )}
          </div>
        )}
      </div>
    )}

      {/* Grid of Main Controlled Sections */}
      {maintenanceSubTab === 'sections' && (
        <div className="space-y-5 animate-in fade-in duration-150">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* ========================================================= */}
        {/* SECTION 1: WALLSCAN (Mass Downloader)                      */}
        {/* ========================================================= */}
        <div
          className={`p-5 rounded-[12px] border transition-all shadow-md flex flex-col justify-between ${
            maintenanceSettings.wallscan.enabled
              ? (theme === 'light' || theme === 'passive')
                ? 'bg-amber-50/60 border-amber-300'
                : 'bg-amber-500/5 border-amber-500/30'
              : (theme === 'light' || theme === 'passive')
              ? 'bg-white border-slate-200'
              : 'bg-[#0B152B]/60 border-white/10'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-[10px] bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                  <Compass className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    className={`text-sm sm:text-base font-bold ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    WallScan (Mass Wallpaper Downloader)
                  </h3>
                  <p
                    className={`text-xs ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    Dedicated scraper & mass downloader section
                  </p>
                </div>
              </div>

              {/* Status Toggle Switch */}
              <button
                type="button"
                onClick={() => toggleSectionMaintenance('wallscan')}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow ${
                  maintenanceSettings.wallscan.enabled
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {maintenanceSettings.wallscan.enabled ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Under Maintenance</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Live & Accessible</span>
                  </>
                )}
              </button>
            </div>

            {/* Customization Fields */}
            <div className="space-y-3 pt-2">
              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Page Heading
                </label>
                <input
                  type="text"
                  value={editingForm.wallscan.title}
                  onChange={(e) =>
                    handleFieldChange('wallscan', 'title', e.target.value)
                  }
                  placeholder="WallScan Under Scheduled Maintenance"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Message to Visitors
                </label>
                <textarea
                  rows={2}
                  value={editingForm.wallscan.message}
                  onChange={(e) =>
                    handleFieldChange('wallscan', 'message', e.target.value)
                  }
                  placeholder="Explain why WallScan is offline..."
                  className="vault-input w-full text-xs py-1.5 px-3 resize-none"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Estimated Return Time
                </label>
                <input
                  type="text"
                  value={editingForm.wallscan.estimatedReturn || ''}
                  onChange={(e) =>
                    handleFieldChange('wallscan', 'estimatedReturn', e.target.value)
                  }
                  placeholder="e.g. Back in 30 minutes, Tomorrow 10am"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleAdminBypass('wallscan');
                  setActiveTab('wallscan');
                }}
                className={`text-xs px-2.5 py-1 rounded-[6px] border flex items-center gap-1 cursor-pointer transition-colors ${
                  adminBypassSections.wallscan
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white border-white/10'
                }`}
                title="Toggle admin bypass preview mode"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {adminBypassSections.wallscan
                    ? 'Admin Bypass Active'
                    : 'Preview Maintenance'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('wallscan')}
                className="text-xs text-[#0A84FF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Go to WallScan</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSaveSection('wallscan')}
              className="vault-btn-primary !h-7.5 !px-3 text-xs"
            >
              {savingSection === 'wallscan' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Config</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 2: CLUBHOUSE (Community Forum)                   */}
        {/* ========================================================= */}
        <div
          className={`p-5 rounded-[12px] border transition-all shadow-md flex flex-col justify-between ${
            maintenanceSettings.clubhouse.enabled
              ? (theme === 'light' || theme === 'passive')
                ? 'bg-amber-50/60 border-amber-300'
                : 'bg-amber-500/5 border-amber-500/30'
              : (theme === 'light' || theme === 'passive')
              ? 'bg-white border-slate-200'
              : 'bg-[#0B152B]/60 border-white/10'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-[10px] bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                  <MessagesSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    className={`text-sm sm:text-base font-bold ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    Clubhouse Community Forum
                  </h3>
                  <p
                    className={`text-xs ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    Forum channels, discussions, subjects & replies
                  </p>
                </div>
              </div>

              {/* Status Toggle Switch */}
              <button
                type="button"
                onClick={() => toggleSectionMaintenance('clubhouse')}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow ${
                  maintenanceSettings.clubhouse.enabled
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {maintenanceSettings.clubhouse.enabled ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Under Maintenance</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Live & Accessible</span>
                  </>
                )}
              </button>
            </div>

            {/* Customization Fields */}
            <div className="space-y-3 pt-2">
              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Page Heading
                </label>
                <input
                  type="text"
                  value={editingForm.clubhouse.title}
                  onChange={(e) =>
                    handleFieldChange('clubhouse', 'title', e.target.value)
                  }
                  placeholder="The Clubhouse is Under Maintenance"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Message to Visitors
                </label>
                <textarea
                  rows={2}
                  value={editingForm.clubhouse.message}
                  onChange={(e) =>
                    handleFieldChange('clubhouse', 'message', e.target.value)
                  }
                  placeholder="Explain why Clubhouse is offline..."
                  className="vault-input w-full text-xs py-1.5 px-3 resize-none"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Estimated Return Time
                </label>
                <input
                  type="text"
                  value={editingForm.clubhouse.estimatedReturn || ''}
                  onChange={(e) =>
                    handleFieldChange('clubhouse', 'estimatedReturn', e.target.value)
                  }
                  placeholder="e.g. Back in 1 hour"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleAdminBypass('clubhouse');
                  setActiveTab('clubhouse');
                }}
                className={`text-xs px-2.5 py-1 rounded-[6px] border flex items-center gap-1 cursor-pointer transition-colors ${
                  adminBypassSections.clubhouse
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white border-white/10'
                }`}
                title="Toggle admin bypass preview mode"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {adminBypassSections.clubhouse
                    ? 'Admin Bypass Active'
                    : 'Preview Maintenance'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('clubhouse')}
                className="text-xs text-[#0A84FF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Go to Clubhouse</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSaveSection('clubhouse')}
              className="vault-btn-primary !h-7.5 !px-3 text-xs"
            >
              {savingSection === 'clubhouse' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Config</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 3: UPLOADS & SUBMISSIONS                           */}
        {/* ========================================================= */}
        <div
          className={`p-5 rounded-[12px] border transition-all shadow-md flex flex-col justify-between ${
            maintenanceSettings.uploads.enabled
              ? (theme === 'light' || theme === 'passive')
                ? 'bg-amber-50/60 border-amber-300'
                : 'bg-amber-500/5 border-amber-500/30'
              : (theme === 'light' || theme === 'passive')
              ? 'bg-white border-slate-200'
              : 'bg-[#0B152B]/60 border-white/10'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    className={`text-sm sm:text-base font-bold ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    Wallpaper Uploads & Submissions
                  </h3>
                  <p
                    className={`text-xs ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    Modal submissions, batch dropzone & processing
                  </p>
                </div>
              </div>

              {/* Status Toggle Switch */}
              <button
                type="button"
                onClick={() => toggleSectionMaintenance('uploads')}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow ${
                  maintenanceSettings.uploads.enabled
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {maintenanceSettings.uploads.enabled ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Uploads Paused</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Accepting Uploads</span>
                  </>
                )}
              </button>
            </div>

            {/* Customization Fields */}
            <div className="space-y-3 pt-2">
              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Page Heading
                </label>
                <input
                  type="text"
                  value={editingForm.uploads.title}
                  onChange={(e) =>
                    handleFieldChange('uploads', 'title', e.target.value)
                  }
                  placeholder="Uploads Temporarily Suspended"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Message to Visitors
                </label>
                <textarea
                  rows={2}
                  value={editingForm.uploads.message}
                  onChange={(e) =>
                    handleFieldChange('uploads', 'message', e.target.value)
                  }
                  placeholder="Explain why uploads are paused..."
                  className="vault-input w-full text-xs py-1.5 px-3 resize-none"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Estimated Return Time
                </label>
                <input
                  type="text"
                  value={editingForm.uploads.estimatedReturn || ''}
                  onChange={(e) =>
                    handleFieldChange('uploads', 'estimatedReturn', e.target.value)
                  }
                  placeholder="e.g. Submissions reopen tomorrow"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleAdminBypass('uploads');
                  setIsUploadModalOpen(true);
                }}
                className={`text-xs px-2.5 py-1 rounded-[6px] border flex items-center gap-1 cursor-pointer transition-colors ${
                  adminBypassSections.uploads
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white border-white/10'
                }`}
                title="Toggle admin bypass preview mode"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {adminBypassSections.uploads
                    ? 'Admin Bypass Active'
                    : 'Preview Upload Notice'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsUploadModalOpen(true)}
                className="text-xs text-[#0A84FF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open Upload Modal</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSaveSection('uploads')}
              className="vault-btn-primary !h-7.5 !px-3 text-xs"
            >
              {savingSection === 'uploads' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Config</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 4: COLLECTIONS & MOODBOARDS                        */}
        {/* ========================================================= */}
        <div
          className={`p-5 rounded-[12px] border transition-all shadow-md flex flex-col justify-between ${
            maintenanceSettings.collections.enabled
              ? (theme === 'light' || theme === 'passive')
                ? 'bg-amber-50/60 border-amber-300'
                : 'bg-amber-500/5 border-amber-500/30'
              : (theme === 'light' || theme === 'passive')
              ? 'bg-white border-slate-200'
              : 'bg-[#0B152B]/60 border-white/10'
          }`}
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-[10px] bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    className={`text-sm sm:text-base font-bold ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                    }`}
                  >
                    Moodboards & Collections
                  </h3>
                  <p
                    className={`text-xs ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    User collections, sets & add-to-collection picker
                  </p>
                </div>
              </div>

              {/* Status Toggle Switch */}
              <button
                type="button"
                onClick={() => toggleSectionMaintenance('collections')}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow ${
                  maintenanceSettings.collections.enabled
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {maintenanceSettings.collections.enabled ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Under Maintenance</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>Live & Accessible</span>
                  </>
                )}
              </button>
            </div>

            {/* Customization Fields */}
            <div className="space-y-3 pt-2">
              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Page Heading
                </label>
                <input
                  type="text"
                  value={editingForm.collections.title}
                  onChange={(e) =>
                    handleFieldChange('collections', 'title', e.target.value)
                  }
                  placeholder="Collections Under Maintenance"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Maintenance Message to Visitors
                </label>
                <textarea
                  rows={2}
                  value={editingForm.collections.message}
                  onChange={(e) =>
                    handleFieldChange('collections', 'message', e.target.value)
                  }
                  placeholder="Explain why Collections is offline..."
                  className="vault-input w-full text-xs py-1.5 px-3 resize-none"
                />
              </div>

              <div>
                <label
                  className={`block text-[11px] font-bold mb-1 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  Estimated Return Time
                </label>
                <input
                  type="text"
                  value={editingForm.collections.estimatedReturn || ''}
                  onChange={(e) =>
                    handleFieldChange('collections', 'estimatedReturn', e.target.value)
                  }
                  placeholder="e.g. Back shortly"
                  className="vault-input w-full text-xs py-1.5 px-3"
                />
              </div>
            </div>
          </div>

          {/* Action Footer */}
          <div className="pt-4 mt-4 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  toggleAdminBypass('collections');
                  setIsCollectionsModalOpen(true);
                }}
                className={`text-xs px-2.5 py-1 rounded-[6px] border flex items-center gap-1 cursor-pointer transition-colors ${
                  adminBypassSections.collections
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white border-white/10'
                }`}
                title="Toggle admin bypass preview mode"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {adminBypassSections.collections
                    ? 'Admin Bypass Active'
                    : 'Preview Maintenance'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsCollectionsModalOpen(true)}
                className="text-xs text-[#0A84FF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open Collections</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSaveSection('collections')}
              className="vault-btn-primary !h-7.5 !px-3 text-xs"
            >
              {savingSection === 'collections' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Config</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 4b: AI WALLPAPER STUDIO                           */}
      {/* ========================================================= */}
      <div
        className={`p-5 rounded-[12px] border transition-all shadow-md ${
          maintenanceSettings.aiStudio?.enabled
            ? (theme === 'light' || theme === 'passive')
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-amber-500/10 border-amber-500/30'
            : (theme === 'light' || theme === 'passive')
            ? 'bg-white border-slate-200'
            : 'bg-[#0B152B]/60 border-white/10'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[10px] bg-purple-500/20 text-purple-400 border border-purple-500/30">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  className={`text-sm sm:text-base font-bold ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  AI Wallpaper Studio
                </h3>
                {maintenanceSettings.aiStudio?.enabled && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30">
                    UNDER MAINTENANCE
                  </span>
                )}
              </div>
              <p
                className={`text-xs mt-0.5 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Gemini prompt enhancer, AI text-to-wallpaper generator, and Pay-As-You-Go credit studio.
              </p>
            </div>
          </div>

          {/* Master Toggle */}
          <button
            type="button"
            onClick={() => toggleSectionMaintenance('aiStudio')}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
              maintenanceSettings.aiStudio?.enabled
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-sm'
                : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
            }`}
          >
            {maintenanceSettings.aiStudio?.enabled ? (
              <>
                <Wrench className="w-3.5 h-3.5" />
                <span>Studio Offline</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Studio Online</span>
              </>
            )}
          </button>
        </div>

        {/* Customization Fields */}
        <div className="space-y-3.5 pt-3 border-t border-white/5">
          <div>
            <label
              className={`block text-xs font-medium mb-1 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              Maintenance Title
            </label>
            <input
              type="text"
              value={editingForm.aiStudio?.title || ''}
              onChange={(e) =>
                handleFieldChange('aiStudio', 'title', e.target.value)
              }
              placeholder="e.g. AI Wallpaper Studio Under Scheduled Maintenance"
              className="vault-input !h-9 text-xs w-full"
            />
          </div>

          <div>
            <label
              className={`block text-xs font-medium mb-1 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              Explanation Message for Visitors
            </label>
            <textarea
              rows={2}
              value={editingForm.aiStudio?.message || ''}
              onChange={(e) =>
                handleFieldChange('aiStudio', 'message', e.target.value)
              }
              placeholder="Explain why the AI studio is paused..."
              className="vault-input text-xs w-full resize-none !h-auto py-2"
            />
          </div>

          <div>
            <label
              className={`block text-xs font-medium mb-1 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              Estimated Return Time (Optional)
            </label>
            <input
              type="text"
              value={editingForm.aiStudio?.estimatedReturn || ''}
              onChange={(e) =>
                handleFieldChange('aiStudio', 'estimatedReturn', e.target.value)
              }
              placeholder="e.g. Back online at 6:00 PM EST"
              className="vault-input !h-9 text-xs w-full"
            />
          </div>

          {/* Quick Actions & Save */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  toggleAdminBypass('aiStudio');
                  setIsAiStudioOpen(true);
                }}
                className={`text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                  adminBypassSections.aiStudio
                    ? 'text-emerald-400 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Toggle admin bypass to preview studio while maintenance is active"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>
                  {adminBypassSections.aiStudio
                    ? 'Admin Bypass Active'
                    : 'Preview Maintenance'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsAiStudioOpen(true)}
                className="text-xs text-[#0A84FF] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open AI Studio</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSaveSection('aiStudio')}
              className="vault-btn-primary !h-7.5 !px-3 text-xs"
            >
              {savingSection === 'aiStudio' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Config</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SECTION 5: LIGHT MODE THEME CONTROLS                       */}
      {/* ========================================================= */}
      <div
        className={`p-5 rounded-[12px] border transition-all shadow-md ${
          maintenanceSettings.disableLightMode
            ? (theme === 'light' || theme === 'passive')
              ? 'bg-amber-50/70 border-amber-300'
              : 'bg-amber-500/10 border-amber-500/30'
            : (theme === 'light' || theme === 'passive')
            ? 'bg-white border-slate-200'
            : 'bg-[#0B152B]/60 border-white/10'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-[10px] bg-amber-500/20 text-amber-500 border border-amber-500/30">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3
                  className={`text-sm sm:text-base font-bold ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}
                >
                  Light Mode Theme Availability
                </h3>
                {maintenanceSettings.disableLightMode && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30">
                    DISABLED FOR MAINTENANCE
                  </span>
                )}
              </div>
              <p
                className={`text-xs mt-0.5 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                Disable the light theme toggle across the website while designers fine-tune contrasts and styles.
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            onClick={() => toggleLightModeDisabled()}
            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5 shadow ${
              maintenanceSettings.disableLightMode
                ? 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-black'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {maintenanceSettings.disableLightMode ? (
              <>
                <Wrench className="w-3.5 h-3.5" />
                <span>Light Mode Disabled (Click to Enable)</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>Light Mode Enabled (Click to Disable)</span>
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-white/10">
          <div className="md:col-span-2">
            <label
              className={`block text-[11px] font-bold mb-1 ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'
              }`}
            >
              Notice Shown to Users on Light Mode Attempt
            </label>
            <input
              type="text"
              value={editingForm.lightModeMessage || ''}
              onChange={(e) =>
                setEditingForm((prev) => ({
                  ...prev,
                  lightModeMessage: e.target.value,
                }))
              }
              placeholder="Light mode is temporarily disabled while we work on it."
              className="vault-input w-full text-xs py-1.5 px-3"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleSaveLightModeMessage}
              className="vault-btn-primary !h-8.5 !px-4 text-xs w-full"
            >
              {savingSection === 'lightMode' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Notice Saved!</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Notice</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )}

      {/* Hidden file input for repairing/re-uploading missing wallpaper image */}
      <input
        ref={repairFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif,image/jpg"
        onChange={handleRepairFileSelected}
        className="hidden"
      />

      {/* ========================================================= */}
      {/* MODAL: MISSING MEDIA INSPECTOR & RESOLVER                 */}
      {/* ========================================================= */}
      {isMissingInspectorOpen && auditReport && (
        <div className="fixed inset-0 z-50 overflow-y-auto vault-modal-backdrop flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsMissingInspectorOpen(false)} />

          <div className="relative w-full max-w-4xl vault-panel rounded-[14px] overflow-hidden shadow-2xl text-[#F5F5F7] border border-[#3A3A3C] max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-white/10 shrink-0 bg-[#0A1326]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-[10px] bg-rose-500/20 text-rose-400 border border-rose-500/30">
                  <FileX className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-white">Missing Media Inspector &amp; Resolver</h3>
                    <span className="px-2.5 py-0.5 rounded text-[11px] font-mono font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                      {auditReport.missingFiles} Missing
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Locate wallpapers reporting missing from local storage, repair images, or clean unrecoverable ghost records in 1 click.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsMissingInspectorOpen(false)}
                className="vault-btn !h-8.5 !w-8.5 !p-0"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Top Controls & Action Bar */}
            <div className="p-4 bg-black/40 border-b border-white/10 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 w-full sm:w-auto">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-1 rounded text-xs font-mono font-semibold bg-white/5 border border-white/10 text-slate-300">
                    Total: <strong className="text-white">{auditReport.total}</strong>
                  </span>
                  <span className="px-2 py-1 rounded text-xs font-mono font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                    Verified: <strong className="text-white">{auditReport.verifiedCount}</strong>
                  </span>
                  <span className="px-2 py-1 rounded text-xs font-mono font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-300">
                    Missing: <strong className="text-white">{auditReport.missingFiles}</strong>
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleNormalizeMediaStorage}
                  disabled={isNormalizingMedia}
                  className="vault-btn !h-8 text-xs flex items-center gap-1.5"
                  title="Re-scan media directory on disk"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isNormalizingMedia ? 'animate-spin' : ''}`} />
                  <span>Re-Scan Disk</span>
                </button>

                {auditReport.missingFiles > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `Are you sure you want to remove all ${auditReport.missingFiles} missing wallpaper records from your database? This will permanently clean ghost records and bring your local storage status to 100% verified.`
                        )
                      ) {
                        handleDeleteMissingWallpapers(undefined, true);
                      }
                    }}
                    disabled={isCleaningMissing}
                    className="px-3 py-1.5 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-950/50 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    title="Safely remove all ghost database entries that have no local image files"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{isCleaningMissing ? 'Cleaning Ghost Records...' : `Clean All Missing (${auditReport.missingFiles})`}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Search Filter */}
            <div className="px-5 pt-3 pb-2 border-b border-white/10 shrink-0">
              <input
                type="text"
                value={missingSearchQuery}
                onChange={(e) => setMissingSearchQuery(e.target.value)}
                placeholder="Search missing wallpapers by title, ID, or URL..."
                className="vault-input w-full px-3 py-1.5 text-xs"
              />
            </div>

            {/* Missing Items Scrollable List */}
            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {(() => {
                const filtered = (auditReport.missingList || []).filter((item) => {
                  if (!missingSearchQuery.trim()) return true;
                  const q = missingSearchQuery.toLowerCase();
                  return (
                    (item.title || '').toLowerCase().includes(q) ||
                    (item.id || '').toLowerCase().includes(q) ||
                    (item.url || '').toLowerCase().includes(q) ||
                    (item.reason || '').toLowerCase().includes(q)
                  );
                });

                if (filtered.length === 0) {
                  return (
                    <div className="p-8 text-center rounded-[10px] bg-white/5 border border-dashed border-white/10 space-y-2">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                      <p className="text-sm font-bold text-white">No Missing Wallpapers Found</p>
                      <p className="text-xs text-slate-400">
                        {missingSearchQuery.trim()
                          ? 'No missing wallpapers match your search query.'
                          : 'All wallpapers in your database have verified local files on server disk.'}
                      </p>
                    </div>
                  );
                }

                return filtered.map((item, index) => {
                  const isBlob = (item.url || '').startsWith('blob:');
                  const isExternalCloud = (item.url || '').includes('storage.googleapis.com');

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-[10px] bg-[#0A1224] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-white/20 transition-all"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-[8px] bg-black/60 border border-white/15 flex items-center justify-center shrink-0 overflow-hidden text-slate-500">
                          {item.thumbnail && !item.thumbnail.startsWith('blob:') ? (
                            <img
                              src={item.thumbnail}
                              alt=""
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          ) : (
                            <FileX className="w-6 h-6 text-rose-400/80" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-mono text-slate-400">#{index + 1}</span>
                            <span className="text-xs font-bold text-white truncate max-w-[280px]">
                              {item.title || 'Untitled Wallpaper'}
                            </span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                              {item.id}
                            </span>
                            {isBlob && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                Temporary Blob URL
                              </span>
                            )}
                            {isExternalCloud && (
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                Remote Cloud URL Unreachable
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-rose-300/90 mt-0.5 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
                            <span>{item.reason}</span>
                          </p>

                          <div className="mt-1 text-[10px] font-mono text-slate-400 truncate max-w-xl bg-black/40 px-2 py-1 rounded border border-white/5">
                            URL: <span className="text-slate-300">{item.url}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                        <button
                          type="button"
                          onClick={() => {
                            setRepairingItem({ id: item.id, title: item.title });
                            repairFileInputRef.current?.click();
                          }}
                          className="px-2.5 py-1.5 rounded-[6px] bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 text-[#409CFF] border border-[#0A84FF]/40 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                          title="Upload image file to save on server disk for this wallpaper"
                        >
                          <UploadCloud className="w-3 h-3" />
                          <span>Replace File</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete ghost record for "${item.title}" (${item.id})?`)) {
                              setCleaningTargetId(item.id);
                              handleDeleteMissingWallpapers([item.id]);
                            }
                          }}
                          disabled={isCleaningMissing && cleaningTargetId === item.id}
                          className="px-2.5 py-1.5 rounded-[6px] bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                          title="Remove this missing wallpaper record from the database"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{cleaningTargetId === item.id ? 'Deleting...' : 'Delete'}</span>
                        </button>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-[#0A1326] border-t border-white/10 shrink-0 flex items-center justify-between text-xs text-slate-400">
              <span>
                Tip: If you recently cleared wallpapers or uploaded test images with temporary URLs, use &quot;Clean All Missing&quot; to wipe ghost records cleanly.
              </span>
              <button
                type="button"
                onClick={() => setIsMissingInspectorOpen(false)}
                className="vault-btn !h-8 !px-4 text-xs shrink-0"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
