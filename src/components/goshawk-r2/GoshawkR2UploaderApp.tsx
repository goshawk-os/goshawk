import React, { useState, useEffect, useCallback } from 'react';
import {
  CloudUpload,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  ArrowLeft,
  HardDrive,
  ShieldAlert,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface R2ObjectItem {
  key: string;
  size: number;
  lastModified: string;
  publicUrl: string;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, idx)).toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export const GoshawkR2UploaderApp: React.FC = () => {
  const [token] = useState<string | null>(() => {
    try {
      return localStorage.getItem('goshawk_os_auth_token_v1');
    } catch {
      return null;
    }
  });

  const [configured, setConfigured] = useState<boolean | null>(null);
  const [bucket, setBucket] = useState<string | null>(null);
  const [publicBaseUrl, setPublicBaseUrl] = useState<string>('https://downloads.goshawk-os.com');
  const [objects, setObjects] = useState<R2ObjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [objectKey, setObjectKey] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadR2State = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const statusRes = await fetch('/api/goshawk-r2/status', { headers: authHeaders() });
      const statusData = await statusRes.json().catch(() => ({}));
      if (!statusRes.ok) {
        setError(statusData?.error || 'Administrator sign-in is required to access R2 Uploader.');
        setLoading(false);
        return;
      }
      setConfigured(Boolean(statusData.configured));
      setBucket(statusData.bucket || null);
      if (statusData.publicBaseUrl) setPublicBaseUrl(statusData.publicBaseUrl);

      if (statusData.configured) {
        const listRes = await fetch('/api/goshawk-r2/objects', { headers: authHeaders() });
        const listData = await listRes.json().catch(() => ({}));
        if (listRes.ok) {
          setObjects(Array.isArray(listData.objects) ? listData.objects : []);
        } else {
          setError(listData?.error || 'Unable to list bucket objects.');
        }
      }
    } catch {
      setError('Could not connect to Goshawk R2 API.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadR2State();
  }, [loadR2State]);

  const handleFilePick = (file: File | null) => {
    setSelectedFile(file);
    if (file && !objectKey) {
      setObjectKey(file.name);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;
    const targetKey = (objectKey || selectedFile.name).trim();
    if (!targetKey) return;

    setUploading(true);
    setUploadProgress(0);
    setError(null);
    setStatusMsg(null);

    try {
      const presignRes = await fetch('/api/goshawk-r2/presign-put', {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: targetKey }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok || !presignData.uploadUrl) {
        setError(presignData?.error || 'Failed to generate presigned upload URL.');
        setUploading(false);
        return;
      }

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', presignData.uploadUrl);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) resolve();
          else reject(new Error(`R2 upload returned HTTP ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error('Network error uploading directly to Cloudflare R2.'));
        xhr.send(selectedFile);
      });

      setStatusMsg(`Uploaded ${presignData.key} to Cloudflare R2.`);
      setSelectedFile(null);
      setObjectKey('');
      setUploadProgress(100);
      loadR2State();
    } catch (err: any) {
      setError(err?.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (key: string) => {
    try {
      const res = await fetch(`/api/goshawk-r2/objects?key=${encodeURIComponent(key)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Delete failed.');
        return;
      }
      setObjects((prev) => prev.filter((o) => o.key !== key));
      setStatusMsg(`Deleted ${key}`);
    } catch {
      setError('Could not delete object.');
    }
  };

  const handleCopyUrl = async (item: R2ObjectItem) => {
    try {
      await navigator.clipboard.writeText(item.publicUrl);
      setCopiedKey(item.key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === item.key ? null : prev)), 2000);
    } catch {}
  };

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <a
              href="/account"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Goshawk OS Account
            </a>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2.5">
              <CloudUpload className="w-7 h-7 text-cyan-400" />
              Goshawk OS Cloudflare R2 Mirror Uploader
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Publish ISO images, SHA-256 checksums, and torrents directly to {publicBaseUrl}.
            </p>
          </div>
          <button
            type="button"
            onClick={loadR2State}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 border border-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-400" />
            <div>{error}</div>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200 flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
            <div>{statusMsg}</div>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-12 flex justify-center">
            <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
          </div>
        ) : configured === false ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 space-y-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <ShieldAlert className="w-5 h-5" />
              Cloudflare R2 credentials not set
            </div>
            <p className="text-sm text-amber-100/90">
              Configure <code>R2_ACCOUNT_ID</code>, <code>R2_ACCESS_KEY_ID</code>,{' '}
              <code>R2_SECRET_ACCESS_KEY</code>, and <code>R2_BUCKET</code> in your server{' '}
              <code>.env</code> file to enable direct ISO uploads.
            </p>
          </div>
        ) : configured ? (
          <>
            <form
              onSubmit={handleUpload}
              className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-white">
                  Upload Release File to Bucket: <span className="text-cyan-300">{bucket}</span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Select ISO / Checksum / Torrent
                  </label>
                  <input
                    type="file"
                    onChange={(e) => handleFilePick(e.target.files?.[0] || null)}
                    className="w-full rounded-xl bg-slate-950 border border-white/10 px-3 py-2 text-xs text-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Target Object Key
                  </label>
                  <input
                    type="text"
                    value={objectKey}
                    onChange={(e) => setObjectKey(e.target.value)}
                    placeholder="goshawk-os-1.0-x86_64.iso"
                    className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {uploading && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>Uploading to Cloudflare R2...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!selectedFile || uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {uploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CloudUpload className="w-4 h-4" />
                )}
                Upload to R2
              </button>
            </form>

            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <HardDrive className="w-4 h-4 text-blue-400" />
                Bucket Objects ({objects.length})
              </div>

              {objects.length === 0 ? (
                <p className="text-sm text-slate-400">No objects found in this bucket yet.</p>
              ) : (
                <div className="divide-y divide-white/5">
                  {objects.map((obj) => (
                    <div
                      key={obj.key}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-mono text-white truncate">{obj.key}</div>
                        <div className="text-xs text-slate-400">
                          {formatBytes(obj.size)} • {obj.lastModified || 'Recently updated'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyUrl(obj)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-200 border border-white/10"
                        >
                          {copiedKey === obj.key ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copy URL
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(obj.key)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                          title="Delete object"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
};
