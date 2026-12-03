import express, { type Request } from 'express';
import crypto from 'crypto';
import { getDB } from './db';
import {
  getVerifiedGoshawkUser,
  requireGoshawkAuth,
  requireGoshawkAdmin,
  type GoshawkAuthedRequest,
  type GoshawkUserRecord,
} from './goshawkAuth';

const DEFAULT_GOSHAWK_TOPICS = [
  {
    id: 'installation',
    label: 'Installation & Keeping Windows',
    shortLabel: 'Installation',
    description:
      'Making a USB stick, starting from USB, installing Goshawk OS, and keeping Windows alongside it.',
    displayOrder: 10,
  },
  {
    id: 'gaming',
    label: 'Games & Graphics',
    shortLabel: 'Gaming',
    description: 'Playing Steam and PC games, NVIDIA/AMD drivers, controllers, and smooth frame rates.',
    displayOrder: 20,
  },
  {
    id: 'control-centre',
    label: 'Apps & System Settings',
    shortLabel: 'Apps & Settings',
    description:
      'Installing and removing apps with Condor, Mockingbird Windows VMs, Merlin Assistant, Vulture, Lyrebird, and settings.',
    displayOrder: 30,
  },
  {
    id: 'themes',
    label: 'Looks, Themes & Desktop',
    shortLabel: 'Themes',
    description: 'Switching light or dark styles, Goshawk Coast dock, wallpapers, and personalizing your screen.',
    displayOrder: 40,
  },
  {
    id: 'bugs',
    label: 'Report a Problem',
    shortLabel: 'Problems & Fixes',
    description: 'Release notes, crash logs, overlay updates, and verified fixes.',
    displayOrder: 50,
  },
  {
    id: 'showcase',
    label: 'Tips & Desktop Showcase',
    shortLabel: 'Tips & Showcase',
    description: 'Share your favorite everyday apps, helpful tips, and screenshots of your desktop.',
    displayOrder: 60,
  },
];

const writeBuckets = new Map<string, number[]>();

function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = writeBuckets.get(key) || [];
  const recent = prev.filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    writeBuckets.set(key, recent);
    return true;
  }
  recent.push(now);
  writeBuckets.set(key, recent);
  return false;
}

