import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type Database from 'better-sqlite3';
import {
  EDITORIAL_GUIDE_SEO,
  CURRENT_TREND_RADAR_SLUG,
  slugifyCreatorName,
  resolveCanonicalTagTarget,
} from '../shared/seoMetadata';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = process.env.APP_ROOT
  ? path.resolve(process.env.APP_ROOT)
  : (fs.existsSync(path.resolve(process.cwd(), 'package.json')) || fs.existsSync(path.resolve(process.cwd(), 'dist')))
    ? process.cwd()
    : path.resolve(__dirname, '..');

export const BASE_URL = 'https://mydesktop.club';

const escapeXml = (str: string): string => {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

export interface SitemapResult {
  xml: string;
  totalCount: number;
  wallpaperCount: number;
  categoryCount: number;
  generatedAt: string;
}

/**
 * Dynamically queries SQLite database for all approved wallpapers and categories,
 * assembling a fully Google-compliant XML sitemap with <image:image> elements.
 */
export function generateSitemapXml(db?: Database.Database | null): SitemapResult {
  const now = new Date().toISOString().split('T')[0];
  const generatedAt = new Date().toISOString();

  // 1. Core static & high-intent SEO landing routes
  const staticRoutes = [
    { loc: `${BASE_URL}/`, priority: '1.0', changefreq: 'daily', lastmod: now },
    { loc: `${BASE_URL}/gallery`, priority: '0.9', changefreq: 'daily', lastmod: now },
    { loc: `${BASE_URL}/wallpapers/4k`, priority: '0.9', changefreq: 'daily', lastmod: now },
    { loc: `${BASE_URL}/wallpapers/8k`, priority: '0.9', changefreq: 'daily', lastmod: now },
    { loc: `${BASE_URL}/wallpapers/qhd`, priority: '0.8', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/wallpapers/ultrawide`, priority: '0.8', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/wallpapers/oled`, priority: '0.8', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/wallpapers/mobile`, priority: '0.8', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/macbook-pro-minimalist`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/ultrawide-32-9-cinematic`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/oled-iphone-dark-lockscreens`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/dual-monitor-4k-battlestation`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/apple-studio-display-5k`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/rog-ally-handheld-backgrounds`, priority: '0.8', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/hubs/asus-proart-creator-themes`, priority: '0.8', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/aesthetics/retro-futurism`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/aesthetics/y2k-aesthetic`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/aesthetics/lofi-synthwave`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/aesthetics/biophilic-design`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/aesthetics/minimalist-workspace`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/packs/ultimate-minimalist-workspace`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/packs/cyberpunk-neon-battlestation`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/packs/oled-darkroom-essentials`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/trends/${CURRENT_TREND_RADAR_SLUG}`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    ...Object.values(EDITORIAL_GUIDE_SEO).map((guide) => ({
      loc: guide.canonical,
      priority: '0.9',
      changefreq: 'monthly',
      lastmod: guide.updatedDate || now,
    })),
    { loc: `${BASE_URL}/ai-studio`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/tools/ai-prompt-wallpaper-converter`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/tools/dual-monitor-wallpaper-cropper`, priority: '0.9', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/clubhouse`, priority: '0.8', changefreq: 'daily', lastmod: now },
    { loc: `${BASE_URL}/wallscan`, priority: '0.7', changefreq: 'weekly', lastmod: now },
    { loc: `${BASE_URL}/features`, priority: '0.6', changefreq: 'monthly', lastmod: now },
    { loc: `${BASE_URL}/rules`, priority: '0.5', changefreq: 'monthly', lastmod: now },
  ];

  // 2. Query categories from DB and emit ONLY self-canonical master category URLs
  // (Non-canonical subcategories consolidate to master categories so sitemaps never list alternate pages)
  const categoryRoutes: { loc: string; priority: string; changefreq: string; lastmod: string }[] = [];
  const seenCanonicalCatUrls = new Set<string>([`${BASE_URL}/gallery`, `${BASE_URL}/`]);
  let categoryCount = 0;

  const pushCanonicalCategoryRoute = (rawKey: string) => {
    const resolved = resolveCanonicalTagTarget(rawKey);
    if (!resolved.canonicalUrl || seenCanonicalCatUrls.has(resolved.canonicalUrl)) return;
    seenCanonicalCatUrls.add(resolved.canonicalUrl);
    categoryRoutes.push({
      loc: resolved.canonicalUrl,
      priority: '0.8',
      changefreq: 'weekly',
      lastmod: now,
    });
  };

  if (db) {
    try {
      const rows = db.prepare('SELECT id, name, slug, parent_id FROM categories ORDER BY display_order ASC, name ASC').all() as {
        id: string;
        name: string;
        slug?: string;
        parent_id?: string | null;
      }[];

      if (rows && rows.length > 0) {
        rows.forEach((cat) => {
          const catKey = cat.slug || cat.id;
          pushCanonicalCategoryRoute(catKey);
        });
        categoryCount = categoryRoutes.length;
      }
    } catch (err) {
      console.warn('[Sitemap] Could not query categories from DB:', err);
    }
  }

  // Fallback master categories if DB query was empty
  if (categoryRoutes.length === 0) {
    const defaultMasterCategories = [
      'abstract', 'nature', 'oceans', 'architecture', 'digital-art', 'vehicles', 'people', 'space', 'os'
    ];
    defaultMasterCategories.forEach((slug) => pushCanonicalCategoryRoute(slug));
    categoryCount = categoryRoutes.length;
  }

  // 3. Query approved wallpapers from DB
  const wallpaperRoutes: {
    loc: string;
    priority: string;
    changefreq: string;
    lastmod: string;
    image: string;
  }[] = [];
  let wallpaperCount = 0;

  if (db) {
    try {
      const rows = db.prepare(`
        SELECT id, title, description, url, thumbnail, created_at
        FROM wallpapers
        WHERE LOWER(status) = 'approved'
          AND (is_nsfw IS NULL OR is_nsfw = 0)
        ORDER BY created_at DESC
      `).all() as {
        id: string;
        title: string;
        description: string | null;
        url: string;
        thumbnail: string;
        created_at: string;
      }[];

      if (rows && rows.length > 0) {
        wallpaperCount = rows.length;
        rows.forEach((w) => {
          let imageUrl = (w.url || w.thumbnail || '').trim();
          if (!imageUrl || imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) return;
          imageUrl = imageUrl.replace(/^https?:\/\/(www\.)?mydesktop\.club/i, BASE_URL);
          if (imageUrl.startsWith('http://')) {
            imageUrl = `https://${imageUrl.slice('http://'.length)}`;
          } else if (!imageUrl.startsWith('https://')) {
            imageUrl = `${BASE_URL}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
          }
          try {
            imageUrl = new URL(imageUrl).toString();
          } catch {
            imageUrl = encodeURI(imageUrl);
          }

          let lastmodDate = now;
          if (w.created_at) {
            try {
              lastmodDate = new Date(w.created_at).toISOString().split('T')[0];
            } catch {}
          }

          wallpaperRoutes.push({
            loc: `${BASE_URL}/wallpaper/${encodeURIComponent(w.id)}`,
            priority: '0.8',
            changefreq: 'monthly',
            lastmod: lastmodDate,
            image: imageUrl,
          });
        });
      }
    } catch (err) {
      console.warn('[Sitemap] Could not query wallpapers from DB:', err);
    }
  }

  // 4. Query creators with >=2 approved wallpapers and emit clean /creator/:username URLs
  const creatorRoutes: { loc: string; priority: string; changefreq: string; lastmod: string }[] = [];
  if (db) {
    try {
      const creatorRows = db.prepare(`
        SELECT w.uploader_id,
               COALESCE(NULLIF(TRIM(u.name), ''), NULLIF(TRIM(MAX(w.uploader_name)), ''), 'Bricktop') as creator_name,
               COUNT(*) as cnt,
               MAX(w.created_at) as latest
        FROM wallpapers w
        LEFT JOIN users u ON u.id = w.uploader_id
        WHERE LOWER(w.status) = 'approved'
          AND ((w.uploader_id IS NOT NULL AND TRIM(w.uploader_id) != '') OR (w.uploader_name IS NOT NULL AND TRIM(w.uploader_name) != ''))
        GROUP BY COALESCE(NULLIF(TRIM(u.name), ''), NULLIF(TRIM(w.uploader_name)), w.uploader_id)
        HAVING COUNT(*) >= 2
      `).all() as Array<{ uploader_id?: string; creator_name?: string; cnt: number; latest?: string }>;

      const seenCreatorSlugs = new Set<string>();
      for (const c of creatorRows) {
        const slug = slugifyCreatorName(c.creator_name || c.uploader_id || 'bricktop');
        if (!slug || seenCreatorSlugs.has(slug)) continue;
        seenCreatorSlugs.add(slug);

        let lastmodDate = now;
        if (c.latest) {
          try { lastmodDate = new Date(c.latest).toISOString().split('T')[0]; } catch {}
        }
        creatorRoutes.push({
          loc: `${BASE_URL}/creator/${encodeURIComponent(slug)}`,
          priority: '0.7',
          changefreq: 'weekly',
          lastmod: lastmodDate,
        });
      }
      if (!seenCreatorSlugs.has('bricktop')) {
        creatorRoutes.push({
          loc: `${BASE_URL}/creator/bricktop`,
          priority: '0.7',
          changefreq: 'weekly',
          lastmod: now,
        });
      }
    } catch {}
  }

  const totalCount = staticRoutes.length + categoryRoutes.length + wallpaperRoutes.length + creatorRoutes.length;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${staticRoutes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(r.loc)}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${categoryRoutes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(r.loc)}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${creatorRoutes
  .map(
    (r) => `  <url>
    <loc>${escapeXml(r.loc)}</loc>
    <lastmod>${r.lastmod}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>
  </url>`
  )
  .join('\n')}
${wallpaperRoutes
  .map(
    (w) => `  <url>
    <loc>${escapeXml(w.loc)}</loc>
    <lastmod>${w.lastmod}</lastmod>
    <changefreq>${w.changefreq}</changefreq>
    <priority>${w.priority}</priority>
    <image:image>
      <image:loc>${escapeXml(w.image)}</image:loc>
    </image:image>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  return {
    xml,
    totalCount,
    wallpaperCount,
    categoryCount,
    generatedAt,
  };
}

/**
 * Writes the generated sitemap to public/sitemap.xml and dist/sitemap.xml
 */
export function writeSitemapToDisk(xml: string): { writtenToPublic: boolean; writtenToDist: boolean } {
  let writtenToPublic = false;
  let writtenToDist = false;

  const publicPath = path.resolve(rootDir, 'public', 'sitemap.xml');
  try {
    const publicDir = path.dirname(publicPath);
    if (!fs.existsSync(publicDir)) {
      fs.mkdirSync(publicDir, { recursive: true });
    }
    fs.writeFileSync(publicPath, xml, 'utf-8');
    writtenToPublic = true;
  } catch (err) {
    console.warn('[Sitemap] Could not write to public/sitemap.xml:', err);
  }

  const distDir = path.resolve(rootDir, 'dist');
  const distPath = path.resolve(distDir, 'sitemap.xml');
  if (fs.existsSync(distDir)) {
    try {
      fs.writeFileSync(distPath, xml, 'utf-8');
      writtenToDist = true;
    } catch (err) {
      console.warn('[Sitemap] Could not write to dist/sitemap.xml:', err);
    }
  }

  return { writtenToPublic, writtenToDist };
}

let cachedSitemapXml: string | null = null;
let lastSitemapTime = 0;

export function setCachedSitemapXml(xml: string) {
  cachedSitemapXml = xml;
  lastSitemapTime = Date.now();
}

export function getCachedOrFreshSitemapXml(
  dbProvider?: (() => Database.Database) | Database.Database | null,
  force = false
): string {
  const now = Date.now();
  if (!force && cachedSitemapXml && now - lastSitemapTime < 30 * 60 * 1000) {
    return cachedSitemapXml;
  }
  try {
    const db = typeof dbProvider === 'function' ? dbProvider() : dbProvider;
    const result = generateSitemapXml(db);
    cachedSitemapXml = result.xml;
    lastSitemapTime = now;
    writeSitemapToDisk(result.xml);
    return cachedSitemapXml;
  } catch (err) {
    console.warn('[Sitemap] Dynamic DB generation warning, attempting disk fallback:', err);
    const distPath = path.resolve(rootDir, 'dist', 'sitemap.xml');
    const publicPath = path.resolve(rootDir, 'public', 'sitemap.xml');
    if (fs.existsSync(distPath)) {
      try { return fs.readFileSync(distPath, 'utf-8'); } catch {}
    }
    if (fs.existsSync(publicPath)) {
      try { return fs.readFileSync(publicPath, 'utf-8'); } catch {}
    }
    return '';
  }
}

/**
 * Invalidates the cached sitemap and immediately rebuilds & writes it when a DB handle is supplied.
 */
export function invalidateSitemapCache(db?: Database.Database | null): void {
  cachedSitemapXml = null;
  lastSitemapTime = 0;
  if (db) {
    try {
      const result = generateSitemapXml(db);
      cachedSitemapXml = result.xml;
      lastSitemapTime = Date.now();
      writeSitemapToDisk(result.xml);
    } catch (err) {
      console.warn('[Sitemap] Auto-refresh error after catalog change:', err);
    }
  }
}

