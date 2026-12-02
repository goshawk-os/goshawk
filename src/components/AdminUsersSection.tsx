import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { UserProfile } from '../types';
import {
  Users,
  Search,
  Filter,
  Plus,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  Key,
} from 'lucide-react';

export const AdminUsersSection: React.FC = () => {
  const {
    currentUser,
    users,
    updateUser,
    deleteUser,
    createUser,
    toggleUserSuspended,
    switchUser,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'moderator' | 'creator' | 'member'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');

  // Modal states
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form states for Create User
  const [newName, setNewName] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'member' | 'creator' | 'admin' | 'moderator'>('member');
  const [newSignature, setNewSignature] = useState('');
  const [newAgeVerified, setNewAgeVerified] = useState(true);

  // Form states for Edit User
  const [editName, setEditName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'member' | 'creator' | 'admin' | 'moderator'>('member');
  const [editSignature, setEditSignature] = useState('');
  const [editAgeVerified, setEditAgeVerified] = useState(false);

  // Stats
  const stats = useMemo(() => {
    const total = users.length;
    const admins = users.filter((u) => u.role === 'admin' || u.role === 'moderator').length;
    const creators = users.filter((u) => u.role === 'creator').length;
    const members = users.filter((u) => u.role === 'member').length;
    const suspended = users.filter((u) => u.status === 'suspended').length;
    return { total, admins, creators, members, suspended };
  }, [users]);

  // Filtered users
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all') {
        const uStatus = u.status || 'active';
        if (uStatus !== statusFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = u.name.toLowerCase().includes(q);
        const matchesUser = u.username.toLowerCase().includes(q);
        const matchesEmail = u.email ? u.email.toLowerCase().includes(q) : false;
        if (!matchesName && !matchesUser && !matchesEmail) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, searchQuery]);

  const handleOpenEdit = (user: UserProfile) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditUsername(user.username.replace(/^@/, ''));
    setEditEmail(user.email || '');
    setEditRole(user.role);
    setEditSignature(user.forum_signature || '');
    setEditAgeVerified(user.age_verified || false);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const cleanHandle = editUsername.trim().replace(/^@/, '');
    updateUser(editingUser.id, {
      name: editName.trim(),
      username: `@${cleanHandle}`,
      email: editEmail.trim(),
      role: editRole,
      forum_signature: editSignature.trim(),
      age_verified: editAgeVerified,
      show_nsfw: editAgeVerified ? editingUser.show_nsfw : false,
    });
    setEditingUser(null);
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createUser({
      name: newName.trim(),
      username: newUsername.trim(),
      email: newEmail.trim(),
      role: newRole,
      forum_signature: newSignature.trim(),
      age_verified: newAgeVerified,
      status: 'active',
    });
    setNewName('');
    setNewUsername('');
    setNewEmail('');
    setNewRole('member');
    setNewSignature('');
    setNewAgeVerified(true);
    setIsAddUserModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Isolated Preview Notice Banner */}
      <div className="p-3.5 rounded-[10px] bg-blue-500/10 border border-blue-500/30 flex items-center justify-between gap-3 text-xs text-blue-200">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#409CFF] shrink-0" />
          <div>
            <span className="font-bold text-white block">Isolated User Management (Preview Decoupled)</span>
            <span className="text-[11px] text-slate-300">
              User testing, role switching, and member edits in this preview environment are strictly isolated and decoupled from your live production site. Applying updates or editing users here will never overwrite live accounts or permissions.
            </span>
          </div>
        </div>
        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase tracking-wider shrink-0 font-bold">
          Live Protected
        </span>
      </div>

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Total Members</span>
            <Users className="w-4 h-4 text-[#409CFF]" />
          </div>
          <div className="text-xl font-bold text-white font-mono">{stats.total}</div>
        </div>

        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Staff & Admins</span>
            <ShieldCheck className="w-4 h-4 text-[#0A84FF]" />
          </div>
          <div className="text-xl font-bold text-[#409CFF] font-mono">{stats.admins}</div>
        </div>

        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Verified Creators</span>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-bold text-amber-300 font-mono">{stats.creators}</div>
        </div>

        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Suspended</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl font-bold text-rose-400 font-mono">{stats.suspended}</div>
        </div>
      </div>

      {/* Action and Filter Bar */}
      <div className="p-4 rounded-[10px] vault-panel flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex-1 max-w-md relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search users by name, @username or email..."
            className="vault-input w-full pl-9 pr-4 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Role Filter */}
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className="vault-input px-3 py-2 text-xs cursor-pointer"
          >
            <option value="all" className="bg-[#070B14] text-white">All Roles</option>
            <option value="admin" className="bg-[#070B14] text-white">Administrators</option>
            <option value="moderator" className="bg-[#070B14] text-white">Moderators</option>
            <option value="creator" className="bg-[#070B14] text-white">Creators</option>
            <option value="member" className="bg-[#070B14] text-white">Members</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="vault-input px-3 py-2 text-xs cursor-pointer"
          >
            <option value="all" className="bg-[#070B14] text-white">All Statuses</option>
            <option value="active" className="bg-[#070B14] text-white">Active Only</option>
            <option value="suspended" className="bg-[#070B14] text-white">Suspended Only</option>
          </select>

          <button
            onClick={() => setIsAddUserModalOpen(true)}
            className="vault-btn-primary !h-8.5 text-xs ml-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Member</span>
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-[10px] vault-panel overflow-hidden border border-white/10">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-black/50 text-slate-400 uppercase font-mono text-[10px] tracking-wider border-b border-white/10">
              <tr>
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4">Role & Permissions</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Wallpapers</th>
                <th className="py-3 px-4">Posts</th>
                <th className="py-3 px-4">18+ Verified</th>
                <th className="py-3 px-4 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredUsers.map((user) => {
                const isCurrent = currentUser?.id === user.id;
                const isSuspended = user.status === 'suspended';

                return (
                  <tr
                    key={user.id}
                    className={`hover:bg-white/5 transition-colors ${
                      isCurrent ? 'bg-[#0A84FF]/10' : ''
                    }`}
                  >
                    {/* Member details */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className="w-9 h-9 rounded-full object-cover border border-white/15"
                        />
                        <div>
                          <div className="flex items-center gap-1.5 font-bold text-white text-xs">
                            <span>{user.name}</span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-[#0A84FF] text-white">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                            <span className="text-[#409CFF] font-mono">{user.username}</span>
                            {user.email && (
                              <>
                                <span>•</span>
                                <span className="truncate max-w-[140px] text-slate-400">{user.email}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Role Selector */}
                    <td className="py-3 px-4">
                      <select
                        value={user.role}
                        onChange={(e) =>
                          updateUser(user.id, { role: e.target.value as any })
                        }
                        className={`px-2 py-1 rounded-[6px] text-[11px] font-semibold border cursor-pointer ${
                          user.role === 'admin'
                            ? 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
                            : user.role === 'moderator'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            : user.role === 'creator'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                            : 'bg-white/10 text-slate-200 border-white/15'
                        }`}
                      >
                        <option value="member" className="bg-[#070B14] text-white">Member</option>
                        <option value="creator" className="bg-[#070B14] text-white">Creator</option>
                        <option value="moderator" className="bg-[#070B14] text-white">Moderator</option>
                        <option value="admin" className="bg-[#070B14] text-white">Administrator</option>
                      </select>
                    </td>

                    {/* Status Badge & Toggle */}
                    <td className="py-3 px-4">
                      <button
                        onClick={() => toggleUserSuspended(user.id)}
                        disabled={isCurrent}
                        className={`px-2 py-0.5 rounded-[4px] text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                          isSuspended
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/30'
                        } ${isCurrent ? 'opacity-60 cursor-not-allowed' : ''}`}
                        title={isCurrent ? 'Cannot suspend active account' : 'Click to toggle status'}
                      >
                        {isSuspended ? 'Suspended' : 'Active'}
                      </button>
                    </td>

                    {/* Wallpapers */}
                    <td className="py-3 px-4 font-mono font-medium text-slate-300">
                      {user.approved_wallpapers_count ?? 0}
                    </td>

                    {/* Posts */}
                    <td className="py-3 px-4 font-mono font-medium text-slate-300">
                      {user.forum_post_count ?? 0}
                    </td>

                    {/* 18+ Verified */}
                    <td className="py-3 px-4">
                      {user.age_verified ? (
                        <span className="flex items-center gap-1 text-emerald-400 font-medium text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Unverified</span>
                      )}
                    </td>

                    {/* Admin Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Impersonate / Switch */}
                        <button
                          onClick={() => switchUser(user.id)}
                          className={`vault-btn !h-7 !px-2 text-[11px] ${
                            isCurrent
                              ? '!border-[#0A84FF] !text-[#409CFF] !bg-[#0A84FF]/20 cursor-default'
                              : 'text-slate-300 hover:text-white'
                          }`}
                          title="Switch active user to test app from this profile"
                        >
                          <Key className="w-3 h-3" />
                          <span>{isCurrent ? 'Active' : 'Switch'}</span>
                        </button>

                        {/* Edit User */}
                        <button
                          onClick={() => handleOpenEdit(user)}
                          className="vault-btn !h-7 !w-7 !p-0"
                          title="Edit user profile details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete User */}
                        {confirmDeleteId === user.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => {
                                deleteUser(user.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[10px]"
                              title="Confirm delete user"
                            >
                              Yes, Delete
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="vault-btn !h-6 !w-6 !p-0"
                              title="Cancel"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              if (!isCurrent) setConfirmDeleteId(user.id);
                            }}
                            disabled={isCurrent}
                            className={`vault-btn-danger !h-7 !w-7 !p-0 ${
                              isCurrent ? 'opacity-40 cursor-not-allowed' : ''
                            }`}
                            title={isCurrent ? 'Cannot delete active administrator' : 'Delete user'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400 italic">
                    No users matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- ADD NEW MEMBER MODAL --- */}
      {isAddUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsAddUserModalOpen(false)} />
          <div className="w-full max-w-md p-6 rounded-[10px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-[#409CFF]" />
                <span>Add New Member</span>
              </h3>
              <button
                onClick={() => setIsAddUserModalOpen(false)}
                className="vault-btn !h-8 !w-8 !p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Liam Sterling"
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-white block mb-1">Username Handle</label>
                  <input
                    type="text"
                    required
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="e.g. liam_s"
                    className="vault-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-white block mb-1">Role</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as any)}
                    className="vault-input w-full px-3 py-2 text-xs cursor-pointer"
                  >
                    <option value="member" className="bg-[#070B14] text-white">Member</option>
                    <option value="creator" className="bg-[#070B14] text-white">Creator</option>
                    <option value="moderator" className="bg-[#070B14] text-white">Moderator</option>
                    <option value="admin" className="bg-[#070B14] text-white">Administrator</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Email Address</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. liam@example.com"
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Forum Signature</label>
                <input
                  type="text"
                  value={newSignature}
                  onChange={(e) => setNewSignature(e.target.value)}
                  placeholder="e.g. OLED fan • Triple 4K setup"
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="p-3 rounded-[8px] vault-card flex items-center justify-between">
                <div>
                  <span className="font-bold text-white block">18+ Age Verification</span>
                  <span className="text-[11px] text-slate-400">Unlock adult/NSFW tag browsing</span>
                </div>
                <input
                  type="checkbox"
                  checked={newAgeVerified}
                  onChange={(e) => setNewAgeVerified(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0A84FF] cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="vault-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vault-btn-primary"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- EDIT MEMBER MODAL --- */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setEditingUser(null)} />
          <div className="w-full max-w-md p-6 rounded-[10px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#409CFF]" />
                <span>Edit Member: {editingUser.name}</span>
              </h3>
              <button
                onClick={() => setEditingUser(null)}
                className="vault-btn !h-8 !w-8 !p-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-white block mb-1">Username Handle</label>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="vault-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-white block mb-1">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as any)}
                    className="vault-input w-full px-3 py-2 text-xs cursor-pointer"
                  >
                    <option value="member" className="bg-[#070B14] text-white">Member</option>
                    <option value="creator" className="bg-[#070B14] text-white">Creator</option>
                    <option value="moderator" className="bg-[#070B14] text-white">Moderator</option>
                    <option value="admin" className="bg-[#070B14] text-white">Administrator</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Email Address</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Forum Signature</label>
                <textarea
                  rows={2}
                  value={editSignature}
                  onChange={(e) => setEditSignature(e.target.value)}
                  className="vault-input w-full p-2.5 text-xs"
                />
              </div>

              <div className="p-3 rounded-[8px] vault-card flex items-center justify-between">
                <div>
                  <span className="font-bold text-white block">Age Verified (18+)</span>
                  <span className="text-[11px] text-slate-400">Allows NSFW viewing toggle</span>
                </div>
                <input
                  type="checkbox"
                  checked={editAgeVerified}
                  onChange={(e) => setEditAgeVerified(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0A84FF] cursor-pointer"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="vault-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="vault-btn-primary"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
