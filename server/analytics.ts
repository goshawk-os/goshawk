import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type Database from 'better-sqlite3';
import type express from 'express';
import { wallpapersDir, thumbnailsDir } from './storage';
import { ALL_CATEGORIES_FLAT } from '../src/data/categoriesData';

export type AnalyticsRange = '24h' | '7d' | '30d' | '90d' | 'all';

export const ALLOWED_CLIENT_EVENTS = new Set([
  'page_view',
  'wallpaper_view',
  'wallpaper_download',
  'search',
  'tool_open',
  'wallscan_search',
  'wallscan_download',
  'ai_generate',
  'collection_create',
]);

export interface UserAgentMeta {
  isBot: boolean;
  botName: string | null;
  deviceType: 'mobile' | 'tablet' | 'desktop' | 'bot';
  browser: string;
}

const BOT_PATTERNS: Array<{ re: RegExp; name: string }> = [
  { re: /googlebot/i, name: 'Googlebot' },
  { re: /adsbot-google|mediapartners-google|google-inspectiontool/i, name: 'Google Crawler' },
  { re: /bingbot|msnbot/i, name: 'Bingbot' },
  { re: /pinterestbot|pinterest/i, name: 'Pinterestbot' },
  { re: /twitterbot/i, name: 'Twitterbot' },
  { re: /facebookexternalhit|facebot|meta-externalfetcher/i, name: 'Meta / Facebook' },
  { re: /discordbot/i, name: 'Discordbot' },
  { re: /slackbot/i, name: 'Slackbot' },
  { re: /whatsapp/i, name: 'WhatsApp Preview' },
  { re: /linkedinbot/i, name: 'LinkedInBot' },
  { re: /telegrambot/i, name: 'TelegramBot' },
  { re: /applebot/i, name: 'Applebot' },
  { re: /duckduckbot/i, name: 'DuckDuckBot' },
  { re: /yandexbot/i, name: 'YandexBot' },
  { re: /baiduspider/i, name: 'Baiduspider' },
  { re: /ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|oai-searchbot/i, name: 'SEO / AI Crawler' },
  { re: /lighthouse|pagespeed|gtmetrix|headlesschrome|bot|crawler|spider|slurp/i, name: 'Automated Bot' },
];

export function parseUserAgentMeta(rawUa?: string | null): UserAgentMeta {
  const ua = String(rawUa || '');
  const lower = ua.toLowerCase();

  for (const bp of BOT_PATTERNS) {
    if (bp.re.test(ua)) {
      return {
        isBot: true,
        botName: bp.name,
        deviceType: 'bot',
        browser: bp.name,
      };
    }
  }

  let deviceType: 'mobile' | 'tablet' | 'desktop' = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceType = 'mobile';
  }

  let browser = 'Other';
  if (lower.includes('edg/') || lower.includes('edge/')) {
    browser = 'Edge';
  } else if (lower.includes('opr/') || lower.includes('opera')) {
    browser = 'Opera';
  } else if (lower.includes('firefox/') || lower.includes('fxios/')) {
    browser = 'Firefox';
  } else if (lower.includes('chrome/') || lower.includes('crios/')) {
    browser = 'Chrome';
  } else if (lower.includes('safari/')) {
    browser = 'Safari';
  }

  return {
    isBot: false,
    botName: null,
    deviceType,
    browser,
  };
}

