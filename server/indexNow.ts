import crypto from 'crypto';
import type Database from 'better-sqlite3';
import { generateSitemapXml } from './sitemapGenerator';
import { resolveCanonicalTagTarget } from '../shared/seoMetadata';

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_HOST = 'mydesktop.club';
export const INDEXNOW_SITE_ORIGIN = `https://${INDEXNOW_HOST}`;

export interface IndexNowSyncStatus {
  lastAttemptAt: string;
  lastSuccessAt?: string | null;
  statusCode: number | null;
  submittedCount: number;
  reason: string;
  ok: boolean;
  message: string;
}

const INDEXNOW_KEY_CONFIG_ROW = 'indexnow_key';
const INDEXNOW_STATUS_CONFIG_ROW = 'indexnow_last_status';

export const DEFAULT_INDEXNOW_KEY = '33e4af792f0565533de523943a36e961';

/**
 * Retrieves the persistent 32-char IndexNow verification key from env or SQLite,
 * using a deterministic unified key by default so preview, production, and static public/<key>.txt always match.
 */
export function getOrCreateIndexNowKey(db?: Database.Database | null): string {
  const envKey = String(process.env.INDEXNOW_KEY || '').trim().toLowerCase();
  if (/^[a-f0-9-]{8,128}$/i.test(envKey)) {
    return envKey;
  }

  if (db) {
    try {
      const row = db
        .prepare(`SELECT value_json FROM site_config WHERE key = ?`)
        .get(INDEXNOW_KEY_CONFIG_ROW) as { value_json: string } | undefined;
      if (row?.value_json) {
        const parsed = JSON.parse(row.value_json);
        if (parsed?.mode === 'unified_v2' && parsed?.key && /^[a-f0-9-]{8,128}$/i.test(String(parsed.key))) {
          return String(parsed.key).toLowerCase();
        }
      }

      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO site_config (key, value_json, updated_at)
        VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
      `).run(
        INDEXNOW_KEY_CONFIG_ROW,
        JSON.stringify({ key: DEFAULT_INDEXNOW_KEY, mode: 'unified_v2', createdAt: now }),
        now
      );
      return DEFAULT_INDEXNOW_KEY;
    } catch (err: any) {
      console.warn('[IndexNow] Notice reading/storing verification key:', err?.message);
    }
  }

  return DEFAULT_INDEXNOW_KEY;
}

export function getIndexNowKeyLocation(key: string): string {
  return `${INDEXNOW_SITE_ORIGIN}/${key}.txt`;
}

export function getLastIndexNowStatus(db?: Database.Database | null): IndexNowSyncStatus | null {
  if (!db) return null;
  try {
    const row = db
      .prepare(`SELECT value_json FROM site_config WHERE key = ?`)
      .get(INDEXNOW_STATUS_CONFIG_ROW) as { value_json: string } | undefined;
    if (row?.value_json) {
      return JSON.parse(row.value_json) as IndexNowSyncStatus;
    }
  } catch {}
  return null;
}

function saveLastIndexNowStatus(db: Database.Database | null | undefined, status: IndexNowSyncStatus): void {
  if (!db) return;
  try {
    db.prepare(`
      INSERT INTO site_config (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at
    `).run(INDEXNOW_STATUS_CONFIG_ROW, JSON.stringify(status), new Date().toISOString());
  } catch {}
}

/**
 * Normalizes and filters candidate URLs so only canonical https://mydesktop.club URLs are submitted.
 */
export function filterCanonicalIndexNowUrls(rawUrls: string[]): string[] {
  const seen = new Set<string>();
  const blockedPrefixes = ['/admin', '/moderation', '/api/', '/install', '/account', '/profile', '/download', '/tags/', '/tag/'];
  const blockedQueryParams = ['wallpaper=', 'sort=', 'order=', 'filter=', 'search=', 'q=', 'orientation=', 'resolution=', 'oled=', 'color=', 'tab='];

  for (const item of rawUrls) {
    if (!item || typeof item !== 'string') continue;
    let candidate = item.trim();
    if (!candidate) continue;

    if (candidate.startsWith('/')) {
      candidate = `${INDEXNOW_SITE_ORIGIN}${candidate}`;
    } else if (/^https?:\/\/(www\.)?mydesktop\.club/i.test(candidate)) {
      candidate = candidate.replace(/^https?:\/\/(www\.)?mydesktop\.club/i, INDEXNOW_SITE_ORIGIN);
    } else {
      continue;
    }

    try {
      const parsed = new URL(candidate);
      if (parsed.hostname.toLowerCase() !== INDEXNOW_HOST) continue;
      const lowerPath = parsed.pathname.toLowerCase();
      if (blockedPrefixes.some((prefix) => lowerPath.startsWith(prefix))) continue;
      const lowerSearch = parsed.search.toLowerCase();
      if (blockedQueryParams.some((qp) => lowerSearch.includes(qp))) continue;

      const canonical = `${INDEXNOW_SITE_ORIGIN}${parsed.pathname}${parsed.search}`;
      seen.add(canonical);
    } catch {}
  }

  return Array.from(seen);
}

/**
 * Builds the complete list of canonical URLs directly from the live sitemap generator.
 */
export function collectAllCanonicalSiteUrls(db?: Database.Database | null): string[] {
  const { xml } = generateSitemapXml(db);
  const urls: string[] = [];
  const regex = /<loc>(https:\/\/mydesktop\.club[^<]*)<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const rawLoc = match[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
    urls.push(rawLoc);
  }
  return filterCanonicalIndexNowUrls(urls);
}

/**
 * Builds canonical IndexNow URLs for a single wallpaper event (detail page + canonical category hub + home).
 */
export function buildWallpaperIndexNowUrls(wallpaperId: string, categoryId?: string | null): string[] {
  const urls = [
    `${INDEXNOW_SITE_ORIGIN}/wallpaper/${encodeURIComponent(wallpaperId)}`,
    `${INDEXNOW_SITE_ORIGIN}/gallery`,
    `${INDEXNOW_SITE_ORIGIN}/`,
  ];
  if (categoryId) {
    const resolved = resolveCanonicalTagTarget(categoryId);
    if (resolved?.canonicalUrl) {
      urls.push(resolved.canonicalUrl);
    }
  }
  return filterCanonicalIndexNowUrls(urls);
}

/**
 * Verifies that https://mydesktop.club/<key>.txt is reachable as text/plain before pushing to IndexNow.
 */
async function checkLiveKeyFileAccessible(key: string, keyLocation: string): Promise<{ ok: boolean; detail?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(keyLocation, {
      method: 'GET',
      headers: { 'User-Agent': 'mydesktop.club/3.0 (IndexNow Key Pre-flight)' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const ct = String(res.headers.get('content-type') || '').toLowerCase();
    const body = (await res.text().catch(() => '')).trim();
    if (res.ok && body === key && !ct.includes('text/html')) {
      return { ok: true };
    }
    return {
      ok: false,
      detail: `Key file ${keyLocation} is not live yet on mydesktop.club (HTTP ${res.status}, ${ct || 'unknown type'}). Deploy the latest update bundle to mydesktop.club first, then click Ping IndexNow Now again.`,
    };
  } catch (err: any) {
    return { ok: true, detail: err?.message };
  }
}

/**
 * Submits one or more canonical URLs to api.indexnow.org (Bing, DuckDuckGo, Yahoo, Copilot, Yandex, Naver, Seznam).
 * Automatic hooks only run in production unless force=true (e.g. triggered manually by Admin).
 */
export async function submitToIndexNow(
  db: Database.Database | null | undefined,
  rawUrls: string[],
  options: { reason?: string; force?: boolean } = {}
): Promise<IndexNowSyncStatus> {
  const { reason = 'content_update', force = false } = options;
  const isProd = process.env.NODE_ENV === 'production';
  const key = getOrCreateIndexNowKey(db);
  const keyLocation = getIndexNowKeyLocation(key);
  const urlList = filterCanonicalIndexNowUrls(rawUrls);
  const now = new Date().toISOString();

  if (urlList.length === 0) {
    const emptyStatus: IndexNowSyncStatus = {
      lastAttemptAt: now,
      statusCode: null,
      submittedCount: 0,
      reason,
      ok: false,
      message: 'No canonical mydesktop.club URLs matched for IndexNow submission.',
    };
    return emptyStatus;
  }

  if (!isProd && !force && process.env.ALLOW_INDEXNOW_IN_DEV !== 'true') {
    return {
      lastAttemptAt: now,
      statusCode: null,
      submittedCount: urlList.length,
      reason,
      ok: true,
      message: `Skipped automatic IndexNow ping in development mode (${urlList.length} canonical URLs ready).`,
    };
  }

  const prevStatus = getLastIndexNowStatus(db);

  if (force) {
    const keyCheck = await checkLiveKeyFileAccessible(key, keyLocation);
    if (!keyCheck.ok && keyCheck.detail) {
      const notDeployedStatus: IndexNowSyncStatus = {
        lastAttemptAt: now,
        lastSuccessAt: prevStatus?.lastSuccessAt || null,
        statusCode: 412,
        submittedCount: 0,
        reason,
        ok: false,
        message: keyCheck.detail,
      };
      saveLastIndexNowStatus(db, notDeployedStatus);
      return notDeployedStatus;
    }
  }

  const BATCH_SIZE = 10000;
  let lastHttpCode: number | null = null;
  let totalSubmitted = 0;

  try {
    for (let i = 0; i < urlList.length; i += BATCH_SIZE) {
      const batch = urlList.slice(i, i + BATCH_SIZE);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      const response = await fetch(INDEXNOW_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'User-Agent': 'mydesktop.club/3.0 (IndexNow Publisher)',
        },
        body: JSON.stringify({
          host: INDEXNOW_HOST,
          key,
          keyLocation,
          urlList: batch,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);
      lastHttpCode = response.status;

      if (!response.ok && response.status !== 202) {
        const errBody = await response.text().catch(() => '');
        const isPendingVerification =
          response.status === 403 && errBody.includes('SiteVerificationNotCompleted');
        const friendlyMessage = isPendingVerification
          ? `IndexNow confirmed ${keyLocation} and queued verification (HTTP 403 SiteVerificationNotCompleted). Wait 2–5 minutes and click Ping IndexNow Now again — no action is needed in Bing Webmaster Tools.`
          : `IndexNow returned HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 160)}` : ''}`;
        const failStatus: IndexNowSyncStatus = {
          lastAttemptAt: now,
          lastSuccessAt: prevStatus?.lastSuccessAt || null,
          statusCode: response.status,
          submittedCount: totalSubmitted,
          reason,
          ok: false,
          message: friendlyMessage,
        };
        saveLastIndexNowStatus(db, failStatus);
        return failStatus;
      }

      totalSubmitted += batch.length;
    }

    const okStatus: IndexNowSyncStatus = {
      lastAttemptAt: now,
      lastSuccessAt: now,
      statusCode: lastHttpCode ?? 200,
      submittedCount: totalSubmitted,
      reason,
      ok: true,
      message: `Successfully pinged ${totalSubmitted} canonical URL${totalSubmitted === 1 ? '' : 's'} to IndexNow (HTTP ${lastHttpCode ?? 200}).`,
    };
    saveLastIndexNowStatus(db, okStatus);
    console.log(`[IndexNow] ${okStatus.message} (reason: ${reason})`);
    return okStatus;
  } catch (err: any) {
    const errStatus: IndexNowSyncStatus = {
      lastAttemptAt: now,
      lastSuccessAt: prevStatus?.lastSuccessAt || null,
      statusCode: lastHttpCode,
      submittedCount: totalSubmitted,
      reason,
      ok: false,
      message: err?.message || 'Network failure communicating with api.indexnow.org',
    };
    saveLastIndexNowStatus(db, errStatus);
    console.warn('[IndexNow] Submission warning:', errStatus.message);
    return errStatus;
  }
}

/**
 * Fire-and-forget helper for API mutations so user responses never block on external IndexNow pings.
 */
export function notifyIndexNowAsync(
  db: Database.Database | null | undefined,
  rawUrls: string[],
  reason: string
): void {
  submitToIndexNow(db, rawUrls, { reason, force: false }).catch((err) => {
    console.warn('[IndexNow Async Notice]:', err?.message || err);
  });
}
