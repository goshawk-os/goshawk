import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { ForumTopic, ForumSubtopic, ForumThread, ForumPost } from '../types';
import {
  MessagesSquare,
  MessageSquare,
  FolderTree,
  Pin,
  Lock,
  Unlock,
  Trash2,
  Edit3,
  Plus,
  Search,
  Check,
  X,
  Eye,
  ThumbsUp,
  MessageCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Send,
  MoveRight,
  CornerDownRight,
  Image as ImageIcon,
} from 'lucide-react';

export const AdminForumSection: React.FC = () => {
  const {
    currentUser,
    forumTopics,
    forumThreads,
    addForumTopic,
    updateForumTopic,
    deleteForumTopic,
    addForumSubtopic,
    updateForumSubtopic,
    deleteForumSubtopic,
    moveForumSubtopic,
    togglePinThread,
    toggleLockThread,
    deleteThread,
    deletePost,
    updateThread,
    moveThread,
    updatePost,
    movePostToThread,
    addPostToThread,
    setActiveTab,
    setActiveSubtopicId,
    setActiveThreadId,
    showToast,
  } = useApp();

  const [forumSubTab, setForumSubTab] = useState<'threads' | 'structure'>('threads');

  // Search & Filters for Threads
  const [threadSearch, setThreadSearch] = useState('');
  const [selectedSubtopicFilter, setSelectedSubtopicFilter] = useState('all');

  // Topic Modal State
  const [isTopicModalOpen, setIsTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<ForumTopic | null>(null);
  const [topicName, setTopicName] = useState('');
  const [topicDesc, setTopicDesc] = useState('');
  const [topicIcon, setTopicIcon] = useState('MessagesSquare');

  // Subtopic Modal State
  const [isSubtopicModalOpen, setIsSubtopicModalOpen] = useState(false);
  const [targetTopicId, setTargetTopicId] = useState<string>('');
  const [editingSubtopic, setEditingSubtopic] = useState<ForumSubtopic | null>(null);
  const [subtopicName, setSubtopicName] = useState('');
  const [subtopicDesc, setSubtopicDesc] = useState('');
  const [subtopicIcon, setSubtopicIcon] = useState('MessagesSquare');
  const [subtopicParentTopicId, setSubtopicParentTopicId] = useState<string>('');

  // Thread Edit & Move Modal State
  const [editingThread, setEditingThread] = useState<ForumThread | null>(null);
  const [editThreadTitle, setEditThreadTitle] = useState('');
  const [editThreadSubtopicId, setEditThreadSubtopicId] = useState('');

  // Inspect / Moderate Thread Posts Modal State
  const [viewingThreadPosts, setViewingThreadPosts] = useState<ForumThread | null>(null);

  // Edit Post State
  const [editingPost, setEditingPost] = useState<ForumPost | null>(null);
  const [editPostContent, setEditPostContent] = useState('');

  // Move Post State
  const [movingPost, setMovingPost] = useState<ForumPost | null>(null);
  const [targetMoveThreadId, setTargetMoveThreadId] = useState<string>('');

  // New Admin Quick Reply inside thread modal
  const [adminReplyText, setAdminReplyText] = useState('');

  // Flattened Subtopics for quick lookup
  const allSubtopics = useMemo(() => {
    return forumTopics.flatMap((t) => t.subtopics);
  }, [forumTopics]);

  // Filtered Threads
  const filteredThreads = useMemo(() => {
    return forumThreads.filter((t) => {
      if (selectedSubtopicFilter !== 'all' && t.subtopic_id !== selectedSubtopicFilter) {
        return false;
      }
      if (threadSearch.trim()) {
        const q = threadSearch.toLowerCase().trim();
        const matchesTitle = t.title.toLowerCase().includes(q);
        const matchesAuthor = t.author_name.toLowerCase().includes(q);
        const matchesPost = (t.posts || []).some((p) => p.content.toLowerCase().includes(q));
        if (!matchesTitle && !matchesAuthor && !matchesPost) return false;
      }
      return true;
    });
  }, [forumThreads, selectedSubtopicFilter, threadSearch]);

  // Total posts across entire forum
  const totalPostsCount = useMemo(() => {
    return forumThreads.reduce((sum, t) => sum + (t.posts ? t.posts.length : 1), 0);
  }, [forumThreads]);

  // Topic actions
  const handleOpenCreateTopic = () => {
    setEditingTopic(null);
    setTopicName('');
    setTopicDesc('');
    setTopicIcon('MessagesSquare');
    setIsTopicModalOpen(true);
  };

  const handleOpenEditTopic = (topic: ForumTopic) => {
    setEditingTopic(topic);
    setTopicName(topic.name);
    setTopicDesc(topic.description);
    setTopicIcon(topic.icon || 'MessagesSquare');
    setIsTopicModalOpen(true);
  };

  const handleSaveTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicName.trim()) return;
    if (editingTopic) {
      updateForumTopic(editingTopic.id, {
        name: topicName.trim(),
        description: topicDesc.trim(),
        icon: topicIcon,
      });
    } else {
      addForumTopic(topicName.trim(), topicDesc.trim(), topicIcon);
    }
    setIsTopicModalOpen(false);
  };

  // Subtopic actions
  const handleOpenCreateSubtopic = (topicId: string) => {
    setTargetTopicId(topicId);
    setEditingSubtopic(null);
    setSubtopicName('');
    setSubtopicDesc('');
    setSubtopicIcon('MessagesSquare');
    setSubtopicParentTopicId(topicId);
    setIsSubtopicModalOpen(true);
  };

  const handleOpenEditSubtopic = (topicId: string, subtopic: ForumSubtopic) => {
    setTargetTopicId(topicId);
    setEditingSubtopic(subtopic);
    setSubtopicName(subtopic.name);
    setSubtopicDesc(subtopic.description);
    setSubtopicIcon(subtopic.icon || 'MessagesSquare');
    setSubtopicParentTopicId(topicId);
    setIsSubtopicModalOpen(true);
  };

  const handleSaveSubtopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subtopicName.trim() || !subtopicParentTopicId) return;

    if (editingSubtopic) {
      // Check if subtopic was moved to a different topic/room
      if (subtopicParentTopicId !== targetTopicId) {
        moveForumSubtopic(editingSubtopic.id, subtopicParentTopicId);
      }
      updateForumSubtopic(subtopicParentTopicId, editingSubtopic.id, {
        name: subtopicName.trim(),
        description: subtopicDesc.trim(),
        icon: subtopicIcon,
      });
    } else {
      addForumSubtopic(subtopicParentTopicId, subtopicName.trim(), subtopicDesc.trim(), subtopicIcon);
    }
    setIsSubtopicModalOpen(false);
  };

  // Thread Edit & Relocation Actions
  const handleOpenEditThread = (t: ForumThread) => {
    setEditingThread(t);
    setEditThreadTitle(t.title);
    setEditThreadSubtopicId(t.subtopic_id || '');
  };

  const handleSaveEditThread = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingThread || !editThreadTitle.trim()) return;

    // Check if category changed
    if (editThreadSubtopicId && editThreadSubtopicId !== editingThread.subtopic_id) {
      moveThread(editingThread.id, editThreadSubtopicId);
    }

    updateThread(editingThread.id, {
      title: editThreadTitle.trim(),
      subtopic_id: editThreadSubtopicId || editingThread.subtopic_id,
    });

    setEditingThread(null);
  };

  // Reply / Post Actions
  const handleOpenEditPost = (post: ForumPost) => {
    setEditingPost(post);
    setEditPostContent(post.content);
  };

  const handleSaveEditPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingThreadPosts || !editingPost || !editPostContent.trim()) return;

    updatePost(viewingThreadPosts.id, editingPost.id, {
      content: editPostContent.trim(),
    });

    // Update local modal state
    setViewingThreadPosts((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === editingPost.id ? { ...p, content: editPostContent.trim() } : p
            ),
          }
        : null
    );

    setEditingPost(null);
  };

  const handleOpenMovePost = (post: ForumPost) => {
    setMovingPost(post);
    // Default to the first thread that isn't the current thread
    const otherThread = forumThreads.find((t) => t.id !== viewingThreadPosts?.id);
    setTargetMoveThreadId(otherThread ? otherThread.id : '');
  };

  const handleConfirmMovePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingThreadPosts || !movingPost || !targetMoveThreadId) return;

    movePostToThread(viewingThreadPosts.id, movingPost.id, targetMoveThreadId);

    // Update local modal view
    setViewingThreadPosts((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.filter((p) => p.id !== movingPost.id),
          }
        : null
    );

    setMovingPost(null);
  };

  const handleAddAdminReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingThreadPosts || !adminReplyText.trim()) return;

    addPostToThread(viewingThreadPosts.id, adminReplyText.trim());

    // Append to modal view
    const newPost: ForumPost = {
      id: 'post-' + Date.now(),
      thread_id: viewingThreadPosts.id,
      author_id: currentUser?.id || 'admin',
      author_name: currentUser?.name || 'Administrator',
      author_avatar: currentUser?.avatar || '',
      author_role: 'admin',
      author_post_count: (currentUser?.forum_post_count ?? 10) + 1,
      author_signature: currentUser?.forum_signature || 'Clubhouse Administrator',
      content: adminReplyText.trim(),
      created_at: new Date().toISOString(),
      likes: 0,
    };

    setViewingThreadPosts((prev) =>
      prev ? { ...prev, posts: [...prev.posts, newPost] } : null
    );

    setAdminReplyText('');
  };

  const handleJumpToThread = (thread: ForumThread) => {
    setActiveSubtopicId(thread.subtopic_id || null);
    setActiveThreadId(thread.id);
    setActiveTab('clubhouse');
  };

  return (
    <div className="space-y-4">
      {/* Forum Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Clubhouse Topics</span>
            <FolderTree className="w-4 h-4 text-[#409CFF]" />
          </div>
          <div className="text-xl font-bold text-white font-mono">{forumTopics.length}</div>
        </div>

        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Categories / Rooms</span>
            <MessagesSquare className="w-4 h-4 text-[#0A84FF]" />
          </div>
          <div className="text-xl font-bold text-[#409CFF] font-mono">{allSubtopics.length}</div>
        </div>

        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Active Discussions</span>
            <MessageSquare className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-bold text-emerald-300 font-mono">{forumThreads.length}</div>
        </div>

        <div className="p-3.5 rounded-[10px] vault-panel border border-white/10">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider">Live Posts & Replies</span>
            <MessageCircle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-bold text-amber-300 font-mono">{totalPostsCount}</div>
        </div>
      </div>

      {/* Sub-Tabs: Threads Moderation vs Forum Structure */}
      <div className="p-2 rounded-[10px] vault-panel flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setForumSubTab('threads')}
            className={`vault-btn !h-8 text-xs ${
              forumSubTab === 'threads' ? 'vault-btn-active' : ''
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#409CFF]" />
            <span>Threads & Replies Control ({forumThreads.length})</span>
          </button>
          <button
            onClick={() => setForumSubTab('structure')}
            className={`vault-btn !h-8 text-xs ${
              forumSubTab === 'structure' ? 'vault-btn-active' : ''
            }`}
          >
            <FolderTree className="w-3.5 h-3.5 text-emerald-400" />
            <span>Rooms & Categories Hierarchy</span>
          </button>
        </div>

        {forumSubTab === 'structure' && (
          <button
            onClick={handleOpenCreateTopic}
            className="vault-btn-primary !h-8 text-xs flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Forum Topic</span>
          </button>
        )}
      </div>

      {/* ============================================================== */}
      {/* TAB 1: THREADS & REPLIES CONTROL                               */}
      {/* ============================================================== */}
      {forumSubTab === 'threads' && (
        <div className="space-y-3">
          {/* Controls & Filter Bar */}
          <div className="p-3 rounded-[10px] vault-panel flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
              {/* Search */}
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Search discussions, authors, or replies..."
                  className="vault-input w-full !h-8 pl-8 pr-3 text-xs"
                />
              </div>

              {/* Subtopic Filter */}
              <select
                value={selectedSubtopicFilter}
                onChange={(e) => setSelectedSubtopicFilter(e.target.value)}
                className="vault-input !h-8 px-2.5 text-xs bg-[#070D1B]"
              >
                <option value="all">All Categories ({forumThreads.length})</option>
                {allSubtopics.map((s) => {
                  const count = forumThreads.filter((t) => t.subtopic_id === s.id).length;
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} ({count})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="text-[11px] font-mono text-slate-400 self-end sm:self-auto">
              Showing {filteredThreads.length} of {forumThreads.length} discussions
            </div>
          </div>

          {/* Threads List Table */}
          {filteredThreads.length === 0 ? (
            <div className="p-12 text-center rounded-[10px] vault-panel border border-dashed border-white/10 space-y-2">
              <MessageSquare className="w-8 h-8 mx-auto text-slate-500 opacity-50" />
              <p className="text-sm font-semibold text-white">No discussions found</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                {threadSearch || selectedSubtopicFilter !== 'all'
                  ? 'Try clearing the search query or category filter.'
                  : 'All pre-populated samples removed. As soon as users or admins post discussions, they will appear here in real time.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[10px] vault-panel border border-white/10">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-slate-400 font-semibold">
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Discussion Title & Content</th>
                    <th className="py-2.5 px-3">Category / Room</th>
                    <th className="py-2.5 px-3">Author</th>
                    <th className="py-2.5 px-3 text-center">Replies</th>
                    <th className="py-2.5 px-3 text-center">Views</th>
                    <th className="py-2.5 px-3 text-right">Admin Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredThreads.map((thread) => {
                    const subtopic = allSubtopics.find((s) => s.id === thread.subtopic_id);
                    const repliesCount = Math.max(0, (thread.posts?.length || 1) - 1);

                    return (
                      <tr key={thread.id} className="hover:bg-white/[0.02] transition-colors">
                        {/* Status Icons */}
                        <td className="py-3 px-3 align-middle">
                          <div className="flex items-center gap-1.5">
                            {thread.is_pinned && (
                              <span className="p-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30" title="Pinned to top">
                                <Pin className="w-3 h-3" />
                              </span>
                            )}
                            {thread.is_locked ? (
                              <span className="p-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30" title="Locked (No replies allowed)">
                                <Lock className="w-3 h-3" />
                              </span>
                            ) : (
                              <span className="p-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" title="Active & Open">
                                <Unlock className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Title & Preview */}
                        <td className="py-3 px-3 max-w-xs sm:max-w-md">
                          <div className="font-bold text-white hover:text-[#409CFF] cursor-pointer flex items-center gap-1.5" onClick={() => handleJumpToThread(thread)}>
                            <span className="truncate">{thread.title}</span>
                            <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                          </div>
                          {thread.posts && thread.posts[0] && (
                            <p className="text-[11px] text-slate-400 truncate mt-0.5 max-w-sm">
                              {thread.posts[0].content}
                            </p>
                          )}
                          <div className="text-[10px] text-slate-400 font-mono mt-1">
                            ID: {thread.id} • {new Date(thread.created_at).toLocaleDateString()}
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-[6px] text-[10px] font-mono font-semibold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                            {subtopic?.name || thread.subtopic_id}
                          </span>
                        </td>

                        {/* Author */}
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <img
                              src={thread.author_avatar}
                              alt={thread.author_name}
                              className="w-5 h-5 rounded-full object-cover border border-white/10"
                            />
                            <div>
                              <div className="font-semibold text-slate-200">{thread.author_name}</div>
                              <div className="text-[10px] text-slate-400 capitalize">{thread.author_role}</div>
                            </div>
                          </div>
                        </td>

                        {/* Replies */}
                        <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-slate-300">
                          <span className="px-2 py-0.5 rounded bg-white/5 font-bold">
                            {repliesCount}
                          </span>
                        </td>

                        {/* Views */}
                        <td className="py-3 px-3 text-center whitespace-nowrap font-mono text-slate-400">
                          {thread.views}
                        </td>

                        {/* Controls */}
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Inspect & Moderate Replies */}
                            <button
                              onClick={() => setViewingThreadPosts(thread)}
                              className="vault-btn !h-7 !px-2 text-[11px] text-[#409CFF] border-[#0A84FF]/40 hover:border-[#0A84FF]"
                              title="Inspect, Edit, and Move Replies"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Posts ({thread.posts?.length || 1})</span>
                            </button>

                            {/* Edit & Move Thread */}
                            <button
                              onClick={() => handleOpenEditThread(thread)}
                              className="vault-btn !h-7 !px-2 text-[11px] text-amber-300 border-amber-500/40 hover:border-amber-400"
                              title="Edit Title & Move to Another Category"
                            >
                              <MoveRight className="w-3 h-3 text-amber-400" />
                              <span>Edit / Move</span>
                            </button>

                            {/* Pin / Unpin */}
                            <button
                              onClick={() => togglePinThread(thread.id)}
                              className={`vault-btn !h-7 !w-7 !p-0 ${
                                thread.is_pinned ? '!text-amber-400 !border-amber-400/50' : 'text-slate-400'
                              }`}
                              title={thread.is_pinned ? 'Unpin Discussion' : 'Pin to Top'}
                            >
                              <Pin className="w-3 h-3" />
                            </button>

                            {/* Lock / Unlock */}
                            <button
                              onClick={() => toggleLockThread(thread.id)}
                              className={`vault-btn !h-7 !w-7 !p-0 ${
                                thread.is_locked ? '!text-rose-400 !border-rose-400/50' : 'text-slate-400'
                              }`}
                              title={thread.is_locked ? 'Unlock Replies' : 'Lock Discussion'}
                            >
                              {thread.is_locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                            </button>

                            {/* Delete Thread */}
                            <button
                              onClick={() => {
                                if (window.confirm(`Permanently delete thread "${thread.title}" and all its replies?`)) {
                                  deleteThread(thread.id);
                                }
                              }}
                              className="vault-btn-danger !h-7 !w-7 !p-0 text-rose-400 hover:text-white"
                              title="Delete Thread"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: ROOMS & CATEGORIES HIERARCHY                            */}
      {/* ============================================================== */}
      {forumSubTab === 'structure' && (
        <div className="space-y-4">
          {forumTopics.map((topic) => (
            <div key={topic.id} className="p-4 rounded-[10px] vault-panel border border-white/15 space-y-3">
              {/* Topic Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-[8px] bg-[#0A84FF]/20 border border-[#0A84FF]/30 text-[#409CFF] flex items-center justify-center shrink-0">
                    <FolderTree className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>{topic.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/10 text-slate-300">
                        {topic.subtopics.length} Categories
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">{topic.description}</p>
                  </div>
                </div>

                {/* Topic Controls */}
                <div className="flex items-center gap-1.5 self-end sm:self-auto">
                  <button
                    onClick={() => handleOpenCreateSubtopic(topic.id)}
                    className="vault-btn !h-7 !px-2.5 text-xs text-emerald-300 border-emerald-500/40 hover:border-emerald-400"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Category</span>
                  </button>
                  <button
                    onClick={() => handleOpenEditTopic(topic)}
                    className="vault-btn !h-7 !px-2.5 text-xs text-slate-300"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  {forumTopics.length > 1 && (
                    <button
                      onClick={() => {
                        if (window.confirm(`Delete topic "${topic.name}" and all subtopics?`)) {
                          deleteForumTopic(topic.id);
                        }
                      }}
                      className="vault-btn-danger !h-7 !w-7 !p-0"
                      title="Delete Topic"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Subtopics / Categories List */}
              <div className="space-y-2 pl-2 sm:pl-4">
                {topic.subtopics.length === 0 ? (
                  <div className="p-4 rounded-[8px] bg-white/[0.02] border border-dashed border-white/10 text-xs text-slate-400">
                    No categories in this topic yet. Click "+ Add Category" above.
                  </div>
                ) : (
                  topic.subtopics.map((subtopic) => {
                    const threadsCount = forumThreads.filter((t) => t.subtopic_id === subtopic.id).length;

                    return (
                      <div
                        key={subtopic.id}
                        className="p-3 rounded-[8px] bg-[#070D1B]/80 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-white/20 transition-all"
                      >
                        <div className="flex items-start gap-2.5">
                          <CornerDownRight className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white text-xs">{subtopic.name}</span>
                              <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                                ID: {subtopic.id}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300 mt-0.5">{subtopic.description}</p>
                            <div className="text-[10px] font-mono text-slate-400 mt-1">
                              💬 {threadsCount} Discussion{threadsCount === 1 ? '' : 's'}
                            </div>
                          </div>
                        </div>

                        {/* Subtopic Action Buttons */}
                        <div className="flex items-center gap-1.5 self-end sm:self-auto">
                          <button
                            onClick={() => handleOpenEditSubtopic(topic.id, subtopic)}
                            className="vault-btn !h-7 !px-2.5 text-xs text-amber-300 border-amber-500/40 hover:border-amber-400"
                            title="Edit Category and Move to another Topic/Room"
                          >
                            <MoveRight className="w-3 h-3 text-amber-400" />
                            <span>Edit / Move</span>
                          </button>
                          <button
                            onClick={() => {
                              if (window.confirm(`Delete category "${subtopic.name}" and all its discussions?`)) {
                                deleteForumSubtopic(subtopic.id);
                              }
                            }}
                            className="vault-btn-danger !h-7 !w-7 !p-0"
                            title="Delete Category"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: EDIT / MOVE THREAD MODAL                              */}
      {/* ============================================================== */}
      {editingThread && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setEditingThread(null)} />
          <div className="w-full max-w-md p-6 rounded-[12px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <MoveRight className="w-4 h-4 text-amber-400" />
                  <span>Edit & Move Discussion</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Update title or move this thread to any differing category or room.
                </p>
              </div>
              <button onClick={() => setEditingThread(null)} className="vault-btn !h-8 !w-8 !p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditThread} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Discussion Title</label>
                <input
                  type="text"
                  required
                  value={editThreadTitle}
                  onChange={(e) => setEditThreadTitle(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Relocate to Category / Room</label>
                <select
                  value={editThreadSubtopicId}
                  onChange={(e) => setEditThreadSubtopicId(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs bg-[#070D1B]"
                >
                  {forumTopics.map((topic) => (
                    <optgroup key={topic.id} label={topic.name}>
                      {topic.subtopics.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.id})
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Selecting a new category moves this thread permanently in the live database.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button type="button" onClick={() => setEditingThread(null)} className="vault-btn">
                  Cancel
                </button>
                <button type="submit" className="vault-btn-primary">
                  Save & Apply Live
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: EDIT / MOVE SUBTOPIC CATEGORY MODAL                   */}
      {/* ============================================================== */}
      {isSubtopicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsSubtopicModalOpen(false)} />
          <div className="w-full max-w-md p-6 rounded-[12px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingSubtopic ? 'Edit & Relocate Category' : 'Create New Category'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Configure category details or move it to a different topic or room.
                </p>
              </div>
              <button onClick={() => setIsSubtopicModalOpen(false)} className="vault-btn !h-8 !w-8 !p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubtopic} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Category Name</label>
                <input
                  type="text"
                  required
                  value={subtopicName}
                  onChange={(e) => setSubtopicName(e.target.value)}
                  placeholder="e.g. Dual Monitor Ultrawide Setups"
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={subtopicDesc}
                  onChange={(e) => setSubtopicDesc(e.target.value)}
                  placeholder="Describe the category purpose..."
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Parent Topic / Room Assignment</label>
                <select
                  value={subtopicParentTopicId}
                  onChange={(e) => setSubtopicParentTopicId(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs bg-[#070D1B]"
                >
                  {forumTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Changing the parent topic moves this entire category to that Clubhouse area.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button type="button" onClick={() => setIsSubtopicModalOpen(false)} className="vault-btn">
                  Cancel
                </button>
                <button type="submit" className="vault-btn-primary">
                  Save Changes Live
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: TOPIC MODAL                                           */}
      {/* ============================================================== */}
      {isTopicModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setIsTopicModalOpen(false)} />
          <div className="w-full max-w-md p-6 rounded-[12px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingTopic ? 'Edit Forum Topic' : 'Add Forum Topic'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Organize major Clubhouse sections.
                </p>
              </div>
              <button onClick={() => setIsTopicModalOpen(false)} className="vault-btn !h-8 !w-8 !p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTopic} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Topic Name</label>
                <input
                  type="text"
                  required
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Hardware & Battlestations"
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Description</label>
                <textarea
                  rows={2}
                  value={topicDesc}
                  onChange={(e) => setTopicDesc(e.target.value)}
                  placeholder="Summary of this topic zone..."
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button type="button" onClick={() => setIsTopicModalOpen(false)} className="vault-btn">
                  Cancel
                </button>
                <button type="submit" className="vault-btn-primary">
                  Save Topic Live
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: INSPECT & MODERATE POSTS / REPLIES MODAL               */}
      {/* ============================================================== */}
      {viewingThreadPosts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setViewingThreadPosts(null)} />
          <div className="w-full max-w-3xl p-6 rounded-[12px] vault-panel border border-white/20 space-y-4 shadow-2xl max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#409CFF]" />
                  <span>Moderate Replies: {viewingThreadPosts.title}</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Edit reply content, move replies to other threads, or delete spam messages.
                </p>
              </div>
              <button onClick={() => setViewingThreadPosts(null)} className="vault-btn !h-8 !w-8 !p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Posts Scrollable List */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {viewingThreadPosts.posts.map((post, idx) => (
                <div
                  key={post.id}
                  className="p-3.5 rounded-[10px] bg-[#070D1B] border border-white/10 flex flex-col sm:flex-row items-start justify-between gap-3 hover:border-white/20 transition-all"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <img
                      src={post.author_avatar}
                      alt={post.author_name}
                      className="w-8 h-8 rounded-full object-cover border border-white/15 mt-0.5 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white">{post.author_name}</span>
                        <span className="text-[10px] font-mono text-slate-400 capitalize bg-white/5 px-1.5 py-0.2 rounded">
                          {post.author_role}
                        </span>
                        {idx === 0 && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#0A84FF]/25 text-[#409CFF] border border-[#0A84FF]/40">
                            OP (Original Post)
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-slate-400">
                          {new Date(post.created_at).toLocaleString()}
                        </span>
                      </div>

                      {/* Post Content */}
                      <p className="text-slate-200 mt-1.5 whitespace-pre-wrap leading-relaxed break-words">
                        {post.content}
                      </p>

                      {/* Attached Images */}
                      {Array.isArray(post.images) && post.images.length > 0 && (
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          {post.images.map((imgUrl, i) => (
                            <a
                              key={i}
                              href={imgUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="w-14 h-14 rounded-[6px] overflow-hidden border border-white/15 hover:border-[#0A84FF] transition-all block shrink-0"
                            >
                              <img src={imgUrl} alt="attachment" className="w-full h-full object-cover" />
                            </a>
                          ))}
                        </div>
                      )}

                      {/* Likes count */}
                      <div className="text-[10px] font-mono text-slate-400 mt-2 flex items-center gap-1.5">
                        <ThumbsUp className="w-3 h-3 text-rose-400" />
                        <span>{post.likes} likes</span>
                      </div>
                    </div>
                  </div>

                  {/* Post Controls (Edit, Move to Another Thread, Delete) */}
                  <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0">
                    {/* Edit Reply Button */}
                    <button
                      onClick={() => handleOpenEditPost(post)}
                      className="vault-btn !h-7 !px-2 text-[11px] text-[#409CFF] border-[#0A84FF]/30 hover:border-[#0A84FF]"
                      title="Edit reply content"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    {/* Move Reply Button (if not the sole OP) */}
                    {viewingThreadPosts.posts.length > 1 && (
                      <button
                        onClick={() => handleOpenMovePost(post)}
                        className="vault-btn !h-7 !px-2 text-[11px] text-amber-300 border-amber-500/40 hover:border-amber-400"
                        title="Move this reply to another discussion thread"
                      >
                        <MoveRight className="w-3 h-3 text-amber-400" />
                        <span>Move</span>
                      </button>
                    )}

                    {/* Delete Reply Button */}
                    {viewingThreadPosts.posts.length > 1 && (
                      <button
                        onClick={() => {
                          if (window.confirm('Delete this post permanently?')) {
                            deletePost(viewingThreadPosts.id, post.id);
                            setViewingThreadPosts((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    posts: prev.posts.filter((p) => p.id !== post.id),
                                  }
                                : null
                            );
                          }
                        }}
                        className="vault-btn-danger !h-7 !px-2 text-[11px]"
                        title="Delete this reply"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Admin Reply Input */}
            <form onSubmit={handleAddAdminReply} className="pt-3 border-t border-white/10 flex items-center gap-2">
              <input
                type="text"
                value={adminReplyText}
                onChange={(e) => setAdminReplyText(e.target.value)}
                placeholder="Post an official reply as Administrator..."
                className="vault-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={!adminReplyText.trim()}
                className="vault-btn-primary !h-8 text-xs disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Reply</span>
              </button>
            </form>

            <div className="flex justify-end pt-2 border-t border-white/10">
              <button onClick={() => setViewingThreadPosts(null)} className="vault-btn">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: EDIT SINGLE POST / REPLY CONTENT                      */}
      {/* ============================================================== */}
      {editingPost && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setEditingPost(null)} />
          <div className="w-full max-w-md p-6 rounded-[12px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-[#409CFF]" />
                  <span>Edit Reply Content</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Update the message body directly. Edits save to live database.
                </p>
              </div>
              <button onClick={() => setEditingPost(null)} className="vault-btn !h-8 !w-8 !p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditPost} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-white block mb-1">Reply Content</label>
                <textarea
                  rows={5}
                  required
                  value={editPostContent}
                  onChange={(e) => setEditPostContent(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button type="button" onClick={() => setEditingPost(null)} className="vault-btn">
                  Cancel
                </button>
                <button type="submit" className="vault-btn-primary">
                  Save Changes Live
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 6: MOVE POST / REPLY TO DIFFERENT THREAD                 */}
      {/* ============================================================== */}
      {movingPost && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 vault-modal-backdrop animate-in fade-in duration-200">
          <div className="fixed inset-0 -z-10" onClick={() => setMovingPost(null)} />
          <div className="w-full max-w-md p-6 rounded-[12px] vault-panel border border-white/20 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <MoveRight className="w-4 h-4 text-amber-400" />
                  <span>Move Reply to Another Thread</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Relocate this post to another discussion in the Clubhouse.
                </p>
              </div>
              <button onClick={() => setMovingPost(null)} className="vault-btn !h-8 !w-8 !p-0">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmMovePost} className="space-y-3.5 text-xs">
              <div className="p-3 rounded-[8px] bg-white/5 border border-white/10">
                <span className="text-[10px] font-mono text-slate-400 block mb-1">
                  Selected Post by {movingPost.author_name}:
                </span>
                <p className="text-slate-200 line-clamp-2">{movingPost.content}</p>
              </div>

              <div>
                <label className="font-bold text-white block mb-1">Destination Thread</label>
                <select
                  required
                  value={targetMoveThreadId}
                  onChange={(e) => setTargetMoveThreadId(e.target.value)}
                  className="vault-input w-full px-3 py-2 text-xs bg-[#070D1B]"
                >
                  <option value="" disabled>
                    Select destination discussion...
                  </option>
                  {forumThreads
                    .filter((t) => t.id !== viewingThreadPosts?.id)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.posts?.length || 1} posts)
                      </option>
                    ))}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  The post will be appended to the target discussion and removed from this one.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
                <button type="button" onClick={() => setMovingPost(null)} className="vault-btn">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!targetMoveThreadId}
                  className="vault-btn-primary disabled:opacity-50"
                >
                  Confirm Move
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