export function extractRequestIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd.length > 0) {
    return String(fwd[0]).split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

export function computeVisitorHash(req: express.Request, dateIso?: string): string {
  const ip = extractRequestIp(req);
  const ua = String(req.headers['user-agent'] || '');
  const day = (dateIso || new Date().toISOString()).slice(0, 10);
  return crypto
    .createHash('sha256')
    .update(`${ip}|${ua}|${day}`)
    .digest('hex')
    .slice(0, 24);
}

export interface AnalyticsEventInput {
  eventType: string;
  targetId?: string | null;
  targetLabel?: string | null;
  meta?: Record<string, any> | null;
  path?: string | null;
  referrer?: string | null;
  sessionId?: string | null;
  userId?: string | null;
  createdAt?: string;
}

export function recordAnalyticsEvent(
  db: Database.Database,
  req: express.Request,
  input: AnalyticsEventInput
): void {
  try {
    const nowIso = input.createdAt || new Date().toISOString();
    const ua = String(req.headers['user-agent'] || '');
    const uaMeta = parseUserAgentMeta(ua);
    const visitorHash = computeVisitorHash(req, nowIso);
    const cleanPath = input.path ? String(input.path).slice(0, 240) : null;
    const cleanReferrer = input.referrer ? String(input.referrer).slice(0, 320) : null;
    const cleanTargetId = input.targetId ? String(input.targetId).slice(0, 120) : null;
    const cleanTargetLabel = input.targetLabel ? String(input.targetLabel).slice(0, 200) : null;
    const cleanSessionId = input.sessionId ? String(input.sessionId).slice(0, 80) : null;
    const cleanUserId = input.userId ? String(input.userId).slice(0, 80) : null;
    const metaJson =
      input.meta && typeof input.meta === 'object'
        ? JSON.stringify({
            ...input.meta,
            ...(uaMeta.botName ? { botName: uaMeta.botName } : {}),
          })
        : uaMeta.botName
        ? JSON.stringify({ botName: uaMeta.botName })
        : null;

    db.prepare(`
      INSERT INTO analytics_events (
        event_type, target_id, target_label, meta_json, path, referrer,
        session_id, visitor_hash, user_id, device_type, browser, is_bot, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(input.eventType).slice(0, 48),
      cleanTargetId,
      cleanTargetLabel,
      metaJson,
      cleanPath,
      cleanReferrer,
      cleanSessionId,
      visitorHash,
      cleanUserId,
      uaMeta.deviceType,
      uaMeta.browser,
      uaMeta.isBot ? 1 : 0,
      nowIso
    );
  } catch {
    // Non-blocking: analytics logging should never fail core requests
  }
}

function isAiRow(row: {
  id: string;
  category_id?: string | null;
  category_path_json?: string | null;
  tags_json?: string | null;
  watermark_note?: string | null;
}): boolean {
  if (String(row.id || '').startsWith('wp-ai-')) return true;
  if (String(row.category_id || '').toLowerCase() === 'ai') return true;
  const note = String(row.watermark_note || '').toLowerCase();
  if (note.includes('ai generated') || note.includes('ai studio')) return true;
  try {
    const pathArr: string[] = JSON.parse(row.category_path_json || '[]');
    if (Array.isArray(pathArr) && pathArr.some((p) => p === 'AI Studio' || p === 'AI Gallery')) {
      return true;
    }
  } catch {}
  try {
    const tagsArr: string[] = JSON.parse(row.tags_json || '[]');
    if (
      Array.isArray(tagsArr) &&
      tagsArr.some((t) => {
        const s = String(t || '').toLowerCase();
        return s === 'ai-generated' || s === 'ai generated' || s === 'ai-wallpaper';
      })
    ) {
      return true;
    }
  } catch {}
  return false;
}

function extractReferrerDomain(rawRef: string): string | null {
  const s = String(rawRef || '').trim();
  if (!s) return null;
  try {
    const parsed = new URL(s);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (
      !host ||
      host === 'mydesktop.club' ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app')
    ) {
      return null;
    }
    return host;
  } catch {
    return null;
  }
}

function computeRangeBounds(range: AnalyticsRange, now: Date): {
  startIso: string | null;
  prevStartIso: string | null;
  granularity: 'hourly' | 'daily';
  buckets: Array<{ key: string; label: string }>;
} {
  const endMs = now.getTime();
  if (range === '24h') {
    const startMs = endMs - 24 * 60 * 60 * 1000;
    const prevStartMs = startMs - 24 * 60 * 60 * 1000;
    const buckets: Array<{ key: string; label: string }> = [];
    for (let i = 23; i >= 0; i--) {
      const d = new Date(endMs - i * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 13); // YYYY-MM-DDTHH
      const hr = String(d.getUTCHours()).padStart(2, '0');
      buckets.push({ key, label: `${hr}:00` });
    }
    return {
      startIso: new Date(startMs).toISOString(),
      prevStartIso: new Date(prevStartMs).toISOString(),
      granularity: 'hourly',
      buckets,
    };
  }

  const days = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 30;
  const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1), 0, 0, 0));
  const prevStartDate = new Date(startDate.getTime() - days * 24 * 60 * 60 * 1000);

  const buckets: Array<{ key: string; label: string }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(startDate.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10); // YYYY-MM-DD
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    buckets.push({ key, label });
  }

  return {
    startIso: range === 'all' ? null : startDate.toISOString(),
    prevStartIso: range === 'all' ? null : prevStartDate.toISOString(),
    granularity: 'daily',
    buckets,
  };
}

function getPackPriceCents(description: string): number {
  const lower = String(description || '').toLowerCase();
  if (lower.includes('pro art director') || lower.includes('300')) return 1999;
  if (lower.includes('creator studio') || lower.includes('100')) return 799;
  if (lower.includes('starter spark') || lower.includes('25')) return 299;
  return 0;
}

export function queryAdminAnalytics(
  db: Database.Database,
  options: { range?: AnalyticsRange; includeBots?: boolean }
) {
  const range: AnalyticsRange = ['24h', '7d', '30d', '90d', 'all'].includes(String(options.range))
    ? (options.range as AnalyticsRange)
    : '30d';
  const includeBots = Boolean(options.includeBots);
  const now = new Date();
  const { startIso, prevStartIso, granularity, buckets: initialBuckets } = computeRangeBounds(range, now);

  // ----------------------------------------------------------------
  // 1. LIVE EVENT TELEMETRY WINDOW & RANGE FILTERING
  // ----------------------------------------------------------------
  const windowStats = db
    .prepare(
      `SELECT
        MIN(created_at) AS earliestEventAt,
        MAX(created_at) AS latestEventAt,
        COUNT(*) AS totalRecordedEvents
      FROM analytics_events`
    )
    .get() as { earliestEventAt: string | null; latestEventAt: string | null; totalRecordedEvents: number };

  const botClause = includeBots ? '1=1' : 'is_bot = 0';
  const periodWhere = startIso ? `${botClause} AND created_at >= ?` : botClause;
  const periodParams = startIso ? [startIso] : [];

  const countsByTypeRows = db
    .prepare(
      `SELECT event_type, COUNT(*) AS cnt
       FROM analytics_events
       WHERE ${periodWhere}
       GROUP BY event_type`
    )
    .all(...periodParams) as Array<{ event_type: string; cnt: number }>;

  const eventCountMap: Record<string, number> = {};
  for (const r of countsByTypeRows) {
    eventCountMap[r.event_type] = Number(r.cnt) || 0;
  }

  const uniqueAgg = db
    .prepare(
      `SELECT
        COUNT(DISTINCT visitor_hash) AS uniqueVisitors,
        COUNT(DISTINCT NULLIF(session_id, '')) AS uniqueSessions
       FROM analytics_events
       WHERE ${periodWhere}`
    )
    .get(...periodParams) as { uniqueVisitors: number; uniqueSessions: number };

  // Previous period comparison (when range !== 'all')
  let prevPageViews: number | null = null;
  let prevUniqueVisitors: number | null = null;
  let prevDownloads: number | null = null;
  let prevWallpaperViews: number | null = null;

  if (startIso && prevStartIso) {
    const prevAgg = db
      .prepare(
        `SELECT
          SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
          SUM(CASE WHEN event_type = 'wallpaper_view' THEN 1 ELSE 0 END) AS wallpaperViews,
          SUM(CASE WHEN event_type = 'wallpaper_download' THEN 1 ELSE 0 END) AS wallpaperDownloads,
          COUNT(DISTINCT visitor_hash) AS uniqueVisitors
         FROM analytics_events
         WHERE ${botClause} AND created_at >= ? AND created_at < ?`
      )
      .get(prevStartIso, startIso) as any;

    prevPageViews = Number(prevAgg?.pageViews) || 0;
    prevWallpaperViews = Number(prevAgg?.wallpaperViews) || 0;
    prevDownloads = Number(prevAgg?.wallpaperDownloads) || 0;
    prevUniqueVisitors = Number(prevAgg?.uniqueVisitors) || 0;
  }

  // Bot activity count & breakdown in same date window
  const botPeriodWhere = startIso ? `is_bot = 1 AND created_at >= ?` : `is_bot = 1`;
  const botEventsRows = db
    .prepare(
      `SELECT browser AS botName, COUNT(*) AS cnt
       FROM analytics_events
       WHERE ${botPeriodWhere}
       GROUP BY browser
       ORDER BY cnt DESC
       LIMIT 12`
    )
    .all(...periodParams) as Array<{ botName: string; cnt: number }>;
  const totalBotEvents = botEventsRows.reduce((acc, r) => acc + (Number(r.cnt) || 0), 0);

  // Build time-series buckets
  const sliceLen = granularity === 'hourly' ? 13 : 10;
  let timelineBuckets = initialBuckets;

  if (range === 'all') {
    const earliestDay = windowStats.earliestEventAt ? windowStats.earliestEventAt.slice(0, 10) : now.toISOString().slice(0, 10);
    const startD = new Date(`${earliestDay}T00:00:00.000Z`);
    const endD = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const spanDays = Math.min(365, Math.max(7, Math.floor((endD.getTime() - startD.getTime()) / (24 * 60 * 60 * 1000)) + 1));
    const calcStart = new Date(endD.getTime() - (spanDays - 1) * 24 * 60 * 60 * 1000);
    timelineBuckets = [];
    for (let i = 0; i < spanDays; i++) {
      const d = new Date(calcStart.getTime() + i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      timelineBuckets.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      });
    }
  }

  const tsRows = db
    .prepare(
      `SELECT
        SUBSTR(created_at, 1, ${sliceLen}) AS bucket,
        SUM(CASE WHEN event_type = 'page_view' THEN 1 ELSE 0 END) AS pageViews,
        SUM(CASE WHEN event_type = 'wallpaper_view' THEN 1 ELSE 0 END) AS wallpaperViews,
        SUM(CASE WHEN event_type = 'wallpaper_download' THEN 1 ELSE 0 END) AS wallpaperDownloads,
        SUM(CASE WHEN event_type = 'ai_generate' THEN 1 ELSE 0 END) AS aiGenerations,
        COUNT(DISTINCT visitor_hash) AS uniqueVisitors
       FROM analytics_events
       WHERE ${periodWhere}
       GROUP BY bucket
       ORDER BY bucket ASC`
    )
    .all(...periodParams) as Array<{
    bucket: string;
    pageViews: number;
    wallpaperViews: number;
    wallpaperDownloads: number;
    aiGenerations: number;
    uniqueVisitors: number;
  }>;

  const tsLookup = new Map(tsRows.map((r) => [r.bucket, r]));
  const timeSeries = timelineBuckets.map((b) => {
    const match = tsLookup.get(b.key);
    return {
      key: b.key,
      label: b.label,
      pageViews: Number(match?.pageViews) || 0,
      uniqueVisitors: Number(match?.uniqueVisitors) || 0,
      wallpaperViews: Number(match?.wallpaperViews) || 0,
      wallpaperDownloads: Number(match?.wallpaperDownloads) || 0,
      aiGenerations: Number(match?.aiGenerations) || 0,
    };
  });

  // Top Paths
  const topPaths = db
    .prepare(
      `SELECT
        COALESCE(NULLIF(path, ''), '/') AS path,
        COUNT(*) AS views,
        COUNT(DISTINCT visitor_hash) AS uniqueVisitors
       FROM analytics_events
       WHERE event_type = 'page_view' AND ${periodWhere}
       GROUP BY COALESCE(NULLIF(path, ''), '/')
       ORDER BY views DESC
       LIMIT 12`
    )
    .all(...periodParams) as Array<{ path: string; views: number; uniqueVisitors: number }>;

  // Top Referrers
  const rawReferrers = db
    .prepare(
      `SELECT referrer, COUNT(*) AS cnt
       FROM analytics_events
       WHERE event_type = 'page_view' AND referrer IS NOT NULL AND referrer != '' AND ${periodWhere}
       GROUP BY referrer`
    )
    .all(...periodParams) as Array<{ referrer: string; cnt: number }>;

  const refAggMap = new Map<string, number>();
  for (const r of rawReferrers) {
    const domain = extractReferrerDomain(r.referrer);
    if (!domain) continue;
    refAggMap.set(domain, (refAggMap.get(domain) || 0) + (Number(r.cnt) || 0));
  }
  const topReferrers = Array.from(refAggMap.entries())
    .map(([domain, visits]) => ({ domain, visits }))
    .sort((a, b) => b.visits - a.visits)
    .slice(0, 10);

  // Top Search Queries
  const topSearches = db
    .prepare(
      `SELECT
        LOWER(TRIM(target_label)) AS query,
        COUNT(*) AS count
       FROM analytics_events
       WHERE event_type = 'search' AND target_label IS NOT NULL AND TRIM(target_label) != '' AND ${periodWhere}
       GROUP BY LOWER(TRIM(target_label))
       ORDER BY count DESC
       LIMIT 15`
    )
    .all(...periodParams) as Array<{ query: string; count: number }>;

  // Interactive Tool & Feature Engagement
  const toolRows = db
    .prepare(
      `SELECT
        COALESCE(NULLIF(target_label, ''), target_id, 'Unknown Tool') AS tool,
        event_type,
        COUNT(*) AS count
       FROM analytics_events
       WHERE event_type IN ('tool_open', 'wallscan_search', 'wallscan_download', 'ai_generate', 'collection_create')
         AND ${periodWhere}
       GROUP BY tool, event_type
       ORDER BY count DESC
       LIMIT 20`
    )
    .all(...periodParams) as Array<{ tool: string; event_type: string; count: number }>;

  // Device & Browser Breakdown (Human traffic only so bots don't skew browser share)
  const deviceWhere = startIso ? `is_bot = 0 AND created_at >= ?` : `is_bot = 0`;
  const deviceRows = db
    .prepare(
      `SELECT COALESCE(NULLIF(device_type, ''), 'desktop') AS deviceType, COUNT(*) AS count
       FROM analytics_events
       WHERE ${deviceWhere}
       GROUP BY deviceType
       ORDER BY count DESC`
    )
    .all(...periodParams) as Array<{ deviceType: string; count: number }>;

  const browserRows = db
    .prepare(
      `SELECT COALESCE(NULLIF(browser, ''), 'Other') AS browser, COUNT(*) AS count
       FROM analytics_events
       WHERE ${deviceWhere}
       GROUP BY browser
       ORDER BY count DESC
       LIMIT 8`
    )
    .all(...periodParams) as Array<{ browser: string; count: number }>;

  // ----------------------------------------------------------------
  // 2. EXACT CATALOG & CONTENT TELEMETRY (ALL-TIME SQLITE)
  // ----------------------------------------------------------------
  const allWallpapers = db
    .prepare(
      `SELECT id, title, thumbnail, width, height, file_size, orientation, resolution_tier,
              category_id, category_path_json, tags_json, is_nsfw, uploader_name,
              rating_avg, rating_count, favorites_count, views, downloads, status,
              watermark_check, watermark_note, possible_duplicate, created_at
       FROM wallpapers`
    )
    .all() as Array<any>;

  const catNameById = new Map<string, string>();
  for (const c of ALL_CATEGORIES_FLAT) {
    if (c.id && c.name) catNameById.set(c.id, c.name);
  }
  const allCategories = db.prepare(`SELECT id, name, slug, parent_id FROM categories`).all() as Array<{
    id: string;
    name: string;
    slug: string;
    parent_id: string | null;
  }>;
  for (const c of allCategories) {
    if (c.id && c.name) catNameById.set(c.id, c.name);
  }
  const walkCategoryTree = (nodes: any[]) => {
    if (!Array.isArray(nodes)) return;
    for (const node of nodes) {
      if (node && typeof node === 'object') {
        if (node.id && node.name) catNameById.set(String(node.id), String(node.name));
        if (Array.isArray(node.children)) walkCategoryTree(node.children);
      }
    }
  };
  try {
    const configRows = db
      .prepare(`SELECT key, value_json FROM site_config WHERE key IN ('classic_categories_tree', 'ai_categories_tree', 'categories_dual')`)
      .all() as Array<{ key: string; value_json: string }>;
    for (const row of configRows) {
      try {
        const parsed = JSON.parse(row.value_json);
        if (Array.isArray(parsed)) {
          walkCategoryTree(parsed);
        } else if (parsed && typeof parsed === 'object') {
          if (Array.isArray(parsed.classic)) walkCategoryTree(parsed.classic);
          if (Array.isArray(parsed.ai)) walkCategoryTree(parsed.ai);
        }
      } catch {}
    }
  } catch {}
  if (!catNameById.has('ai')) catNameById.set('ai', 'AI Creations');
  if (!catNameById.has('uncategorized')) catNameById.set('uncategorized', 'Uncategorized');

  let approvedCount = 0;
  let pendingCount = 0;
  let rejectedCount = 0;
  let aiCount = 0;
  let classicCount = 0;
  let sfwCount = 0;
  let nsfwCount = 0;
  let cleanWatermarkCount = 0;
  let flaggedWatermarkCount = 0;
  let duplicateFlaggedCount = 0;
  let totalViewsAllTime = 0;
  let totalDownloadsAllTime = 0;
  let totalFavoritesAllTime = 0;
  let totalCatalogSizeMb = 0;

  const resTierMap = new Map<string, number>();
  const orientationMap = new Map<string, number>();
  const catStatsMap = new Map<
    string,
    { id: string; name: string; count: number; views: number; downloads: number; favorites: number; aiCount: number; classicCount: number }
  >();

  const approvedList: any[] = [];

  for (const w of allWallpapers) {
    const status = String(w.status || 'Approved');
    if (status === 'Approved') approvedCount++;
    else if (status === 'Pending') pendingCount++;
    else if (status === 'Rejected') rejectedCount++;

    const views = Number(w.views) || 0;
    const downloads = Number(w.downloads) || 0;
    const favorites = Number(w.favorites_count) || 0;
    const fileSize = Number(w.file_size) || 0;

    totalViewsAllTime += views;
    totalDownloadsAllTime += downloads;
    totalFavoritesAllTime += favorites;
    totalCatalogSizeMb += fileSize > 10240 ? fileSize / (1024 * 1024) : fileSize;

    if (w.watermark_check === 'Clean') cleanWatermarkCount++;
    else flaggedWatermarkCount++;

    if (w.possible_duplicate) duplicateFlaggedCount++;

    if (status === 'Approved') {
      approvedList.push(w);
      const isAi = isAiRow(w);
      if (isAi) aiCount++;
      else classicCount++;

      if (w.is_nsfw) nsfwCount++;
      else sfwCount++;

      const tier = String(w.resolution_tier || 'Other');
      resTierMap.set(tier, (resTierMap.get(tier) || 0) + 1);

      const orient = String(w.orientation || 'Landscape');
      orientationMap.set(orient, (orientationMap.get(orient) || 0) + 1);

      const catId = String(w.category_id || 'uncategorized').trim() || 'uncategorized';
      const catName =
        catNameById.get(catId) ||
        catId.replace(/[-_]+/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
      const existingCat = catStatsMap.get(catId) || {
        id: catId,
        name: catName,
        count: 0,
        views: 0,
        downloads: 0,
        favorites: 0,
        aiCount: 0,
        classicCount: 0,
      };
      existingCat.count++;
      existingCat.views += views;
      existingCat.downloads += downloads;
      existingCat.favorites += favorites;
      if (isAi) existingCat.aiCount++;
      else existingCat.classicCount++;
      catStatsMap.set(catId, existingCat);
    }
  }

  const resolutionTiers = Array.from(resTierMap.entries())
    .map(([tier, count]) => ({
      tier,
      count,
      percent: approvedCount > 0 ? Math.round((count / approvedCount) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const orientations = Array.from(orientationMap.entries())
    .map(([orientation, count]) => ({
      orientation,
      count,
      percent: approvedCount > 0 ? Math.round((count / approvedCount) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topCategories = Array.from(catStatsMap.values())
    .sort((a, b) => b.count - a.count || b.views - a.views)
    .slice(0, 20);

  const mapWallpaperRankItem = (w: any) => ({
    id: w.id,
    title: w.title,
    thumbnail: w.thumbnail,
    width: Number(w.width) || 0,
    height: Number(w.height) || 0,
    resolutionTier: w.resolution_tier || '',
    uploaderName: w.uploader_name || 'Bricktop',
    views: Number(w.views) || 0,
    downloads: Number(w.downloads) || 0,
    favorites: Number(w.favorites_count) || 0,
    ratingAvg: Number(w.rating_avg) || 0,
    ratingCount: Number(w.rating_count) || 0,
    isAi: isAiRow(w),
    createdAt: w.created_at,
  });

  const topWallpapers = {
    byViews: [...approvedList]
      .sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0))
      .slice(0, 10)
      .map(mapWallpaperRankItem),
    byDownloads: [...approvedList]
      .sort((a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0) || (Number(b.views) || 0) - (Number(a.views) || 0))
      .slice(0, 10)
      .map(mapWallpaperRankItem),
    byFavorites: [...approvedList]
      .sort((a, b) => (Number(b.favorites_count) || 0) - (Number(a.favorites_count) || 0) || (Number(b.views) || 0) - (Number(a.views) || 0))
      .slice(0, 10)
      .map(mapWallpaperRankItem),
    byRating: [...approvedList]
      .filter((w) => (Number(w.rating_count) || 0) > 0)
      .sort((a, b) => (Number(b.rating_avg) || 0) - (Number(a.rating_avg) || 0) || (Number(b.rating_count) || 0) - (Number(a.rating_count) || 0))
      .slice(0, 10)
      .map(mapWallpaperRankItem),
  };

  // ----------------------------------------------------------------
  // 3. USERS, COMMUNITY, MODERATION & CREDITS / REVENUE
  // ----------------------------------------------------------------
  const userRows = db
    .prepare(
      `SELECT id, role, age_verified, email_verified, ai_credits, created_at FROM users`
    )
    .all() as Array<{
    id: string;
    role: string;
    age_verified: number;
    email_verified: number | null;
    ai_credits: number | null;
    created_at: string;
  }>;

  let adminCount = 0;
  let moderatorCount = 0;
  let creatorCount = 0;
  let memberCount = 0;
  let emailVerifiedCount = 0;
  let ageVerifiedCount = 0;
  let newUsersInPeriod = 0;
  let totalCreditBalanceInCirculation = 0;
  let activeCreditHolders = 0;

  for (const u of userRows) {
    const r = String(u.role || 'member').toLowerCase();
    if (r === 'admin') adminCount++;
    else if (r === 'moderator') moderatorCount++;
    else if (r === 'creator') creatorCount++;
    else memberCount++;

    if (u.email_verified !== 0) emailVerifiedCount++;
    if (u.age_verified) ageVerifiedCount++;
    if (startIso && u.created_at && u.created_at >= startIso) newUsersInPeriod++;
    const bal = Number(u.ai_credits) || 0;
    totalCreditBalanceInCirculation += bal;
    if (bal > 0) activeCreditHolders++;
  }

  const colStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalCollections,
        SUM(CASE WHEN is_public = 1 THEN 1 ELSE 0 END) AS publicCollections,
        SUM(CASE WHEN is_public = 0 THEN 1 ELSE 0 END) AS privateCollections
       FROM collections`
    )
    .get() as any;

  const forumThreadStats = db
    .prepare(
      `SELECT
        COUNT(*) AS totalThreads,
        COALESCE(SUM(views), 0) AS totalForumViews
       FROM forum_threads`
    )
    .get() as any;

  const forumPostsCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM forum_posts`).get() as any)?.cnt || 0;
  const forumSubjectsCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM forum_subjects`).get() as any)?.cnt || 0;
  const aiCharactersCount = (db.prepare(`SELECT COUNT(*) AS cnt FROM ai_characters`).get() as any)?.cnt || 0;

  const auditAgg = db
    .prepare(
      `SELECT
        SUM(CASE WHEN action = 'Approved' THEN 1 ELSE 0 END) AS approvedCount,
        SUM(CASE WHEN action = 'Rejected' THEN 1 ELSE 0 END) AS rejectedCount
       FROM audit_log`
    )
    .get() as any;
  const auditApprovedCount = Number(auditAgg?.approvedCount) || 0;
  const auditRejectedCount = Number(auditAgg?.rejectedCount) || 0;
  const totalAuditDecisions = auditApprovedCount + auditRejectedCount;

  // Credit Transactions & Revenue
  const creditRows = db
    .prepare(
      `SELECT ct.id, ct.user_id, u.name AS user_name, ct.amount, ct.type, ct.description, ct.stripe_session_id, ct.created_at
       FROM credit_transactions ct
       LEFT JOIN users u ON u.id = ct.user_id
       ORDER BY ct.created_at DESC`
    )
    .all() as Array<{
    id: string;
    user_id: string;
    user_name: string | null;
    amount: number;
    type: string;
    description: string;
    stripe_session_id: string | null;
    created_at: string;
  }>;

  let totalPurchasedCredits = 0;
  let totalSpentCredits = 0;
  let totalAdminGiftedCredits = 0;
  let paidPurchaseCount = 0;
  let demoPurchaseCount = 0;
  let generationTxCount = 0;
  let liveRevenueCents = 0;

  for (const tx of creditRows) {
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'purchase') {
      totalPurchasedCredits += Math.max(0, amt);
      const isDemo = tx.stripe_session_id === 'demo_sandbox_test';
      if (isDemo) {
        demoPurchaseCount++;
      } else {
        paidPurchaseCount++;
        liveRevenueCents += getPackPriceCents(tx.description);
      }
    } else if (tx.type === 'generation') {
      totalSpentCredits += Math.abs(amt);
      generationTxCount++;
    } else if (tx.type === 'admin_gift') {
      totalAdminGiftedCredits += Math.max(0, amt);
    }
  }

  // ----------------------------------------------------------------
  // 4. ACTUAL DISK STORAGE FOOTPRINT
  // ----------------------------------------------------------------
  let wallpapersFilesCount = 0;
  let wallpapersBytes = 0;
  let thumbnailsFilesCount = 0;
  let thumbnailsBytes = 0;

  try {
    if (fs.existsSync(wallpapersDir)) {
      const files = fs.readdirSync(wallpapersDir);
      for (const f of files) {
        try {
          const st = fs.statSync(path.resolve(wallpapersDir, f));
          if (st.isFile()) {
            wallpapersFilesCount++;
            wallpapersBytes += st.size;
          }
        } catch {}
      }
    }
  } catch {}

  try {
    if (fs.existsSync(thumbnailsDir)) {
      const files = fs.readdirSync(thumbnailsDir);
      for (const f of files) {
        try {
          const st = fs.statSync(path.resolve(thumbnailsDir, f));
          if (st.isFile()) {
            thumbnailsFilesCount++;
            thumbnailsBytes += st.size;
          }
        } catch {}
      }
    }
  } catch {}

  let dbSizeBytes = 0;
  try {
    const dbFile = path.resolve(process.cwd(), 'data', 'mydesktop.db');
    if (fs.existsSync(dbFile)) {
      dbSizeBytes = fs.statSync(dbFile).size;
    }
  } catch {}

  const pageViews = eventCountMap['page_view'] || 0;
  const uniqueVisitors = Number(uniqueAgg?.uniqueVisitors) || 0;
  const uniqueSessions = Number(uniqueAgg?.uniqueSessions) || 0;

  return {
    generatedAt: now.toISOString(),
    range,
    includeBots,
    granularity,
    trackingWindow: {
      earliestEventAt: windowStats.earliestEventAt,
      latestEventAt: windowStats.latestEventAt,
      totalRecordedEvents: Number(windowStats.totalRecordedEvents) || 0,
      isEventLogPopulated: (Number(windowStats.totalRecordedEvents) || 0) > 0,
    },
    traffic: {
      pageViews,
      uniqueVisitors,
      uniqueSessions,
      pagesPerSession: uniqueSessions > 0 ? Math.round((pageViews / uniqueSessions) * 100) / 100 : 0,
      wallpaperViewsInPeriod: eventCountMap['wallpaper_view'] || 0,
      wallpaperDownloadsInPeriod: eventCountMap['wallpaper_download'] || 0,
      searchesInPeriod: eventCountMap['search'] || 0,
      aiGenerationsInPeriod: eventCountMap['ai_generate'] || 0,
      signupsInPeriod: eventCountMap['signup'] || 0,
      toolOpensInPeriod: eventCountMap['tool_open'] || 0,
      wallscanSearchesInPeriod: eventCountMap['wallscan_search'] || 0,
      wallscanDownloadsInPeriod: eventCountMap['wallscan_download'] || 0,
      previousPeriod: startIso
        ? {
            pageViews: prevPageViews,
            uniqueVisitors: prevUniqueVisitors,
            wallpaperViews: prevWallpaperViews,
            wallpaperDownloads: prevDownloads,
          }
        : null,
      botRequestsInPeriod: totalBotEvents,
      botBreakdown: botEventsRows.map((b) => ({
        botName: b.botName || 'Bot',
        count: Number(b.cnt) || 0,
      })),
      timeSeries,
      topPaths: topPaths.map((p) => ({
        path: p.path,
        views: Number(p.views) || 0,
        uniqueVisitors: Number(p.uniqueVisitors) || 0,
      })),
      topReferrers,
      topSearches: topSearches.map((s) => ({
        query: s.query,
        count: Number(s.count) || 0,
      })),
      toolUsage: toolRows.map((t) => ({
        tool: t.tool,
        eventType: t.event_type,
        count: Number(t.count) || 0,
      })),
      deviceBreakdown: deviceRows.map((d) => ({
        deviceType: d.deviceType,
        count: Number(d.count) || 0,
      })),
      browserBreakdown: browserRows.map((b) => ({
        browser: b.browser,
        count: Number(b.count) || 0,
      })),
    },
    catalog: {
      totalWallpapers: allWallpapers.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      aiCount,
      classicCount,
      sfwCount,
      nsfwCount,
      cleanWatermarkCount,
      flaggedWatermarkCount,
      duplicateFlaggedCount,
      totalViewsAllTime,
      totalDownloadsAllTime,
      totalFavoritesAllTime,
      avgViewsPerWallpaper: approvedCount > 0 ? Math.round((totalViewsAllTime / approvedCount) * 10) / 10 : 0,
      downloadPerViewRate: totalViewsAllTime > 0 ? Math.round((totalDownloadsAllTime / totalViewsAllTime) * 1000) / 10 : 0,
      totalCatalogSizeMb: Number(totalCatalogSizeMb.toFixed(1)),
      resolutionTiers,
      orientations,
      topCategories,
      topWallpapers,
    },
    communityAndRevenue: {
      users: {
        totalUsers: userRows.length,
        adminCount,
        moderatorCount,
        creatorCount,
        memberCount,
        emailVerifiedCount,
        ageVerifiedCount,
        newUsersInPeriod: startIso ? newUsersInPeriod : userRows.length,
      },
      collections: {
        totalCollections: Number(colStats?.totalCollections) || 0,
        publicCollections: Number(colStats?.publicCollections) || 0,
        privateCollections: Number(colStats?.privateCollections) || 0,
      },
      forum: {
        totalSubjects: Number(forumSubjectsCount) || 0,
        totalThreads: Number(forumThreadStats?.totalThreads) || 0,
        totalReplies: Number(forumPostsCount) || 0,
        totalForumViews: Number(forumThreadStats?.totalForumViews) || 0,
      },
      aiCharactersCount: Number(aiCharactersCount) || 0,
      moderation: {
        auditApprovedCount,
        auditRejectedCount,
        totalAuditDecisions,
        approvalRate: totalAuditDecisions > 0 ? Math.round((auditApprovedCount / totalAuditDecisions) * 1000) / 10 : null,
      },
      credits: {
        totalPurchasedCredits,
        totalSpentCredits,
        totalAdminGiftedCredits,
        totalBalanceInCirculation: totalCreditBalanceInCirculation,
        activeCreditHolders,
        paidPurchaseCount,
        demoPurchaseCount,
        generationTxCount,
        liveRevenueCents,
        recentTransactions: creditRows.slice(0, 12).map((tx) => ({
          id: tx.id,
          userName: tx.user_name || 'Member',
          amount: Number(tx.amount) || 0,
          type: tx.type,
          description: tx.description,
          isDemo: tx.stripe_session_id === 'demo_sandbox_test',
          createdAt: tx.created_at,
        })),
      },
    },
    storage: {
      wallpapersFilesCount,
      wallpapersSizeMb: Number((wallpapersBytes / (1024 * 1024)).toFixed(2)),
      thumbnailsFilesCount,
      thumbnailsSizeMb: Number((thumbnailsBytes / (1024 * 1024)).toFixed(2)),
      totalUploadsSizeMb: Number(((wallpapersBytes + thumbnailsBytes) / (1024 * 1024)).toFixed(2)),
      dbSizeMb: Number((dbSizeBytes / (1024 * 1024)).toFixed(2)),
    },
  };
}
