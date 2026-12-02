import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { CLUBHOUSE_ROOMS } from './clubhouse/clubhouseRooms';
import { ClubhouseThreadPanel } from './clubhouse/ClubhouseThreadPanel';
import { CreateClubhouseThreadModal } from './clubhouse/CreateClubhouseThreadModal';
import {
  MessagesSquare,
  Plus,
  ChevronRight,
} from 'lucide-react';

export const CommunityForum: React.FC = () => {
  const {
    forumThreads,
    setActiveSubtopicId,
    activeThreadId,
    setActiveThreadId,
    activeRoomId,
    setActiveRoomId,
    theme,
    currentUser,
    setIsAuthModalOpen,
    setAuthModalTab,
    showToast,
  } = useApp();

  const [isNewThreadModalOpen, setIsNewThreadModalOpen] = useState(false);

  const handleOpenNewThreadModal = () => {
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
    setIsNewThreadModalOpen(true);
  };

  // Fallback to lobby if room id is unset or legacy
  const effectiveRoomId =
    !activeRoomId || !CLUBHOUSE_ROOMS.some((r) => r.id === activeRoomId)
      ? 'lobby'
      : activeRoomId;

  // Compute thread counts per room / channel
  const threadCounts = useMemo(() => {
    const counts: Record<string, number> = { all: forumThreads.length };
    forumThreads.forEach((t) => {
      const subKey = t.subtopic_id || t.subject_id || 'general';
      counts[subKey] = (counts[subKey] || 0) + 1;
      if (t.room_id) {
        counts[`room:${t.room_id}`] = (counts[`room:${t.room_id}`] || 0) + 1;
      }
    });
    return counts;
  }, [forumThreads]);

  // Handle channel selection: maps room to active subtopic
  const handleSelectRoom = (roomId: string) => {
    setActiveRoomId(roomId);
    setActiveThreadId(null);
    const room = CLUBHOUSE_ROOMS.find((r) => r.id === roomId);
    if (room) {
      setActiveSubtopicId(room.subtopicId);
    }
  };

  const activeRoom = CLUBHOUSE_ROOMS.find((r) => r.id === effectiveRoomId) || CLUBHOUSE_ROOMS[0];
  const activeThread = activeThreadId ? forumThreads.find((t) => t.id === activeThreadId) : null;

  return (
    <div className="w-full space-y-4">
      {/* Top Clubhouse Header Bar */}
      <div className="vault-panel p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/15">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#0A84FF]/20 border border-[#0A84FF]/40 text-[#409CFF] flex items-center justify-center shrink-0 shadow-lg">
            <MessagesSquare className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className={`text-base sm:text-lg font-bold tracking-tight ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
                The Clubhouse
              </h1>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold bg-[#0A84FF]/20 text-[#409CFF] border border-[#0A84FF]/30">
                COMMUNITY FORUM
              </span>
            </div>
            <p className={`text-xs mt-0.5 ${(theme === 'light' || theme === 'passive') ? 'text-slate-600' : 'text-slate-300'}`}>
              Choose a forum channel below to browse subjects, share setups, and join community discussions
            </p>
          </div>
        </div>

        {/* New Discussion CTA */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={handleOpenNewThreadModal}
            className="px-3.5 py-2 rounded-[8px] bg-[#0A84FF] hover:bg-blue-600 text-white text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Plus className="w-3.5 h-3.5 stroke-[3]" />
            <span>New Discussion</span>
          </button>
        </div>
      </div>

      {/* Guest Sneak Peek Welcome Banner */}
      {!currentUser && (
        <div className={`px-4 py-2.5 rounded-[10px] border flex flex-wrap items-center justify-between gap-2 text-xs ${
          (theme === 'light' || theme === 'passive')
            ? 'bg-blue-50 border-blue-200 text-slate-800'
            : 'bg-[#0A84FF]/10 border-[#0A84FF]/30 text-slate-200'
        }`}>
          <span>
            <strong className={(theme === 'light' || theme === 'passive') ? 'text-[#1D4ED8]' : 'text-[#409CFF]'}>Guest Sneak Peek:</strong>{' '}
            Browse every Clubhouse channel and read threads freely. Join free to start discussions or reply.
          </span>
          <button
            type="button"
            onClick={() => {
              setAuthModalTab('signup');
              setIsAuthModalOpen(true);
            }}
            className="px-3 py-1 rounded-[7px] bg-[#0A84FF] hover:bg-[#0071E3] text-white font-bold text-[11px] cursor-pointer whitespace-nowrap"
          >
            Join Club Free
          </button>
        </div>
      )}

      {/* Forum Channel Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {CLUBHOUSE_ROOMS.map((room) => {
          const isActive = room.id === effectiveRoomId;
          const count = threadCounts[`room:${room.id}`] ?? threadCounts[room.subtopicId] ?? 0;
          const shortSubtitle = room.tagline.split('•')[0]?.trim() || room.tagline;

          return (
            <button
              key={room.id}
              type="button"
              onClick={() => handleSelectRoom(room.id)}
              className={`p-3 rounded-[12px] border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                isActive
                  ? (theme === 'light' || theme === 'passive')
                    ? 'bg-blue-50/90 border-[#0A84FF] shadow-sm'
                    : 'bg-[#0A84FF]/15 border-[#0A84FF] shadow-lg shadow-[#0A84FF]/10'
                  : (theme === 'light' || theme === 'passive')
                  ? 'bg-white/95 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  : 'bg-[#0B152B]/70 border-white/10 hover:border-white/25 hover:bg-[#0B152B]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-9 h-9 rounded-[9px] flex items-center justify-center text-lg shrink-0 border"
                  style={{
                    backgroundColor: `${room.color}18`,
                    borderColor: `${room.color}40`,
                  }}
                >
                  {room.icon}
                </div>
                <div className="min-w-0">
                  <div className={`text-xs sm:text-sm font-bold truncate ${
                    isActive
                      ? (theme === 'light' || theme === 'passive') ? 'text-[#0066CC]' : 'text-white'
                      : (theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-slate-100'
                  }`}>
                    {room.name}
                  </div>
                  <div className={`text-[11px] truncate ${
                    (theme === 'light' || theme === 'passive') ? 'text-slate-500' : 'text-slate-400'
                  }`}>
                    {shortSubtitle}
                  </div>
                </div>
              </div>

              <span
                className={`text-[11px] font-mono px-2 py-0.5 rounded-full font-bold shrink-0 border ${
                  isActive
                    ? 'bg-[#0A84FF] text-white border-[#0A84FF]'
                    : (theme === 'light' || theme === 'passive')
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-black/40 text-slate-300 border-white/10'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Forum Breadcrumbs */}
      <div className="vault-panel px-3.5 py-2.5 flex items-center gap-2 text-xs flex-wrap">
        <button
          type="button"
          onClick={() => handleSelectRoom(effectiveRoomId)}
          className={`cursor-pointer font-semibold ${
            !activeThread
              ? (theme === 'light' || theme === 'passive') ? 'text-[#0066CC]' : 'text-[#409CFF]'
              : (theme === 'light' || theme === 'passive') ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
          }`}
        >
          Clubhouse Forum
        </button>

        <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
        <button
          type="button"
          onClick={() => setActiveThreadId(null)}
          className={`cursor-pointer ${
            !activeThread
              ? 'text-[#0A84FF] font-bold'
              : (theme === 'light' || theme === 'passive') ? 'text-slate-600 hover:text-slate-900' : 'text-slate-300 hover:text-white'
          }`}
        >
          {activeRoom.name}
        </button>

        {activeThread && (
          <>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            <span className={`font-bold truncate max-w-md ${(theme === 'light' || theme === 'passive') ? 'text-slate-900' : 'text-white'}`}>
              {activeThread.title}
            </span>
          </>
        )}
      </div>

      {/* Standard Clubhouse Forum Thread & Subject Panel */}
      <ClubhouseThreadPanel
        activeRoomId={effectiveRoomId}
        onSelectRoom={handleSelectRoom}
        onOpenNewThreadModal={handleOpenNewThreadModal}
      />

      {/* New Clubhouse Thread Modal */}
      <CreateClubhouseThreadModal
        isOpen={isNewThreadModalOpen}
        onClose={() => setIsNewThreadModalOpen(false)}
        defaultRoomId={effectiveRoomId}
      />
    </div>
  );
};
