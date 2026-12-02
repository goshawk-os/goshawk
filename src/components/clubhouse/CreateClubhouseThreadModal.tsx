import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { CLUBHOUSE_ROOMS } from './clubhouseRooms';
import { uploadClubhouseImageFile } from '../../services/storageService';
import {
  X,
  Plus,
  Image as ImageIcon,
  Link as LinkIcon,
  Sparkles,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultRoomId?: string;
  defaultSubjectId?: string;
}

export const CreateClubhouseThreadModal: React.FC<Props> = ({
  isOpen,
  onClose,
  defaultRoomId = 'lobby',
  defaultSubjectId,
}) => {
  const { createThread, forumSubjects, currentUser, setIsAuthModalOpen, setAuthModalTab, showToast, theme } = useApp();

  const [selectedRoomId, setSelectedRoomId] = useState(
    CLUBHOUSE_ROOMS.some((r) => r.id === defaultRoomId) ? defaultRoomId : 'lobby'
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(defaultSubjectId || '');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [isUrlInputOpen, setIsUrlInputOpen] = useState(false);
  const [externalUrl, setExternalUrl] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync selectedRoomId or defaultSubjectId if modal opens with new defaults
  React.useEffect(() => {
    if (defaultRoomId && CLUBHOUSE_ROOMS.some((r) => r.id === defaultRoomId)) {
      setSelectedRoomId(defaultRoomId);
    }
    if (defaultSubjectId) {
      setSelectedSubjectId(defaultSubjectId);
    }
  }, [defaultRoomId, defaultSubjectId, isOpen]);

  // Available subjects in the selected room
  const roomSubjects = forumSubjects.filter((s) => s.room_id === selectedRoomId);

  // Keep selectedSubjectId aligned with room
  React.useEffect(() => {
    if (roomSubjects.length > 0) {
      const match = roomSubjects.find((s) => s.id === selectedSubjectId);
      if (!match) {
        setSelectedSubjectId(roomSubjects[0].id);
      }
    }
  }, [selectedRoomId, roomSubjects, selectedSubjectId]);

  if (!isOpen) return null;

  const activeRoom = CLUBHOUSE_ROOMS.find((r) => r.id === selectedRoomId) || CLUBHOUSE_ROOMS[0];
  const activeSubject = roomSubjects.find((s) => s.id === selectedSubjectId) || roomSubjects[0];
  const isRepliesLocked = activeSubject && activeSubject.allow_replies === false && currentUser?.role !== 'admin';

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
    if (!externalUrl.trim()) return;
    const clean = externalUrl.trim();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      showToast({
        type: 'error',
        title: 'Invalid URL',
        message: 'Please enter a valid image URL starting with http:// or https://',
      });
      return;
    }
    setAttachedImages((prev) => [...prev, clean]);
    setExternalUrl('');
    setIsUrlInputOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setAuthModalTab('login');
      setIsAuthModalOpen(true);
      return;
    }
    if (!title.trim() || !content.trim()) {
      showToast({
        type: 'warning',
        title: 'Incomplete Fields',
        message: 'Please provide both a discussion title and message.',
      });
      return;
    }

    if (isRepliesLocked) {
      showToast({
        type: 'error',
        title: 'Replies Turned Off',
        message: 'The Administrator has turned off replies and topics in this subject.',
      });
      return;
    }

    createThread(
      selectedSubjectId || (activeSubject?.id ?? 'subj-lobby-welcome'),
      title.trim(),
      content.trim(),
      attachedImages.length > 0 ? attachedImages : undefined,
      activeRoom.subtopicId,
      selectedRoomId
    );

    setTitle('');
    setContent('');
    setAttachedImages([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className={`w-full max-w-xl border rounded-[14px] shadow-2xl overflow-hidden flex flex-col transition-colors ${
        (theme === 'light' || theme === 'passive')
          ? 'bg-white border-slate-200 text-slate-900 shadow-slate-200/50'
          : 'bg-[#070D1B] border-white/20 text-white'
      }`}>
        {/* Modal Header */}
        <div className={`p-4 border-b flex items-center justify-between transition-colors ${
          (theme === 'light' || theme === 'passive')
            ? 'border-slate-200 bg-slate-50 text-slate-900'
            : 'border-white/10 bg-gradient-to-r from-[#0B152B] to-[#070D1B] text-white'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-[8px] border ${
              (theme === 'light' || theme === 'passive')
                ? 'bg-blue-50 text-[#007AFF] border-blue-200'
                : 'bg-[#0A84FF]/20 text-[#409CFF] border-[#0A84FF]/30'
            }`}>
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`text-sm sm:text-base font-bold ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
              }`}>
                New Clubhouse Discussion
              </h3>
              <p className={`text-[11px] ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-300'
              }`}>
                Choose room &amp; subject to share your topic with members
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-[6px] transition-colors cursor-pointer ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-400 hover:text-slate-900 hover:bg-slate-100' : 'text-slate-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          {/* Room Selection Pills */}
          <div>
            <label className={`block text-[11px] font-mono uppercase tracking-wider mb-1.5 ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
            }`}>
              1. Select Clubhouse Room
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CLUBHOUSE_ROOMS.map((room) => {
                const isSelected = room.id === selectedRoomId;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`p-2.5 rounded-[10px] border text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      isSelected
                        ? (theme === 'light' || theme === 'passive')
                          ? 'bg-blue-50/80 border-[#0A84FF] shadow-xs'
                          : 'bg-[#0A84FF]/20 border-[#0A84FF] shadow'
                        : (theme === 'light' || theme === 'passive')
                        ? 'bg-slate-50 border-slate-200 hover:border-slate-300 hover:bg-slate-100/70'
                        : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-xl">{room.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className={`text-xs font-bold truncate ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'
                      }`}>{room.name}</div>
                      <div className={`text-[10px] truncate ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                      }`}>
                        {room.id === 'lobby'
                          ? 'Introductions & Welcome'
                          : room.id === 'main-hall'
                          ? 'Wallpapers & Setups'
                          : room.id === 'kitchen'
                          ? 'Ideas & Suggestions'
                          : 'Bug Reports & Fixes'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject Selection */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={`block text-[11px] font-mono uppercase tracking-wider ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
              }`}>
                2. Select Subject in {activeRoom.name}
              </label>
              <span className={`text-[10px] ${(theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'}`}>
                Started by Admin
              </span>
            </div>

            {roomSubjects.length === 0 ? (
              <div className="p-3 rounded-[8px] bg-amber-500/10 border border-amber-500/20 text-xs text-amber-500 font-medium">
                No subjects created in this room yet. Only an Administrator can start a subject.
              </div>
            ) : (
              <div className="space-y-1.5">
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className={`w-full px-3 py-2 rounded-[8px] border text-xs focus:outline-none focus:border-[#0A84FF] ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-black/60 border-white/20 text-white'
                  }`}
                >
                  {roomSubjects.map((subj) => (
                    <option key={subj.id} value={subj.id}>
                      {subj.title} {subj.allow_replies === false ? '(🔒 Replies Disabled by Admin)' : ''}
                    </option>
                  ))}
                </select>

                {activeSubject && (
                  <div className={`p-2.5 rounded-[8px] border flex items-start gap-2 ${
                    (theme === 'light' || theme === 'passive')
                      ? 'bg-slate-50 border-slate-200'
                      : 'bg-white/5 border-white/10'
                  }`}>
                    <div className="min-w-0 flex-1">
                      <div className={`text-[11px] font-semibold ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-800' : 'text-slate-300'
                      }`}>
                        {activeSubject.title}
                      </div>
                      <div className={`text-[10px] mt-0.5 line-clamp-2 ${
                        (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                      }`}>
                        {activeSubject.description}
                      </div>
                    </div>
                    {activeSubject.allow_replies === false ? (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                        🔒 Replies Off
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                        Open
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {isRepliesLocked && (
              <div className="mt-2 p-2 rounded-[8px] bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px]">
                🔒 The Administrator has turned off replies and new topics in this subject. Please choose another subject or contact an admin.
              </div>
            )}
          </div>

          {/* Title */}
          <div>
            <label className={`block text-[11px] font-mono uppercase tracking-wider mb-1.5 ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
            }`}>
              Discussion Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                selectedRoomId === 'kitchen'
                  ? 'e.g. Idea: Add Dual-Screen Superultrawide category...'
                  : selectedRoomId === 'garage'
                  ? 'e.g. Bug: Image download timeout on Firefox...'
                  : selectedRoomId === 'lobby'
                  ? 'e.g. Hello from Tokyo! Running dual 4K OLEDs...'
                  : 'e.g. Favorite minimal OLED wallpapers for dark mode...'
              }
              className={`w-full px-3 py-2 rounded-[8px] border text-xs focus:outline-none focus:border-[#0A84FF] transition-all ${
                (theme === 'light' || theme === 'passive')
                  ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  : 'bg-black/60 border-white/15 text-white placeholder-slate-500'
              }`}
            />
          </div>

          {/* Content */}
          <div>
            <label className={`block text-[11px] font-mono uppercase tracking-wider mb-1.5 ${
              (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
            }`}>
              Initial Message
            </label>
            <textarea
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              placeholder="Write your discussion details, setup specifications, or feedback here..."
              className={`w-full p-3 rounded-[8px] border text-xs focus:outline-none focus:border-[#0A84FF] resize-none transition-all ${
                (theme === 'light' || theme === 'passive')
                  ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  : 'bg-black/60 border-white/15 text-white placeholder-slate-500'
              }`}
            />
          </div>

          {/* Attached Images */}
          {attachedImages.length > 0 && (
            <div className={`p-2.5 rounded-[8px] border space-y-1.5 ${
              (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-slate-200' : 'bg-black/40 border-white/10'
            }`}>
              <div className={`text-[10px] font-mono uppercase tracking-wider ${
                (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
              }`}>
                Attached Images ({attachedImages.length})
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {attachedImages.map((img, i) => (
                  <div key={i} className={`relative w-16 h-16 rounded-[6px] overflow-hidden border ${
                    (theme === 'light' || theme === 'passive') ? 'border-slate-300' : 'border-white/20'
                  }`}>
                    <img src={img} alt="preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setAttachedImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-rose-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* External URL Drawer */}
          {isUrlInputOpen && (
            <div className={`p-2.5 rounded-[8px] border flex items-center gap-2 ${
              (theme === 'light' || theme === 'passive') ? 'bg-slate-50 border-blue-300' : 'bg-black/60 border-[#0A84FF]/40'
            }`}>
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="Paste external image URL..."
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
                className="px-3 py-1.5 rounded-[6px] bg-[#0A84FF] text-white text-xs font-bold cursor-pointer"
              >
                Attach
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

          {/* Action Row */}
          <div className={`flex items-center justify-between pt-2 border-t ${
            (theme === 'light' || theme === 'passive') ? 'border-slate-200' : 'border-white/10'
          }`}>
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
                onClick={() => setIsUrlInputOpen(!isUrlInputOpen)}
                className={`px-2.5 py-1.5 rounded-[6px] text-xs border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border-white/10'
                }`}
              >
                <LinkIcon className="w-3.5 h-3.5 text-[#0A84FF]" />
                <span>Link Image URL</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className={`px-3 py-1.5 rounded-[6px] text-xs cursor-pointer transition-colors ${
                  (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300 border border-transparent'
                }`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-[8px] bg-[#0A84FF] hover:bg-blue-600 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>Publish to Room</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
