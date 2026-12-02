import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { seedParityIfEmpty, TARGET_APP_VERSION } from './paritySeed';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = process.env.APP_ROOT
  ? path.resolve(process.env.APP_ROOT)
  : (fs.existsSync(path.resolve(process.cwd(), 'data')) || fs.existsSync(path.resolve(process.cwd(), 'package.json')))
    ? process.cwd()
    : path.resolve(__dirname, '..');

const dataDir = path.resolve(rootDir, 'data');
const dbPath = path.resolve(dataDir, 'mydesktop.db');
const lockPath = path.resolve(dataDir, 'installed.lock');

try {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true, mode: 0o755 });
  }
} catch (err) {
  console.warn('[DB] Warning creating data directory:', err);
}

let dbInstance: Database.Database | null = null;

export function getDB(): Database.Database {
  if (!dbInstance) {
    dbInstance = new Database(dbPath);
    dbInstance.pragma('busy_timeout = 8000');
    try {
      dbInstance.pragma('journal_mode = DELETE');
    } catch {
      // Fallback safely if another handle briefly holds WAL lock
    }
    dbInstance.pragma('synchronous = NORMAL');
    dbInstance.pragma('foreign_keys = ON');
    initTables(dbInstance);
  }
  return dbInstance;
}

export function isInstalled(): boolean {
  if (fs.existsSync(lockPath)) return true;
  try {
    const db = getDB();
    const row = db.prepare('SELECT is_installed FROM installer_status WHERE id = 1').get() as { is_installed: number } | undefined;
    return Boolean(row && row.is_installed === 1);
  } catch {
    return false;
  }
}

export function setInstalled(installed: boolean, adminEmail: string, dbType: string = 'sqlite') {
  const db = getDB();
  db.prepare(`
    INSERT INTO installer_status (id, is_installed, installed_at, db_type, admin_email)
    VALUES (1, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      is_installed = excluded.is_installed,
      installed_at = excluded.installed_at,
      db_type = excluded.db_type,
      admin_email = excluded.admin_email
  `).run(installed ? 1 : 0, new Date().toISOString(), dbType, adminEmail);

  if (installed) {
    try {
      fs.writeFileSync(lockPath, JSON.stringify({
        installedAt: new Date().toISOString(),
        adminEmail,
        dbType,
        version: TARGET_APP_VERSION,
      }, null, 2), 'utf-8');
    } catch (e) {
      console.warn('Could not write installed.lock:', e);
    }
  } else {
    try {
      if (fs.existsSync(lockPath)) fs.unlinkSync(lockPath);
    } catch {}
  }
}

