import React, { useState, useEffect, useCallback } from 'react';
import {
  MessageSquare,
  Search,
  Plus,
  CheckCircle2,
  Pin,
  Lock,
  ThumbsUp,
  Eye,
  ArrowLeft,
  Send,
  Trash2,
  Shield,
  Loader2,
  Cpu,
  X,
} from 'lucide-react';
import { useGoshawkAuth } from './GoshawkAuthContext';
import {
  FORUM_CATEGORY_META,
  formatRelativeTime,
  type GoshawkForumTopic,
  type GoshawkForumThread,
  type GoshawkForumReply,
} from './types';

interface GoshawkForumPageProps {
  activeThreadId: string | null;
  onSelectThread: (id: string | null) => void;
}

function RoleBadge({ role }: { role: string }) {
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30">
        <Shield className="w-2.5 h-2.5" />
        Team
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
        Mod
      </span>
    );
  }
  return null;
}

export const GoshawkForumPage: React.FC<GoshawkForumPageProps> = ({
  activeThreadId,
  onSelectThread,
}) => {
  const { user, openAuthModal, authFetch, addToast } = useGoshawkAuth();

  const [topics, setTopics] = useState<GoshawkForumTopic[]>([]);
  const [threads, setThreads] = useState<GoshawkForumThread[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({ all: 0 });
  const [stats, setStats] = useState({ totalThreads: 0, solvedCount: 0, totalReplies: 0 });
  const [loadingList, setLoadingList] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'solved'>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'helpful' | 'newest' | 'replies'>('latest');
  const [searchQuery, setSearchQuery] = useState('');

  // Thread detail state
  const [detailThread, setDetailThread] = useState<GoshawkForumThread | null>(null);
  const [detailReplies, setDetailReplies] = useState<GoshawkForumReply[]>([]);
  const [votedThread, setVotedThread] = useState(false);
  const [votedReplies, setVotedReplies] = useState<Set<string>>(new Set());
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [replyBody, setReplyBody] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  // New thread modal state
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCategory, setNewCategory] = useState('installation');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newHardware, setNewHardware] = useState('');
  const [creatingThread, setCreatingThread] = useState(false);

  useEffect(() => {
    if (user?.hardwareSpecs && !newHardware) {
      setNewHardware(user.hardwareSpecs);
    }
  }, [user?.hardwareSpecs, newHardware]);

  const loadThreads = useCallback(async () => {
    setLoadingList(true);
    try {
      const qs = new URLSearchParams({
        category: selectedCategory,
        status: statusFilter,
        sort: sortBy,
      });
      if (searchQuery.trim()) qs.set('q', searchQuery.trim());
      const res = await authFetch(`/api/goshawk-forum/threads?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setTopics(Array.isArray(data.topics) ? data.topics : []);
        setThreads(Array.isArray(data.threads) ? data.threads : []);
        setCategoryCounts(data.categoryCounts || { all: 0 });
        if (data.stats) setStats(data.stats);
      }
    } catch {
      addToast('error', 'Could not load forum posts');
    } finally {
      setLoadingList(false);
    }
  }, [authFetch, selectedCategory, statusFilter, sortBy, searchQuery, addToast]);

  useEffect(() => {
    if (!activeThreadId) {
      loadThreads();
    }
  }, [activeThreadId, loadThreads]);

  const loadThreadDetail = useCallback(
    async (threadId: string) => {
      setLoadingDetail(true);
      try {
        const res = await authFetch(`/api/goshawk-forum/threads/${encodeURIComponent(threadId)}`);
        const data = await res.json();
        if (!res.ok) {
          addToast('error', 'Post not found', data?.error);
          onSelectThread(null);
          return;
        }
        if (Array.isArray(data.topics)) setTopics(data.topics);
        setDetailThread(data.thread);
        setDetailReplies(Array.isArray(data.replies) ? data.replies : []);
        setVotedThread(Boolean(data.viewerVotedThread));
        setVotedReplies(new Set(Array.isArray(data.viewerVotedReplies) ? data.viewerVotedReplies : []));
      } catch {
        addToast('error', 'Could not load discussion');
      } finally {
        setLoadingDetail(false);
      }
    },
    [authFetch, addToast, onSelectThread]
  );

  useEffect(() => {
    if (activeThreadId) {
      loadThreadDetail(activeThreadId);
    } else {
      setDetailThread(null);
      setDetailReplies([]);
    }
  }, [activeThreadId, loadThreadDetail]);

  const getCategoryLabel = (catId: string) => {
    const found = topics.find((t) => t.id === catId);
    return found?.shortLabel || FORUM_CATEGORY_META[catId]?.shortLabel || catId;
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openAuthModal('login');
      return;
    }
    setCreatingThread(true);
    try {
      const res = await authFetch('/api/goshawk-forum/threads', {
        method: 'POST',
        body: JSON.stringify({
          category: newCategory,
          title: newTitle,
          body: newBody,
          hardwareInfo: newHardware,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Could not create post', data?.error);
        return;
      }
      setShowNewModal(false);
      setNewTitle('');
      setNewBody('');
      addToast('success', 'Discussion posted');
      onSelectThread(data.thread.id);
    } catch {
      addToast('error', 'Network error while posting');
    } finally {
      setCreatingThread(false);
    }
  };

  const handlePostReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailThread) return;
    if (!user) {
      openAuthModal('login');
      return;
    }
    if (!replyBody.trim()) return;
    setSubmittingReply(true);
    try {
      const res = await authFetch(
        `/api/goshawk-forum/threads/${encodeURIComponent(detailThread.id)}/replies`,
        {
          method: 'POST',
          body: JSON.stringify({ body: replyBody.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        addToast('error', 'Could not post reply', data?.error);
        return;
      }
      setReplyBody('');
      setDetailReplies((prev) => [...prev, data.reply]);
      setDetailThread((prev) => (prev ? { ...prev, repliesCount: prev.repliesCount + 1 } : prev));
      addToast('success', 'Reply added');
    } catch {
      addToast('error', 'Could not post reply');
    } finally {
      setSubmittingReply(false);
    }
  };

  const handleToggleThreadVote = async () => {
    if (!detailThread) return;
    try {
      const res = await authFetch(
        `/api/goshawk-forum/threads/${encodeURIComponent(detailThread.id)}/helpful`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (res.ok) {
        setVotedThread(Boolean(data.voted));
        setDetailThread((prev) =>
          prev ? { ...prev, helpfulCount: Number(data.helpfulCount || 0) } : prev
        );
      }
    } catch {}
  };

  const handleToggleReplyVote = async (replyId: string) => {
    try {
      const res = await authFetch(
        `/api/goshawk-forum/replies/${encodeURIComponent(replyId)}/helpful`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (res.ok) {
        setVotedReplies((prev) => {
          const next = new Set(prev);
          if (data.voted) next.add(replyId);
          else next.delete(replyId);
          return next;
        });
        setDetailReplies((prev) =>
          prev.map((r) =>
            r.id === replyId ? { ...r, helpfulCount: Number(data.helpfulCount || 0) } : r
          )
        );
      }
    } catch {}
  };

  const handleMarkSolution = async (replyId: string | null) => {
    if (!detailThread) return;
    try {
      const res = await authFetch(
        `/api/goshawk-forum/threads/${encodeURIComponent(detailThread.id)}/solve`,
        {
          method: 'POST',
          body: JSON.stringify({ replyId }),
        }
      );
      const data = await res.json();
      if (res.ok && data.thread) {
        setDetailThread(data.thread);
        addToast('success', replyId ? 'Marked as verified solution' : 'Solution status cleared');
      } else {
        addToast('error', 'Could not update solution', data?.error);
      }
    } catch {}
  };

  const handleModerate = async (action: 'pin' | 'unpin' | 'lock' | 'unlock') => {
    if (!detailThread) return;
    try {
      const res = await authFetch(
        `/api/goshawk-forum/threads/${encodeURIComponent(detailThread.id)}/moderate`,
        {
          method: 'PATCH',
          body: JSON.stringify({ action }),
        }
      );
      const data = await res.json();
      if (res.ok && data.thread) {
        setDetailThread(data.thread);
        addToast('success', 'Moderation updated');
      }
    } catch {}
  };

  const handleDeleteThread = async () => {
    if (!detailThread) return;
    try {
      const res = await authFetch(
        `/api/goshawk-forum/threads/${encodeURIComponent(detailThread.id)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        addToast('info', 'Discussion deleted');
        onSelectThread(null);
      }
    } catch {}
  };

  const handleDeleteReply = async (replyId: string) => {
    try {
      const res = await authFetch(`/api/goshawk-forum/replies/${encodeURIComponent(replyId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDetailReplies((prev) => prev.filter((r) => r.id !== replyId));
        setDetailThread((prev) =>
          prev ? { ...prev, repliesCount: Math.max(0, prev.repliesCount - 1) } : prev
        );
        addToast('info', 'Reply removed');
      }
    } catch {}
  };

  // Detail View
  if (activeThreadId) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
        <button
          type="button"
          onClick={() => onSelectThread(null)}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Support Forum
        </button>

        {loadingDetail || !detailThread ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
          </div>
        ) : (
          <>
            <article className="rounded-2xl border border-white/10 bg-[#0b1220] p-6 sm:p-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/25">
                    {getCategoryLabel(detailThread.category)}
                  </span>
                  {detailThread.isPinned && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/25">
                      <Pin className="w-3 h-3" /> Pinned
                    </span>
                  )}
                  {detailThread.isSolved && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                      <CheckCircle2 className="w-3 h-3" /> Solved
                    </span>
                  )}
                  {detailThread.isLocked && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-700/60 text-slate-300 border border-white/10">
                      <Lock className="w-3 h-3" /> Locked
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {detailThread.canModerate && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleModerate(detailThread.isPinned ? 'unpin' : 'pin')}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
                      >
                        {detailThread.isPinned ? 'Unpin' : 'Pin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate(detailThread.isLocked ? 'unlock' : 'lock')}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
                      >
                        {detailThread.isLocked ? 'Unlock' : 'Lock'}
                      </button>
                    </>
                  )}
                  {detailThread.canDelete && (
                    <button
                      type="button"
                      onClick={handleDeleteThread}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Delete post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                {detailThread.title}
              </h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="font-semibold text-slate-200">{detailThread.authorName}</span>
                <RoleBadge role={detailThread.authorRole} />
                <span>•</span>
                <span>{formatRelativeTime(detailThread.createdAt)}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> {detailThread.views} views
                </span>
              </div>

              {detailThread.hardwareInfo && (
                <div className="rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3 text-xs text-slate-300 flex items-start gap-2.5">
                  <Cpu className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-0.5">
                      System Hardware
                    </div>
                    <div className="font-mono text-slate-200">{detailThread.hardwareInfo}</div>
                  </div>
                </div>
              )}

              <div className="text-sm sm:text-[15px] text-slate-200 leading-relaxed whitespace-pre-wrap">
                {detailThread.body}
              </div>

              <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleToggleThreadVote}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    votedThread
                      ? 'bg-blue-500/20 text-blue-200 border-blue-500/40'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  Helpful ({detailThread.helpfulCount})
                </button>
                <span className="text-xs text-slate-400">
                  {detailReplies.length} {detailReplies.length === 1 ? 'reply' : 'replies'}
                </span>
              </div>
            </article>

            {/* Replies */}
            <div className="space-y-3">
              {detailReplies.map((reply) => {
                const isAccepted = detailThread.acceptedReplyId === reply.id;
                const voted = votedReplies.has(reply.id);
                return (
                  <div
                    key={reply.id}
                    className={`rounded-2xl border p-5 space-y-3 ${
                      isAccepted
                        ? 'border-emerald-500/40 bg-emerald-500/[0.06]'
                        : 'border-white/10 bg-[#0b1220]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold text-white">{reply.authorName}</span>
                        <RoleBadge role={reply.authorRole} />
                        <span className="text-slate-500">•</span>
                        <span className="text-slate-400">{formatRelativeTime(reply.createdAt)}</span>
                        {isAccepted && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 className="w-3 h-3" /> Verified Solution
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {(detailThread.isOwner || detailThread.canModerate) && (
                          <button
                            type="button"
                            onClick={() => handleMarkSolution(isAccepted ? null : reply.id)}
                            className="text-xs font-medium text-emerald-300 hover:text-emerald-200 transition-colors"
                          >
                            {isAccepted ? 'Unmark Solution' : 'Mark as Solution'}
                          </button>
                        )}
                        {reply.canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteReply(reply.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 transition-colors"
                            title="Delete reply"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
                      {reply.body}
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => handleToggleReplyVote(reply.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          voted
                            ? 'bg-blue-500/20 text-blue-200 border-blue-500/40'
                            : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        Helpful ({reply.helpfulCount})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Reply Composer */}
            {detailThread.isLocked && !detailThread.canModerate ? (
              <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-5 text-sm text-slate-400 flex items-center gap-2">
                <Lock className="w-4 h-4" />
                This discussion is locked and no longer accepts new replies.
              </div>
            ) : (
              <form
                onSubmit={handlePostReply}
                className="rounded-2xl border border-white/10 bg-[#0b1220] p-5 space-y-3"
              >
                <div className="text-sm font-semibold text-white">Add a reply</div>
                {!user ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
                    <p className="text-sm text-slate-400">
                      Sign in with your free Goshawk OS account to reply and mark verified solutions.
                    </p>
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors shrink-0"
                    >
                      Sign In to Reply
                    </button>
                  </div>
                ) : (
                  <>
                    <textarea
                      rows={4}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder="Share a fix, command, or follow-up question..."
                      className="w-full rounded-xl bg-slate-950 border border-white/10 px-4 py-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      required
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submittingReply || !replyBody.trim()}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold transition-colors"
                      >
                        {submittingReply ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        Post Reply
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}
          </>
        )}
      </div>
    );
  }

  // Thread List View
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-400">
            <MessageSquare className="w-4 h-4" />
            Community Support
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Goshawk OS Support Forum
          </h1>
          <p className="text-sm sm:text-base text-slate-400">
            {stats.totalThreads} discussions • {stats.solvedCount} solved • {stats.totalReplies}{' '}
            replies
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!user) {
              openAuthModal('login');
            } else {
              setShowNewModal(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-600/20 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Post
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Topics */}
        <aside className="lg:col-span-3 space-y-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              selectedCategory === 'all'
                ? 'bg-blue-500/15 text-blue-200 border border-blue-500/30'
                : 'text-slate-300 hover:bg-white/5 border border-transparent'
            }`}
          >
            <span>All Topics</span>
            <span className="text-xs text-slate-400">{categoryCounts.all || 0}</span>
          </button>

          {topics.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() => setSelectedCategory(topic.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors text-left ${
                selectedCategory === topic.id
                  ? 'bg-blue-500/15 text-blue-200 border border-blue-500/30'
                  : 'text-slate-300 hover:bg-white/5 border border-transparent'
              }`}
            >
              <span className="truncate pr-2">{topic.shortLabel}</span>
              <span className="text-xs text-slate-400">{categoryCounts[topic.id] || 0}</span>
            </button>
          ))}
        </aside>

        {/* Thread Feed */}
        <div className="lg:col-span-9 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search installation, GPU drivers, Condor, Mockingbird..."
                className="w-full rounded-xl bg-[#0b1220] border border-white/10 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'solved')}
                className="rounded-xl bg-[#0b1220] border border-white/10 px-3 py-2.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="all">All Status</option>
                <option value="open">Open</option>
                <option value="solved">Solved</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'latest' | 'helpful' | 'newest' | 'replies')
                }
                className="rounded-xl bg-[#0b1220] border border-white/10 px-3 py-2.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-blue-500"
              >
                <option value="latest">Latest Activity</option>
                <option value="helpful">Most Helpful</option>
                <option value="newest">Newest</option>
                <option value="replies">Most Replies</option>
              </select>
            </div>
          </div>

          {loadingList ? (
            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-12 flex items-center justify-center">
              <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
            </div>
          ) : threads.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0b1220] p-10 text-center space-y-2">
              <div className="text-base font-semibold text-white">No matching posts yet</div>
              <p className="text-sm text-slate-400">
                Try clearing your filters or start a new discussion.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {threads.map((thread) => (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => onSelectThread(thread.id)}
                  className="w-full text-left rounded-2xl border border-white/10 bg-[#0b1220] hover:border-blue-500/35 hover:bg-[#0e1729] p-5 transition-all"
                >
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/20">
                      {getCategoryLabel(thread.category)}
                    </span>
                    {thread.isPinned && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/15 text-amber-300">
                        <Pin className="w-3 h-3" /> Pinned
                      </span>
                    )}
                    {thread.isSolved && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" /> Solved
                      </span>
                    )}
                  </div>

                  <h2 className="text-base sm:text-lg font-bold text-white leading-snug">
                    {thread.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 line-clamp-2 mt-1.5">
                    {thread.body}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3 border-t border-white/5 text-xs text-slate-400">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-200">{thread.authorName}</span>
                      <RoleBadge role={thread.authorRole} />
                      <span>•</span>
                      <span>{formatRelativeTime(thread.updatedAt)}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="w-3.5 h-3.5" /> {thread.helpfulCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MessageSquare className="w-3.5 h-3.5" /> {thread.repliesCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="w-3.5 h-3.5" /> {thread.views}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* New Post Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-white/15 bg-[#0c1322] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Start a Support Discussion</h2>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateThread} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Topic</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {topics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Title</label>
                <input
                  type="text"
                  required
                  minLength={5}
                  maxLength={160}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Summarize your question or tip clearly..."
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Details</label>
                <textarea
                  rows={5}
                  required
                  minLength={10}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="Include what you tried, any error message, and your goal..."
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Hardware Specs (Optional)
                </label>
                <input
                  type="text"
                  value={newHardware}
                  onChange={(e) => setNewHardware(e.target.value)}
                  placeholder="e.g. Ryzen 7 7800X3D | RTX 4070 | 32 GB RAM"
                  className="w-full rounded-xl bg-slate-950 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-sm text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingThread}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold"
                >
                  {creatingThread && <Loader2 className="w-4 h-4 animate-spin" />}
                  Publish Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
