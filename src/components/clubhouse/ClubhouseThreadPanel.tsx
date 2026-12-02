import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { CLUBHOUSE_ROOMS } from './clubhouseRooms';
import { ForumSubject } from '../../types';
import { CreateClubhouseThreadModal } from './CreateClubhouseThreadModal';
import { uploadClubhouseImageFile } from '../../services/storageService';
import {
  MessagesSquare,
  MessageCircle,
  Pin,
  Lock,
  Unlock,
  Trash2,
  Send,
  Plus,
  ThumbsUp,
  Image as ImageIcon,
  X,
  ArrowLeft,
  Sparkles,
  CheckCircle,
  Edit3,
  Sliders,
  ChevronDown,
  ChevronUp,
  Flame,
  Wrench,
  Utensils,
  Monitor,
  Palette,
  Coffee,
  ShieldAlert,
  User,
} from 'lucide-react';

interface Props {
  activeRoomId: string;
  onSelectRoom: (roomId: string) => void;
  onOpenNewThreadModal: () => void;
}

export const ClubhouseThreadPanel: React.FC<Props> = ({
  activeRoomId,
  onSelectRoom,
  onOpenNewThreadModal,
}) => {
  const {
    currentUser,
    forumSubjects,
    forumThreads,
    activeThreadId,
    setActiveThreadId,
    createSubject,
    updateSubject,
    deleteSubject,
    toggleSubjectReplies,
    togglePinSubject,
    addPostToThread,
    deleteThread,
    deletePost,
    togglePinThread,
    toggleLockThread,
    togglePostLike,
    showToast,
    theme,
    setIsAuthModalOpen,
    setAuthModalTab,
    highlightedClubhouseSubjectId,
    setHighlightedClubhouseSubjectId,
  } = useApp();

  const isAdmin = currentUser?.role === 'admin';

  // State for reply composition
  const [replyText, setReplyText] = useState('');
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [isUrlInputOpen, setIsUrlInputOpen] = useState(false);
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [previewLightboxUrl, setPreviewLightboxUrl] = useState<string | null>(null);

  // State for Admin Subject modal (Create / Edit)
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<ForumSubject | null>(null);
  const [subjectTitle, setSubjectTitle] = useState('');
  const [subjectDescription, setSubjectDescription] = useState('');
  const [subjectAllowReplies, setSubjectAllowReplies] = useState(true);
  const [subjectIcon, setSubjectIcon] = useState('MessagesSquare');

  // State for starting a thread under a specific subject
  const [targetSubjectForNewThread, setTargetSubjectForNewThread] = useState<string | null>(null);
  const [isNewThreadModalLocalOpen, setIsNewThreadModalLocalOpen] = useState(false);

  // State to expand all topics in a subject beyond the latest 2
  const [expandedSubjectIds, setExpandedSubjectIds] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeRoom = CLUBHOUSE_ROOMS.find((r) => r.id === activeRoomId) || CLUBHOUSE_ROOMS[0];

  // Subjects in the current room, pinned first, then by order
  const roomSubjects = forumSubjects
    .filter((s) => s.room_id === activeRoom.id)
    .sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1;
      if (!a.is_pinned && b.is_pinned) return 1;
      return (a.order ?? 0) - (b.order ?? 0);
    });

  // Auto-scroll to deep-linked subject (e.g. Goshawk OS Support from /goshawk)
  useEffect(() => {
    if (!highlightedClubhouseSubjectId || activeThreadId) return;
    const match = roomSubjects.find((s) => s.id === highlightedClubhouseSubjectId);
    if (!match) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`subject-${highlightedClubhouseSubjectId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
    const clearHighlight = window.setTimeout(() => {
      setHighlightedClubhouseSubjectId(null);
    }, 4500);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(clearHighlight);
    };
  }, [highlightedClubhouseSubjectId, activeThreadId, roomSubjects.length]);

  // Active thread details if viewing a thread
  const currentThread = forumThreads.find((t) => t.id === activeThreadId);
  const currentParentSubject = currentThread
    ? forumSubjects.find((s) => s.id === currentThread.subject_id)
    : null;

  // Toggle subject topics expansion
  const toggleSubjectExpanded = (subjectId: string) => {
    setExpandedSubjectIds((prev) => ({
      ...prev,
      [subjectId]: !prev[subjectId],
    }));
  };

  // Open Admin modal to create new subject
  const handleOpenCreateSubject = () => {
    setEditingSubject(null);
    setSubjectTitle('');
    setSubjectDescription('');
    setSubjectAllowReplies(true);
    setSubjectIcon(
      activeRoom.id === 'kitchen'
        ? 'Utensils'
        : activeRoom.id === 'garage'
        ? 'Wrench'
        : activeRoom.id === 'main-hall'
        ? 'Monitor'
        : 'Sparkles'
    );
    setIsSubjectModalOpen(true);
  };

  // Open Admin modal to edit subject
  const handleOpenEditSubject = (subject: ForumSubject) => {
    setEditingSubject(subject);
    setSubjectTitle(subject.title);
    setSubjectDescription(subject.description);
    setSubjectAllowReplies(subject.allow_replies);
    setSubjectIcon(subject.icon || 'MessagesSquare');
    setIsSubjectModalOpen(true);
  };

  // Handle saving subject from Admin modal
  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectTitle.trim() || !subjectDescription.trim()) {
      showToast({
        type: 'warning',
        title: 'Missing Fields',
        message: 'Please provide both a subject title and description.',
      });
      return;
    }

    if (editingSubject) {
      updateSubject(editingSubject.id, {
        title: subjectTitle.trim(),
        description: subjectDescription.trim(),
        allow_replies: subjectAllowReplies,
        icon: subjectIcon,
      });
    } else {
      createSubject(
        activeRoom.id,
        subjectTitle.trim(),
        subjectDescription.trim(),
        subjectAllowReplies,
        subjectIcon
      );
    }

    setIsSubjectModalOpen(false);
    setEditingSubject(null);
  };

  // Open modal to create a thread inside a specific subject
  const handleStartTopicInSubject = (subjectId: string, allowReplies: boolean) => {
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Sign In Required',
        message: 'Join the club or sign in to start discussions in the Clubhouse.',
      });
      return;
    }
    if (!allowReplies && !isAdmin) {
      showToast({
        type: 'error',
        title: 'Replies Disabled',
        message: 'The Administrator has turned off replies and topics in this subject.',
      });
      return;
    }
    setTargetSubjectForNewThread(subjectId);
    setIsNewThreadModalLocalOpen(true);
  };

  // Image upload handling: uploads image directly to server storage
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach(async (file) => {
      if (!file.type.startsWith('image/')) {
        showToast({
          type: 'error',
          title: 'Invalid File',
          message: 'Please choose an image file (PNG, JPG, WEBP, GIF).',
        });
        return;
      }

      try {
        const permanentUrl = await uploadClubhouseImageFile(file);
        if (permanentUrl) {
          setAttachedImages((prev) => [...prev, permanentUrl]);
        }
      } catch {
        showToast({
          type: 'error',
          title: 'Upload failed',
          message: 'Could not upload attachment.',
        });
      }
    });

    if (e.target) e.target.value = '';
  };

  const handleAddExternalUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!externalUrlInput.trim()) return;
    const cleanUrl = externalUrlInput.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      showToast({
        type: 'error',
        title: 'Invalid URL',
        message: 'Please enter a valid URL starting with http:// or https://',
      });
      return;
    }
    setAttachedImages((prev) => [...prev, cleanUrl]);
    setExternalUrlInput('');
    setIsUrlInputOpen(false);
  };

  const removeAttachedImage = (index: number) => {
    setAttachedImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Submit reply
  const handleSubmitReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setAuthModalTab('signup');
      setIsAuthModalOpen(true);
      showToast({
        type: 'info',
        title: 'Sign In Required',
        message: 'Join the club or sign in to post replies in the Clubhouse.',
      });
      return;
    }
    if (!activeThreadId) return;
    if (!replyText.trim() && attachedImages.length === 0) {
      showToast({
        type: 'warning',
        title: 'Empty Message',
        message: 'Please type a reply or attach an image.',
      });
      return;
    }

    addPostToThread(
      activeThreadId,
      replyText.trim(),
      attachedImages.length > 0 ? attachedImages : undefined
    );
    setReplyText('');
    setAttachedImages([]);
  };

  // Helper icon renderer
  const renderSubjectIcon = (iconName?: string) => {
    switch (iconName) {
      case 'Utensils':
        return <Utensils className="w-4 h-4" />;
      case 'Flame':
        return <Flame className="w-4 h-4" />;
      case 'Wrench':
        return <Wrench className="w-4 h-4" />;
      case 'Sliders':
        return <Sliders className="w-4 h-4" />;
      case 'Monitor':
        return <Monitor className="w-4 h-4" />;
      case 'Palette':
        return <Palette className="w-4 h-4" />;
      case 'Coffee':
        return <Coffee className="w-4 h-4" />;
      case 'Sparkles':
        return <Sparkles className="w-4 h-4" />;
      default:
        return <MessagesSquare className="w-4 h-4" />;
    }
  };

  return (
    <div className={`w-full rounded-[14px] overflow-hidden shadow-2xl flex flex-col border transition-colors ${
      (theme === 'light' || theme === 'passive')
        ? 'bg-white/95 border-slate-200/90 text-slate-900 shadow-slate-200/60'
        : 'bg-[#070D1B]/95 border-white/10 text-white'
    }`}>
      {/* Room Header Banner */}
      <div className={`p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
        (theme === 'light' || theme === 'passive')
          ? 'border-slate-200 bg-gradient-to-r from-blue-50/70 via-slate-50 to-white'
          : 'border-white/10 bg-gradient-to-r from-[#0B152B] to-[#070D1B]'
      }`}>
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-[10px] flex items-center justify-center text-xl shrink-0 border"
            style={{
              backgroundColor: `${activeRoom.color}15`,
              borderColor: `${activeRoom.color}40`,
            }}
          >
            {activeRoom.icon}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className={`text-base sm:text-lg font-bold tracking-tight ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                {activeRoom.name}
              </h2>
              <span
                className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase"
                style={{
                  backgroundColor: `${activeRoom.color}20`,
                  color: activeRoom.color,
                }}
              >
                {activeRoom.id === 'kitchen'
                  ? 'Cookhouse'
                  : activeRoom.id === 'garage'
                  ? 'Workshop'
                  : activeRoom.id === 'lobby'
                  ? 'Reception'
                  : 'Main Stage'}
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>{activeRoom.tagline}</p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          {activeThreadId ? (
            <button
              onClick={() => setActiveThreadId(null)}
              className={`px-3 py-1.5 rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                (theme === 'light' || theme === 'passive')
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                  : 'bg-white/10 hover:bg-white/15 text-slate-200'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Room Subjects</span>
            </button>
          ) : (
            <>
              {/* Admin Button: Start Subject in this room */}
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleOpenCreateSubject}
                  className="px-3.5 py-1.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Admin power: Start a new Subject in this room"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>+ Admin: New Subject</span>
                </button>
              )}

              {/* General Button: Start Topic in Room */}
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    setAuthModalTab('signup');
                    setIsAuthModalOpen(true);
                    showToast({
                      type: 'info',
                      title: 'Sign In Required',
                      message: 'Join the club or sign in to start discussions in the Clubhouse.',
                    });
                    return;
                  }
                  setTargetSubjectForNewThread(roomSubjects[0]?.id || null);
                  setIsNewThreadModalLocalOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-[8px] bg-[#0A84FF] hover:bg-blue-600 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>+ Start Topic</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {activeThreadId && currentThread ? (
        // ==========================================
        // 1. ACTIVE TOPIC / THREAD & REPLIES VIEW
        // ==========================================
        <div className="p-4 sm:p-6 space-y-6">
          {/* Breadcrumb & Navigation Bar */}
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b ${
            (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
          }`}>
            <div className={`flex items-center gap-2 text-xs flex-wrap ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
            }`}>
              <span className={`font-semibold ${(theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'}`}>{activeRoom.name}</span>
              <span>›</span>
              <span className={`font-medium truncate max-w-xs ${(theme === 'light' || theme === 'passive') ? 'text-[#007AFF]' : 'text-[#409CFF]'}`}>
                {currentParentSubject?.title || 'Subject'}
              </span>
              <span>›</span>
              <span className={`font-bold truncate max-w-sm ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                {currentThread.title}
              </span>
            </div>

            {/* Admin Topic Controls */}
            {isAdmin && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePinThread(currentThread.id)}
                  className={`px-2 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    currentThread.is_pinned
                      ? (theme === 'light' || theme === 'passive') ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : (theme === 'light' || theme === 'passive') ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                  title="Admin: Pin topic"
                >
                  <Pin className="w-3 h-3" />
                  <span>{currentThread.is_pinned ? 'Pinned' : 'Pin'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleLockThread(currentThread.id)}
                  className={`px-2 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    currentThread.is_locked
                      ? (theme === 'light' || theme === 'passive') ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : (theme === 'light' || theme === 'passive') ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                  title="Admin: Lock / Unlock replies"
                >
                  <Lock className="w-3 h-3" />
                  <span>{currentThread.is_locked ? 'Locked' : 'Lock'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Delete this topic and all replies?')) {
                      deleteThread(currentThread.id);
                      setActiveThreadId(null);
                    }
                  }}
                  className={`px-2 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                      : 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'
                  }`}
                  title="Admin: Delete topic"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </div>

          {/* Locked / Disabled Replies Notice */}
          {currentThread.is_locked && (
            <div className={`p-3 rounded-[10px] border text-xs flex items-center gap-2.5 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              <Lock className="w-4 h-4 shrink-0" />
              <div>
                <strong className="font-bold">Topic Locked by Administrator:</strong> This topic is closed. Further replies are disabled.
              </div>
            </div>
          )}

          {currentParentSubject && currentParentSubject.allow_replies === false && (
            <div className={`p-3 rounded-[10px] border text-xs flex items-center gap-2.5 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <div>
                <strong className="font-bold">Subject Replies Turned Off by Admin:</strong> The administrator has turned off replies and new topics in "{currentParentSubject.title}".
              </div>
            </div>
          )}

          {/* Posts Stream */}
          <div className="space-y-4">
            {currentThread.posts.map((post, index) => {
              const isOriginalPost = index === 0;
              return (
                <div
                  key={post.id}
                  className={`p-4 rounded-[12px] border transition-all ${
                    isOriginalPost
                      ? (theme === 'light' || theme === 'passive')
                        ? 'bg-blue-50/50 border-blue-200/90 shadow-xs'
                        : 'bg-[#0B152B]/80 border-white/15'
                      : (theme === 'light' || theme === 'passive')
                      ? 'bg-white border-slate-200 shadow-xs'
                      : 'bg-[#0B152B]/40 border-white/5'
                  }`}
                >
                  {/* Post Header */}
                  <div className={`flex items-start justify-between gap-3 pb-3 border-b ${
                    (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
                  }`}>
                    <div className="flex items-center gap-3">
                      <img
                        src={post.author_avatar}
                        alt={post.author_name}
                        className={`w-10 h-10 rounded-[10px] object-cover border ${
                          (theme === 'light' || theme === 'passive') ? 'border-slate-300' : 'border-white/10'
                        }`}
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs sm:text-sm font-bold ${
                            (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                          }`}>
                            {post.author_name}
                          </span>
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase border ${
                              post.author_role === 'admin'
                                ? (theme === 'light' || theme === 'passive') ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                : post.author_role === 'moderator'
                                ? (theme === 'light' || theme === 'passive') ? 'bg-purple-100 text-purple-800 border-purple-300' : 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                                : post.author_role === 'creator'
                                ? (theme === 'light' || theme === 'passive') ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                : (theme === 'light' || theme === 'passive') ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-blue-500/20 text-blue-300 border-blue-500/30'
                            }`}
                          >
                            {post.author_role}
                          </span>
                          {isOriginalPost && (
                            <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${
                              (theme === 'light' || theme === 'passive') ? 'bg-blue-100 text-blue-700' : 'bg-[#0A84FF]/20 text-[#409CFF]'
                            }`}>
                              Topic Starter
                            </span>
                          )}
                        </div>
                        <div className={`text-[10px] mt-0.5 ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                        }`}>
                          Posted on {new Date(post.created_at).toLocaleString()}
                        </div>
                      </div>
                    </div>

                    {/* Post Admin Delete Action */}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this message?')) {
                            deletePost(currentThread.id, post.id);
                          }
                        }}
                        className={`p-1 rounded cursor-pointer transition-colors ${
                          (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50' : 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/10'
                        }`}
                        title="Admin: Delete message"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Post Content */}
                  <div className={`py-3 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'
                  }`}>
                    {post.content}
                  </div>

                  {/* Attached Images */}
                  {post.images && post.images.length > 0 && (
                    <div className="py-2 flex items-center gap-3 flex-wrap">
                      {post.images.map((imgUrl, imgIdx) => (
                        <div
                          key={imgIdx}
                          onClick={() => setPreviewLightboxUrl(imgUrl)}
                          className={`relative w-28 h-20 sm:w-36 sm:h-24 rounded-[8px] overflow-hidden border cursor-zoom-in group transition-all ${
                            (theme === 'light' || theme === 'passive') ? 'border-slate-300 hover:border-[#0A84FF]' : 'border-white/15 hover:border-[#0A84FF]'
                          }`}
                        >
                          <img
                            src={imgUrl}
                            alt="Attached preview"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Footer & Signature */}
                  <div className={`pt-2.5 mt-2 border-t flex items-center justify-between text-[11px] flex-wrap gap-2 ${
                    (theme === 'light' || theme === 'passive') ? 'border-slate-200 text-slate-500' : 'border-white/5 text-slate-400'
                  }`}>
                    <div className="italic text-[10px] text-slate-500 truncate max-w-md">
                      {post.author_signature || `Club member • ${post.author_post_count || 1} posts`}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => togglePostLike(currentThread.id, post.id)}
                        className={`px-2.5 py-1 rounded-[6px] border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                          post.user_liked
                            ? 'bg-blue-500/20 border-[#0A84FF] text-[#0A84FF]'
                            : (theme === 'light' || theme === 'passive')
                            ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                            : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <ThumbsUp className={`w-3 h-3 ${post.user_liked ? 'fill-[#0A84FF]' : ''}`} />
                        <span>{post.likes || 0}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Reply Form */}
          {(currentThread.is_locked || (currentParentSubject && currentParentSubject.allow_replies === false)) &&
          !isAdmin ? (
            <div className={`p-4 rounded-[12px] border text-center space-y-1 ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-rose-50/70 border-rose-200 text-rose-800'
                : 'bg-rose-500/5 border-rose-500/20 text-rose-300'
            }`}>
              <div className="text-xs font-bold flex items-center justify-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Replies are turned off by Administrator</span>
              </div>
              <p className={`text-[11px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                Discussions in this subject are locked. Only administrators may post.
              </p>
            </div>
          ) : !currentUser ? (
            <div className={`p-5 rounded-[12px] border text-center space-y-3 transition-colors ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-slate-50 border-slate-200'
                : 'bg-[#0B152B]/60 border-white/10'
            }`}>
              <div className="w-10 h-10 rounded-full bg-[#0A84FF]/15 border border-[#0A84FF]/30 mx-auto flex items-center justify-center text-[#0A84FF]">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className={`text-xs font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                  Members-Only Discussion
                </h4>
                <p className={`text-[11px] max-w-md mx-auto ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                  Guests can read and browse all clubhouse topics. Join our desktop customization club or sign in to post replies, share screenshots, and participate in discussions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('signup');
                  setIsAuthModalOpen(true);
                }}
                className="px-4 py-2 rounded-[8px] bg-[#0A84FF] hover:bg-blue-600 text-white text-xs font-bold shadow-md inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <User className="w-3.5 h-3.5" />
                <span>Sign In / Join the Club to Reply</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitReply} className={`p-4 rounded-[12px] border space-y-3 transition-colors ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-white border-slate-200 shadow-sm'
                : 'bg-[#0B152B]/60 border-white/10'
            }`}>
              <div className={`flex items-center justify-between text-xs font-semibold ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-300'
              }`}>
                <span className="flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5 text-[#0A84FF]" />
                  <span>Post a Reply</span>
                  {isAdmin && (currentParentSubject?.allow_replies === false || currentThread.is_locked) && (
                    <span className={`text-[10px] px-2 py-0.5 rounded border ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    }`}>
                      Admin Override Active
                    </span>
                  )}
                </span>
                <span className={`text-[11px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                  Logged in as <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}>{currentUser?.name || 'Guest'}</strong>
                </span>
              </div>

              <textarea
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder={`Share your response to "${currentThread.title}"...`}
                rows={4}
                className={`w-full p-3 rounded-[8px] border text-xs focus:outline-none focus:border-[#0A84FF] transition-all resize-none ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                    : 'bg-black/50 border-white/15 text-white placeholder-slate-500'
                }`}
              />

              {/* Image Previews */}
              {attachedImages.length > 0 && (
                <div className={`p-2.5 rounded-[8px] border space-y-1.5 ${
                  (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-black/40 border-white/10'
                }`}>
                  <div className={`text-[10px] font-mono uppercase tracking-wider ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                  }`}>
                    Ready to attach ({attachedImages.length})
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {attachedImages.map((img, i) => (
                      <div key={i} className={`relative w-16 h-16 rounded-[6px] overflow-hidden border ${
                        (theme === 'light' || theme === 'passive') ? 'border-slate-300' : 'border-white/20'
                      }`}>
                        <img src={img} alt="preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeAttachedImage(i)}
                          className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-rose-400 hover:text-white"
                          title="Remove image"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* External URL Input Modal Drawer */}
              {isUrlInputOpen && (
                <div className={`p-2.5 rounded-[8px] border flex items-center gap-2 animate-in fade-in ${
                  (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-blue-300' : 'bg-black/60 border-[#0A84FF]/40'
                }`}>
                  <input
                    type="url"
                    value={externalUrlInput}
                    onChange={(e) => setExternalUrlInput(e.target.value)}
                    placeholder="Paste direct image URL (https://...jpg, png, webp)..."
                    className={`flex-1 px-3 py-1.5 rounded-[6px] border text-xs focus:outline-none focus:border-[#0A84FF] ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                        : 'bg-black/80 border-white/20 text-white placeholder-slate-500'
                    }`}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleAddExternalUrl}
                    className="px-3 py-1.5 rounded-[6px] bg-[#0A84FF] text-white text-xs font-bold hover:bg-blue-600 cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsUrlInputOpen(false)}
                    className={`p-1.5 cursor-pointer ${
                      (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-slate-800' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Composition Footer Buttons */}
              <div className={`flex items-center justify-between gap-2 pt-1 flex-wrap`}>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*"
                    multiple
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`px-2.5 py-1.5 rounded-[6px] text-xs border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border-white/10'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Upload Image</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsUrlInputOpen((prev) => !prev)}
                    className={`px-2.5 py-1.5 rounded-[6px] text-xs border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      (theme === 'light' || theme === 'passive')
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border-white/10'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Paste Image URL</span>
                  </button>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-[8px] bg-[#0A84FF] hover:bg-blue-600 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Reply</span>
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        // ==========================================
        // 2. ROOM SUBJECTS & LATEST TOPICS VIEW
        // ==========================================
        <div className="p-4 sm:p-6 space-y-6">
          {/* Room Description & Overview Banner */}
          <div className={`flex items-center justify-between gap-3 p-3.5 rounded-[12px] border flex-wrap transition-colors ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-slate-50 border-slate-200 text-slate-700'
              : 'bg-white/5 border-white/10 text-slate-300'
          }`}>
            <div className={`text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>
              Showing discussion subjects in <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}>{activeRoom.name}</strong>. In each room, Admin can start a Subject with toggleable reply controls, and members can start topics.
            </div>
            <div className={`flex items-center gap-2 text-[11px] font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
              <span className={`px-2 py-0.5 rounded border ${
                (theme === 'light' || theme === 'passive') ? 'bg-white border-slate-200 text-slate-700' : 'bg-black/40 border-white/10'
              }`}>
                {roomSubjects.length} Subjects
              </span>
            </div>
          </div>

          {/* Subjects List */}
          {roomSubjects.length === 0 ? (
            <div className={`p-8 text-center rounded-[12px] border space-y-3 ${
              (theme === 'light' || theme === 'passive') ? 'bg-slate-50/80 border-slate-200' : 'bg-white/5 border-white/10'
            }`}>
              <MessagesSquare className={`w-8 h-8 mx-auto ${(theme === 'light' || theme === 'passive') ? 'text-slate-400' : 'text-slate-500'}`} />
              <div className={`text-sm font-bold ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>No Subjects in {activeRoom.name} Yet</div>
              <p className={`text-xs max-w-sm mx-auto ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-400'}`}>
                Only Administrators can start a new Subject in this room.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleOpenCreateSubject}
                  className="px-4 py-2 rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  <span>Create First Subject in {activeRoom.name}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {roomSubjects.map((subject) => {
                // Find all topics / threads belonging to this subject
                const subjectThreads = forumThreads
                  .filter(
                    (t) =>
                      t.subject_id === subject.id ||
                      (t.room_id === activeRoom.id && !t.subject_id && roomSubjects[0]?.id === subject.id)
                  )
                  .sort((a, b) => {
                    if (a.is_pinned && !b.is_pinned) return -1;
                    if (!a.is_pinned && b.is_pinned) return 1;
                    const aTime = new Date(a.last_post_at || a.created_at).getTime();
                    const bTime = new Date(b.last_post_at || b.created_at).getTime();
                    return bTime - aTime;
                  });

                const isExpanded = Boolean(expandedSubjectIds[subject.id]);
                // Requirement: 6 topics visible by default
                const DEFAULT_TOPIC_LIMIT = 6;
                const displayedTopics = isExpanded ? subjectThreads : subjectThreads.slice(0, DEFAULT_TOPIC_LIMIT);
                const hasMoreTopics = subjectThreads.length > DEFAULT_TOPIC_LIMIT;

                const isDeepLinkHighlighted = highlightedClubhouseSubjectId === subject.id;
                return (
                  <div
                    key={subject.id}
                    id={`subject-${subject.id}`}
                    className={`rounded-[14px] border overflow-hidden transition-all shadow-lg scroll-mt-6 ${
                      isDeepLinkHighlighted
                        ? 'ring-2 ring-[#0A84FF] border-[#0A84FF] '
                        : ''
                    }${
                      subject.is_pinned
                        ? (theme === 'light' || theme === 'passive')
                          ? 'bg-amber-50/80 border-amber-300/80 shadow-amber-500/5'
                          : 'bg-amber-500/5 border-amber-500/30'
                        : (theme === 'light' || theme === 'passive')
                        ? 'bg-white border-slate-200 shadow-sm'
                        : 'bg-[#0B152B]/60 border-white/10'
                    }`}
                  >
                    {/* Subject Header Card */}
                    <div className={`p-4 sm:p-5 border-b space-y-3 ${
                      (theme === 'light' || theme === 'passive')
                        ? 'border-slate-200 bg-gradient-to-r from-slate-50 to-white'
                        : 'border-white/10 bg-gradient-to-r from-white/5 to-transparent'
                    }`}>
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className={`p-2 rounded-[10px] shrink-0 mt-0.5 border ${
                            (theme === 'light' || theme === 'passive')
                              ? 'bg-blue-50 text-[#007AFF] border-blue-200'
                              : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
                          }`}>
                            {renderSubjectIcon(subject.icon)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              {subject.is_pinned && (
                                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold flex items-center gap-0.5 border ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                                    : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                }`}>
                                  <Pin className="w-2.5 h-2.5 fill-amber-400" />
                                  <span>Pinned Subject</span>
                                </span>
                              )}

                              {/* Admin toggleable reply status badge */}
                              {subject.allow_replies === false ? (
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                }`}>
                                  <Lock className="w-3 h-3" />
                                  <span>Replies Turned Off by Admin</span>
                                </span>
                              ) : (
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1 ${
                                  (theme === 'light' || theme === 'passive')
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                }`}>
                                  <CheckCircle className="w-3 h-3" />
                                  <span>Open for Topics & Replies</span>
                                </span>
                              )}

                              <h3 className={`text-sm sm:text-base font-bold ${
                                (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                              }`}>
                                {subject.title}
                              </h3>
                            </div>

                            <p className={`text-xs mt-1 leading-relaxed ${
                              (theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'
                            }`}>
                              {subject.description}
                            </p>
                            <div className={`text-[10px] mt-1 flex items-center gap-2 ${
                              (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                            }`}>
                              <span>Started by <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'}>{subject.author_name}</strong> (Admin)</span>
                              <span>•</span>
                              <span>{new Date(subject.created_at).toLocaleDateString()}</span>
                              <span>•</span>
                              <span className={`font-mono ${(theme === 'light' || theme === 'passive') ? 'text-slate-700' : 'text-slate-300'}`}>{subjectThreads.length} topics</span>
                            </div>
                          </div>
                        </div>

                        {/* Subject Header Buttons: Admin Controls + User Start Topic */}
                        <div className="flex items-center gap-2 shrink-0 sm:self-start">
                          {/* Admin Subject Controls */}
                          {isAdmin && (
                            <div className={`flex items-center gap-1 p-1 rounded-[8px] border ${
                              (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/10'
                            }`}>
                              {/* Power to toggle replies */}
                              <button
                                type="button"
                                onClick={() => toggleSubjectReplies(subject.id)}
                                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                                  subject.allow_replies === false
                                    ? (theme === 'light' || theme === 'passive') ? 'bg-rose-100 text-rose-700 hover:bg-rose-200' : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                                    : (theme === 'light' || theme === 'passive') ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                                }`}
                                title="Admin power: Turn replies on/off for all users in this subject"
                              >
                                {subject.allow_replies === false ? (
                                  <>
                                    <Unlock className="w-3 h-3" />
                                    <span>Turn On Replies</span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3 h-3" />
                                    <span>Turn Off Replies</span>
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => togglePinSubject(subject.id)}
                                className={`p-1.5 rounded text-xs cursor-pointer ${
                                  subject.is_pinned
                                    ? 'text-amber-500'
                                    : (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-400 hover:text-white hover:bg-white/10'
                                }`}
                                title="Admin: Pin / Unpin Subject"
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditSubject(subject)}
                                className={`p-1.5 rounded text-xs cursor-pointer ${
                                  (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-200' : 'text-slate-400 hover:text-white hover:bg-white/10'
                                }`}
                                title="Admin: Edit Subject"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `Delete subject "${subject.title}" and its ${subjectThreads.length} topics?`
                                    )
                                  ) {
                                    deleteSubject(subject.id);
                                  }
                                }}
                                className={`p-1.5 rounded text-xs cursor-pointer ${
                                  (theme === 'light' || theme === 'passive') ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50' : 'text-slate-400 hover:text-rose-400 hover:bg-rose-500/20'
                                }`}
                                title="Admin: Delete Subject"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}

                          {/* Button to start topic under this subject */}
                          <button
                            type="button"
                            onClick={() => handleStartTopicInSubject(subject.id, subject.allow_replies)}
                            disabled={subject.allow_replies === false && !isAdmin}
                            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold shadow flex items-center gap-1.5 transition-all cursor-pointer ${
                              subject.allow_replies === false && !isAdmin
                                ? (theme === 'light' || theme === 'passive')
                                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                                  : 'bg-white/5 text-slate-500 cursor-not-allowed border border-white/5'
                                : 'bg-[#0A84FF] hover:bg-blue-600 text-white'
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            <span>
                              {subject.allow_replies === false && !isAdmin
                                ? 'Replies Turned Off'
                                : '+ Start Topic'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Latest Topics Section */}
                    <div className={`p-4 sm:p-5 space-y-3 ${
                      (theme === 'light' || theme === 'passive') ? 'bg-slate-50/60' : 'bg-black/20'
                    }`}>
                      <div className={`flex items-center justify-between text-xs font-mono uppercase tracking-wider pb-1 ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                      }`}>
                        <span>
                          {isExpanded
                            ? `All Topics in this Subject (${subjectThreads.length})`
                            : `Latest Topics (${displayedTopics.length} of ${subjectThreads.length})`}
                        </span>

                        {hasMoreTopics && (
                          <button
                            type="button"
                            onClick={() => toggleSubjectExpanded(subject.id)}
                            className="text-[#0A84FF] hover:underline flex items-center gap-1 text-[11px] cursor-pointer font-bold"
                          >
                            {isExpanded ? (
                              <>
                                <span>Show Latest 6 Only</span>
                                <ChevronUp className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              <>
                                <span>View All {subjectThreads.length} Topics</span>
                                <ChevronDown className="w-3.5 h-3.5" />
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {displayedTopics.length === 0 ? (
                        <div className={`p-4 rounded-[10px] text-center space-y-2 border ${
                          (theme === 'light' || theme === 'passive')
                            ? 'bg-white border-slate-200'
                            : 'bg-white/5 border-white/5'
                        }`}>
                          <p className={`text-xs ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                            No topics have been started in this subject yet.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleStartTopicInSubject(subject.id, subject.allow_replies)}
                            disabled={subject.allow_replies === false && !isAdmin}
                            className={`px-3 py-1.5 rounded-[6px] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border ${
                              (theme === 'light' || theme === 'passive')
                                ? 'bg-blue-50 text-[#0066CC] border-blue-200 hover:bg-blue-100'
                                : 'bg-[#0A84FF]/20 hover:bg-[#0A84FF]/30 text-[#409CFF] border-[#0A84FF]/30'
                            }`}
                          >
                            <Plus className="w-3 h-3" />
                            <span>Start the first topic</span>
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2.5">
                          {displayedTopics.map((topic) => {
                            const replyCount = topic.replies_count ?? Math.max(0, topic.posts.length - 1);
                            const lastPost = topic.posts[topic.posts.length - 1];

                            return (
                              <div
                                key={topic.id}
                                onClick={() => setActiveThreadId(topic.id)}
                                className={`p-3.5 rounded-[10px] border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group ${
                                  topic.is_pinned
                                    ? (theme === 'light' || theme === 'passive')
                                      ? 'bg-amber-50/70 border-amber-300/80 hover:border-amber-400 shadow-xs'
                                      : 'bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50'
                                    : (theme === 'light' || theme === 'passive')
                                    ? 'bg-white border-slate-200 hover:border-[#0A84FF] hover:bg-blue-50/30 shadow-xs'
                                    : 'bg-[#0B152B]/70 border-white/10 hover:border-[#0A84FF]/50 hover:bg-[#0B152B]'
                                }`}
                              >
                                <div className="flex items-start gap-3 min-w-0 flex-1">
                                  <img
                                    src={topic.author_avatar}
                                    alt={topic.author_name}
                                    className={`w-8 h-8 rounded-[8px] object-cover border shrink-0 mt-0.5 ${
                                      (theme === 'light' || theme === 'passive') ? 'border-slate-300' : 'border-white/10'
                                    }`}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      {topic.is_pinned && (
                                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold flex items-center gap-0.5 border ${
                                          (theme === 'light' || theme === 'passive')
                                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                                            : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                                        }`}>
                                          <Pin className="w-2.5 h-2.5 fill-amber-400" />
                                          <span>Pinned</span>
                                        </span>
                                      )}
                                      {topic.is_locked && (
                                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold flex items-center gap-0.5 border ${
                                          (theme === 'light' || theme === 'passive')
                                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                                            : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                        }`}>
                                          <Lock className="w-2.5 h-2.5" />
                                          <span>Locked</span>
                                        </span>
                                      )}
                                      <h4 className={`text-xs sm:text-sm font-bold truncate transition-colors ${
                                        (theme === 'light' || theme === 'passive') ? 'text-slate-900 group-hover:text-[#0A84FF]' : 'text-white group-hover:text-[#409CFF]'
                                      }`}>
                                        {topic.title}
                                      </h4>
                                    </div>

                                    <div className={`flex items-center gap-2 text-[10px] mt-1 flex-wrap ${
                                      (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                                    }`}>
                                      <span>
                                        Started by <strong className={(theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-200'}>{topic.author_name}</strong>
                                      </span>
                                      <span
                                        className={`text-[8px] font-bold px-1 rounded uppercase ${
                                          topic.author_role === 'admin'
                                            ? (theme === 'light' || theme === 'passive') ? 'bg-amber-100 text-amber-800' : 'bg-amber-500/20 text-amber-300'
                                            : topic.author_role === 'creator'
                                            ? (theme === 'light' || theme === 'passive') ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-500/20 text-emerald-300'
                                            : (theme === 'light' || theme === 'passive') ? 'bg-slate-100 text-slate-700' : 'bg-white/10 text-slate-300'
                                        }`}
                                      >
                                        {topic.author_role}
                                      </span>
                                      <span>•</span>
                                      <span>{new Date(topic.created_at).toLocaleDateString()}</span>
                                      {lastPost && (
                                        <>
                                          <span>•</span>
                                          <span>
                                            Active {new Date(topic.last_post_at || lastPost.created_at).toLocaleDateString()}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                {/* Right Side: Reply count bubble + Admin topic controls */}
                                <div className="flex items-center gap-3 shrink-0 sm:justify-end">
                                  <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-[6px] border ${
                                    (theme === 'light' || theme === 'passive')
                                      ? 'bg-slate-100 text-slate-800 border-slate-200'
                                      : 'bg-white/5 text-slate-200 border-white/10'
                                  }`}>
                                    <MessageCircle className="w-3.5 h-3.5 text-[#0A84FF]" />
                                    <span className="font-bold">{replyCount}</span>
                                    <span className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>replies</span>
                                  </div>

                                  {/* Admin Quick Topic Moderation */}
                                  {isAdmin && (
                                    <div
                                      className={`flex items-center gap-1 p-1 rounded-[6px] border ${
                                        (theme === 'light' || theme === 'passive') ? 'bg-slate-100 border-slate-200' : 'bg-black/40 border-white/10'
                                      }`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => togglePinThread(topic.id)}
                                        className={`p-1 rounded text-xs transition-colors ${
                                          topic.is_pinned
                                            ? 'text-amber-500'
                                            : (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-200' : 'text-slate-500 hover:text-white hover:bg-white/10'
                                        }`}
                                        title="Pin / Unpin topic"
                                      >
                                        <Pin className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => toggleLockThread(topic.id)}
                                        className={`p-1 rounded text-xs transition-colors ${
                                          topic.is_locked
                                            ? 'text-rose-500'
                                            : (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-200' : 'text-slate-500 hover:text-white hover:bg-white/10'
                                        }`}
                                        title="Lock / Unlock topic"
                                      >
                                        <Lock className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (window.confirm(`Delete topic "${topic.title}"?`)) {
                                            deleteThread(topic.id);
                                          }
                                        }}
                                        className={`p-1 rounded text-xs transition-colors ${
                                          (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50' : 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/20'
                                        }`}
                                        title="Delete topic"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Admin Subject Modal (Create / Edit Subject) */}
      {isSubjectModalOpen && (
        <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className={`w-full max-w-md border rounded-[14px] shadow-2xl overflow-hidden flex flex-col transition-colors ${
            (theme === 'light' || theme === 'passive')
              ? 'bg-white border-slate-200 text-slate-900 shadow-slate-200/50'
              : 'bg-[#070D1B] border-white/20 text-white'
          }`}>
            <div className={`p-4 border-b flex items-center justify-between transition-colors ${
              (theme === 'light' || theme === 'passive')
                ? 'border-slate-200 bg-slate-50 text-slate-900'
                : 'border-white/10 bg-gradient-to-r from-[#0B152B] to-[#070D1B] text-white'
            }`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-[8px] border ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                }`}>
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`text-sm font-bold ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}>
                    {editingSubject ? 'Edit Subject' : `New Subject in ${activeRoom.name}`}
                  </h3>
                  <p className={`text-[11px] ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                  }`}>
                    Admin control: start subjects and manage reply permissions
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSubjectModalOpen(false)}
                className={`p-1.5 rounded transition-colors cursor-pointer ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-slate-800 hover:bg-slate-100' : 'text-slate-400 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubject} className="p-4 sm:p-5 space-y-4">
              <div>
                <label className={`block text-[11px] font-mono uppercase tracking-wider mb-1 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  Subject Title
                </label>
                <input
                  type="text"
                  required
                  value={subjectTitle}
                  onChange={(e) => setSubjectTitle(e.target.value)}
                  placeholder="e.g. 2026 Desktop Aesthetics & Setups"
                  className={`w-full px-3 py-2 rounded-[8px] border text-xs focus:outline-none focus:border-[#0A84FF] transition-all ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                      : 'bg-black/60 border-white/15 text-white placeholder-slate-500'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-mono uppercase tracking-wider mb-1 ${
                  (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                }`}>
                  Description / Purpose
                </label>
                <textarea
                  required
                  rows={3}
                  value={subjectDescription}
                  onChange={(e) => setSubjectDescription(e.target.value)}
                  placeholder="Explain what topics and discussions belong inside this subject..."
                  className={`w-full p-3 rounded-[8px] border text-xs focus:outline-none focus:border-[#0A84FF] resize-none transition-all ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                      : 'bg-black/60 border-white/15 text-white placeholder-slate-500'
                  }`}
                />
              </div>

              {/* Admin Power: Allow Replies Switch */}
              <div className={`p-3 rounded-[10px] border flex items-center justify-between gap-3 ${
                (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'
              }`}>
                <div>
                  <div className={`text-xs font-bold flex items-center gap-1.5 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                  }`}>
                    {subjectAllowReplies ? (
                      <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-rose-500" />
                    )}
                    <span>Allow Topics & Replies</span>
                  </div>
                  <div className={`text-[10px] mt-0.5 ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                  }`}>
                    {subjectAllowReplies
                      ? 'All club members can start topics and reply.'
                      : 'Locked by Admin: Non-admins cannot start topics or reply.'}
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={subjectAllowReplies}
                    onChange={(e) => setSubjectAllowReplies(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-400 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              <div className={`flex items-center justify-end gap-2 pt-2 border-t ${
                (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
              }`}>
                <button
                  type="button"
                  onClick={() => setIsSubjectModalOpen(false)}
                  className={`px-3.5 py-1.5 rounded-[8px] text-xs font-semibold cursor-pointer transition-colors ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                      : 'bg-white/10 hover:bg-white/15 text-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-[8px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow cursor-pointer transition-colors"
                >
                  {editingSubject ? 'Save Changes' : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Start Topic Modal with preselected subject */}
      <CreateClubhouseThreadModal
        isOpen={isNewThreadModalLocalOpen}
        onClose={() => {
          setIsNewThreadModalLocalOpen(false);
          setTargetSubjectForNewThread(null);
        }}
        defaultRoomId={activeRoom.id}
        defaultSubjectId={targetSubjectForNewThread || undefined}
      />

      {/* Lightbox Modal for Full Size Attached Images */}
      {previewLightboxUrl && (
        <div
          className="fixed inset-0 z-[140] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-150"
          onClick={() => setPreviewLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-black/70 text-white hover:bg-white/20"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={previewLightboxUrl}
            alt="Expanded attachment"
            className="max-w-[95vw] max-h-[92vh] object-contain rounded-[8px] shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