function initTables(db: Database.Database) {
  db.exec(`
    -- Installation status
    CREATE TABLE IF NOT EXISTS installer_status (
      id INTEGER PRIMARY KEY,
      is_installed INTEGER NOT NULL DEFAULT 0,
      installed_at TEXT,
      db_type TEXT DEFAULT 'sqlite',
      admin_email TEXT
    );

    -- Users & Staff
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      role TEXT NOT NULL DEFAULT 'member', -- 'admin' | 'moderator' | 'member'
      avatar TEXT,
      banner TEXT,
      bio TEXT,
      age_verified INTEGER NOT NULL DEFAULT 0,
      birth_date TEXT,
      created_at TEXT NOT NULL,
      favorites_json TEXT DEFAULT '[]',
      default_filters_json TEXT DEFAULT '{}'
    );

    -- Wallpapers catalog
    CREATE TABLE IF NOT EXISTS wallpapers (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      url TEXT NOT NULL,
      thumbnail TEXT NOT NULL,
      original_filename TEXT,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      file_size REAL NOT NULL,
      file_size_formatted TEXT,
      orientation TEXT NOT NULL,
      resolution_tier TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_path_json TEXT NOT NULL DEFAULT '[]',
      tags_json TEXT NOT NULL DEFAULT '[]',
      is_nsfw INTEGER NOT NULL DEFAULT 0,
      uploader_id TEXT NOT NULL,
      uploader_name TEXT NOT NULL,
      uploader_avatar TEXT,
      uploader_role TEXT NOT NULL DEFAULT 'member',
      rating_avg REAL NOT NULL DEFAULT 0,
      rating_count INTEGER NOT NULL DEFAULT 0,
      favorites_count INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Approved', -- 'Approved' | 'Pending' | 'Rejected'
      watermark_check TEXT NOT NULL DEFAULT 'Clean',
      watermark_note TEXT,
      possible_duplicate INTEGER NOT NULL DEFAULT 0,
      duplicate_of TEXT,
      random_key REAL NOT NULL DEFAULT 0,
      dominant_colors_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    -- Categories & Subcategories
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      parent_id TEXT,
      description TEXT,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    -- User Collections & Moodboards
    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      is_private INTEGER NOT NULL DEFAULT 0,
      wallpaper_ids_json TEXT NOT NULL DEFAULT '[]',
      cover_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Forum Subjects (Room level)
    CREATE TABLE IF NOT EXISTS forum_subjects (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      allow_replies INTEGER NOT NULL DEFAULT 1,
      icon TEXT,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_by_name TEXT NOT NULL,
      created_by_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Forum Threads
    CREATE TABLE IF NOT EXISTS forum_threads (
      id TEXT PRIMARY KEY,
      subject_id TEXT,
      subtopic_id TEXT,
      room_id TEXT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_avatar TEXT,
      author_role TEXT NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      replies_count INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      is_locked INTEGER NOT NULL DEFAULT 0,
      is_pinned INTEGER NOT NULL DEFAULT 0,
      tags_json TEXT DEFAULT '[]',
      images_json TEXT DEFAULT '[]'
    );

    -- Forum Posts & Replies
    CREATE TABLE IF NOT EXISTS forum_posts (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL,
      author_name TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_avatar TEXT,
      author_role TEXT NOT NULL DEFAULT 'member',
      content TEXT NOT NULL,
      images_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      likes_json TEXT DEFAULT '[]'
    );

    -- Forum Topics (Clubhouse rooms)
    CREATE TABLE IF NOT EXISTS forum_topics (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT,
      display_order INTEGER NOT NULL DEFAULT 0
    );

    -- Site Configuration & Maintenance Settings
    CREATE TABLE IF NOT EXISTS site_config (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Moderation Audit Log
    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      wallpaper_id TEXT NOT NULL,
      wallpaper_title TEXT NOT NULL,
      wallpaper_thumbnail TEXT,
      action TEXT NOT NULL, -- 'Approved' | 'Rejected'
      moderator_name TEXT NOT NULL,
      reason TEXT,
      watermark_status TEXT,
      timestamp TEXT NOT NULL
    );

    -- AI Credit Transactions & Purchase Ledger
    CREATE TABLE IF NOT EXISTS credit_transactions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL, -- 'purchase' | 'generation' | 'admin_gift'
      description TEXT NOT NULL,
      stripe_session_id TEXT,
      created_at TEXT NOT NULL
    );

    -- AI Characters & Consistency Personas
    CREATE TABLE IF NOT EXISTS ai_characters (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      tag TEXT NOT NULL,
      gender_or_type TEXT DEFAULT 'Female',
      appearance TEXT NOT NULL,
      default_outfit TEXT,
      art_style TEXT DEFAULT 'photorealistic',
      avatar_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- Email Verification OTP Codes
    CREATE TABLE IF NOT EXISTS email_verifications (
      email TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_sent_at TEXT NOT NULL
    );

    -- Live Site Analytics Events
    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_type TEXT NOT NULL,
      target_id TEXT,
      target_label TEXT,
      meta_json TEXT,
      path TEXT,
      referrer TEXT,
      session_id TEXT,
      visitor_hash TEXT,
      user_id TEXT,
      device_type TEXT,
      browser TEXT,
      is_bot INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- Performance Indexes
    CREATE INDEX IF NOT EXISTS idx_wallpapers_status ON wallpapers(status);
    CREATE INDEX IF NOT EXISTS idx_wallpapers_category ON wallpapers(category_id);
    CREATE INDEX IF NOT EXISTS idx_wallpapers_created ON wallpapers(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_forum_threads_subject ON forum_threads(subject_id);
    CREATE INDEX IF NOT EXISTS idx_forum_threads_room ON forum_threads(room_id);
    CREATE INDEX IF NOT EXISTS idx_forum_posts_thread ON forum_posts(thread_id);
    CREATE INDEX IF NOT EXISTS idx_collections_user ON collections(user_id);
    CREATE INDEX IF NOT EXISTS idx_credit_transactions_user ON credit_transactions(user_id);
    CREATE INDEX IF NOT EXISTS idx_ai_characters_user ON ai_characters(user_id);
    CREATE INDEX IF NOT EXISTS idx_analytics_created ON analytics_events(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_analytics_session ON analytics_events(session_id);
  `);

  // Safe schema migrations for existing databases
  try {
    db.exec(`ALTER TABLE users ADD COLUMN banner TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN age_verified INTEGER DEFAULT 0;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN birth_date TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN ai_credits INTEGER DEFAULT 0;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN email_verified INTEGER DEFAULT 1;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN canonical_email TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN signup_ip TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE users ADD COLUMN setup_gear TEXT DEFAULT '';`);
  } catch {}
  try {
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_canonical_email ON users(canonical_email);`);
    db.exec(`CREATE INDEX IF NOT EXISTS idx_users_signup_ip ON users(signup_ip);`);
  } catch {}
  try {
    // Ensure all administrators and staff accounts are permanently marked as age & email verified
    db.exec(`UPDATE users SET age_verified = 1 WHERE (role = 'admin' OR role = 'moderator') AND age_verified = 0;`);
    db.exec(`UPDATE users SET email_verified = 1 WHERE (role = 'admin' OR role = 'moderator') AND (email_verified IS NULL OR email_verified = 0);`);
  } catch {}
  try {
    db.exec(`ALTER TABLE ai_characters ADD COLUMN avatar_history_json TEXT DEFAULT '[]';`);
  } catch {}
  try {
    db.exec(`ALTER TABLE ai_characters ADD COLUMN avatar_thumb TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE wallpapers ADD COLUMN rejection_reason TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE wallpapers ADD COLUMN downloads INTEGER NOT NULL DEFAULT 0;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE collections ADD COLUMN items_json TEXT DEFAULT '[]';`);
  } catch {}
  try {
    db.exec(`ALTER TABLE collections ADD COLUMN is_public INTEGER NOT NULL DEFAULT 1;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE collections ADD COLUMN user_avatar TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE forum_subjects ADD COLUMN author_avatar TEXT;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE forum_subjects ADD COLUMN author_role TEXT DEFAULT 'admin';`);
  } catch {}
  try {
    db.exec(`ALTER TABLE forum_subjects ADD COLUMN display_order INTEGER DEFAULT 0;`);
  } catch {}
  try {
    db.exec(`ALTER TABLE forum_topics ADD COLUMN subtopics_json TEXT DEFAULT '[]';`);
  } catch {}

  // Auto-migrate site_config version to v3.0.6 for upgraded sites
  try {
    const configRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
    if (configRow && configRow.value_json) {
      const cfg = JSON.parse(configRow.value_json);
      if (cfg && cfg.siteVersion !== TARGET_APP_VERSION) {
        cfg.siteVersion = TARGET_APP_VERSION;
        db.prepare("UPDATE site_config SET value_json = ?, updated_at = ? WHERE key = 'global'")
          .run(JSON.stringify(cfg), new Date().toISOString());
        db.prepare(`DELETE FROM site_config WHERE key = 'sitemap_cache'`).run();
        console.log(`[DB Migration] Automatically updated site_config version to ${TARGET_APP_VERSION} in SQLite`);
      }
    }
  } catch (err) {
    console.warn('[DB Migration] Notice on site_config version check:', err);
  }

  // Idempotent parity seeding for standalone SQLite operation (no Firestore needed)
  try {
    seedParityIfEmpty(db);
  } catch (err) {
    console.warn('[DB Migration] Notice on parity seed:', err);
  }

  // One-time repair (v3.0.1): ensure pre-existing AI uploads reassigned to shared category IDs (e.g. 'people') retain permanent AI Gallery markers
  try {
    const migRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'migration_ai_origin_v301'").get() as { value_json: string } | undefined;
    if (!migRow) {
      const candidates = db.prepare(`
        SELECT id, category_id, category_path_json, tags_json
        FROM wallpapers
        WHERE category_id IN ('ai', 'people', 'vehicles-and-transport', 'animals-and-creatures', 'landscapes', 'nature-landscapes')
      `).all() as { id: string; category_id: string; category_path_json: string; tags_json: string }[];

      const updateStmt = db.prepare(`
        UPDATE wallpapers
        SET category_path_json = ?, tags_json = ?
        WHERE id = ?
      `);

      for (const row of candidates) {
        let pathArr: string[] = [];
        let tagsArr: string[] = [];
        try { pathArr = JSON.parse(row.category_path_json || '[]'); } catch {}
        try { tagsArr = JSON.parse(row.tags_json || '[]'); } catch {}

        const isStudio = row.id.startsWith('wp-ai-') || pathArr[0] === 'AI Studio';
        const prefix = isStudio ? 'AI Studio' : 'AI Gallery';
        const leaf = pathArr.length > 0 && pathArr[0] !== 'AI Studio' && pathArr[0] !== 'AI Gallery'
          ? pathArr[pathArr.length - 1]
          : (pathArr[1] || row.category_id);
        const nextPath = [prefix, leaf];
        const hasAiTag = tagsArr.some((t) => {
          const s = String(t || '').toLowerCase();
          return s === 'ai-generated' || s === 'ai generated' || s === 'ai-wallpaper';
        });
        const nextTags = hasAiTag ? tagsArr : [...tagsArr, 'ai-generated'];

        updateStmt.run(JSON.stringify(nextPath), JSON.stringify(nextTags), row.id);
      }

      db.prepare(`
        INSERT INTO site_config (key, value_json, updated_at)
        VALUES ('migration_ai_origin_v301', '{"done":true}', ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
      `).run(new Date().toISOString());
      console.log(`[DB Migration] Repaired AI Gallery markers on ${candidates.length} AI wallpapers.`);
    }
  } catch (err) {
    console.warn('[DB Migration] Notice on AI origin migration:', err);
  }

  // Permanently standardize admin/owner & AI Studio uploader names to 'Bricktop'
  try {
    const updatedUsers = db
      .prepare(`
        UPDATE users
        SET name = 'Bricktop'
        WHERE id IN ('usr-admin-rtuckwell', 'user-rob')
           OR LOWER(TRIM(COALESCE(email, ''))) = 'rtuckwell@gmail.com'
           OR LOWER(TRIM(COALESCE(name, ''))) IN ('rtuckwell', 'rob', '@rob', 'rob (admin)')
      `)
      .run();

    const updatedWps = db
      .prepare(`
        UPDATE wallpapers
        SET uploader_name = 'Bricktop'
        WHERE COALESCE(TRIM(uploader_name), '') != 'Bricktop'
          AND (
            uploader_id IN ('usr-admin-rtuckwell', 'user-rob', 'user-ai-creator', 'guest', 'usr-community', 'desktopshop')
            OR uploader_role = 'admin'
            OR id LIKE 'wp-ai-%'
            OR LOWER(TRIM(COALESCE(uploader_name, ''))) IN (
              '', 'rob', '@rob', 'rob (admin)', 'rtuckwell', 'admin', 'administrator',
              'ai creator', 'ai studio', 'ai studio creator', 'ai wallpaper studio',
              'guest', 'desktopshop', 'mydesktop studio'
            )
            OR uploader_id NOT IN (
              SELECT id FROM users
              WHERE role != 'admin' AND LOWER(TRIM(COALESCE(email, ''))) != 'rtuckwell@gmail.com'
            )
          )
      `)
      .run();

    // Permanent SQLite triggers so owner/admin/AI/legacy wallpapers can NEVER revert from 'Bricktop'
    db.exec(`
      DROP TRIGGER IF EXISTS trg_wallpapers_bricktop_insert;
      CREATE TRIGGER trg_wallpapers_bricktop_insert
      AFTER INSERT ON wallpapers
      WHEN COALESCE(TRIM(NEW.uploader_name), '') != 'Bricktop'
        AND (
          NEW.uploader_id IN ('usr-admin-rtuckwell', 'user-rob', 'user-ai-creator', 'guest', 'usr-community', 'desktopshop')
          OR NEW.uploader_role = 'admin'
          OR NEW.id LIKE 'wp-ai-%'
          OR LOWER(TRIM(COALESCE(NEW.uploader_name, ''))) IN (
            '', 'rob', '@rob', 'rob (admin)', 'rtuckwell', 'admin', 'administrator',
            'ai creator', 'ai studio', 'ai studio creator', 'ai wallpaper studio',
            'guest', 'desktopshop', 'mydesktop studio'
          )
        )
      BEGIN
        UPDATE wallpapers SET uploader_name = 'Bricktop' WHERE id = NEW.id;
      END;

      DROP TRIGGER IF EXISTS trg_wallpapers_bricktop_update;
      CREATE TRIGGER trg_wallpapers_bricktop_update
      AFTER UPDATE OF uploader_name, uploader_id, uploader_role ON wallpapers
      WHEN COALESCE(TRIM(NEW.uploader_name), '') != 'Bricktop'
        AND (
          NEW.uploader_id IN ('usr-admin-rtuckwell', 'user-rob', 'user-ai-creator', 'guest', 'usr-community', 'desktopshop')
          OR NEW.uploader_role = 'admin'
          OR NEW.id LIKE 'wp-ai-%'
          OR LOWER(TRIM(COALESCE(NEW.uploader_name, ''))) IN (
            '', 'rob', '@rob', 'rob (admin)', 'rtuckwell', 'admin', 'administrator',
            'ai creator', 'ai studio', 'ai studio creator', 'ai wallpaper studio',
            'guest', 'desktopshop', 'mydesktop studio'
          )
        )
      BEGIN
        UPDATE wallpapers SET uploader_name = 'Bricktop' WHERE id = NEW.id;
      END;
    `);

    db.prepare(`UPDATE collections SET user_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(user_name, ''))) IN ('rtuckwell', 'rob', '@rob', 'rob (admin)')`).run();
    db.prepare(`UPDATE audit_log SET moderator_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(moderator_name, ''))) IN ('rtuckwell', 'rob', '@rob', 'rob (admin)')`).run();

    // Standardize Clubhouse subjects, topics/threads, and replies from 'Rob' to 'Bricktop'
    const updatedSubjects = db
      .prepare(`UPDATE forum_subjects SET created_by_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(created_by_name, ''))) IN ('rob', '@rob', 'rob (admin)', 'rtuckwell')`)
      .run();
    const updatedThreads = db
      .prepare(`UPDATE forum_threads SET author_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(author_name, ''))) IN ('rob', '@rob', 'rob (admin)', 'rtuckwell')`)
      .run();
    const updatedPosts = db
      .prepare(`UPDATE forum_posts SET author_name = 'Bricktop' WHERE LOWER(TRIM(COALESCE(author_name, ''))) IN ('rob', '@rob', 'rob (admin)', 'rtuckwell')`)
      .run();
    if ((updatedSubjects.changes || 0) + (updatedThreads.changes || 0) + (updatedPosts.changes || 0) > 0) {
      console.log(
        `[DB Migration] Renamed Rob -> Bricktop across Clubhouse (${updatedSubjects.changes} subjects, ${updatedThreads.changes} topics, ${updatedPosts.changes} replies).`
      );
    }

    const colRows = db.prepare(`SELECT id, items_json FROM collections WHERE items_json IS NOT NULL AND items_json != '[]'`).all() as Array<{ id: string; items_json: string }>;
    const updateColStmt = db.prepare(`UPDATE collections SET items_json = ? WHERE id = ?`);
    for (const col of colRows) {
      try {
        const items = JSON.parse(col.items_json);
        if (Array.isArray(items)) {
          let changed = false;
          const nextItems = items.map((item: any) => {
            if (item && item.author !== 'Bricktop') {
              changed = true;
              return { ...item, author: 'Bricktop' };
            }
            return item;
          });
          if (changed) {
            updateColStmt.run(JSON.stringify(nextItems), col.id);
          }
        }
      } catch {}
    }

    if ((updatedWps.changes || 0) > 0 || (updatedUsers.changes || 0) > 0) {
      db.prepare(`DELETE FROM site_config WHERE key = 'sitemap_cache'`).run();
      console.log(`[DB Migration] Updated ${updatedWps.changes} wallpaper uploader names to Bricktop.`);
    }
  } catch (err) {
    console.warn('[DB Migration] Notice on Bricktop uploader migration:', err);
  }

  // Canonical HTTPS migration: rewrite any stored http://mydesktop.club or www.mydesktop.club links to https://mydesktop.club
  try {
    const u1 = db
      .prepare(`
        UPDATE wallpapers
        SET url = REPLACE(REPLACE(REPLACE(url, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club'),
            thumbnail = REPLACE(REPLACE(REPLACE(thumbnail, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE url LIKE 'http://%mydesktop.club%' OR url LIKE 'https://www.mydesktop.club%'
           OR thumbnail LIKE 'http://%mydesktop.club%' OR thumbnail LIKE 'https://www.mydesktop.club%'
      `)
      .run();
    const u2 = db
      .prepare(`
        UPDATE users
        SET avatar = REPLACE(REPLACE(REPLACE(avatar, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE avatar LIKE 'http://%mydesktop.club%' OR avatar LIKE 'https://www.mydesktop.club%'
      `)
      .run();
    const u3 = db
      .prepare(`
        UPDATE forum_threads
        SET content = REPLACE(REPLACE(REPLACE(content, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club'),
            images_json = REPLACE(REPLACE(REPLACE(images_json, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE content LIKE '%http://%mydesktop.club%' OR content LIKE '%https://www.mydesktop.club%'
           OR images_json LIKE '%http://%mydesktop.club%' OR images_json LIKE '%https://www.mydesktop.club%'
      `)
      .run();
    const u4 = db
      .prepare(`
        UPDATE forum_posts
        SET content = REPLACE(REPLACE(REPLACE(content, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club'),
            images_json = REPLACE(REPLACE(REPLACE(images_json, 'http://www.mydesktop.club', 'https://mydesktop.club'), 'https://www.mydesktop.club', 'https://mydesktop.club'), 'http://mydesktop.club', 'https://mydesktop.club')
        WHERE content LIKE '%http://%mydesktop.club%' OR content LIKE '%https://www.mydesktop.club%'
           OR images_json LIKE '%http://%mydesktop.club%' OR images_json LIKE '%https://www.mydesktop.club%'
      `)
      .run();
    const totalHttpsChanges = (u1.changes || 0) + (u2.changes || 0) + (u3.changes || 0) + (u4.changes || 0);
    if (totalHttpsChanges > 0) {
      db.prepare(`DELETE FROM site_config WHERE key = 'sitemap_cache'`).run();
      console.log(`[DB Migration] Upgraded ${totalHttpsChanges} database URLs to canonical https://mydesktop.club.`);
    }
  } catch (err) {
    console.warn('[DB Migration] Notice on canonical HTTPS URL migration:', err);
  }

  // Idempotent cleanup: Keep Goshawk OS completely separate from mydesktop.club Clubhouse
  try {
    db.prepare(`DELETE FROM forum_posts WHERE id = 'post-apexos-support-welcome-1' OR thread_id = 'thread-apexos-support-welcome'`).run();
    db.prepare(`DELETE FROM forum_threads WHERE id = 'thread-apexos-support-welcome' OR subject_id = 'subj-apexos-support'`).run();
    db.prepare(`DELETE FROM forum_subjects WHERE id = 'subj-apexos-support'`).run();
  } catch (err) {
    console.warn('[DB Migration] Notice on Clubhouse legacy Goshawk section cleanup:', err);
  }

  // Env-based admin provisioning for mydesktop.club (survives fresh/dev DB resets).
  // Uses MYDESKTOP_ADMIN_* when set; falls back to GOSHAWK_ADMIN_* ONLY when no admin exists in users yet.
  try {
    const dedicatedEmail = (process.env.MYDESKTOP_ADMIN_EMAIL || '').trim();
    const dedicatedPass = (process.env.MYDESKTOP_ADMIN_PASSWORD || '').trim();
    const dedicatedName = (process.env.MYDESKTOP_ADMIN_NAME || 'Bricktop').trim().slice(0, 40) || 'Bricktop';

    const existingAdminCount = Number(
      (db.prepare("SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'").get() as { cnt: number } | undefined)?.cnt || 0
    );

    const useFallback = !dedicatedEmail && existingAdminCount === 0;
    const envEmail = dedicatedEmail || (useFallback ? (process.env.GOSHAWK_ADMIN_EMAIL || '').trim() : '');
    const envPass = dedicatedPass || (useFallback ? (process.env.GOSHAWK_ADMIN_PASSWORD || '').trim() : '');
    const envName = dedicatedEmail
      ? dedicatedName
      : ((process.env.GOSHAWK_ADMIN_NAME || 'Bricktop').trim().slice(0, 40) || 'Bricktop');

    if (envEmail && envPass.length >= 6) {
      const canonical = envEmail.toLowerCase();
      const target =
        (db.prepare('SELECT id, name, email, role, password_hash, email_verified, age_verified FROM users WHERE LOWER(email) = LOWER(?)').get(envEmail) as any) ||
        (db.prepare("SELECT id, name, email, role, password_hash, email_verified, age_verified FROM users WHERE id = 'usr-admin-rtuckwell'").get() as any);

      if (target) {
        const passwordMatches = target.password_hash ? bcrypt.compareSync(envPass, String(target.password_hash)) : false;
        const nextHash = passwordMatches ? target.password_hash : bcrypt.hashSync(envPass, 10);
        if (
          target.email !== envEmail ||
          target.role !== 'admin' ||
          Number(target.email_verified) !== 1 ||
          Number(target.age_verified) !== 1 ||
          !passwordMatches
        ) {
          db.prepare(`
            UPDATE users
            SET name = COALESCE(NULLIF(TRIM(name), ''), ?),
                email = ?,
                canonical_email = ?,
                password_hash = ?,
                role = 'admin',
                email_verified = 1,
                age_verified = 1
            WHERE id = ?
          `).run(envName, envEmail, canonical, nextHash, target.id);
        }
      } else {
        const hash = bcrypt.hashSync(envPass, 10);
        db.prepare(`
          INSERT INTO users (id, name, email, canonical_email, password_hash, role, avatar, bio, age_verified, email_verified, created_at, ai_credits)
          VALUES ('usr-admin-rtuckwell', ?, ?, ?, ?, 'admin', ?, 'Site Owner & Administrator', 1, 1, ?, 9999)
        `).run(
          envName,
          envEmail,
          canonical,
          hash,
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
          new Date().toISOString()
        );
      }
    }

    const adminRow = db
      .prepare("SELECT email FROM users WHERE role = 'admin' LIMIT 1")
      .get() as { email: string } | undefined;
    if (adminRow?.email) {
      const instRow = db
        .prepare('SELECT is_installed FROM installer_status WHERE id = 1')
        .get() as { is_installed: number } | undefined;
      if (!instRow || instRow.is_installed !== 1) {
        const nowIso = new Date().toISOString();
        db.prepare(`
          INSERT INTO installer_status (id, is_installed, installed_at, db_type, admin_email)
          VALUES (1, 1, ?, 'sqlite', ?)
          ON CONFLICT(id) DO UPDATE SET
            is_installed = 1,
            installed_at = COALESCE(installer_status.installed_at, excluded.installed_at),
            db_type = COALESCE(installer_status.db_type, excluded.db_type),
            admin_email = excluded.admin_email
        `).run(nowIso, adminRow.email);
        try {
          if (!fs.existsSync(lockPath)) {
            fs.writeFileSync(
              lockPath,
              JSON.stringify(
                {
                  installedAt: nowIso,
                  adminEmail: adminRow.email,
                  dbType: 'sqlite',
                  version: TARGET_APP_VERSION,
                },
                null,
                2
              ),
              'utf-8'
            );
          }
        } catch {}
      }
    }
  } catch (err) {
    console.warn('[DB Migration] Notice on env-based admin bootstrap:', err);
  }
}
