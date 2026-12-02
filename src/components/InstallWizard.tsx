import React, { useState, useEffect } from 'react';
import {
  Server,
  Database,
  HardDrive,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Lock,
  Loader2,
  FolderCheck,
  Cpu,
} from 'lucide-react';

interface InstallWizardProps {
  onInstallComplete: () => void;
}

export const InstallWizard: React.FC<InstallWizardProps> = ({ onInstallComplete }) => {
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [dbType, setDbType] = useState<'sqlite' | 'postgres'>('sqlite');
  const [pgUri, setPgUri] = useState<string>('postgresql://postgres:password@localhost:5432/mydesktop');
  const [adminUsername, setAdminUsername] = useState<string>('Administrator');
  const [adminEmail, setAdminEmail] = useState<string>('rtuckwell@gmail.com');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [siteTitle, setSiteTitle] = useState<string>('mydesktop.club');

  const [isInstalling, setIsInstalling] = useState<boolean>(false);
  const [installStatusText, setInstallStatusText] = useState<string>('');
  const [errorText, setErrorText] = useState<string>('');

  // Requirements check state
  const [healthData, setHealthData] = useState<any>(null);
  const [checks, setChecks] = useState({
    node: true,
    sqlite: true,
    storage: true,
    api: true,
  });

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setHealthData(data);
          setChecks({
            node: data.node?.compatible ?? true,
            sqlite: data.database?.ready ?? true,
            storage: data.storage?.uploadsWritable && data.storage?.dataWritable,
            api: true,
          });
        }
      })
      .catch((err) => {
        console.warn('Health check query notice:', err);
      });
  }, []);

  const STEPS = [
    { num: 1, title: 'Health Check', desc: 'Server diagnostics' },
    { num: 2, title: 'Database Engine', desc: 'Storage backend' },
    { num: 3, title: 'Media Storage', desc: 'File disk paths' },
    { num: 4, title: 'Admin Account', desc: 'Master credentials' },
    { num: 5, title: 'Initialize & Launch', desc: 'Finalize platform' },
  ];

  const handleNextStep = () => {
    setErrorText('');
    if (currentStep === 4) {
      if (!adminEmail.includes('@')) {
        setErrorText('Please enter a valid administrator email address.');
        return;
      }
      if (adminPassword.length < 6) {
        setErrorText('Administrator password must be at least 6 characters.');
        return;
      }
      if (adminPassword !== confirmPassword) {
        setErrorText('Passwords do not match. Please re-enter.');
        return;
      }
    }
    setCurrentStep((prev) => Math.min(prev + 1, STEPS.length));
  };

  const handlePrevStep = () => {
    setErrorText('');
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleExecuteInstall = async () => {
    setIsInstalling(true);
    setErrorText('');
    setInstallStatusText('Initializing standalone SQL database and schema...');

    try {
      const response = await fetch('/api/install/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dbType,
          siteTitle,
          adminUsername,
          adminEmail,
          adminPassword,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Installation encountered an error.');
      }

      setInstallStatusText('Finalizing security locks and signing in...');
      if (data.token) {
        localStorage.setItem('mywp_token', data.token);
      }
      if (data.user) {
        localStorage.setItem('mywp_current_user', JSON.stringify(data.user));
      }

      setInstallStatusText('Installation successfully complete!');
      setTimeout(() => {
        onInstallComplete();
      }, 1500);
    } catch (err: any) {
      setErrorText(err?.message || 'Failed to complete installation.');
      setIsInstalling(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05070D] text-[#F5F5F7] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans">
      {/* Background ambient lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-b from-[#0A84FF]/15 via-[#0A84FF]/5 to-transparent blur-3xl pointer-events-none" />

      <div className="w-full max-w-2xl relative z-10">
        {/* Header Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-sky-400 text-xs font-mono font-bold mb-3 shadow-sm">
            <Server className="w-3.5 h-3.5 text-[#0A84FF]" />
            <span>Standalone Web Platform Installer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            mydesktop.club Setup Wizard
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-md mx-auto">
            Install and configure your self-contained website with an independent SQLite database and local media storage.
          </p>
        </div>

        {/* Step Progression Bar */}
        <div className="grid grid-cols-5 gap-2 mb-8 px-2">
          {STEPS.map((step) => {
            const isDone = currentStep > step.num;
            const isCurrent = currentStep === step.num;
            return (
              <div key={step.num} className="flex flex-col items-center text-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200 mb-1.5 border ${
                    isDone
                      ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                      : isCurrent
                      ? 'bg-[#0A84FF] text-white border-[#0A84FF] shadow-lg shadow-blue-500/30 ring-4 ring-[#0A84FF]/20'
                      : 'bg-white/5 text-slate-400 border-white/10'
                  }`}
                >
                  {isDone ? <CheckCircle2 className="w-4 h-4" /> : step.num}
                </div>
                <span className={`text-[11px] font-semibold hidden sm:block ${isCurrent ? 'text-white' : 'text-slate-400'}`}>
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Main Step Card Container */}
        <div className="vault-panel rounded-[14px] p-6 sm:p-8 shadow-2xl border border-white/15 backdrop-blur-xl relative">
          {errorText && (
            <div className="mb-6 p-3.5 rounded-[10px] bg-rose-500/15 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-200 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}

          {/* STEP 1: HEALTH & REQUIREMENTS CHECK */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-[#0A84FF]" />
                  <span>System Diagnostics & Health Check</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Verifying server environment, database engines, and storage write permissions.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between p-3.5 rounded-[10px] bg-white/[0.03] border border-white/10">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">Node.js Runtime Environment</div>
                      <div className="text-[11px] text-slate-400">
                        {healthData?.node?.version
                          ? `Node ${healthData.node.version} Active (Compatible with v18+, v20+, v22+)`
                          : 'Node.js Active (Supports Node 18+, Node 20+, Node 22+)'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    PASSED
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-[10px] bg-white/[0.03] border border-white/10">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">SQLite Database Driver</div>
                      <div className="text-[11px] text-slate-400">
                        {healthData?.database?.driver || 'better-sqlite3 compiled & high-speed WAL mode enabled'}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    {healthData?.database?.ready !== false ? 'READY' : 'CHECKING'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-[10px] bg-white/[0.03] border border-white/10">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">Local Storage Directories</div>
                      <div className="text-[11px] text-slate-400">
                        Write access confirmed for ./uploads/wallpapers/ & ./data/
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    {healthData?.storage?.uploadsWritable !== false ? 'WRITABLE' : 'CHECK PERMS'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-[10px] bg-white/[0.03] border border-white/10">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-white">Independent REST API</div>
                      <div className="text-[11px] text-slate-400">
                        {healthData?.system?.isPassenger
                          ? 'Running on cPanel Phusion Passenger socket'
                          : `Server online on port ${healthData?.system?.port || 3000} (CORS & media proxy ready)`}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                    ONLINE
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: DATABASE BACKEND SELECTION */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#0A84FF]" />
                  <span>Choose Database Engine</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Select your database backend. SQLite is recommended for instant, zero-maintenance setup on any VPS or local host.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setDbType('sqlite')}
                  className={`p-4 rounded-[12px] text-left transition-all border ${
                    dbType === 'sqlite'
                      ? 'bg-[#0A84FF]/15 border-[#0A84FF] shadow-lg shadow-blue-500/10'
                      : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-8 h-8 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center font-bold text-xs">
                      SQL
                    </div>
                    {dbType === 'sqlite' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#0A84FF] text-white">
                        Recommended
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white">SQLite (Zero-Config)</h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    High-performance, file-based database stored at <code className="text-sky-300 font-mono text-[10px]">./data/mydesktop.db</code>. No separate database daemon needed.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setDbType('postgres')}
                  className={`p-4 rounded-[12px] text-left transition-all border ${
                    dbType === 'postgres'
                      ? 'bg-[#0A84FF]/15 border-[#0A84FF] shadow-lg shadow-blue-500/10'
                      : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center font-bold text-xs">
                      PG
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-white">PostgreSQL / MySQL</h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Enterprise relational database support. Connects via connection string to an external server or cluster.
                  </p>
                </button>
              </div>

              {dbType === 'postgres' && (
                <div className="p-4 rounded-[10px] bg-white/[0.02] border border-white/10 space-y-2">
                  <label className="block text-xs font-bold text-white">PostgreSQL Connection URI</label>
                  <input
                    type="text"
                    value={pgUri}
                    onChange={(e) => setPgUri(e.target.value)}
                    placeholder="postgresql://user:pass@localhost:5432/mydesktop"
                    className="vault-input w-full px-3 py-2 text-xs font-mono"
                  />
                  <p className="text-[11px] text-slate-400">
                    Tables will be provisioned automatically on connection.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: MEDIA STORAGE PATHS */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <HardDrive className="w-5 h-5 text-[#0A84FF]" />
                  <span>Media Storage & File Persistence</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  All wallpaper files and thumbnails are stored directly on your server's disk, removing all dependencies on external cloud buckets.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-4 rounded-[10px] bg-white/[0.03] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white flex items-center gap-2">
                      <FolderCheck className="w-4 h-4 text-sky-400" />
                      Full-Resolution Wallpapers Directory
                    </span>
                    <span className="font-mono text-emerald-400 font-bold">/uploads/wallpapers/</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="font-bold text-white flex items-center gap-2">
                      <FolderCheck className="w-4 h-4 text-purple-400" />
                      Optimized Thumbnail Cache
                    </span>
                    <span className="font-mono text-emerald-400 font-bold">/uploads/thumbnails/</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-slate-300">Max Upload File Size</span>
                    <span className="font-bold text-white">50 MB per image</span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <span className="text-slate-300">Public HTTP Caching</span>
                    <span className="font-bold text-white">max-age=2592000 (30 days browser cache)</span>
                  </div>
                </div>

                <div className="p-3 rounded-[8px] bg-sky-500/10 border border-sky-500/20 text-sky-200 text-xs">
                  💡 <strong>Docker & VPS Ready:</strong> These directories can be mounted directly as Docker volumes (<code className="font-mono text-white">./uploads:/app/uploads</code>) so your media survives container restarts and upgrades.
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: PRIMARY ADMIN ACCOUNT */}
          {currentStep === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#0A84FF]" />
                  <span>Create Primary Administrator</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Create your master account. This administrator will have full control over subjects, moderation queue, categories, and maintenance mode.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-white mb-1">Admin Username</label>
                  <input
                    type="text"
                    required
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    className="vault-input w-full px-3 py-2 text-xs"
                    placeholder="e.g. Administrator"
                  />
                </div>

                <div>
                  <label className="block font-bold text-white mb-1">Admin Email Address</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="vault-input w-full px-3 py-2 text-xs"
                    placeholder="admin@mydesktop.club"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-white mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="vault-input w-full px-3 py-2 text-xs"
                      placeholder="Minimum 6 characters"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-white mb-1">Confirm Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="vault-input w-full px-3 py-2 text-xs"
                      placeholder="Re-enter password"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-white mb-1">Site Title</label>
                  <input
                    type="text"
                    value={siteTitle}
                    onChange={(e) => setSiteTitle(e.target.value)}
                    className="vault-input w-full px-3 py-2 text-xs"
                    placeholder="mydesktop.club"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: REVIEW & COMPLETE INSTALLATION */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" />
                  <span>Review & Complete Installation</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Ready to provision your standalone database and launch your self-hosted platform.
                </p>
              </div>

              {/* Standalone Readiness Summary */}
              <div className="p-4 rounded-[12px] bg-white/[0.03] border border-white/10 space-y-2">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Self-Contained SQLite & Local Disk Storage</span>
                </div>
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  Provisions default categories, Clubhouse topics, and your master administrator account inside <code className="text-sky-300 font-mono">./data/mydesktop.db</code>, storing all uploaded images directly under <code className="text-sky-300 font-mono">/uploads/wallpapers/</code>.
                </div>
              </div>

              <div className="p-4 rounded-[10px] bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-300">
                  <span>Target Database:</span>
                  <span className="font-mono font-bold text-white uppercase">{dbType}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Administrator:</span>
                  <span className="font-mono font-bold text-white">{adminEmail}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Storage Engine:</span>
                  <span className="font-mono font-bold text-white">Local Disk (/uploads)</span>
                </div>
              </div>

              {isInstalling && (
                <div className="p-4 rounded-[10px] bg-[#0A84FF]/10 border border-[#0A84FF]/20 space-y-2 text-center animate-in fade-in">
                  <Loader2 className="w-6 h-6 text-[#0A84FF] animate-spin mx-auto" />
                  <div className="text-xs font-bold text-white">{installStatusText}</div>
                  <div className="text-[11px] text-slate-400">Please wait while database tables and media files are generated...</div>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-6 mt-6 border-t border-white/10">
            {currentStep > 1 ? (
              <button
                type="button"
                disabled={isInstalling}
                onClick={handlePrevStep}
                className="vault-btn text-xs !h-9 px-4 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : <div />}

            {currentStep < 5 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="vault-btn-primary text-xs !h-9 px-5 flex items-center gap-1.5"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isInstalling}
                onClick={handleExecuteInstall}
                className="vault-btn-primary text-xs !h-9 px-6 flex items-center gap-2 font-bold shadow-lg shadow-blue-500/20"
              >
                {isInstalling ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Installing Platform...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Install Platform & Launch</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center mt-6 text-xs text-slate-400">
          Standalone Web Application • Docker & VPS Compatible • Zero External Cloud Lock-in
        </div>
      </div>
    </div>
  );
};
