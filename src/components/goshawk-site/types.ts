export type GoshawkPageId =
  | 'home'
  | 'download'
  | 'install'
  | 'features'
  | 'faqs'
  | 'forum'
  | 'account';

export type GoshawkUserRole = 'admin' | 'moderator' | 'member';

export interface GoshawkUser {
  id: string;
  name: string;
  email: string;
  role: GoshawkUserRole;
  bio: string;
  hardwareSpecs: string;
  createdAt: string;
}

export interface GoshawkReleaseInfo {
  version: string;
  codename: string;
  architecture: string;
  desktop: string;
  kernel: string;
  isoFilename: string;
  r2MirrorHost: string;
  r2IsoUrl: string;
  r2TorrentUrl: string;
  r2Sha256Url: string;
  pauseState: {
    paused: boolean;
    title: string;
    message: string;
    estimatedReturn: string;
  };
}

export type GoshawkForumCategory = string;

export interface GoshawkForumTopic {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  displayOrder: number;
  createdAt?: string;
  updatedAt?: string;
  canEdit?: boolean;
}

export interface GoshawkForumThread {
  id: string;
  category: GoshawkForumCategory;
  title: string;
  body: string;
  hardwareInfo: string | null;
  authorName: string;
  authorRole: string;
  isPinned: boolean;
  isLocked: boolean;
  isSolved: boolean;
  acceptedReplyId: string | null;
  views: number;
  helpfulCount: number;
  repliesCount: number;
  createdAt: string;
  updatedAt: string;
  editedAt?: string | null;
  editedByName?: string | null;
  canModerate: boolean;
  isOwner: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

export interface GoshawkForumReply {
  id: string;
  threadId: string;
  body: string;
  authorName: string;
  authorRole: string;
  helpfulCount: number;
  createdAt: string;
  editedAt?: string | null;
  editedByName?: string | null;
  isOwner?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

export const FORUM_CATEGORY_META: Record<
  GoshawkForumCategory,
  { label: string; shortLabel: string; description: string }
> = {
  installation: {
    label: 'Installation & Keeping Windows',
    shortLabel: 'Installation',
    description: 'Making a USB stick, starting from USB, installing Goshawk OS, and keeping Windows alongside it.',
  },
  gaming: {
    label: 'Games & Graphics',
    shortLabel: 'Gaming',
    description: 'Playing Steam and PC games, controllers, graphics settings, and smooth frame rates.',
  },
  'control-centre': {
    label: 'Apps & System Settings',
    shortLabel: 'Apps & Settings',
    description: 'Installing and removing programs with Condor, Merlin Assistant, Vulture, Lyrebird, sound, printers, and Wi-Fi.',
  },
  themes: {
    label: 'Looks, Themes & Desktop',
    shortLabel: 'Themes',
    description: 'Switching light or dark styles, moving the taskbar, wallpapers, and personalizing your screen.',
  },
  bugs: {
    label: 'Report a Problem',
    shortLabel: 'Problems & Fixes',
    description: 'Share something that did not work as expected so we can help fix it.',
  },
  showcase: {
    label: 'Tips & Desktop Showcase',
    shortLabel: 'Tips & Showcase',
    description: 'Share your favorite everyday apps, helpful tips, and screenshots of your desktop.',
  },
};

export function isDedicatedGoshawkHost(): boolean {
  return true;
}

export function getGoshawkBasePrefix(): string {
  return '';
}

export function buildGoshawkPath(page: GoshawkPageId, threadId?: string | null): string {
  const prefix = getGoshawkBasePrefix();
  if (page === 'home') return prefix || '/';
  if (page === 'forum' && threadId) {
    return `${prefix}/forum/${encodeURIComponent(threadId)}`;
  }
  return `${prefix}/${page}`;
}

export function parseGoshawkRoute(pathname: string): {
  page: GoshawkPageId;
  threadId: string | null;
} {
  let clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const lower = clean.toLowerCase();

  if (lower === '/goshawk' || lower === '/apexos') {
    return { page: 'home', threadId: null };
  }
  if (lower.startsWith('/goshawk/')) {
    clean = clean.slice('/goshawk'.length);
  } else if (lower.startsWith('/apexos/')) {
    clean = clean.slice('/apexos'.length);
  }

  const segs = clean.split('/').filter(Boolean);
  const first = (segs[0] || '').toLowerCase();

  if (first === 'download' || first === 'downloads') return { page: 'download', threadId: null };
  if (first === 'install' || first === 'installation') return { page: 'install', threadId: null };
  if (first === 'features' || first === 'manual' || first === 'docs') return { page: 'features', threadId: null };
  if (first === 'faqs' || first === 'faq') return { page: 'faqs', threadId: null };
  if (first === 'account' || first === 'staff' || first === 'admin') {
    return { page: 'account', threadId: null };
  }
  if (first === 'forum' || first === 'support') {
    return { page: 'forum', threadId: segs[1] ? decodeURIComponent(segs[1]) : null };
  }

  return { page: 'home', threadId: null };
}

export function formatRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