function getClientIp(req: Request): string {
  const xff = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  return xff || req.ip || req.socket?.remoteAddress || 'unknown';
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function getVoterKey(req: Request, viewer: GoshawkUserRecord | null): string {
  if (viewer) return `gu:${viewer.id}`;
  const ip = getClientIp(req);
  const ua = String(req.headers['user-agent'] || '').slice(0, 120);
  return `gg:${sha256Hex(`${ip}|${ua}`).slice(0, 24)}`;
}

function slugifyTopicId(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

let schemaInitialized = false;

function ensureGoshawkForumSchema(): void {
  if (schemaInitialized) return;
  const db = getDB();
  db.exec(`
    CREATE TABLE IF NOT EXISTS goshawk_forum_topics (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      short_label TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 100,
      created_by_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goshawk_forum_threads (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      hardware_info TEXT,
      author_id TEXT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL DEFAULT 'member',
      owner_token_hash TEXT,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      is_locked INTEGER NOT NULL DEFAULT 0,
      is_solved INTEGER NOT NULL DEFAULT 0,
      accepted_reply_id TEXT,
      views INTEGER NOT NULL DEFAULT 0,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      replies_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      edited_at TEXT,
      edited_by_name TEXT
    );

    CREATE TABLE IF NOT EXISTS goshawk_forum_replies (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      body TEXT NOT NULL,
      author_id TEXT,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL DEFAULT 'member',
      helpful_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      edited_at TEXT,
      edited_by_name TEXT,
      FOREIGN KEY (thread_id) REFERENCES goshawk_forum_threads(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS goshawk_forum_votes (
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      voter_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (target_type, target_id, voter_key)
    );

    CREATE INDEX IF NOT EXISTS idx_goshawk_topics_order
      ON goshawk_forum_topics(display_order ASC, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_goshawk_threads_cat_updated
      ON goshawk_forum_threads(category, is_pinned DESC, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_goshawk_replies_thread
      ON goshawk_forum_replies(thread_id, created_at ASC);
  `);

  const topicCount = (
    db.prepare('SELECT COUNT(*) as cnt FROM goshawk_forum_topics').get() as { cnt: number }
  ).cnt;
  if (topicCount === 0) {
    const nowIso = new Date().toISOString();
    const insertTopic = db.prepare(`
      INSERT OR IGNORE INTO goshawk_forum_topics (
        id, label, short_label, description, display_order, created_by_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)
    `);
    const txTopics = db.transaction(() => {
      for (const topic of DEFAULT_GOSHAWK_TOPICS) {
        insertTopic.run(
          topic.id,
          topic.label,
          topic.shortLabel,
          topic.description,
          topic.displayOrder,
          nowIso,
          nowIso
        );
      }
    });
    txTopics();
  }

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM goshawk_forum_threads')
    .get() as { cnt: number };
  if (countRow.cnt === 0) {
    seedInitialThreads();
  }
  schemaInitialized = true;
}

function seedInitialThreads(): void {
  const db = getDB();
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

  const seeds = [
    {
      id: 'kft-welcome-support',
      category: 'installation',
      title: 'Welcome to Goshawk OS Support — How to get fast help & share system info',
      body:
        'Welcome to the official Goshawk OS community support forum.\n\nTo help contributors diagnose hardware, GPU driver, or dual-boot questions quickly:\n1. Open System Settings -> About Goshawk OS -> click "Copy System Info".\n2. Paste the output into your Goshawk OS Account Profile or directly into the Hardware Specs field when creating a post.\n3. Mention whether you installed from the full ISO, Guided USB Creator, or on top of an existing Arch/CachyOS installation.\n\nOnce someone solves your issue, click "Mark as Solution" on their reply so future switchers can jump straight to the verified fix.',
      authorName: 'Goshawk Team',
      authorRole: 'admin',
      isPinned: true,
      isSolved: false,
      acceptedReplyId: null as string | null,
      hardwareInfo: null as string | null,
      views: 1482,
      helpfulCount: 64,
      createdAt: hoursAgo(240),
      updatedAt: hoursAgo(18),
      replies: [
        {
          id: 'gfr-welcome-1',
          body: 'Quick tip for anyone booting the Live USB for the first time: you can test Wi-Fi, Bluetooth, display scaling, and Steam directly in the live desktop before touching your internal drive.',
          authorName: 'Bricktop',
          authorRole: 'admin',
          helpfulCount: 19,
          createdAt: hoursAgo(210),
        },
      ],
    },
    {
      id: 'kft-release-1-0-notes',
      category: 'bugs',
      title: 'Goshawk OS 1.0 Release Notes & Live Overlay Update Command',
      body:
        'Goshawk OS 1.0 ships with KDE Plasma 6, CachyOS BORE + scx_lavd scheduling, automatic NVIDIA Open / AMD RADV / Intel ANV Vulkan configuration, 4 curated frosted-glass themes (Goshawk Dark, Goshawk Light, Goshawk Coast Dark, Goshawk Coast Light), Mockingbird VM Studio, Condor App Manager, Vulture PC Cleaner, Merlin Assistant, and Lyrebird Music.\n\nAlready running Goshawk OS? Pull the latest desktop & app updates anytime with:\ncurl -fsSL https://goshawk-os.com/install-goshawk | bash',
      authorName: 'Goshawk Team',
      authorRole: 'admin',
      isPinned: true,
      isSolved: false,
      acceptedReplyId: null as string | null,
      hardwareInfo: null as string | null,
      views: 946,
      helpfulCount: 41,
      createdAt: hoursAgo(140),
      updatedAt: hoursAgo(8),
      replies: [
        {
          id: 'gfr-rel-1',
          body: 'Just ran the overlay update on my desktop running linux-cachyos + RTX 4080. Everything updated cleanly and Mockingbird Coherence + Condor work great.',
          authorName: 'MarenK',
          authorRole: 'member',
          helpfulCount: 12,
          createdAt: hoursAgo(8),
        },
      ],
    },
    {
      id: 'kft-dual-boot-win11-nvme',
      category: 'installation',
      title: 'Dual-booting Goshawk OS alongside Windows 11 on one NVMe SSD — BitLocker & Fast Startup',
      body:
        'I want to keep Windows 11 while moving all my daily work and Steam library to Goshawk OS on my 2 TB NVMe drive. Do I need to turn off BitLocker before resizing the Windows partition in Calamares?',
      hardwareInfo:
        'CPU: AMD Ryzen 7 7800X3D | GPU: Radeon RX 7900 XT | RAM: 32 GB DDR5 | Storage: 2 TB Samsung 990 Pro',
      authorName: 'DevonR',
      authorRole: 'member',
      isPinned: false,
      isSolved: true,
      acceptedReplyId: 'gfr-dualboot-1',
      views: 618,
      helpfulCount: 29,
      createdAt: hoursAgo(96),
      updatedAt: hoursAgo(54),
      replies: [
        {
          id: 'gfr-dualboot-1',
          body: 'Yes — take 3 minutes in Windows first and the install will be completely smooth:\n\n1. Open Windows Settings -> Privacy & Security -> Device Encryption (or BitLocker) and suspend protection before shrinking.\n2. Open Disk Management in Windows, right-click C:, choose "Shrink Volume", and leave at least 80–120 GB as Unallocated Space.\n3. Disable Windows Fast Startup (Control Panel -> Power Options -> Choose what the power buttons do).\n4. Boot the Goshawk OS Live USB, launch Install Goshawk OS, and pick "Install alongside" — Calamares automatically sets up a clean dual-boot menu without touching your Windows files.',
          authorName: 'SorenLind',
          authorRole: 'moderator',
          helpfulCount: 33,
          createdAt: hoursAgo(91),
        },
      ],
    },
    {
      id: 'kft-condor-appimages',
      category: 'control-centre',
      title: 'Where does Condor store integrated .AppImage files and icons?',
      body:
        'I downloaded a few .AppImage tools from GitHub and dropped them onto Condor. They installed right into my App Launcher — where does Condor store the extracted icons and files if I ever want to move or remove them?',
      hardwareInfo: 'Goshawk OS 1.0 | KDE Plasma 6 Wayland',
      authorName: 'LucasP',
      authorRole: 'member',
      isPinned: false,
      isSolved: true,
      acceptedReplyId: 'gfr-condor-1',
      views: 312,
      helpfulCount: 21,
      createdAt: hoursAgo(42),
      updatedAt: hoursAgo(18),
      replies: [
        {
          id: 'gfr-condor-1',
          body: 'Condor stores integrated AppImages in `~/Applications/` and creates their desktop entries in `~/.local/share/applications/`. You can also remove any of them in one click from the Installed tab inside Condor.',
          authorName: 'Goshawk Team',
          authorRole: 'admin',
          helpfulCount: 16,
          createdAt: hoursAgo(36),
        },
      ],
    },
    {
      id: 'kft-gamescope-hdr-165hz',
      category: 'gaming',
      title: 'Recommended Steam launch options for Gamescope + GameMode + MangoHud on 1440p 165Hz',
      body:
        'Everything runs great out of the box on Steam Proton, and I noticed Gamescope, GameMode, and MangoHud are already pre-installed in Goshawk OS. What is the cleanest Steam launch command to combine all three with VRR?',
      hardwareInfo: 'GPU: AMD Radeon RX 7800 XT | Display: 2560x1440 165Hz FreeSync | Wayland Plasma 6',
      authorName: 'KiraN',
      authorRole: 'member',
      isPinned: false,
      isSolved: true,
      acceptedReplyId: 'gfr-gamescope-1',
      views: 534,
      helpfulCount: 31,
      createdAt: hoursAgo(60),
      updatedAt: hoursAgo(22),
      replies: [
        {
          id: 'gfr-gamescope-1',
          body: 'Right-click any game in Steam -> Properties -> Launch Options and use the built-in Goshawk wrapper:\n\ngoshawk-game-launch %command%\n\nOr for explicit Gamescope 1440p 165Hz VRR:\ngamemoderun gamescope -W 2560 -H 1440 -r 165 --adaptive-sync -f -- mangohud %command%',
          authorName: 'HenrikM',
          authorRole: 'member',
          helpfulCount: 26,
          createdAt: hoursAgo(53),
        },
      ],
    },
  ];

  const insertThread = db.prepare(`
    INSERT INTO goshawk_forum_threads (
      id, category, title, body, hardware_info,
      author_id, author_name, author_role, owner_token_hash,
      is_pinned, is_locked, is_solved, accepted_reply_id,
      views, helpful_count, replies_count, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, NULL, ?, 0, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertReply = db.prepare(`
    INSERT INTO goshawk_forum_replies (
      id, thread_id, body, author_id, author_name, author_role, helpful_count, created_at
    ) VALUES (?, ?, ?, NULL, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    for (const t of seeds) {
      insertThread.run(
        t.id,
        t.category,
        t.title,
        t.body,
        t.hardwareInfo || null,
        t.authorName,
        t.authorRole,
        t.isPinned ? 1 : 0,
        t.isSolved ? 1 : 0,
        t.acceptedReplyId || null,
        t.views,
        t.helpfulCount,
        t.replies.length,
        t.createdAt,
        t.updatedAt
      );
      for (const r of t.replies) {
        insertReply.run(r.id, t.id, r.body, r.authorName, r.authorRole, r.helpfulCount, r.createdAt);
      }
    }
  });
  tx();
}

function serializeTopic(row: any, viewer: GoshawkUserRecord | null) {
  return {
    id: String(row.id),
    label: String(row.label),
    shortLabel: String(row.short_label || row.label),
    description: String(row.description || ''),
    displayOrder: Number(row.display_order || 100),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    canEdit: Boolean(viewer && viewer.role === 'admin'),
  };
}

function listTopicsFromDb(viewer: GoshawkUserRecord | null) {
  const db = getDB();
  const rows = db
    .prepare('SELECT * FROM goshawk_forum_topics ORDER BY display_order ASC, created_at ASC')
    .all() as any[];
  return rows.map((r) => serializeTopic(r, viewer));
}

function serializeThread(row: any, viewer: GoshawkUserRecord | null) {
  const isStaff = Boolean(viewer && (viewer.role === 'admin' || viewer.role === 'moderator'));
  const isOwner = Boolean(viewer && row.author_id && String(row.author_id) === viewer.id);
  return {
    id: String(row.id),
    category: String(row.category),
    title: String(row.title),
    body: String(row.body),
    hardwareInfo: row.hardware_info ? String(row.hardware_info) : null,
    authorName: String(row.author_name),
    authorRole: String(row.author_role || 'member'),
    isPinned: Boolean(row.is_pinned),
    isLocked: Boolean(row.is_locked),
    isSolved: Boolean(row.is_solved),
    acceptedReplyId: row.accepted_reply_id ? String(row.accepted_reply_id) : null,
    views: Number(row.views || 0),
    helpfulCount: Number(row.helpful_count || 0),
    repliesCount: Number(row.replies_count || 0),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    editedAt: row.edited_at ? String(row.edited_at) : null,
    editedByName: row.edited_by_name ? String(row.edited_by_name) : null,
    canModerate: isStaff,
    isOwner,
    canEdit: isStaff || isOwner,
    canDelete: isStaff || isOwner,
  };
}

function serializeReply(row: any, viewer: GoshawkUserRecord | null) {
  const isStaff = Boolean(viewer && (viewer.role === 'admin' || viewer.role === 'moderator'));
  const isOwner = Boolean(viewer && row.author_id && String(row.author_id) === viewer.id);
  return {
    id: String(row.id),
    threadId: String(row.thread_id),
    body: String(row.body),
    authorName: String(row.author_name),
    authorRole: String(row.author_role || 'member'),
    helpfulCount: Number(row.helpful_count || 0),
    createdAt: String(row.created_at),
    editedAt: row.edited_at ? String(row.edited_at) : null,
    editedByName: row.edited_by_name ? String(row.edited_by_name) : null,
    isOwner,
    canEdit: isStaff || isOwner,
    canDelete: isStaff || isOwner,
  };
}

export const goshawkForumRouter = express.Router();

goshawkForumRouter.use((_req, _res, next) => {
  try {
    ensureGoshawkForumSchema();
    next();
  } catch (err) {
    next(err);
  }
});

goshawkForumRouter.get('/topics', (req, res) => {
  try {
    const viewer = getVerifiedGoshawkUser(req);
    res.json({ topics: listTopicsFromDb(viewer) });
  } catch (err: any) {
    console.error('[GoshawkForum] List topics error:', err?.message);
    res.status(500).json({ error: 'Unable to load forum topics.' });
  }
});

goshawkForumRouter.post('/topics', requireGoshawkAdmin, (req: GoshawkAuthedRequest, res) => {
  try {
    const admin = req.goshawkUser!;
    const label = String(req.body?.label || '').trim();
    const shortLabel = String(req.body?.shortLabel || label).trim();
    const description = String(req.body?.description || '').trim();
    const rawSlug = String(req.body?.id || '').trim();
    const displayOrder = Number.isFinite(Number(req.body?.displayOrder))
      ? Math.max(0, Math.min(9999, Math.round(Number(req.body.displayOrder))))
      : 100;

    if (label.length < 2 || label.length > 60) {
      return res.status(400).json({ error: 'Topic name must be between 2 and 60 characters.' });
    }
    if (shortLabel.length < 2 || shortLabel.length > 32) {
      return res.status(400).json({ error: 'Short label must be between 2 and 32 characters.' });
    }
    if (description.length > 300) {
      return res.status(400).json({ error: 'Topic description must be 300 characters or fewer.' });
    }
    const baseSlug = slugifyTopicId(rawSlug || label);
    if (!baseSlug || baseSlug.length < 2 || baseSlug === 'all') {
      return res
        .status(400)
        .json({ error: 'Please provide a valid topic name with letters or numbers.' });
    }
    const db = getDB();
    const existing = db.prepare('SELECT 1 FROM goshawk_forum_topics WHERE id = ?').get(baseSlug);
    if (existing) {
      return res.status(409).json({ error: 'A topic with this name or identifier already exists.' });
    }
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO goshawk_forum_topics (
        id, label, short_label, description, display_order, created_by_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(baseSlug, label, shortLabel, description, displayOrder, admin.id, nowIso, nowIso);
    const created = db.prepare('SELECT * FROM goshawk_forum_topics WHERE id = ?').get(baseSlug);
    return res.status(201).json({ topic: serializeTopic(created, admin) });
  } catch (err: any) {
    console.error('[GoshawkForum] Create topic error:', err?.message);
    return res.status(500).json({ error: 'Failed to create topic.' });
  }
});

goshawkForumRouter.patch('/topics/:id', requireGoshawkAdmin, (req: GoshawkAuthedRequest, res) => {
  try {
    const admin = req.goshawkUser!;
    const topicId = String(req.params.id || '').trim().toLowerCase();
    const db = getDB();
    const existing = db.prepare('SELECT * FROM goshawk_forum_topics WHERE id = ?').get(topicId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Topic not found.' });
    }
    const label = String(req.body?.label ?? existing.label).trim();
    const shortLabel = String(req.body?.shortLabel ?? existing.short_label ?? label).trim();
    const description = String(req.body?.description ?? existing.description ?? '').trim();
    const displayOrder =
      req.body?.displayOrder !== undefined && Number.isFinite(Number(req.body.displayOrder))
        ? Math.max(0, Math.min(9999, Math.round(Number(req.body.displayOrder))))
        : Number(existing.display_order || 100);

    if (label.length < 2 || label.length > 60) {
      return res.status(400).json({ error: 'Topic name must be between 2 and 60 characters.' });
    }
    if (shortLabel.length < 2 || shortLabel.length > 32) {
      return res.status(400).json({ error: 'Short label must be between 2 and 32 characters.' });
    }
    if (description.length > 300) {
      return res.status(400).json({ error: 'Topic description must be 300 characters or fewer.' });
    }
    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE goshawk_forum_topics
      SET label = ?, short_label = ?, description = ?, display_order = ?, updated_at = ?
      WHERE id = ?
    `).run(label, shortLabel, description, displayOrder, nowIso, topicId);
    const updated = db.prepare('SELECT * FROM goshawk_forum_topics WHERE id = ?').get(topicId);
    return res.json({ topic: serializeTopic(updated, admin) });
  } catch (err: any) {
    console.error('[GoshawkForum] Update topic error:', err?.message);
    return res.status(500).json({ error: 'Failed to update topic.' });
  }
});

goshawkForumRouter.delete('/topics/:id', requireGoshawkAdmin, (req, res) => {
  try {
    const topicId = String(req.params.id || '').trim().toLowerCase();
    const db = getDB();
    const existing = db.prepare('SELECT id FROM goshawk_forum_topics WHERE id = ?').get(topicId);
    if (!existing) {
      return res.status(404).json({ error: 'Topic not found.' });
    }
    const totalTopics = (
      db.prepare('SELECT COUNT(*) as cnt FROM goshawk_forum_topics').get() as { cnt: number }
    ).cnt;
    if (totalTopics <= 1) {
      return res.status(400).json({ error: 'Cannot delete the last remaining forum topic.' });
    }
    const postCount = (
      db
        .prepare('SELECT COUNT(*) as cnt FROM goshawk_forum_threads WHERE category = ?')
        .get(topicId) as { cnt: number }
    ).cnt;
    if (postCount > 0) {
      return res.status(400).json({
        error: `This topic still contains ${postCount} ${postCount === 1 ? 'post' : 'posts'}. Move or delete them before removing the topic.`,
      });
    }
    db.prepare('DELETE FROM goshawk_forum_topics WHERE id = ?').run(topicId);
    return res.json({ success: true });
  } catch (err: any) {
    console.error('[GoshawkForum] Delete topic error:', err?.message);
    return res.status(500).json({ error: 'Failed to delete topic.' });
  }
});

goshawkForumRouter.get('/threads', (req, res) => {
  try {
    const db = getDB();
    const viewer = getVerifiedGoshawkUser(req);
    const topics = listTopicsFromDb(viewer);
    const validTopicIds = new Set(topics.map((t) => t.id));
    const rawCat = String(req.query.category || 'all').trim().toLowerCase();
    const rawStatus = String(req.query.status || 'all').trim().toLowerCase();
    const rawSort = String(req.query.sort || 'latest').trim().toLowerCase();
    const rawQuery = String(req.query.q || '').trim().slice(0, 120);

    const whereClauses: string[] = [];
    const params: any[] = [];
    if (rawCat !== 'all' && validTopicIds.has(rawCat)) {
      whereClauses.push('category = ?');
      params.push(rawCat);
    }
    if (rawStatus === 'solved') {
      whereClauses.push('is_solved = 1');
    } else if (rawStatus === 'open') {
      whereClauses.push('is_solved = 0');
    } else if (rawStatus === 'pinned') {
      whereClauses.push('is_pinned = 1');
    }
    if (rawQuery) {
      whereClauses.push(
        "(title LIKE ? OR body LIKE ? OR COALESCE(hardware_info, '') LIKE ? OR author_name LIKE ?)"
      );
      const like = `%${rawQuery}%`;
      params.push(like, like, like, like);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    let orderSql = 'ORDER BY is_pinned DESC, updated_at DESC';
    if (rawSort === 'helpful') {
      orderSql = 'ORDER BY is_pinned DESC, helpful_count DESC, updated_at DESC';
    } else if (rawSort === 'newest') {
      orderSql = 'ORDER BY is_pinned DESC, created_at DESC';
    } else if (rawSort === 'replies') {
      orderSql = 'ORDER BY is_pinned DESC, replies_count DESC, updated_at DESC';
    }

    const rows = db
      .prepare(`SELECT * FROM goshawk_forum_threads ${whereSql} ${orderSql} LIMIT 100`)
      .all(...params) as any[];
    const catRows = db
      .prepare('SELECT category, COUNT(*) as cnt FROM goshawk_forum_threads GROUP BY category')
      .all() as Array<{ category: string; cnt: number }>;

    const categoryCounts: Record<string, number> = { all: 0 };
    for (const t of topics) categoryCounts[t.id] = 0;
    for (const r of catRows) {
      categoryCounts[r.category] = Number(r.cnt || 0);
      categoryCounts.all += Number(r.cnt || 0);
    }

    const statsRow = db
      .prepare(`
        SELECT
          COUNT(*) as totalThreads,
          SUM(CASE WHEN is_solved = 1 THEN 1 ELSE 0 END) as solvedCount,
          COALESCE(SUM(replies_count), 0) as totalReplies
        FROM goshawk_forum_threads
      `)
      .get() as any;

    res.json({
      topics,
      threads: rows.map((r) => serializeThread(r, viewer)),
      categoryCounts,
      stats: {
        totalThreads: Number(statsRow?.totalThreads || 0),
        solvedCount: Number(statsRow?.solvedCount || 0),
        totalReplies: Number(statsRow?.totalReplies || 0),
      },
    });
  } catch (err: any) {
    console.error('[GoshawkForum] List error:', err?.message);
    res.status(500).json({ error: 'Unable to load support posts.' });
  }
});

goshawkForumRouter.get('/threads/:id', (req, res) => {
  try {
    const db = getDB();
    const viewer = getVerifiedGoshawkUser(req);
    const id = String(req.params.id || '').trim();
    if (!id || id.length > 80) {
      return res.status(400).json({ error: 'Invalid post identifier.' });
    }
    const row = db.prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?').get(id) as any;
    if (!row) {
      return res.status(404).json({ error: 'Forum post not found.' });
    }
    db.prepare('UPDATE goshawk_forum_threads SET views = views + 1 WHERE id = ?').run(id);
    row.views = Number(row.views || 0) + 1;
    const replies = db
      .prepare('SELECT * FROM goshawk_forum_replies WHERE thread_id = ? ORDER BY created_at ASC')
      .all(id) as any[];
    const voterKey = getVoterKey(req, viewer);
    const threadVote = db
      .prepare(
        "SELECT 1 FROM goshawk_forum_votes WHERE target_type = 'thread' AND target_id = ? AND voter_key = ?"
      )
      .get(id, voterKey);
    const replyVotes = db
      .prepare("SELECT target_id FROM goshawk_forum_votes WHERE target_type = 'reply' AND voter_key = ?")
      .all(voterKey) as Array<{ target_id: string }>;
    const replyVoteSet = new Set(replyVotes.map((v) => v.target_id));

    return res.json({
      topics: listTopicsFromDb(viewer),
      thread: serializeThread(row, viewer),
      replies: replies.map((r) => serializeReply(r, viewer)),
      viewerVotedThread: Boolean(threadVote),
      viewerVotedReplies: replies
        .filter((r) => replyVoteSet.has(String(r.id)))
        .map((r) => String(r.id)),
    });
  } catch (err: any) {
    console.error('[GoshawkForum] Detail error:', err?.message);
    return res.status(500).json({ error: 'Unable to load forum post.' });
  }
});

goshawkForumRouter.post('/threads', requireGoshawkAuth, (req: GoshawkAuthedRequest, res) => {
  try {
    const viewer = req.goshawkUser!;
    if (isRateLimited(`gthread:${viewer.id}`, 8, 15 * 60 * 1000)) {
      return res.status(429).json({
        error: 'Please wait a few minutes before creating another forum post.',
      });
    }
    const db = getDB();
    const category = String(req.body?.category || '').trim().toLowerCase();
    const title = String(req.body?.title || '').trim();
    const body = String(req.body?.body || '').trim();
    const hardwareInfo = String(req.body?.hardwareInfo || '').trim();

    const topicExists = db.prepare('SELECT 1 FROM goshawk_forum_topics WHERE id = ?').get(category);
    if (!topicExists) {
      return res.status(400).json({ error: 'Please select a valid forum topic.' });
    }
    if (title.length < 5 || title.length > 160) {
      return res.status(400).json({ error: 'Post title must be between 5 and 160 characters.' });
    }
    if (body.length < 10 || body.length > 8000) {
      return res.status(400).json({ error: 'Post details must be between 10 and 8,000 characters.' });
    }
    if (hardwareInfo.length > 1500) {
      return res.status(400).json({ error: 'Hardware info must be 1,500 characters or fewer.' });
    }

    const id = `gft-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO goshawk_forum_threads (
        id, category, title, body, hardware_info,
        author_id, author_name, author_role, owner_token_hash,
        is_pinned, is_locked, is_solved, accepted_reply_id,
        views, helpful_count, replies_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, 0, 0, NULL, 1, 0, 0, ?, ?)
    `).run(
      id,
      category,
      title,
      body,
      hardwareInfo || null,
      viewer.id,
      viewer.name,
      viewer.role,
      nowIso,
      nowIso
    );
    const created = db.prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?').get(id);
    return res.status(201).json({ thread: serializeThread(created, viewer) });
  } catch (err: any) {
    console.error('[GoshawkForum] Create thread error:', err?.message);
    return res.status(500).json({ error: 'Failed to create forum post.' });
  }
});

goshawkForumRouter.patch('/threads/:id', requireGoshawkAuth, (req: GoshawkAuthedRequest, res) => {
  try {
    const viewer = req.goshawkUser!;
    const db = getDB();
    const threadId = String(req.params.id || '').trim();
    const existing = db.prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?').get(threadId) as any;
    if (!existing) {
      return res.status(404).json({ error: 'Forum post not found.' });
    }
    const isStaff = viewer.role === 'admin' || viewer.role === 'moderator';
    const isOwner = Boolean(existing.author_id && String(existing.author_id) === viewer.id);
    if (!isStaff && !isOwner) {
      return res.status(403).json({
        error: 'You can only edit your own forum posts unless you are a moderator or administrator.',
      });
    }
    const nextCategory = String(req.body?.category ?? existing.category).trim().toLowerCase();
    const nextTitle = String(req.body?.title ?? existing.title).trim();
    const nextBody = String(req.body?.body ?? existing.body).trim();
    const nextHardware =
      req.body?.hardwareInfo !== undefined
        ? String(req.body.hardwareInfo || '').trim()
        : existing.hardware_info
        ? String(existing.hardware_info)
        : '';

    const topicExists = db
      .prepare('SELECT 1 FROM goshawk_forum_topics WHERE id = ?')
      .get(nextCategory);
    if (!topicExists) {
      return res.status(400).json({ error: 'Please select a valid forum topic.' });
    }
    if (nextTitle.length < 5 || nextTitle.length > 160) {
      return res.status(400).json({ error: 'Post title must be between 5 and 160 characters.' });
    }
    if (nextBody.length < 10 || nextBody.length > 8000) {
      return res
        .status(400)
        .json({ error: 'Post details must be between 10 and 8,000 characters.' });
    }
    if (nextHardware.length > 1500) {
      return res.status(400).json({ error: 'Hardware info must be 1,500 characters or fewer.' });
    }

    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE goshawk_forum_threads
      SET category = ?, title = ?, body = ?, hardware_info = ?, edited_at = ?, edited_by_name = ?, updated_at = ?
      WHERE id = ?
    `).run(
      nextCategory,
      nextTitle,
      nextBody,
      nextHardware || null,
      nowIso,
      viewer.name,
      nowIso,
      threadId
    );
    const updated = db.prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?').get(threadId);
    return res.json({ thread: serializeThread(updated, viewer) });
  } catch (err: any) {
    console.error('[GoshawkForum] Edit thread error:', err?.message);
    return res.status(500).json({ error: 'Failed to update forum post.' });
  }
});

goshawkForumRouter.post(
  '/threads/:id/replies',
  requireGoshawkAuth,
  (req: GoshawkAuthedRequest, res) => {
    try {
      const viewer = req.goshawkUser!;
      if (isRateLimited(`greply:${viewer.id}`, 25, 15 * 60 * 1000)) {
        return res.status(429).json({
          error: 'You are posting replies too quickly. Please pause briefly.',
        });
      }
      const db = getDB();
      const threadId = String(req.params.id || '').trim();
      const body = String(req.body?.body || '').trim();
      const thread = db
        .prepare('SELECT id, is_locked FROM goshawk_forum_threads WHERE id = ?')
        .get(threadId) as any;
      if (!thread) {
        return res.status(404).json({ error: 'Forum post not found.' });
      }
      if (thread.is_locked && viewer.role !== 'admin' && viewer.role !== 'moderator') {
        return res.status(403).json({ error: 'This post is locked and cannot accept new replies.' });
      }
      if (body.length < 2 || body.length > 6000) {
        return res.status(400).json({ error: 'Reply must be between 2 and 6,000 characters.' });
      }
      const replyId = `gfr-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
      const nowIso = new Date().toISOString();
      const tx = db.transaction(() => {
        db.prepare(`
          INSERT INTO goshawk_forum_replies (
            id, thread_id, body, author_id, author_name, author_role, helpful_count, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
        `).run(replyId, threadId, body, viewer.id, viewer.name, viewer.role, nowIso);
        db.prepare(`
          UPDATE goshawk_forum_threads
          SET replies_count = replies_count + 1, updated_at = ?
          WHERE id = ?
        `).run(nowIso, threadId);
      });
      tx();
      const createdReply = db
        .prepare('SELECT * FROM goshawk_forum_replies WHERE id = ?')
        .get(replyId);
      return res.status(201).json({ reply: serializeReply(createdReply, viewer) });
    } catch (err: any) {
      console.error('[GoshawkForum] Create reply error:', err?.message);
      return res.status(500).json({ error: 'Failed to post reply.' });
    }
  }
);

goshawkForumRouter.patch(
  '/replies/:replyId',
  requireGoshawkAuth,
  (req: GoshawkAuthedRequest, res) => {
    try {
      const viewer = req.goshawkUser!;
      const replyId = String(req.params.replyId || '').trim();
      const nextBody = String(req.body?.body || '').trim();
      const db = getDB();
      const reply = db
        .prepare('SELECT * FROM goshawk_forum_replies WHERE id = ?')
        .get(replyId) as any;
      if (!reply) {
        return res.status(404).json({ error: 'Reply not found.' });
      }
      const isStaff = viewer.role === 'admin' || viewer.role === 'moderator';
      const isOwner = Boolean(reply.author_id && String(reply.author_id) === viewer.id);
      if (!isStaff && !isOwner) {
        return res.status(403).json({
          error: 'You can only edit your own replies unless you are a moderator or administrator.',
        });
      }
      if (nextBody.length < 2 || nextBody.length > 6000) {
        return res.status(400).json({ error: 'Reply must be between 2 and 6,000 characters.' });
      }
      const nowIso = new Date().toISOString();
      db.prepare(`
        UPDATE goshawk_forum_replies
        SET body = ?, edited_at = ?, edited_by_name = ?
        WHERE id = ?
      `).run(nextBody, nowIso, viewer.name, replyId);
      const updated = db.prepare('SELECT * FROM goshawk_forum_replies WHERE id = ?').get(replyId);
      return res.json({ reply: serializeReply(updated, viewer) });
    } catch (err: any) {
      console.error('[GoshawkForum] Edit reply error:', err?.message);
      return res.status(500).json({ error: 'Failed to update reply.' });
    }
  }
);

goshawkForumRouter.delete(
  '/replies/:replyId',
  requireGoshawkAuth,
  (req: GoshawkAuthedRequest, res) => {
    try {
      const viewer = req.goshawkUser!;
      const replyId = String(req.params.replyId || '').trim();
      const db = getDB();
      const reply = db
        .prepare('SELECT id, thread_id, author_id FROM goshawk_forum_replies WHERE id = ?')
        .get(replyId) as any;
      if (!reply) {
        return res.status(404).json({ error: 'Reply not found.' });
      }
      const isStaff = viewer.role === 'admin' || viewer.role === 'moderator';
      const isOwner = Boolean(reply.author_id && String(reply.author_id) === viewer.id);
      if (!isStaff && !isOwner) {
        return res.status(403).json({ error: 'You do not have permission to delete this reply.' });
      }
      const tx = db.transaction(() => {
        db.prepare('DELETE FROM goshawk_forum_replies WHERE id = ?').run(replyId);
        db.prepare(
          'UPDATE goshawk_forum_threads SET replies_count = MAX(0, replies_count - 1) WHERE id = ?'
        ).run(reply.thread_id);
        db.prepare(
          'UPDATE goshawk_forum_threads SET is_solved = 0, accepted_reply_id = NULL WHERE id = ? AND accepted_reply_id = ?'
        ).run(reply.thread_id, replyId);
      });
      tx();
      return res.json({ success: true });
    } catch (err: any) {
      console.error('[GoshawkForum] Delete reply error:', err?.message);
      return res.status(500).json({ error: 'Failed to delete reply.' });
    }
  }
);

goshawkForumRouter.post('/threads/:id/helpful', (req, res) => {
  try {
    const db = getDB();
    const viewer = getVerifiedGoshawkUser(req);
    const threadId = String(req.params.id || '').trim();
    const thread = db.prepare('SELECT id FROM goshawk_forum_threads WHERE id = ?').get(threadId);
    if (!thread) {
      return res.status(404).json({ error: 'Forum post not found.' });
    }
    const voterKey = getVoterKey(req, viewer);
    const existing = db
      .prepare(
        "SELECT 1 FROM goshawk_forum_votes WHERE target_type = 'thread' AND target_id = ? AND voter_key = ?"
      )
      .get(threadId, voterKey);
    let voted = false;
    const tx = db.transaction(() => {
      if (existing) {
        db.prepare(
          "DELETE FROM goshawk_forum_votes WHERE target_type = 'thread' AND target_id = ? AND voter_key = ?"
        ).run(threadId, voterKey);
        db.prepare(
          'UPDATE goshawk_forum_threads SET helpful_count = MAX(0, helpful_count - 1) WHERE id = ?'
        ).run(threadId);
        voted = false;
      } else {
        db.prepare(
          "INSERT INTO goshawk_forum_votes (target_type, target_id, voter_key, created_at) VALUES ('thread', ?, ?, ?)"
        ).run(threadId, voterKey, new Date().toISOString());
        db.prepare(
          'UPDATE goshawk_forum_threads SET helpful_count = helpful_count + 1 WHERE id = ?'
        ).run(threadId);
        voted = true;
      }
    });
    tx();
    const updated = db
      .prepare('SELECT helpful_count FROM goshawk_forum_threads WHERE id = ?')
      .get(threadId) as { helpful_count?: number } | undefined;
    return res.json({ helpfulCount: Number(updated?.helpful_count || 0), voted });
  } catch {
    return res.status(500).json({ error: 'Could not update vote.' });
  }
});

goshawkForumRouter.post('/replies/:replyId/helpful', (req, res) => {
  try {
    const db = getDB();
    const viewer = getVerifiedGoshawkUser(req);
    const replyId = String(req.params.replyId || '').trim();
    const reply = db.prepare('SELECT id FROM goshawk_forum_replies WHERE id = ?').get(replyId);
    if (!reply) {
      return res.status(404).json({ error: 'Reply not found.' });
    }
    const voterKey = getVoterKey(req, viewer);
    const existing = db
      .prepare(
        "SELECT 1 FROM goshawk_forum_votes WHERE target_type = 'reply' AND target_id = ? AND voter_key = ?"
      )
      .get(replyId, voterKey);
    let voted = false;
    const tx = db.transaction(() => {
      if (existing) {
        db.prepare(
          "DELETE FROM goshawk_forum_votes WHERE target_type = 'reply' AND target_id = ? AND voter_key = ?"
        ).run(replyId, voterKey);
        db.prepare(
          'UPDATE goshawk_forum_replies SET helpful_count = MAX(0, helpful_count - 1) WHERE id = ?'
        ).run(replyId);
        voted = false;
      } else {
        db.prepare(
          "INSERT INTO goshawk_forum_votes (target_type, target_id, voter_key, created_at) VALUES ('reply', ?, ?, ?)"
        ).run(replyId, voterKey, new Date().toISOString());
        db.prepare(
          'UPDATE goshawk_forum_replies SET helpful_count = helpful_count + 1 WHERE id = ?'
        ).run(replyId);
        voted = true;
      }
    });
    tx();
    const updated = db
      .prepare('SELECT helpful_count FROM goshawk_forum_replies WHERE id = ?')
      .get(replyId) as { helpful_count?: number } | undefined;
    return res.json({ helpfulCount: Number(updated?.helpful_count || 0), voted });
  } catch {
    return res.status(500).json({ error: 'Could not update vote.' });
  }
});

goshawkForumRouter.post(
  '/threads/:id/solve',
  requireGoshawkAuth,
  (req: GoshawkAuthedRequest, res) => {
    try {
      const viewer = req.goshawkUser!;
      const db = getDB();
      const threadId = String(req.params.id || '').trim();
      const replyId = req.body?.replyId ? String(req.body.replyId).trim() : null;
      const thread = db
        .prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?')
        .get(threadId) as any;
      if (!thread) {
        return res.status(404).json({ error: 'Forum post not found.' });
      }
      const isStaff = viewer.role === 'admin' || viewer.role === 'moderator';
      const isOwner = Boolean(thread.author_id && String(thread.author_id) === viewer.id);
      if (!isStaff && !isOwner) {
        return res
          .status(403)
          .json({ error: 'Only the post author or staff can mark a solution.' });
      }
      if (replyId) {
        const replyExists = db
          .prepare('SELECT 1 FROM goshawk_forum_replies WHERE id = ? AND thread_id = ?')
          .get(replyId, threadId);
        if (!replyExists) {
          return res.status(400).json({ error: 'Selected reply does not belong to this post.' });
        }
        db.prepare(
          'UPDATE goshawk_forum_threads SET is_solved = 1, accepted_reply_id = ?, updated_at = ? WHERE id = ?'
        ).run(replyId, new Date().toISOString(), threadId);
      } else {
        db.prepare(
          'UPDATE goshawk_forum_threads SET is_solved = 0, accepted_reply_id = NULL, updated_at = ? WHERE id = ?'
        ).run(new Date().toISOString(), threadId);
      }
      const updated = db.prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?').get(threadId);
      return res.json({ thread: serializeThread(updated, viewer) });
    } catch {
      return res.status(500).json({ error: 'Could not update solution status.' });
    }
  }
);

goshawkForumRouter.patch(
  '/threads/:id/moderate',
  requireGoshawkAuth,
  (req: GoshawkAuthedRequest, res) => {
    try {
      const viewer = req.goshawkUser!;
      if (viewer.role !== 'admin' && viewer.role !== 'moderator') {
        return res
          .status(403)
          .json({ error: 'Moderator or Administrator privileges are required.' });
      }
      const db = getDB();
      const threadId = String(req.params.id || '').trim();
      const action = String(req.body?.action || '').trim().toLowerCase();
      const thread = db
        .prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?')
        .get(threadId);
      if (!thread) {
        return res.status(404).json({ error: 'Forum post not found.' });
      }
      if (action === 'pin') {
        db.prepare('UPDATE goshawk_forum_threads SET is_pinned = 1 WHERE id = ?').run(threadId);
      } else if (action === 'unpin') {
        db.prepare('UPDATE goshawk_forum_threads SET is_pinned = 0 WHERE id = ?').run(threadId);
      } else if (action === 'lock') {
        db.prepare('UPDATE goshawk_forum_threads SET is_locked = 1 WHERE id = ?').run(threadId);
      } else if (action === 'unlock') {
        db.prepare('UPDATE goshawk_forum_threads SET is_locked = 0 WHERE id = ?').run(threadId);
      } else {
        return res.status(400).json({ error: 'Invalid moderation action.' });
      }
      const updated = db.prepare('SELECT * FROM goshawk_forum_threads WHERE id = ?').get(threadId);
      return res.json({ thread: serializeThread(updated, viewer) });
    } catch {
      return res.status(500).json({ error: 'Moderation update failed.' });
    }
  }
);

goshawkForumRouter.delete('/threads/:id', requireGoshawkAuth, (req: GoshawkAuthedRequest, res) => {
  try {
    const viewer = req.goshawkUser!;
    const db = getDB();
    const threadId = String(req.params.id || '').trim();
    const thread = db
      .prepare('SELECT id, author_id FROM goshawk_forum_threads WHERE id = ?')
      .get(threadId) as any;
    if (!thread) {
      return res.status(404).json({ error: 'Forum post not found.' });
    }
    const isStaff = viewer.role === 'admin' || viewer.role === 'moderator';
    const isOwner = Boolean(thread.author_id && String(thread.author_id) === viewer.id);
    if (!isStaff && !isOwner) {
      return res
        .status(403)
        .json({ error: 'Only the post author or staff can delete this post.' });
    }
    db.prepare('DELETE FROM goshawk_forum_replies WHERE thread_id = ?').run(threadId);
    db.prepare('DELETE FROM goshawk_forum_threads WHERE id = ?').run(threadId);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ error: 'Failed to delete forum post.' });
  }
});
