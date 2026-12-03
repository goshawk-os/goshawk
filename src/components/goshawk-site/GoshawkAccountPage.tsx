import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  Shield,
  KeyRound,
  Cpu,
  Save,
  Loader2,
  LogOut,
  Users,
  CloudUpload,
  Package,
  Ban,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { useGoshawkAuth } from './GoshawkAuthContext';
import type { GoshawkUserRole } from './types';

interface MemberRow {
  id: string;
  name: string;
  email: string;
  role: GoshawkUserRole;
  isBanned: boolean;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export const GoshawkAccountPage: React.FC = () => {
  const { user, openAuthModal, updateUser, logout, authFetch, addToast } = useGoshawkAuth();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [hardwareSpecs, setHardwareSpecs] = useState(user?.hardwareSpecs || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Staff / Admin Member Directory
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [memberCounts, setMemberCounts] = useState({
    total: 0,
    admins: 0,
    moderators: 0,
    members: 0,
    banned: 0,
  });
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [downloadingBundle, setDownloadingBundle] = useState(false);

  const isStaff = user?.role === 'admin' || user?.role === 'moderator';
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (user) {
      setName(user.name);
      setBio(user.bio);
      setHardwareSpecs(user.hardwareSpecs);
    }
  }, [user]);

  const loadMembers = useCallback(async () => {
    if (!isStaff) return;
    setLoadingMembers(true);
    try {
      const res = await authFetch('/api/goshawk-auth/users');
      const data = await res.json();
      if (res.ok) {
        setMembers(Array.isArray(data.users) ? data.users : []);
        if (data.counts) setMemberCounts(data.counts);
      }
    } catch {
    } finally {
      setLoadingMembers(false);
    }
  }, [authFetch, isStaff]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authFetch('/api/goshawk-auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, bio, hardwareSpecs }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Could not save profile', data?.error);
        return;
      }
      if (data.user) updateUser(data.user);
      addToast('success', 'Profile saved');
    } catch {
      addToast('error', 'Network error while saving profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await authFetch('/api/goshawk-auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Password not updated', data?.error);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      addToast('success', 'Password updated');
    } catch {
      addToast('error', 'Could not update password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: GoshawkUserRole) => {
    try {
      const res = await authFetch(`/api/goshawk-auth/users/${encodeURIComponent(memberId)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Role update failed', data?.error);
        return;
      }
      addToast('success', 'Member role updated');
      loadMembers();
    } catch {}
  };

  const handleBanToggle = async (member: MemberRow) => {
    try {
      const res = await authFetch(`/api/goshawk-auth/users/${encodeURIComponent(member.id)}/ban`, {
        method: 'PATCH',
        body: JSON.stringify({ banned: !member.isBanned }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Action failed', data?.error);
        return;
      }
      addToast('info', member.isBanned ? 'Account restored' : 'Account suspended');
      loadMembers();
    } catch {}
  };

  const handleDeleteMember = async (memberId: string) => {
    try {
      const res = await authFetch(`/api/goshawk-auth/users/${encodeURIComponent(memberId)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Delete failed', data?.error);
        return;
      }
      addToast('info', 'Account deleted');
      loadMembers();
    } catch {}
  };

  const handleDownloadBundle = async () => {
    setDownloadingBundle(true);
    try {
      const res = await authFetch('/api/goshawk-auth/download-bundle');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        addToast('error', 'Bundle unavailable', err?.error || `HTTP ${res.status}`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'goshawk-os-bundle.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      addToast('success', 'Downloading goshawk-os-bundle.zip');
    } catch {
      addToast('error', 'Could not download bundle');
    } finally {
      setDownloadingBundle(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center text-blue-300 mx-auto">
          <User className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-bold text-white">Goshawk OS Account</h1>
        <p className="text-sm text-slate-400 leading-relaxed">
          Sign in or create a free account to save your PC hardware profile, participate in the
          support forum, and access staff moderation tools.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => openAuthModal('login')}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm transition-colors"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm border border-white/10 transition-colors"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400 mb-1">
            {isAdmin ? <Shield className="w-3.5 h-3.5 text-amber-400" /> : <User className="w-3.5 h-3.5" />}
            {user.role.toUpperCase()} ACCOUNT
          </div>
          <h1 className="text-3xl font-extrabold text-white">{user.name}</h1>
          <p className="text-sm text-slate-400">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-sm font-medium border border-white/10 transition-colors self-start"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {/* Admin Tools */}
      {isAdmin && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-6 space-y-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-base">
            <Shield className="w-5 h-5" />
            Site Administration &amp; Release Tools
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="/r2-uploader"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors"
            >
              <CloudUpload className="w-4 h-4" />
              Cloudflare R2 ISO Uploader
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
            <button
              type="button"
              onClick={handleDownloadBundle}
              disabled={downloadingBundle}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold border border-white/15 transition-colors disabled:opacity-60"
            >
              {downloadingBundle ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Package className="w-4 h-4" />
              )}
              Download goshawk-os-bundle.zip
            </button>
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <Cpu className="w-4 h-4 text-cyan-400" />
            Profile &amp; Hardware Specs
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Short Bio</label>
            <textarea
              rows={2}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Optional note shown on your profile"
              className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Saved Hardware Info (auto-fills forum posts)
            </label>
            <textarea
              rows={3}
              maxLength={1500}
              value={hardwareSpecs}
              onChange={(e) => setHardwareSpecs(e.target.value)}
              placeholder="CPU, GPU, RAM, Monitor — paste from System Settings -> Copy System Info"
              className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Profile
          </button>
        </form>

        {/* Password Form */}
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-4 self-start"
        >
          <div className="flex items-center gap-2 text-white font-bold text-base">
            <KeyRound className="w-4 h-4 text-blue-400" />
            Change Password
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              New Password (8+ chars, letters &amp; numbers)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-60 text-white text-sm font-semibold border border-white/10 transition-colors"
          >
            {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
            Update Password
          </button>
        </form>
      </div>

      {/* Staff Member Directory */}
      {isStaff && (
        <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-white font-bold text-base">
              <Users className="w-4 h-4 text-cyan-400" />
              Community Members ({memberCounts.total})
            </div>
            <div className="text-xs text-slate-400">
              {memberCounts.admins} admins • {memberCounts.moderators} mods • {memberCounts.members}{' '}
              members
            </div>
          </div>

          {loadingMembers ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-slate-400">
                    <th className="py-2.5 pr-4">Member</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-white">{m.name}</div>
                        <div className="text-slate-400">{m.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        {isAdmin && m.id !== user.id ? (
                          <select
                            value={m.role}
                            onChange={(e) =>
                              handleRoleChange(m.id, e.target.value as GoshawkUserRole)
                            }
                            className="rounded-lg bg-slate-950 border border-white/10 px-2 py-1 text-xs text-slate-200"
                          >
                            <option value="member">member</option>
                            <option value="moderator">moderator</option>
                            <option value="admin">admin</option>
                          </select>
                        ) : (
                          <span className="text-slate-300 capitalize">{m.role}</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {m.isBanned ? (
                          <span className="text-rose-400 font-medium">Suspended</span>
                        ) : (
                          <span className="text-emerald-400 font-medium">Active</span>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        {m.id !== user.id && m.role !== 'admin' && (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleBanToggle(m)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-500/10"
                              title={m.isBanned ? 'Restore account' : 'Suspend account'}
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMember(m.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                                title="Delete account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
