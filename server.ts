import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Readable } from 'stream';
import { apiRouter, requireAdmin } from './server/api';
import {
  uploadsDir,
  wallpapersDir,
  thumbnailsDir,
  ensureUploadDirs,
  compressSingleThumbnailOnDisk,
  optimizeOversizedThumbnailsToWebp,
  generateWebpThumbnailFromBuffer,
  generateCompactThumbnailFromBuffer,
} from './server/storage';
import { getDB, isInstalled } from './server/db';
import { getCachedOrFreshSitemapXml, setCachedSitemapXml } from './server/sitemapGenerator';
import { getOrCreateIndexNowKey, collectAllCanonicalSiteUrls, notifyIndexNowAsync } from './server/indexNow';
import { recordAnalyticsEvent } from './server/analytics';
import { registerGoshawkWebInstallerRoutes } from './server/goshawkWebInstaller';
import { goshawkForumRouter } from './server/goshawkForum';
import { goshawkAuthRouter, ensureGoshawkAuthSchema } from './server/goshawkAuth';
import { goshawkR2Router } from './server/goshawkR2';
import {
  GOSHAWK_ROBOTS_TXT,
  isGoshawkSiteRequest,
  buildGoshawkSitemapXml,
  buildGoshawkLlmsTxt,
  buildGoshawkArdManifest,
} from './server/goshawkSeo';
import {
  buildUniqueWallpaperMetaDescription,
  describeColorPalette,
  detectCreationMethod,
  extractVisualEntities,
  extractRelatedEntityEcosystem,
  resolveCanonicalTagTarget,
  resolveCreatorNiche,
  INTERACTIVE_TOOL_SEO,
  HARDWARE_HUB_SEO,
  AESTHETIC_CLUSTER_SEO,
  AESTHETIC_PACK_SEO,
  EDITORIAL_GUIDE_SEO,
  CURRENT_TREND_RADAR_SLUG,
  formatTrendMonthLabel,
  computeTrendRadarData,
  computeCreatorHubLinks,
  slugifyCreatorName,
  CREATOR_NICHE_HUBS,
} from './shared/seoMetadata';
import { isWallpaperAiCreated } from './src/utils/aiDetection';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appRootDir = process.env.APP_ROOT
  ? path.resolve(process.env.APP_ROOT)
  : (fs.existsSync(path.resolve(process.cwd(), 'package.json')) || fs.existsSync(path.resolve(process.cwd(), 'dist')))
    ? process.cwd()
    : __dirname;

const HTACCESS_HTTPS_ENFORCEMENT_SNIPPET = `# MYDESKTOP_HTTPS_ENFORCEMENT_BEGIN
<IfModule mod_rewrite.c>
    RewriteEngine On

    # 1. Single-hop 301 Permanent Redirect: all HTTP requests (apex & www) -> https://mydesktop.club
    RewriteCond %{HTTP_HOST} ^(www\\.)?mydesktop\\.club$ [NC]
    RewriteCond %{HTTPS} !=on
    RewriteCond %{HTTP:X-Forwarded-Proto} !https [NC]
    RewriteCond %{HTTP:CF-Visitor} !https [NC]
    RewriteRule ^ https://mydesktop.club%{REQUEST_URI} [R=301,L,NE]

    # 2. Canonical Host 301 Permanent Redirect: https://www.mydesktop.club -> https://mydesktop.club
    RewriteCond %{HTTP_HOST} ^www\\.mydesktop\\.club$ [NC]
    RewriteRule ^ https://mydesktop.club%{REQUEST_URI} [R=301,L,NE]
</IfModule>

<IfModule mod_headers.c>
    Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" env=HTTPS
    Header set Content-Security-Policy "upgrade-insecure-requests"
</IfModule>
# MYDESKTOP_HTTPS_ENFORCEMENT_END`;

function ensureProductionHtaccessHttpsRedirect(_rootDir: string): void {
  // .htaccess is pre-configured for https://goshawk-os.com
}

async function startServer() {
  ensureUploadDirs();
  const app = express();
  // Trust reverse proxy headers (cPanel Passenger, OpenResty, Nginx, Cloudflare) for protocol detection
  app.set('trust proxy', 1);

  const isProd =
    process.env.NODE_ENV === 'production' ||
    (fs.existsSync(path.resolve(appRootDir, 'dist', 'index.html')) &&
      !fs.existsSync(path.resolve(appRootDir, 'vite.config.ts')));
  if (isProd) {
    ensureProductionHtaccessHttpsRedirect(appRootDir);
  }
  const portArgIdx = process.argv.indexOf('--port');
  const cliPort = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? parseInt(process.argv[portArgIdx + 1], 10) : null;
  const rawPort = process.env.PORT;
  const isNumericPort = rawPort && !isNaN(Number(rawPort));
  // In development, dev server must run on port 3000 (or CLI specified port).
  // In production, use process.env.PORT if provided, otherwise 3000.
  const PORT = cliPort || (isProd && isNumericPort ? parseInt(rawPort!, 10) : 3000);

  // Canonical domain & strict HTTPS enforcement (single-hop 301 http:// & www -> https://goshawk-os.com)
  app.use((req, res, next) => {
    const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const hostNoPort = rawHost.split(':')[0];
    const isGoshawkDomain = hostNoPort === 'goshawk-os.com' || hostNoPort === 'www.goshawk-os.com';

    if (isGoshawkDomain) {
      const canonicalDomain = 'goshawk-os.com';
      const xfProto = String(req.headers['x-forwarded-proto'] || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      const cfVisitor = String(req.headers['cf-visitor'] || '').toLowerCase();
      const xfSsl = String(req.headers['x-forwarded-ssl'] || '').toLowerCase();
      const feHttps = String(req.headers['front-end-https'] || '').toLowerCase();

      const isExplicitHttp =
        xfProto === 'http' ||
        (cfVisitor.includes('http') && !cfVisitor.includes('https')) ||
        xfSsl === 'off' ||
        feHttps === 'off' ||
        (PORT === 80 && !req.secure && xfProto !== 'https');

      if (hostNoPort === `www.${canonicalDomain}` || isExplicitHttp) {
        const targetPath = req.originalUrl || req.url || '/';
        res.setHeader('Cache-Control', 'public, max-age=31536000');
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
        return res.redirect(301, `https://${canonicalDomain}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`);
      }

      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
      res.setHeader('Content-Security-Policy', 'upgrade-insecure-requests');
    }

    if (req.url.includes('%7Bsearch_term_string%7D') || req.url.includes('{search_term_string}')) {
      return res.redirect(301, 'https://goshawk-os.com/');
    }

    const isProductionDomain = false;

    // 301-consolidate legacy parameter & duplicate alias URLs to their canonical URLs
    // Eliminates "Alternate page with proper canonical tag" warnings in Google Search Console
    if (req.method === 'GET' || req.method === 'HEAD') {
      const rawReqPath = (req.path || '/').replace(/\/+$/, '') || '/';
      const cleanReqPath = rawReqPath.toLowerCase();
      if (!cleanReqPath.startsWith('/api/') && !cleanReqPath.startsWith('/uploads/') && !cleanReqPath.startsWith('/assets/')) {
        const originPrefix = isProductionDomain ? 'https://mydesktop.club' : '';

        // Alias route consolidations (single-hop 301 to canonical URL)
        if (cleanReqPath === '/trends') {
          return res.redirect(301, `${originPrefix}/trends/${CURRENT_TREND_RADAR_SLUG}`);
        }
        if (cleanReqPath === '/wallpapers/2k') {
          return res.redirect(301, `${originPrefix}/wallpapers/qhd`);
        }
        if (cleanReqPath === '/guidelines') {
          return res.redirect(301, `${originPrefix}/rules`);
        }
        if (cleanReqPath === '/ai-wallpaper-generator') {
          return res.redirect(301, `${originPrefix}/ai-studio`);
        }
        if (cleanReqPath.startsWith('/category/')) {
          const rawCatSlug = decodeURIComponent(rawReqPath.replace(/^\/category\//i, '').split('/')[0]);
          const resolvedCat = resolveCanonicalTagTarget(rawCatSlug);
          const expectedLocal = resolvedCat.canonicalUrl.replace(/^https:\/\/mydesktop\.club/i, '');
          return res.redirect(301, isProductionDomain ? resolvedCat.canonicalUrl : expectedLocal);
        }
        const legacyCreatorMatch = rawReqPath.match(/^\/creators\/[^/]+\/([^/]+)$/i);
        if (legacyCreatorMatch?.[1]) {
          const cleanSlug = slugifyCreatorName(decodeURIComponent(legacyCreatorMatch[1]));
          return res.redirect(301, `${originPrefix}/creator/${encodeURIComponent(cleanSlug)}`);
        }

        const qWallpaper = typeof req.query?.wallpaper === 'string' ? req.query.wallpaper.trim() : '';
        if (qWallpaper && (cleanReqPath === '/' || cleanReqPath === '/gallery')) {
          return res.redirect(301, `${originPrefix}/wallpaper/${encodeURIComponent(qWallpaper)}`);
        }

        const qCategory = typeof req.query?.category === 'string' ? req.query.category.trim() : '';
        if (qCategory && (cleanReqPath === '/gallery' || cleanReqPath === '/')) {
          const resolvedCat = resolveCanonicalTagTarget(qCategory);
          const expectedCanonical = resolvedCat.canonicalUrl;
          const expectedLocal = expectedCanonical.replace(/^https:\/\/mydesktop\.club/i, '');
          const requestedCanonical = `https://mydesktop.club${cleanReqPath === '/' ? '/gallery' : cleanReqPath}?category=${encodeURIComponent(qCategory)}`;
          if (expectedCanonical !== requestedCanonical && Object.keys(req.query || {}).length === 1) {
            return res.redirect(301, isProductionDomain ? expectedCanonical : expectedLocal);
          }
        }
      }
    }
    next();
  });

  // Compress HTML, CSS, JS, JSON, SVG, and XML payloads (~70-80% transfer savings for fast LCP)
  app.use(compression({ threshold: 1024 }));

  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ extended: true, limit: '100mb' }));
  app.use(express.raw({
    type: [
      'image/*',
      'application/octet-stream',
      'binary/octet-stream',
      'application/zip',
      'application/x-zip-compressed',
      'application/x-zip',
      'multipart/x-zip',
    ],
    limit: '150mb',
  }));

  // Enable permissive CORS for incoming calls (omit Vary: Origin on crawler docs, /wallpaper/* share pages, and bot crawlers)
  app.use((req, res, next) => {
    const cleanPath = (req.path || '').toLowerCase();
    const ua = String(req.headers['user-agent'] || '').toLowerCase();
    const isSocialOrSearchBot =
      ua.includes('facebookexternalhit') ||
      ua.includes('facebot') ||
      ua.includes('meta-externalfetcher') ||
      ua.includes('pinterest') ||
      ua.includes('twitterbot') ||
      ua.includes('redditbot') ||
      ua.includes('whatsapp') ||
      ua.includes('slackbot') ||
      ua.includes('discordbot') ||
      ua.includes('linkedinbot') ||
      ua.includes('telegrambot') ||
      ua.includes('googlebot') ||
      ua.includes('bingbot');
    const isCrawlerDoc =
      isSocialOrSearchBot ||
      cleanPath.startsWith('/wallpaper/') ||
      cleanPath.startsWith('/wallpapers/') ||
      cleanPath.startsWith('/hubs/') ||
      cleanPath.startsWith('/aesthetics/') ||
      cleanPath.startsWith('/packs/') ||
      cleanPath.startsWith('/guides/') ||
      cleanPath.startsWith('/trends') ||
      cleanPath.startsWith('/creator/') ||
      cleanPath.startsWith('/creators/') ||
      cleanPath.startsWith('/tools/') ||
      cleanPath === '/sitemap.xml' ||
      cleanPath === '/sitemap.xml/' ||
      cleanPath === '/sitemap_index.xml' ||
      cleanPath === '/sitemap-main.xml' ||
      cleanPath === '/sitemap' ||
      cleanPath === '/robots.txt' ||
      cleanPath === '/robots.txt/' ||
      cleanPath === '/llms.txt' ||
      cleanPath === '/llms.txt/' ||
      cleanPath === '/.well-known/ard.json';
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, X-Filename, X-Thumbnail-Base64');
    res.header('Cross-Origin-Resource-Policy', 'cross-origin');
    if (!isCrawlerDoc && req.headers.origin) {
      res.header('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // Crawl-budget containment headers on low-value utility paths & filter/sort query permutations
  app.use((req, res, next) => {
    const isGoshawkHost = isGoshawkSiteRequest(req);
    const cleanPath = (req.path || '').toLowerCase();
    const qKeys = Object.keys(req.query || {}).map((k) => k.toLowerCase());
    const hasBlockedQuery = qKeys.some((k) =>
      ['sort', 'order', 'filter', 'search', 'q', 'orientation', 'resolution', 'oled', 'color', 'tab'].includes(k)
    );
    const isNoindexUtility =
      cleanPath.startsWith('/api/') ||
      cleanPath.startsWith('/admin') ||
      cleanPath.startsWith('/moderation') ||
      (!isGoshawkHost && cleanPath.startsWith('/install')) ||
      cleanPath.startsWith('/account') ||
      cleanPath.startsWith('/profile') ||
      (!isGoshawkHost && cleanPath === '/download') ||
      cleanPath.startsWith('/download/') ||
      cleanPath.startsWith('/downloads');

    if (isNoindexUtility || hasBlockedQuery || cleanPath.startsWith('/tag/') || cleanPath.startsWith('/tags/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });

  // Deduplicate concurrent on-the-fly thumbnail compressions to prevent CPU spikes under crawler load
  const inflightThumbOptimizations = new Map<string, Promise<string>>();

  // Smart Thumbnail Guard: intercepts legacy .png/.jpg thumbnail URLs & oversized (>200 KB) thumbnails
  // so 20MB+ thumbnails are NEVER transferred over the wire (fixes iFastNet size warnings & Core Web Vitals LCP)
  app.use('/uploads/thumbnails', async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }

    const subPath = req.path || '';
    if (subPath.includes('..') || subPath.includes('\\')) {
      return next();
    }

    const filename = path.basename(subPath);
    if (!filename) return next();

    const diskPath = path.resolve(thumbnailsDir, filename);
    const baseNoExt = filename.replace(/\.[^/.]+$/, '');
    const webpSibling = path.resolve(thumbnailsDir, `${baseNoExt}.webp`);
    const jpgSibling = path.resolve(thumbnailsDir, `${baseNoExt}.jpg`);

    // 0. Responsive discrete thumbnail resizing (?w=240|320|440|480|640) cached in _v3_w<width>/ as WebP
    const rawW = Number(req.query?.w || 0);
    const allowedWidths = [240, 320, 440, 480, 640];
    if (allowedWidths.includes(rawW)) {
      const sourceFile =
        (fs.existsSync(webpSibling) && !fs.statSync(webpSibling).isDirectory() && webpSibling) ||
        (fs.existsSync(diskPath) && !fs.statSync(diskPath).isDirectory() && diskPath) ||
        (fs.existsSync(jpgSibling) && !fs.statSync(jpgSibling).isDirectory() && jpgSibling) ||
        null;

      if (sourceFile) {
        try {
          const sizedDir = path.resolve(thumbnailsDir, `_v3_w${rawW}`);
          const sizedPath = path.resolve(sizedDir, `${baseNoExt}.webp`);
          if (!fs.existsSync(sizedPath)) {
            if (!fs.existsSync(sizedDir)) fs.mkdirSync(sizedDir, { recursive: true });
            const sharpMod = await import('sharp');
            const sharpFn = (sharpMod as any).default || sharpMod;
            const webpQuality = rawW <= 240 ? 58 : rawW <= 320 ? 60 : rawW <= 480 ? 62 : 66;
            await sharpFn(sourceFile)
              .resize({ width: rawW, withoutEnlargement: true })
              .webp({ quality: webpQuality, effort: 5 })
              .toFile(sizedPath);
          }
          if (fs.existsSync(sizedPath)) {
            res.setHeader('Content-Type', 'image/webp');
            res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
            res.setHeader('X-Source-Domain', 'https://mydesktop.club');
            return res.sendFile(sizedPath);
          }
        } catch {}
      }
    }

    // 1. If legacy .png/.jpg was already converted to .webp or compact .jpg, serve it seamlessly
    if (!fs.existsSync(diskPath)) {
      if (fs.existsSync(webpSibling) && !fs.statSync(webpSibling).isDirectory()) {
        res.setHeader('Content-Type', 'image/webp');
        res.setHeader('Cache-Control', 'public, max-age=2592000');
        return res.sendFile(webpSibling);
      }
      if (fs.existsSync(jpgSibling) && !fs.statSync(jpgSibling).isDirectory()) {
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=2592000');
        return res.sendFile(jpgSibling);
      }
    }

    // 2. If thumbnail exists on disk and is oversized (> 150 KB), compress to WebP/JPEG on first request
    try {
      if (fs.existsSync(diskPath) && !fs.statSync(diskPath).isDirectory() && fs.statSync(diskPath).size > 150_000) {
        let pending = inflightThumbOptimizations.get(diskPath);
        if (!pending) {
          pending = compressSingleThumbnailOnDisk(diskPath, getDB(), 150_000)
            .then((r) => (r.converted && fs.existsSync(r.newPath) ? r.newPath : diskPath))
            .catch(() => diskPath)
            .finally(() => inflightThumbOptimizations.delete(diskPath));
          inflightThumbOptimizations.set(diskPath, pending);
        }
        const finalPath = await pending;
        if (fs.existsSync(finalPath)) {
          const ext = path.extname(finalPath).toLowerCase();
          res.setHeader('Content-Type', ext === '.webp' ? 'image/webp' : ext === '.png' ? 'image/png' : 'image/jpeg');
          res.setHeader('Cache-Control', 'public, max-age=2592000');
          return res.sendFile(finalPath);
        }
      }
    } catch {}

    return next();
  });

  // Serve local media uploads (wallpapers & thumbnails) statically with caching, CORS & source attribution headers
  app.use('/uploads', express.static(uploadsDir, {
    maxAge: '30d',
    setHeaders: (res, filePath) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Cache-Control', 'public, max-age=2592000');
      res.setHeader('X-Source-Domain', 'https://mydesktop.club');
    },
  }));

  // Resilient Media Fallback:
  // Checks uploads, thumbnails, wallpapers, and dist/thumbnails to guarantee image crawlers
  // (Pinterest, Facebook, Twitter, WhatsApp) always receive a valid 200 OK binary image
  app.use('/uploads', async (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return next();
    }

    const subPath = req.path || '';
    if (subPath.includes('..') || subPath.includes('\\')) {
      return res.status(400).json({ error: 'Invalid media path' });
    }

    const filename = path.basename(subPath);
    if (!filename) return next();
    const baseNoExt = filename.replace(/\.[^/.]+$/, '');
    const webpName = `${baseNoExt}.webp`;
    const jpgName = `${baseNoExt}.jpg`;

    // 1. Direct local disk search in uploads, wallpapers, thumbnails, and dist/thumbnails
    const candidates = [
      path.resolve(uploadsDir, subPath.startsWith('/') ? subPath.slice(1) : subPath),
      path.resolve(thumbnailsDir, filename),
      path.resolve(thumbnailsDir, webpName),
      path.resolve(thumbnailsDir, jpgName),
      path.resolve(thumbnailsDir, filename.startsWith('thumb_') ? filename : `thumb_${filename}`),
      path.resolve(thumbnailsDir, webpName.startsWith('thumb_') ? webpName : `thumb_${webpName}`),
      path.resolve(thumbnailsDir, jpgName.startsWith('thumb_') ? jpgName : `thumb_${jpgName}`),
      path.resolve(wallpapersDir, filename),
      path.resolve(appRootDir, 'dist', 'thumbnails', filename),
      path.resolve(appRootDir, 'dist', 'thumbnails', filename.startsWith('thumb_') ? filename : `thumb_${filename}`),
      path.resolve(appRootDir, 'public', 'thumbnails', filename),
      path.resolve(appRootDir, 'public', 'thumbnails', filename.startsWith('thumb_') ? filename : `thumb_${filename}`),
    ];

    for (const cand of candidates) {
      if (fs.existsSync(cand) && !fs.statSync(cand).isDirectory()) {
        const ext = path.extname(cand).toLowerCase();
        const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        res.setHeader('X-Source-Domain', 'https://mydesktop.club');
        return res.sendFile(cand);
      }
    }

    // Avoid self-referencing loops if running on the live production server
    const host = req.headers.host || req.hostname || '';
    if (host.includes('mydesktop.club')) {
      return res.status(404).json({
        error: 'Media file not found on server disk',
        message: 'The requested wallpaper or thumbnail is not present in /uploads/.',
      });
    }

    const liveUrl = `https://mydesktop.club/uploads${subPath.startsWith('/') ? subPath : '/' + subPath}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);

      const remoteRes = await fetch(liveUrl, {
        method: req.method,
        headers: {
          'User-Agent': 'mydesktop-dev-media-mirror/1.0',
          'Accept': req.headers.accept || 'image/*,*/*',
        },
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!remoteRes.ok) {
        return res.status(remoteRes.status === 404 ? 404 : 502).json({
          error: 'Media file not found',
          message: `Image is not available on local disk or live server (${remoteRes.status})`,
          path: req.path,
        });
      }

      const contentType = remoteRes.headers.get('content-type') || 'image/jpeg';
      const contentLength = remoteRes.headers.get('content-length');
      const cacheControl = remoteRes.headers.get('cache-control') || 'public, max-age=86400';
      const etag = remoteRes.headers.get('etag');
      const lastModified = remoteRes.headers.get('last-modified');

      res.setHeader('Content-Type', contentType);
      if (contentLength) res.setHeader('Content-Length', contentLength);
      res.setHeader('Cache-Control', cacheControl);
      if (etag) res.setHeader('ETag', etag);
      if (lastModified) res.setHeader('Last-Modified', lastModified);

      if (req.method === 'HEAD') {
        return res.status(remoteRes.status).end();
      }

      const isThumbReq = subPath.toLowerCase().includes('thumbnails');
      const declaredBytes = Number(contentLength || 0);
      if (isThumbReq && (declaredBytes > 150_000 || !declaredBytes)) {
        const arrayBuffer = await remoteRes.arrayBuffer();
        const rawBuf = Buffer.from(arrayBuffer);
        if (rawBuf.length > 150_000) {
          const compactBasePath = path.resolve(thumbnailsDir, baseNoExt);
          const compactOut = await generateCompactThumbnailFromBuffer(rawBuf, compactBasePath);
          if (compactOut && fs.existsSync(compactOut)) {
            const outExt = path.extname(compactOut).toLowerCase();
            res.setHeader('Content-Type', outExt === '.webp' ? 'image/webp' : 'image/jpeg');
            res.removeHeader('Content-Length');
            res.setHeader('Cache-Control', 'public, max-age=2592000');
            return res.sendFile(compactOut);
          }
          const cachedWebpPath = path.resolve(thumbnailsDir, webpName);
          const compressedOk = await generateWebpThumbnailFromBuffer(rawBuf, cachedWebpPath);
          if (compressedOk && fs.existsSync(cachedWebpPath)) {
            res.setHeader('Content-Type', 'image/webp');
            res.removeHeader('Content-Length');
            res.setHeader('Cache-Control', 'public, max-age=2592000');
            return res.sendFile(cachedWebpPath);
          }
        }
        res.setHeader('Content-Length', rawBuf.length);
        return res.status(remoteRes.status).send(rawBuf);
      }

      if (remoteRes.body) {
        const nodeStream = Readable.fromWeb(remoteRes.body as any);
        nodeStream.on('error', (err) => {
          console.warn('[LiveMediaProxy] Stream interrupted for:', liveUrl, err?.message);
          if (!res.headersSent) res.status(500).end();
        });
        return nodeStream.pipe(res);
      } else {
        const arrayBuffer = await remoteRes.arrayBuffer();
        return res.status(remoteRes.status).send(Buffer.from(arrayBuffer));
      }
    } catch (err: any) {
      return res.status(404).json({
        error: 'Media file not found on disk or live mirror',
        message: err?.message || 'Remote media stream failed',
      });
    }
  });

  // Mount standalone REST API
  app.use('/api', apiRouter);

  const getOrGenerateSitemap = (force = false): string => {
    return getCachedOrFreshSitemapXml(() => getDB(), force);
  };

  // Dedicated robots.txt endpoint guaranteeing text/plain for Googlebot, Bingbot, and browser inspection
  // Zero-bandwidth public redirect routes for Goshawk OS ISO & SHA256 hosted on Cloudflare R2
  const GOSHAWK_R2_BASE = (process.env.GOSHAWK_R2_BASE || process.env.APEXOS_R2_BASE || 'https://downloads.goshawk-os.com').replace(/\/+$/, '');
  const GOSHAWK_ISO_FILENAME = process.env.GOSHAWK_ISO_FILENAME || process.env.APEXOS_ISO_FILENAME || 'GoshawkOS-1.0-x86_64.iso';

  const getGoshawkDownloadPauseState = () => {
    const fallback = {
      paused: false,
      title: 'New Goshawk OS Build Uploading',
      message: 'A fresh Goshawk OS ISO build is currently being uploaded to Cloudflare R2 and verified. Downloads are temporarily paused to prevent partial downloads.',
      estimatedReturn: 'Usually 10–20 minutes',
    };
    try {
      const db = getDB();
      const row = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
      if (!row?.value_json) return fallback;
      const cfg = JSON.parse(row.value_json);
      const maint = cfg?.maintenance_settings?.apexosDownloads || cfg?.maintenanceSettings?.apexosDownloads;
      if (maint && maint.enabled) {
        return {
          paused: true,
          title: typeof maint.title === 'string' && maint.title.trim() ? maint.title.trim() : fallback.title,
          message: typeof maint.message === 'string' && maint.message.trim() ? maint.message.trim() : fallback.message,
          estimatedReturn: typeof maint.estimatedReturn === 'string' ? maint.estimatedReturn.trim() : '',
        };
      }
    } catch {}
    return fallback;
  };

  const sendGoshawkPausedResponse = (req: express.Request, res: express.Response, state: ReturnType<typeof getGoshawkDownloadPauseState>) => {
    res.status(503);
    res.setHeader('Retry-After', '600');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    const acceptsHtml = (req.headers.accept || '').includes('text/html');
    if (acceptsHtml) {
      const esc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(state.title)} — Goshawk OS</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#05070d;color:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;padding:24px}.card{max-width:520px;background:#0b152b;border:1px solid rgba(245,158,11,.35);border-radius:14px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,.45)}.badge{display:inline-block;padding:4px 10px;border-radius:6px;background:rgba(245,158,11,.18);color:#fbbf24;font:700 11px/1 monospace;letter-spacing:.08em;text-transform:uppercase;margin-bottom:14px}h1{margin:0 0 10px;font-size:22px}p{margin:0 0 14px;color:#cbd5e1;font-size:14px;line-height:1.6}.eta{font-size:12px;color:#fbbf24;margin-bottom:18px}a{display:inline-block;padding:10px 16px;border-radius:8px;background:#0a84ff;color:#fff;text-decoration:none;font-weight:700;font-size:13px}</style></head><body><div class="card"><div class="badge">Downloads Temporarily Paused</div><h1>${esc(state.title)}</h1><p>${esc(state.message)}</p>${state.estimatedReturn ? `<div class="eta">Estimated return: ${esc(state.estimatedReturn)}</div>` : ''}<a href="/goshawk">Return to Goshawk OS Hub</a></div></body></html>`);
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.send(
      `Goshawk OS downloads are temporarily paused: ${state.title}\n\n${state.message}${state.estimatedReturn ? `\nEstimated return: ${state.estimatedReturn}` : ''}\n`
    );
  };

  app.get(['/download/goshawk', '/download/goshawk/', '/download/apexos', '/download/apexos/'], (req, res) => {
    const pauseState = getGoshawkDownloadPauseState();
    if (pauseState.paused) return sendGoshawkPausedResponse(req, res, pauseState);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.redirect(302, `${GOSHAWK_R2_BASE}/${GOSHAWK_ISO_FILENAME}`);
  });

  app.get(['/download/goshawk.sha256', '/download/goshawk-sha256', '/download/apexos.sha256', '/download/apexos-sha256'], (req, res) => {
    const pauseState = getGoshawkDownloadPauseState();
    if (pauseState.paused) return sendGoshawkPausedResponse(req, res, pauseState);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.redirect(302, `${GOSHAWK_R2_BASE}/${GOSHAWK_ISO_FILENAME}.sha256`);
  });

  app.get(['/download/goshawk.torrent', '/download/goshawk-torrent', '/download/apexos.torrent', '/download/apexos-torrent'], (req, res) => {
    const pauseState = getGoshawkDownloadPauseState();
    if (pauseState.paused) return sendGoshawkPausedResponse(req, res, pauseState);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    return res.redirect(302, `${GOSHAWK_R2_BASE}/${GOSHAWK_ISO_FILENAME}.torrent`);
  });

  // Backward-compatible redirects for renamed Goshawk OS preview & hero asset paths
  app.get('/apexos-preview/*', (req, res) => {
    const rest = req.originalUrl.replace(/^\/apexos-preview/i, '/goshawk-preview');
    return res.redirect(301, rest);
  });
  app.get('/images/apexos-hero.jpg', (_req, res) => res.redirect(301, '/images/goshawk-hero.jpg'));
  app.get('/images/apexos-themes.jpg', (_req, res) => res.redirect(301, '/images/goshawk-themes.jpg'));

  // Explicit binary attachment routes for standalone Goshawk OS utility archives
  for (const archiveName of ['kingfisher.tar.gz', 'lyrebird.tar.gz', 'goshawk-office.tar.gz', 'goshawk-assistant.tar.gz', 'goshawk-cleaner.tar.gz', 'goshawk-overlay.tar.gz', 'apexos-overlay.tar.gz', 'goshawk-icons.tar.gz', 'condor.tar.gz', 'goshawk-startmenu.tar.gz', 'mockingbird.tar.gz', 'aegis.tar.gz'] as const) {
    app.get(`/${archiveName}`, (_req, res, next) => {
      const lookupNames =
        archiveName === 'goshawk-overlay.tar.gz' || archiveName === 'apexos-overlay.tar.gz'
          ? ['goshawk-overlay.tar.gz', 'apexos-overlay.tar.gz']
          : [archiveName];
      const candidates = lookupNames.flatMap((name) => [
        path.resolve(appRootDir, 'public', name),
        path.resolve(appRootDir, 'dist', name),
      ]);
      const filePath = candidates.find((p) => fs.existsSync(p));
      if (!filePath) return next();
      res.setHeader('Content-Type', 'application/gzip');
      res.setHeader('Content-Disposition', `attachment; filename="${archiveName}"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.sendFile(filePath);
    });
  }

  app.get('/api/goshawk/release-info', (_req, res) => {
    const pauseState = getGoshawkDownloadPauseState();
    let r2MirrorHost = 'Cloudflare R2 Global Edge';
    try {
      r2MirrorHost = new URL(GOSHAWK_R2_BASE).host;
    } catch {}
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      version: '1.0',
      codename: 'Goshawk',
      architecture: 'x86_64 (UEFI & Legacy BIOS)',
      desktop: 'KDE Plasma 6 (Wayland & X11)',
      kernel: 'Linux CachyOS BORE + scx_lavd',
      isoFilename: GOSHAWK_ISO_FILENAME,
      r2MirrorHost,
      r2IsoUrl: '/download/goshawk',
      r2TorrentUrl: '/download/goshawk.torrent',
      r2Sha256Url: '/download/goshawk.sha256',
      pauseState,
    });
  });

  ensureGoshawkAuthSchema();
  app.use('/api/goshawk-auth', goshawkAuthRouter);
  app.use('/api/goshawk-forum', goshawkForumRouter);
  app.use('/api/goshawk-r2', goshawkR2Router);

  registerGoshawkWebInstallerRoutes(app, {
    appRootDir,
    isoFilename: GOSHAWK_ISO_FILENAME,
    getDownloadPauseState: getGoshawkDownloadPauseState,
  });

  app.all(['/robots.txt', '/robots.txt/'], (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (isGoshawkSiteRequest(req)) {
      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', Buffer.byteLength(GOSHAWK_ROBOTS_TXT, 'utf-8'));
        return res.status(200).end();
      }
      return res.status(200).send(GOSHAWK_ROBOTS_TXT);
    }

    const robotsDist = path.resolve(appRootDir, 'dist', 'robots.txt');
    const robotsPublic = path.resolve(appRootDir, 'public', 'robots.txt');

    if (fs.existsSync(robotsDist)) {
      return res.sendFile(robotsDist);
    }
    if (fs.existsSync(robotsPublic)) {
      return res.sendFile(robotsPublic);
    }

    return res.send(
      `# robots.txt for mydesktop.club\nUser-agent: *\nAllow: /\nAllow: /gallery\nAllow: /wallpapers/\nAllow: /hubs/\nAllow: /aesthetics/\nAllow: /packs/\nAllow: /guides/\nAllow: /trends\nAllow: /creator/\nAllow: /creators/\nAllow: /tools/\nAllow: /ai-studio\nAllow: /goshawk\nAllow: /apexos\nAllow: /clubhouse\nAllow: /wallscan\nAllow: /features\nAllow: /rules\nAllow: /guidelines\nAllow: /uploads/\nAllow: /sitemap.xml\nAllow: /sitemap-main.xml\nAllow: /robots.txt\nAllow: /llms.txt\nAllow: /.well-known/ard.json\n\n# Crawl-budget boundaries\nDisallow: /admin\nDisallow: /moderation\nDisallow: /api/\nDisallow: /install\nDisallow: /account\nDisallow: /profile\nDisallow: /download\nDisallow: /downloads\nDisallow: /tags/\nDisallow: /tag/\nDisallow: /*?sort=\nDisallow: /*?order=\nDisallow: /*?filter=\nDisallow: /*?search=\nDisallow: /*?q=\nDisallow: /*?orientation=\nDisallow: /*?resolution=\nDisallow: /*?oled=\nDisallow: /*?color=\nDisallow: /*?tab=\n\n# Social Crawlers explicit whitelist\nUser-agent: Pinterestbot\nAllow: /\n\nUser-agent: facebookexternalhit\nAllow: /\n\nUser-agent: Twitterbot\nAllow: /\n\nSitemap: https://mydesktop.club/sitemap-main.xml\n`
    );
  });

  // Dedicated llms.txt endpoint following the llmstxt.org Markdown specification
  app.all(['/llms.txt', '/llms.txt/'], (req, res) => {
    res.removeHeader('Vary');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (isGoshawkSiteRequest(req)) {
      const goshawkLlms = buildGoshawkLlmsTxt(() => getDB());
      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', Buffer.byteLength(goshawkLlms, 'utf-8'));
        return res.status(200).end();
      }
      return res.status(200).send(goshawkLlms);
    }

    const llmsPublic = path.resolve(appRootDir, 'public', 'llms.txt');
    const llmsDist = path.resolve(appRootDir, 'dist', 'llms.txt');
    const sourcePath = fs.existsSync(llmsPublic) ? llmsPublic : (fs.existsSync(llmsDist) ? llmsDist : null);

    let baseMarkdown = sourcePath
      ? fs.readFileSync(sourcePath, 'utf-8')
      : `# mydesktop.club\n\n> Community-curated ultra-high-resolution desktop, ultrawide, OLED, and mobile wallpaper archive with an integrated AI Wallpaper Studio and zero-compression downloads.\n\n## Main Pages & Discovery\n\n- [Home – mydesktop.club](https://mydesktop.club/): Featured wallpapers, resolution filters, and curated desktop background collections.\n- [Wallpaper Gallery](https://mydesktop.club/gallery): Browse the complete community wallpaper archive.\n- [AI Wallpaper Studio](https://mydesktop.club/ai-studio): Text-to-wallpaper generator for custom desktop and mobile backgrounds.\n\n## Resolution & Display Collections\n\n- [4K Ultra HD Wallpapers](https://mydesktop.club/wallpapers/4k): Curated 4K (3840x2160) desktop backgrounds.\n- [8K Dual-Monitor Wallpapers](https://mydesktop.club/wallpapers/8k): Ultra-high-pixel-density 8K wallpapers.\n- [QHD 1440p Wallpapers](https://mydesktop.club/wallpapers/qhd): Crisp 2560x1440 desktop wallpapers.\n- [Ultrawide 21:9 & 32:9 Wallpapers](https://mydesktop.club/wallpapers/ultrawide): Panoramic monitor backgrounds.\n- [True Black OLED Wallpapers](https://mydesktop.club/wallpapers/oled): Deep-contrast dark wallpapers for OLED displays.\n- [Mobile Wallpapers](https://mydesktop.club/wallpapers/mobile): Portrait lock-screen backgrounds.\n\n## Crawling & Sitemaps\n\n- [Image XML Sitemap](https://mydesktop.club/sitemap.xml): Live XML sitemap with image entries.\n- [Robots Exclusion Policy](https://mydesktop.club/robots.txt): Crawler rules and restrictions.\n`;

    // Enrich with up to 12 latest approved wallpapers so LLMs can discover and cite direct canonical items
    try {
      const db = getDB();
      const recentRows = db.prepare(`
        SELECT id, title, resolution_tier, width, height, orientation
        FROM wallpapers
        WHERE LOWER(status) = 'approved'
          AND (is_nsfw IS NULL OR is_nsfw = 0)
        ORDER BY created_at DESC
        LIMIT 12
      `).all() as Array<{
        id: string;
        title: string | null;
        resolution_tier: string | null;
        width: number | null;
        height: number | null;
        orientation: string | null;
      }>;

      if (recentRows.length > 0) {
        const recentLines = recentRows.map((row) => {
          const safeTitle = String(row.title || 'Ultra HD Wallpaper').replace(/[\[\]\r\n]/g, ' ').trim();
          const tier = row.resolution_tier || '4K';
          const dims = row.width && row.height ? `${Math.round(row.width)}x${Math.round(row.height)}` : tier;
          const orient = row.orientation || 'Desktop';
          return `- [${safeTitle}](https://mydesktop.club/wallpaper/${encodeURIComponent(row.id)}): ${dims} ${tier} ${orient} wallpaper.`;
        });
        baseMarkdown = `${baseMarkdown.trimEnd()}\n\n## Featured & Recent Wallpapers\n\n${recentLines.join('\n')}\n`;
      }
    } catch {
      // Serve curated static Markdown cleanly if DB is temporarily unavailable
    }

    if (req.method === 'HEAD') {
      res.setHeader('Content-Length', Buffer.byteLength(baseMarkdown, 'utf-8'));
      return res.status(200).end();
    }
    return res.status(200).send(baseMarkdown);
  });

  // Dedicated dynamic sitemap endpoint for Googlebot, search engines, and browsers (supports sitemap-main.xml & sitemap.xml)
  app.all(['/sitemap.xml', '/sitemap.xml/', '/sitemap_index.xml', '/sitemap_index.xml/', '/sitemap-main.xml', '/sitemap-main.xml/', '/sitemap', '/sitemap/'], (req, res) => {
    res.removeHeader('Vary');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Robots-Tag', 'noindex, follow');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');

    if (isGoshawkSiteRequest(req)) {
      const goshawkXml = buildGoshawkSitemapXml(() => getDB());
      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', Buffer.byteLength(goshawkXml, 'utf-8'));
        return res.status(200).end();
      }
      return res.status(200).send(goshawkXml);
    }

    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const xmlContent = getOrGenerateSitemap(force);

    if (xmlContent) {
      if (req.method === 'HEAD') {
        res.setHeader('Content-Length', Buffer.byteLength(xmlContent, 'utf-8'));
        return res.status(200).end();
      }
      // Let Express/proxy compute final framing (supports gzip compression cleanly without Content-Length mismatch)
      return res.status(200).send(xmlContent);
    }

    return res.status(404).send('<!-- sitemap not found -->');
  });

  // Dynamic IndexNow verification key file endpoint (https://mydesktop.club/<key>.txt)
  app.get(/^\/([a-f0-9-]{8,128})\.txt$/i, (req, res, next) => {
    if (isGoshawkSiteRequest(req)) {
      return next();
    }
    try {
      const requestedKey = String(req.params[0] || '').trim().toLowerCase();
      const activeKey = getOrCreateIndexNowKey(getDB()).toLowerCase();
      if (!requestedKey || requestedKey !== activeKey) {
        return next();
      }
      res.removeHeader('Vary');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(200).send(activeKey);
    } catch {
      return next();
    }
  });

  // Agentic Resource Discovery (ARD v0.91) manifest endpoint
  app.get('/.well-known/ard.json', (req, res) => {
    res.removeHeader('Vary');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (isGoshawkSiteRequest(req)) {
      if (req.method === 'HEAD') {
        return res.status(200).end();
      }
      return res.status(200).json(buildGoshawkArdManifest());
    }

    const ardPublic = path.resolve(appRootDir, 'public', '.well-known', 'ard.json');
    const ardDist = path.resolve(appRootDir, 'dist', '.well-known', 'ard.json');
    const sourcePath = fs.existsSync(ardPublic) ? ardPublic : (fs.existsSync(ardDist) ? ardDist : null);
    if (sourcePath) {
      return res.sendFile(sourcePath);
    }

    const fallbackManifest = {
      entries: [
        {
          '@context': 'https://agenticresourcediscovery.org/context/v1',
          identifier: 'urn:air:mydesktop.club:docs:llms-txt',
          displayName: 'mydesktop.club Agent & LLM Index',
          type: 'text/markdown; profile="urn:air:agent-skills"',
          url: 'https://mydesktop.club/llms.txt',
          representativeQueries: [
            'Browse free 4K and 8K desktop wallpapers on mydesktop.club',
            'Find curated OLED, ultrawide, and mobile wallpapers',
          ],
        },
        {
          '@context': 'https://agenticresourcediscovery.org/context/v1',
          identifier: 'urn:air:mydesktop.club:catalog:wallpapers-api',
          displayName: 'mydesktop.club Wallpaper Catalog API',
          type: 'application/json',
          url: 'https://mydesktop.club/api/wallpapers',
          representativeQueries: [
            'List approved 4K and 8K wallpapers with resolution and category metadata',
            'Query latest desktop and mobile background images',
          ],
        },
        {
          '@context': 'https://agenticresourcediscovery.org/context/v1',
          identifier: 'urn:air:mydesktop.club:sitemap:main',
          displayName: 'mydesktop.club Canonical XML Sitemap',
          type: 'application/xml',
          url: 'https://mydesktop.club/sitemap-main.xml',
          representativeQueries: [
            'Discover all canonical wallpaper, setup hub, and aesthetic collection URLs',
            'Fetch full XML index of mydesktop.club wallpaper detail pages',
          ],
        },
      ],
    };

    if (req.method === 'HEAD') {
      return res.status(200).end();
    }
    return res.status(200).json(fallbackManifest);
  });

  // Dedicated standalone Host Migration & Maintenance HTML page (returns proper HTTP 503 + Retry-After)
  app.get('/maintenance', (_req, res) => {
    res.status(503);
    res.setHeader('Retry-After', '3600');
    res.setHeader('Cache-Control', 'no-store, must-revalidate');
    const maintenanceDist = path.resolve(appRootDir, 'dist', 'maintenance.html');
    const maintenancePath = path.resolve(appRootDir, 'public', 'maintenance.html');
    const targetMaint = fs.existsSync(maintenancePath) ? maintenancePath : (fs.existsSync(maintenanceDist) ? maintenanceDist : null);
    if (targetMaint) {
      return res.sendFile(targetMaint);
    }
    return res.send('Site is under temporary maintenance. Please check back shortly.');
  });

  // Direct Update Bundle downloads (always delegates to version-verified /api/download-update-bundle)
  app.get(['/download-update-bundle', '/mydesktop-update-bundle.zip'], (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    return res.redirect(302, '/api/download-update-bundle');
  });

  // API endpoint for Admin Console to regenerate & overwrite authoritative site sitemap
  app.post('/api/sitemap', requireAdmin, (_req, res) => {
    try {
      const authoritativeXml = getOrGenerateSitemap(true);
      if (!authoritativeXml || !authoritativeXml.includes('<urlset')) {
        return res.status(500).json({ success: false, error: 'Could not generate authoritative XML sitemap.' });
      }

      setCachedSitemapXml(authoritativeXml);

      // 1. Overwrite public/sitemap.xml within codebase
      const publicPath = path.resolve(appRootDir, 'public', 'sitemap.xml');
      try {
        fs.writeFileSync(publicPath, authoritativeXml, 'utf-8');
      } catch (err) {
        console.warn('[Sitemap] Could not write to public/sitemap.xml:', err);
      }

      // 2. Overwrite dist/sitemap.xml if production build exists
      const distDir = path.resolve(appRootDir, 'dist');
      if (fs.existsSync(distDir)) {
        try {
          fs.writeFileSync(path.resolve(distDir, 'sitemap.xml'), authoritativeXml, 'utf-8');
        } catch (err) {
          console.warn('[Sitemap] Could not write to dist/sitemap.xml:', err);
        }
      }

      // 3. Ping IndexNow in background for instant Bing / DuckDuckGo / Copilot / Yandex discovery
      try {
        const db = getDB();
        notifyIndexNowAsync(db, collectAllCanonicalSiteUrls(db), 'sitemap_regeneration');
      } catch {}

      return res.json({
        success: true,
        message: 'Dynamic sitemap (sitemap-main.xml & sitemap.xml) has been refreshed and is live for Google.',
        sitemap_url: 'https://mydesktop.club/sitemap-main.xml',
        xml: authoritativeXml,
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('[Sitemap Error]:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to update sitemap.' });
    }
  });

  // Wallhaven API proxy route (handles search, settings, wallpaper details, etc.)
  app.get('/api/wallhaven/*', async (req, res) => {
    try {
      const subPath = (req.params as any)[0] || req.url.replace(/^\/api\/wallhaven\/?/, '').split('?')[0];
      const queryString = new URL(req.url, 'http://localhost').search;
      const targetUrl = `https://wallhaven.cc/api/v1/${subPath}${queryString}`;

      const response = await fetch(targetUrl, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'mydesktop.club/1.0 (WallScan Wallpaper Aggregator)',
        },
      });

      res.status(response.status);
      res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
      const text = await response.text();
      res.send(text);
    } catch (err: any) {
      console.error('[Wallhaven Proxy Error]:', err?.message || err);
      res.status(502).json({ error: 'Failed to communicate with Wallhaven server', details: err?.message });
    }
  });

  // Unsplash API proxy route (handles search/photos, photo details, etc.)
  app.get('/api/unsplash/*', async (req, res) => {
    try {
      const subPath = (req.params as any)[0] || req.url.replace(/^\/api\/unsplash\/?/, '').split('?')[0];
      const urlObj = new URL(req.url, 'http://localhost');
      const queryParams = new URLSearchParams(urlObj.search);

      // Access key can come from Authorization header, query param, or env
      let accessKey = req.headers['authorization']?.replace(/^Client-ID\s+/i, '') ||
                      queryParams.get('client_id') ||
                      process.env.UNSPLASH_ACCESS_KEY ||
                      process.env.VITE_UNSPLASH_ACCESS_KEY ||
                      '';

      queryParams.delete('client_id');
      const targetUrl = `https://api.unsplash.com/${subPath}?${queryParams.toString()}`;

      const headers: Record<string, string> = {
        'Accept': 'application/json',
        'Accept-Version': 'v1',
        'User-Agent': 'mydesktop.club/1.0 (WallScan Wallpaper Aggregator)',
      };

      if (accessKey) {
        headers['Authorization'] = `Client-ID ${accessKey.trim()}`;
      }

      const response = await fetch(targetUrl, { headers });
      res.status(response.status);
      res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
      const text = await response.text();
      res.send(text);
    } catch (err: any) {
      console.error('[Unsplash Proxy Error]:', err?.message || err);
      res.status(502).json({ error: 'Failed to communicate with Unsplash API', details: err?.message });
    }
  });

  // High-intent SEO landing page map for resolution, setup, and AI studio routes
  const LANDING_ROUTE_SEO: Record<
    string,
    { canonical: string; title: string; description: string; heading: string; summary: string }
  > = {
    '4k': {
      canonical: 'https://mydesktop.club/wallpapers/4k',
      title: 'Free 4K Ultra HD Desktop Wallpapers – mydesktop.club',
      description: 'Browse and download 3840×2160 4K desktop wallpapers curated by creators. Crisp minimalist, nature, cyberpunk, and OLED 4K backgrounds with zero compression.',
      heading: '4K Ultra HD Desktop Wallpapers (3840×2160)',
      summary: 'Curated library of lossless 4K desktop wallpapers for 16:9 UHD monitors, laptops, and multi-screen setups.',
    },
    '8k': {
      canonical: 'https://mydesktop.club/wallpapers/8k',
      title: 'Free 8K Dual-Monitor & Ultra HD Wallpapers – mydesktop.club',
      description: 'Download native 8K wallpapers (7680×4320) engineered for pro displays and dual-monitor desktops. Free uncompressed community & AI backgrounds.',
      heading: '8K Ultra HD & Dual-Monitor Wallpapers (7680×4320)',
      summary: 'Extreme-detail 8K masters built for large high-DPI monitors, dual-screen spans, and crisp Retina/Pro Display setups.',
    },
    '2k': {
      canonical: 'https://mydesktop.club/wallpapers/qhd',
      title: 'Free QHD 1440p Desktop & Laptop Wallpapers (2560×1440) – mydesktop.club',
      description: 'Discover crisp 1440p QHD desktop and laptop wallpapers tailored for gaming monitors and OLED displays. Fast free downloads on mydesktop.club.',
      heading: 'QHD 1440p Desktop & Laptop Wallpapers (2560×1440)',
      summary: 'High-contrast 1440p QHD wallpapers tuned for 27-inch gaming monitors and QHD OLED laptops.',
    },
    qhd: {
      canonical: 'https://mydesktop.club/wallpapers/qhd',
      title: 'Free QHD 1440p Desktop & Laptop Wallpapers (2560×1440) – mydesktop.club',
      description: 'Discover crisp 1440p QHD desktop and laptop wallpapers tailored for gaming monitors and OLED displays. Fast free downloads on mydesktop.club.',
      heading: 'QHD 1440p Desktop & Laptop Wallpapers (2560×1440)',
      summary: 'High-contrast 1440p QHD wallpapers tuned for 27-inch gaming monitors and QHD OLED laptops.',
    },
    ultrawide: {
      canonical: 'https://mydesktop.club/wallpapers/ultrawide',
      title: 'Free 21:9 & 32:9 Ultrawide Wallpapers – mydesktop.club',
      description: 'True panoramic 3440×1440, 3840×1600, and 5120×1440 ultrawide monitor wallpapers. Free uncompressed desktop backgrounds with zero cropping.',
      heading: 'Panoramic Ultrawide Monitor Wallpapers (21:9 & 32:9)',
      summary: 'Full-width ultrawide and super-ultrawide wallpapers crafted for curved 34-inch, 38-inch, and 49-inch monitors.',
    },
    oled: {
      canonical: 'https://mydesktop.club/wallpapers/oled',
      title: 'Pure Black OLED Desktop & Mobile Wallpapers – mydesktop.club',
      description: 'True-black OLED wallpapers engineered for infinite contrast and zero backlight bleed on OLED monitors, laptops, and phones.',
      heading: 'True Black OLED Contrast Wallpapers',
      summary: 'High-contrast, deep-black wallpapers tested for OLED desktop panels, laptops, and AMOLED smartphones.',
    },
    mobile: {
      canonical: 'https://mydesktop.club/wallpapers/mobile',
      title: 'Free 4K Portrait & Mobile Wallpapers – mydesktop.club',
      description: 'Vertical 4K phone and tablet lock-screen wallpapers shared by creators and AI artists. Free full-resolution downloads.',
      heading: '4K Vertical & Mobile Lock-Screen Wallpapers',
      summary: 'High-resolution vertical wallpapers sized for flagship smartphones, OLED lock screens, and tablets.',
    },
  };

  // Helper to render index.html with dynamic canonical URL, HTTP status, title, Schema.org JSON-LD, and visible crawler HTML
  const renderIndexHtmlWithSeo = (
    reqUrl: string,
    reqHost = ''
  ): { html: string; statusCode: number } => {
    const indexPath = fs.existsSync(path.resolve(appRootDir, 'dist', 'index.html'))
      ? path.resolve(appRootDir, 'dist', 'index.html')
      : path.resolve(appRootDir, 'index.html');

    let html = '';
    try {
      html = fs.readFileSync(indexPath, 'utf-8');
    } catch {
      return {
        html: '<!doctype html><html><head><title>Goshawk OS</title></head><body><div id="root"></div></body></html>',
        statusCode: 200,
      };
    }

    const isGoshawkDedicatedHost = true;

    if (isGoshawkDedicatedHost) {
      try {
        const parsedGoshawkUrl = new URL(reqUrl, 'https://goshawk-os.com');
        const kPath = parsedGoshawkUrl.pathname.replace(/\/+$/, '') || '/';
        const kCanonical = `https://goshawk-os.com${kPath === '/' ? '/' : kPath}`;
        const kTitle = 'Goshawk OS — Simple, Fast PC System for Everyday Users';
        const kDesc =
          'Goshawk OS (goshawk-os.com) is a fast, free, easy-to-use PC operating system built for everyday people. Install in 15 minutes, add or remove apps with one click, and never type a command.';
        const kOgImage = 'https://goshawk-os.com/goshawk-og-cover.jpg?v=2';

        html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${kTitle}</title>`);
        html = html.replace(
          /<link\s+rel="(?:shortcut\s+)?icon"[^>]*>/gi,
          `<link rel="icon" type="image/png" href="/goshawk-favicon.png?v=2" />`
        );
        html = html.replace(
          /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
          `<link rel="canonical" href="${kCanonical}" />`
        );
        html = html.replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="description" content="${kDesc}" />`
        );
        html = html.replace(
          /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:title" content="${kTitle}" />`
        );
        html = html.replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:description" content="${kDesc}" />`
        );
        html = html.replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:url" content="${kCanonical}" />`
        );
        html = html.replace(
          /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:site_name" content="Goshawk OS" />`
        );
        html = html.replace(
          /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:image" content="${kOgImage}" />`
        );
        html = html.replace(
          /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:title" content="${kTitle}" />`
        );
        html = html.replace(
          /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
          `<meta name="twitter:description" content="${kDesc}" />`
        );
        html = html.replace(
          /<div id="root">[\s\S]*?<\/div>/,
          `<div id="root"><div style="min-height:100vh;background:#0A0D12;color:#F5F7FA;font-family:Inter,system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;"><div><h1 style="font-size:28px;font-weight:800;margin:0 0 10px;">Goshawk OS</h1><p style="font-size:15px;color:#94A3B8;max-width:560px;margin:0 auto;">${kDesc}</p></div></div></div>`
        );
      } catch {}
      return { html, statusCode: 200 };
    }

    let statusCode = 200;
    let bootSelectedWallpaper: Record<string, any> | undefined;
    let matchedCategoryResolution: ReturnType<typeof resolveCanonicalTagTarget> | null = null;

    try {
      const parsedUrl = new URL(reqUrl, 'https://mydesktop.club');
      const pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
      const lowerPath = pathname.toLowerCase();
      const searchParams = parsedUrl.searchParams;

      const escapeHtmlText = (value: string): string =>
        String(value || '')
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim()
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');

      const truncateDescription = (value: string, maxLen = 200): string => {
        const normalized = String(value || '')
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();
        if (normalized.length <= maxLen) return normalized;
        const slice = normalized.slice(0, maxLen - 1);
        const lastSpace = slice.lastIndexOf(' ');
        return `${(lastSpace > 80 ? slice.slice(0, lastSpace) : slice).trim()}…`;
      };

      const resolveAbs = (rel: string): string => {
        if (!rel || rel.startsWith('data:') || rel.startsWith('blob:')) return 'https://mydesktop.club/og-cover.jpg';
        const upgraded = rel
          .trim()
          .replace(/^https?:\/\/(www\.)?mydesktop\.club/i, 'https://mydesktop.club')
          .replace(/^http:\/\//i, 'https://');
        const abs = upgraded.startsWith('https://') ? upgraded : `https://mydesktop.club${upgraded.startsWith('/') ? '' : '/'}${upgraded}`;
        try { return new URL(abs).toString(); } catch { return encodeURI(abs); }
      };

      const resolveThumbnailAndMasterUrls = (thumbRel?: string | null, masterRel?: string | null): { thumbAbs: string; masterAbs: string; mime: string } => {
        const masterAbs = resolveAbs(masterRel || thumbRel || '');
        const candidate = thumbRel && !thumbRel.startsWith('data:') && !thumbRel.startsWith('blob:') ? thumbRel : (masterRel || '');
        const thumbAbs = candidate ? resolveAbs(candidate) : masterAbs;
        const lowerM = masterAbs.toLowerCase();
        const mime = lowerM.endsWith('.png') ? 'image/png' : lowerM.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
        return { thumbAbs, masterAbs, mime };
      };

      let canonicalUrl = 'https://mydesktop.club/';
      let pageTitle = 'mydesktop.club – Free 4K & 8K Community Wallpapers';
      let pageDesc = 'Find your next perspective, shared by club members. Free community wallpapers across all categories, orientations, and resolutions.';
      let ogImage = 'https://mydesktop.club/og-cover.jpg';
      let ogType = 'website';
      let ogWidth = '1376';
      let ogHeight = '768';
      let ogImageAlt = 'mydesktop.club - Curated high resolution community wallpapers';
      let robotsContent = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
      let extraSemanticHtml = '';
      let extraHeadMeta = '';
      let customJsonLdGraph: any[] | null = null;
      let lcpPreloadUrl = '';

      // Detect whether /wallpapers/:slug is a known SEO landing page before checking wallpaper IDs
      const wallpapersSubSlug = lowerPath.startsWith('/wallpapers/')
        ? lowerPath.replace(/^\/wallpapers\//, '').split('/')[0]
        : '';
      const matchedLanding = wallpapersSubSlug && LANDING_ROUTE_SEO[wallpapersSubSlug]
        ? LANDING_ROUTE_SEO[wallpapersSubSlug]
        : null;

      // Detect whether /hubs/:slug is a known Hardware Hub landing page
      const hubSlug = lowerPath.startsWith('/hubs/')
        ? lowerPath.replace(/^\/hubs\//, '').split('/')[0]
        : '';
      const matchedHub = hubSlug && HARDWARE_HUB_SEO[hubSlug]
        ? HARDWARE_HUB_SEO[hubSlug]
        : null;

      // Detect whether /aesthetics/:slug is a Visual Entity Cluster Hub
      const aestheticSlug = lowerPath.startsWith('/aesthetics/')
        ? lowerPath.replace(/^\/aesthetics\//, '').split('/')[0]
        : '';
      const matchedAesthetic = aestheticSlug && AESTHETIC_CLUSTER_SEO[aestheticSlug]
        ? AESTHETIC_CLUSTER_SEO[aestheticSlug]
        : null;

      // Detect whether /packs/:slug is a Curated Setup Integration Bundle Pack
      const packSlug = lowerPath.startsWith('/packs/')
        ? lowerPath.replace(/^\/packs\//, '').split('/')[0]
        : '';
      const matchedPack = packSlug && AESTHETIC_PACK_SEO[packSlug]
        ? AESTHETIC_PACK_SEO[packSlug]
        : null;

      // Detect whether /guides/:slug is an Editorial Desk Setup Guide
      const guideSlug = lowerPath.startsWith('/guides/')
        ? lowerPath.replace(/^\/guides\//, '').split('/')[0]
        : '';
      const matchedGuide = guideSlug && EDITORIAL_GUIDE_SEO[guideSlug]
        ? EDITORIAL_GUIDE_SEO[guideSlug]
        : null;

      // Detect whether /trends or /trends/:monthSlug is the Programmatic Trend Radar Archive
      const isTrendRadarRoute = lowerPath === '/trends' || lowerPath.startsWith('/trends/');
      const trendMonthSlug = lowerPath.startsWith('/trends/')
        ? lowerPath.replace(/^\/trends\//, '').split('/')[0]
        : CURRENT_TREND_RADAR_SLUG;

      // Detect clean /creator/:username and legacy /creators/:niche/:id routes
      const cleanCreatorMatch = pathname.match(/^\/creator\/([^/]+)/i);
      const creatorPathMatch = pathname.match(/^\/creators\/([^/]+)(?:\/([^/]+))?/i);

      let wallpaperId = searchParams.get('wallpaper');
      const categoryId = searchParams.get('category');
      const tagParam = searchParams.get('tag') || searchParams.get('tags');

      // Only parse path as a wallpaper ID if it's NOT one of the dedicated resolution/landing routes
      if (!wallpaperId && !matchedLanding && (lowerPath.startsWith('/wallpaper/') || lowerPath.startsWith('/wallpapers/'))) {
        wallpaperId = decodeURIComponent(pathname.replace(/^\/wallpapers?\//i, '').split('/')[0].split('?')[0]);
      }

      // Guard against indexing duplicate filter/search/tag/order/sort/utility parameter combinations
      const hasSearchOrFilterPermutation =
        searchParams.has('search') ||
        searchParams.has('q') ||
        searchParams.has('tag') ||
        searchParams.has('tags') ||
        searchParams.has('sort') ||
        searchParams.has('order') ||
        searchParams.has('filter') ||
        searchParams.has('orientation') ||
        searchParams.has('resolution') ||
        searchParams.has('oled') ||
        searchParams.has('color') ||
        searchParams.has('tab');

      const isUtilityNoindexRoute =
        lowerPath.startsWith('/admin') ||
        lowerPath.startsWith('/moderation') ||
        lowerPath.startsWith('/install') ||
        lowerPath.startsWith('/account') ||
        lowerPath.startsWith('/profile') ||
        lowerPath === '/download' ||
        lowerPath.startsWith('/download/') ||
        lowerPath.startsWith('/downloads');

      if (isUtilityNoindexRoute) {
        robotsContent = 'noindex, nofollow';
        pageTitle = 'mydesktop.club – Member Utility';
      } else if (wallpaperId) {
        canonicalUrl = `https://mydesktop.club/wallpaper/${encodeURIComponent(wallpaperId)}`;
        ogType = 'article';
        try {
          const db = getDB();
          const row = db
            .prepare(`
              SELECT *
              FROM wallpapers
              WHERE id = ? OR id = ?
            `)
            .get(wallpaperId, `wp-${wallpaperId}`) as any;

          if (row) {
            canonicalUrl = `https://mydesktop.club/wallpaper/${encodeURIComponent(row.id)}`;
            if (Boolean(row.is_nsfw)) {
              robotsContent = 'noindex, nofollow';
            }
            const safeRowTitle = (row.title || 'Ultra HD Wallpaper').trim();
            const tierLabel = row.resolution_tier || '4K';
            const dimsLabel = row.width && row.height ? `${Math.round(row.width)}×${Math.round(row.height)}` : tierLabel;
            pageTitle = `${safeRowTitle} (${dimsLabel} ${tierLabel}) – Free Wallpaper | mydesktop.club`;

            let tags: string[] = [];
            try {
              const parsedTags = JSON.parse(row.tags_json || '[]');
              if (Array.isArray(parsedTags)) tags = parsedTags.map(String).filter(Boolean);
            } catch {}

            let categoryPath: string[] = [];
            try {
              const parsedPath = JSON.parse(row.category_path_json || '[]');
              if (Array.isArray(parsedPath)) categoryPath = parsedPath.map(String).filter(Boolean);
            } catch {}

            let dominantColors: string[] = [];
            try {
              const parsedColors = JSON.parse(row.dominant_colors_json || '[]');
              if (Array.isArray(parsedColors)) dominantColors = parsedColors.map(String).filter(Boolean);
            } catch {}

            const primaryCategoryName = categoryPath[categoryPath.length - 1] || (row.category_id || 'Wallpapers').replace(/[-_]/g, ' ');
            const masterCatResolution = resolveCanonicalTagTarget(row.category_id || primaryCategoryName);
            const rawFullDesc = (row.description || '').trim();
            const creatorName = row.uploader_name || 'Bricktop';

            // Visual Entity Context (dominantColor, named palette, art/texture style, surface finish)
            const visualEntities = extractVisualEntities({
              id: row.id,
              title: safeRowTitle,
              description: rawFullDesc,
              resolution_tier: tierLabel,
              width: row.width,
              height: row.height,
              orientation: row.orientation,
              category_id: row.category_id,
              category_path: categoryPath,
              tags,
              dominant_colors: dominantColors,
              uploader_name: creatorName,
            });

            const ecosystem = extractRelatedEntityEcosystem({
              id: row.id,
              title: safeRowTitle,
              description: rawFullDesc,
              resolution_tier: tierLabel,
              width: row.width,
              height: row.height,
              orientation: row.orientation,
              category_id: row.category_id,
              category_path: categoryPath,
              tags,
              dominant_colors: dominantColors,
              uploader_name: creatorName,
            });

            extraHeadMeta += `\n    <meta name="wallpaper:dominant-color" content="${escapeHtmlText(visualEntities.dominantColor)}" />` +
              `\n    <meta name="wallpaper:color-palette" content="${escapeHtmlText(visualEntities.paletteNames.join(', '))}" />` +
              `\n    <meta name="wallpaper:style" content="${escapeHtmlText(visualEntities.textureStyle)}" />` +
              `\n    <meta name="wallpaper:finish" content="${escapeHtmlText(visualEntities.finishType)}" />` +
              `\n    <meta name="wallpaper:ecosystem" content="${escapeHtmlText(ecosystem.relatedTerms.join(', '))}" />`;

            // Anchor author to creator's dominant thematic niche hub
            let creatorNiche = CREATOR_NICHE_HUBS['ai-art'];
            if (row.uploader_id) {
              try {
                const creatorWorks = db.prepare(`
                  SELECT id, category_id, category_path_json, tags_json, description
                  FROM wallpapers
                  WHERE uploader_id = ? AND LOWER(status) = 'approved'
                  LIMIT 25
                `).all(row.uploader_id) as Array<{
                  id: string;
                  category_id?: string;
                  category_path_json?: string;
                  tags_json?: string;
                  description?: string;
                }>;
                if (creatorWorks.length > 0) {
                  creatorNiche = resolveCreatorNiche(creatorWorks.map((cw) => {
                    let cp: string[] = [];
                    let ct: string[] = [];
                    try { cp = JSON.parse(cw.category_path_json || '[]'); } catch {}
                    try { ct = JSON.parse(cw.tags_json || '[]'); } catch {}
                    return { id: cw.id, category_id: cw.category_id, category_path: cp, tags: ct, description: cw.description };
                  }));
                }
              } catch {}
            }
            const creatorProfileUrl = `https://mydesktop.club/creator/${encodeURIComponent(slugifyCreatorName(creatorName))}`;

            // Dynamic unique meta description injecting creation method + dominant color palette + style + resolution
            pageDesc = buildUniqueWallpaperMetaDescription({
              id: row.id,
              title: safeRowTitle,
              description: rawFullDesc,
              resolution_tier: tierLabel,
              width: row.width,
              height: row.height,
              orientation: row.orientation,
              category_id: row.category_id,
              category_path: categoryPath,
              tags,
              dominant_colors: dominantColors,
              uploader_name: creatorName,
            });
            ogImageAlt = `${safeRowTitle} – ${visualEntities.textureStyle} ${tierLabel} ${row.orientation || 'Desktop'} Wallpaper (${dimsLabel})`;
            if (row.width && row.height && Number.isFinite(row.width) && Number.isFinite(row.height)) {
              ogWidth = String(Math.round(row.width));
              ogHeight = String(Math.round(row.height));
            }

            // Extract AI generation prompt if embedded
            const promptMatch = rawFullDesc.match(/Prompt:\s*"([^"]+)"/i);
            const aiPromptText = promptMatch ? promptMatch[1].trim() : '';

            // Resolve full-resolution master URL & thumbnail preview URL separately
            const masterImageAbs = resolveAbs(row.url || row.thumbnail);
            const imgCandidate = (row.thumbnail && !row.thumbnail.startsWith('data:') && !row.thumbnail.startsWith('blob:'))
              ? row.thumbnail
              : row.url;

            if (imgCandidate && !imgCandidate.startsWith('data:') && !imgCandidate.startsWith('blob:')) {
              let exceedsCrawlerLimit = false;
              if (imgCandidate.startsWith('/uploads/')) {
                const relUploadPath = imgCandidate.replace(/^\/uploads\//, '').split('?')[0];
                const diskPath = path.resolve(uploadsDir, relUploadPath);
                try {
                  if (fs.existsSync(diskPath) && fs.statSync(diskPath).size > 7_500_000) {
                    exceedsCrawlerLimit = true;
                  }
                } catch {}
              }
              if (exceedsCrawlerLimit) {
                ogImage = 'https://mydesktop.club/og-cover.jpg';
                ogWidth = '1376';
                ogHeight = '768';
              } else {
                ogImage = resolveAbs(imgCandidate);
              }
            }

            const lowerMaster = masterImageAbs.toLowerCase();
            const masterMime = lowerMaster.endsWith('.png')
              ? 'image/png'
              : lowerMaster.endsWith('.webp')
              ? 'image/webp'
              : 'image/jpeg';

            const creationInfo = detectCreationMethod({
              id: row.id,
              description: rawFullDesc,
              category_id: row.category_id,
              tags,
            });
            const paletteSummary = describeColorPalette(dominantColors) || visualEntities.paletteNames.slice(0, 2).join(' & ');
            const publishYear = (() => {
              try {
                return row.created_at ? new Date(row.created_at).getUTCFullYear() : new Date().getUTCFullYear();
              } catch {
                return new Date().getUTCFullYear();
              }
            })();

            // Explicit ItemPage template with nested ImageObject (contentUrl=thumbnail preview, downloadUrl=raw 4K/8K master)
            customJsonLdGraph = [
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://mydesktop.club/' },
                  {
                    '@type': 'ListItem',
                    position: 2,
                    name: masterCatResolution.masterCategoryName,
                    item: masterCatResolution.canonicalUrl,
                  },
                  { '@type': 'ListItem', position: 3, name: safeRowTitle, item: canonicalUrl },
                ],
              },
              {
                '@type': 'ItemPage',
                '@id': `${canonicalUrl}#itempage`,
                url: canonicalUrl,
                name: pageTitle,
                description: pageDesc,
                isPartOf: { '@id': 'https://mydesktop.club/#website' },
                primaryImageOfPage: { '@id': `${canonicalUrl}#image` },
                mainEntity: {
                  '@type': ['ImageObject', 'CreativeWork'],
                  '@id': `${canonicalUrl}#image`,
                  name: safeRowTitle,
                  headline: safeRowTitle,
                  caption: ogImageAlt,
                  description: pageDesc,
                  url: canonicalUrl,
                  mainEntityOfPage: canonicalUrl,
                  contentUrl: ogImage,
                  thumbnailUrl: ogImage,
                  downloadUrl: masterImageAbs,
                  associatedMedia: {
                    '@type': 'DataDownload',
                    name: `${safeRowTitle} (${dimsLabel} Master File)`,
                    contentUrl: masterImageAbs,
                    encodingFormat: masterMime,
                  },
                  encodingFormat: masterMime,
                  genre: creationInfo.schemaGenre,
                  artform: visualEntities.textureStyle,
                  artMedium: visualEntities.artMedium,
                  color: `${visualEntities.dominantColor}, ${visualEntities.paletteNames.join(', ')}`,
                  additionalProperty: [
                    { '@type': 'PropertyValue', name: 'dominantColor', value: visualEntities.dominantColor },
                    { '@type': 'PropertyValue', name: 'palette', value: visualEntities.paletteNames.join(', ') },
                    { '@type': 'PropertyValue', name: 'paletteHex', value: visualEntities.paletteHexes.join(', ') },
                    { '@type': 'PropertyValue', name: 'style', value: visualEntities.textureStyle },
                    { '@type': 'PropertyValue', name: 'finish', value: visualEntities.finishType },
                  ],
                  width: { '@type': 'QuantitativeValue', value: Math.round(row.width || 3840), unitCode: 'E37' },
                  height: { '@type': 'QuantitativeValue', value: Math.round(row.height || 2160), unitCode: 'E37' },
                  dateCreated: row.created_at || new Date().toISOString(),
                  datePublished: row.created_at || new Date().toISOString(),
                  keywords: tags.join(', '),
                  about: ecosystem.relatedTerms.map((term) => ({ '@type': 'DefinedTerm', name: term })),
                  mentions: [
                    { '@type': 'CollectionPage', name: ecosystem.primaryAesthetic.heading, url: ecosystem.primaryAesthetic.canonical },
                    { '@type': 'CollectionPage', name: ecosystem.recommendedPack.heading, url: ecosystem.recommendedPack.canonical },
                  ],
                  isAccessibleForFree: true,
                  license: 'https://mydesktop.club/rules#licensing',
                  acquireLicensePage: canonicalUrl,
                  usageInfo: 'https://mydesktop.club/rules#licensing',
                  creditText: `${creatorName} — mydesktop.club`,
                  copyrightNotice: `© ${publishYear} ${creatorName}. Shared for personal desktop & mobile wallpaper use via mydesktop.club.`,
                  copyrightHolder: {
                    '@type': 'Person',
                    name: creatorName,
                  },
                  author: {
                    '@type': 'Person',
                    name: creatorName,
                    ...(creatorProfileUrl ? { url: creatorProfileUrl } : {}),
                  },
                  creator: {
                    '@type': 'Person',
                    name: creatorName,
                  },
                  publisher: {
                    '@type': 'Organization',
                    '@id': 'https://mydesktop.club/#organization',
                    name: 'mydesktop.club',
                    url: 'https://mydesktop.club/',
                  },
                },
              },
            ];

            // Hydrate selectedWallpaper directly into __MYWP_BOOT__ so React renders the exact wallpaper immediately
            bootSelectedWallpaper = {
              id: row.id,
              title: safeRowTitle,
              description: rawFullDesc,
              url: row.url,
              thumbnail: row.thumbnail,
              width: row.width,
              height: row.height,
              file_size_bytes: row.file_size_bytes,
              file_size_formatted: row.file_size_formatted,
              orientation: row.orientation,
              resolution_tier: tierLabel,
              category_id: row.category_id,
              category_path: categoryPath,
              tags,
              dominant_colors: dominantColors,
              uploader_id: row.uploader_id,
              uploader_name: creatorName,
              status: row.status || 'Approved',
              is_nsfw: Boolean(row.is_nsfw),
              views: row.views || 0,
              downloads: row.downloads || 0,
              favorites_count: row.favorites_count || 0,
              rating_avg: row.rating_avg || 0,
              rating_count: row.rating_count || 0,
              watermark_status: row.watermark_status,
              watermark_note: row.watermark_note,
              possible_duplicate: Boolean(row.possible_duplicate),
              random_key: row.random_key || 0,
              created_at: row.created_at,
            };

            // Query 8 related SFW wallpapers for internal linking on /wallpaper/:id
            let relatedRows: Array<{ id: string; title: string; thumbnail: string; url: string; resolution_tier?: string }> = [];
            try {
              relatedRows = db.prepare(`
                SELECT id, title, thumbnail, url, resolution_tier
                FROM wallpapers
                WHERE LOWER(status) = 'approved'
                  AND (is_nsfw IS NULL OR is_nsfw = 0)
                  AND id != ?
                ORDER BY CASE WHEN category_id = ? THEN 0 ELSE 1 END, created_at DESC
                LIMIT 8
              `).all(row.id, row.category_id || '') as Array<{ id: string; title: string; thumbnail: string; url: string; resolution_tier?: string }>;
            } catch {}

            const relatedHtml = relatedRows.length > 0
              ? `\n          <section style="margin-top:24px;">\n            <h2 style="font-size:16px;font-weight:700;margin:0 0 12px;color:#F5F5F7;">Related 4K &amp; 8K Wallpapers</h2>\n            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;">\n              ${relatedRows.map((rw) => {
                  const rHref = `/wallpaper/${encodeURIComponent(rw.id)}`;
                  const rImg = escapeHtmlText(rw.thumbnail || rw.url || '/og-cover.jpg');
                  const rTitle = escapeHtmlText(rw.title || 'Ultra HD Wallpaper');
                  return `<a href="${rHref}" style="display:block;border-radius:10px;overflow:hidden;border:1px solid rgba(255,255,255,.14);background:rgba(12,20,38,.7);text-decoration:none;color:#F5F5F7;"><img src="${rImg}" alt="${rTitle}" loading="lazy" width="320" height="180" style="width:100%;height:120px;object-fit:cover;display:block;" /><div style="padding:8px 10px;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${rTitle}</div></a>`;
                }).join('\n              ')}\n            </div>\n          </section>`
              : '';

            // Rich visible semantic HTML inside #root for Googlebot before JS hydration
            extraSemanticHtml = `
        <article style="max-width:1120px;margin:0 auto;">
          <figure style="margin:16px 0;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,.16);background:#070D1B;">
            <img src="${escapeHtmlText(ogImage)}" alt="${escapeHtmlText(ogImageAlt)}" width="${escapeHtmlText(ogWidth)}" height="${escapeHtmlText(ogHeight)}" fetchpriority="high" style="width:100%;max-height:540px;object-fit:contain;display:block;margin:0 auto;" />
            <figcaption style="padding:10px 14px;font-size:12px;color:#94a3b8;">${escapeHtmlText(ogImageAlt)} — Full master download available free on mydesktop.club.</figcaption>
          </figure>
          <p style="font-size:14px;line-height:1.6;color:#cbd5e1;">${escapeHtmlText(pageDesc)}</p>
          ${aiPromptText ? `<p style="font-size:13px;color:#cbd5e1;"><strong>AI Generation Prompt:</strong> ${escapeHtmlText(aiPromptText)}</p>` : ''}
          <ul style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;list-style:none;padding:0;margin:16px 0;font-size:13px;color:#cbd5e1;">
            <li><strong>Resolution:</strong> ${escapeHtmlText(dimsLabel)} (${escapeHtmlText(tierLabel)} UHD)</li>
            <li><strong>Orientation:</strong> ${escapeHtmlText(row.orientation || 'Landscape')}</li>
            <li><strong>Category:</strong> <a href="${masterCatResolution.canonicalUrl}" style="color:#60a5fa;">${escapeHtmlText(masterCatResolution.masterCategoryName)}</a></li>
            <li><strong>Style &amp; Medium:</strong> ${escapeHtmlText(visualEntities.textureStyle)} (${escapeHtmlText(visualEntities.artMedium)})</li>
            <li><strong>Finish:</strong> ${escapeHtmlText(visualEntities.finishType)}</li>
            <li><strong>Dominant Color:</strong> ${escapeHtmlText(visualEntities.dominantColor)} (${escapeHtmlText(paletteSummary)})</li>
            <li><strong>Creation Method:</strong> ${escapeHtmlText(creationInfo.schemaGenre)}</li>
            <li><strong>Aesthetic Cluster:</strong> <a href="${ecosystem.primaryAesthetic.canonical}" style="color:#60a5fa;">${escapeHtmlText(ecosystem.primaryAesthetic.heading)}</a></li>
            <li><strong>Setup Pack:</strong> <a href="${ecosystem.recommendedPack.canonical}" style="color:#60a5fa;">${escapeHtmlText(ecosystem.recommendedPack.heading)}</a></li>
            <li><strong>Creator:</strong> ${creatorProfileUrl ? `<a href="${creatorProfileUrl}" style="color:#60a5fa;">${escapeHtmlText(creatorName)}</a>` : escapeHtmlText(creatorName)} (${escapeHtmlText(creatorNiche.label)})</li>
            <li><strong>License:</strong> Personal Desktop &amp; Mobile Background Use (<a href="https://mydesktop.club/rules#licensing" style="color:#60a5fa;">Licensing Terms</a>)</li>
            ${tags.length > 0 ? `<li><strong>Tags:</strong> ${escapeHtmlText(tags.join(', '))}</li>` : ''}
          </ul>
          <nav aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:12px;font-size:12px;margin-top:14px;">
            <a href="https://mydesktop.club/" style="color:#60a5fa;">Home</a>
            <a href="https://mydesktop.club/gallery" style="color:#60a5fa;">Gallery</a>
            <a href="${masterCatResolution.canonicalUrl}" style="color:#60a5fa;">${escapeHtmlText(masterCatResolution.masterCategoryName)}</a>
            <a href="${ecosystem.primaryAesthetic.canonical}" style="color:#60a5fa;">${escapeHtmlText(ecosystem.primaryAesthetic.shortLabel)}</a>
            <a href="${ecosystem.recommendedPack.canonical}" style="color:#60a5fa;">${escapeHtmlText(ecosystem.recommendedPack.shortLabel)}</a>
            <a href="https://mydesktop.club/hubs/macbook-pro-minimalist" style="color:#60a5fa;">MacBook Pro Hub</a>
            <a href="https://mydesktop.club/hubs/ultrawide-32-9-cinematic" style="color:#60a5fa;">Ultrawide 32:9 Hub</a>
            <a href="https://mydesktop.club/tools/ai-prompt-wallpaper-converter" style="color:#60a5fa;">AI Prompt Converter</a>
            <a href="https://mydesktop.club/tools/dual-monitor-wallpaper-cropper" style="color:#60a5fa;">Dual-Monitor Cropper</a>
          </nav>${relatedHtml}
        </article>`;
          } else {
            statusCode = 404;
            robotsContent = 'noindex, nofollow';
            pageTitle = `Wallpaper Not Found – mydesktop.club`;
            pageDesc = 'The requested wallpaper could not be found in the mydesktop.club archive. Browse our latest 4K and 8K community wallpapers instead.';
          }
        } catch {
          statusCode = 404;
          robotsContent = 'noindex, nofollow';
          pageTitle = `Wallpaper Not Found – mydesktop.club`;
        }
      } else if (matchedHub) {
        canonicalUrl = matchedHub.canonical;
        pageTitle = matchedHub.title;
        pageDesc = matchedHub.description;
        extraHeadMeta += `\n    <meta name="wallpaper:style" content="${escapeHtmlText(matchedHub.heading)}" />`;
        extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(matchedHub.heading)}</h2>
          <p>${escapeHtmlText(matchedHub.summary)}</p>
          <ul>${matchedHub.hardwareSpecs.map((spec) => `<li>${escapeHtmlText(spec)}</li>`).join('')}</ul>
          <nav aria-label="Device Wallpaper Hubs">
            ${Object.values(HARDWARE_HUB_SEO)
              .map((h) => `<a href="${h.canonical}">${escapeHtmlText(h.heading)}</a>`)
              .join('\n            ')}
            <a href="https://mydesktop.club/tools/dual-monitor-wallpaper-cropper">Dual-Monitor Cropper</a>
          </nav>
        </section>`;
      } else if (matchedAesthetic) {
        canonicalUrl = matchedAesthetic.canonical;
        pageTitle = matchedAesthetic.title;
        pageDesc = matchedAesthetic.description;
        extraHeadMeta += `\n    <meta name="wallpaper:ecosystem" content="${escapeHtmlText(matchedAesthetic.relatedEcosystemTerms.join(', '))}" />`;
        extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(matchedAesthetic.heading)}</h2>
          <p>${escapeHtmlText(matchedAesthetic.summary)}</p>
          <ul>${matchedAesthetic.relatedEcosystemTerms.map((term) => `<li>${escapeHtmlText(term)}</li>`).join('')}</ul>
          <nav aria-label="Visual Aesthetic Hubs &amp; Packs">
            ${Object.values(AESTHETIC_CLUSTER_SEO)
              .map((c) => `<a href="${c.canonical}">${escapeHtmlText(c.heading)}</a>`)
              .join('\n            ')}
            ${Object.values(AESTHETIC_PACK_SEO)
              .map((p) => `<a href="${p.canonical}">${escapeHtmlText(p.heading)}</a>`)
              .join('\n            ')}
          </nav>
        </section>`;
      } else if (matchedPack) {
        canonicalUrl = matchedPack.canonical;
        pageTitle = matchedPack.title;
        pageDesc = matchedPack.description;
        extraHeadMeta += `\n    <meta name="wallpaper:ecosystem" content="${escapeHtmlText(matchedPack.includedEcosystem.join(', '))}" />`;
        extraSemanticHtml = `
        <article>
          <h2>${escapeHtmlText(matchedPack.heading)}</h2>
          <p>${escapeHtmlText(matchedPack.summary)}</p>
          ${matchedPack.editorialGuide.map((para) => `<p>${escapeHtmlText(para)}</p>`).join('\n          ')}
          <h3>Connected Setup Ecosystem</h3>
          <ul>${matchedPack.includedEcosystem.map((term) => `<li>${escapeHtmlText(term)}</li>`).join('')}</ul>
          <h3>Frequently Asked Questions</h3>
          ${matchedPack.faqs.map((faq) => `<h4>${escapeHtmlText(faq.question)}</h4><p>${escapeHtmlText(faq.answer)}</p>`).join('\n          ')}
          <nav aria-label="Setup Integration Packs">
            ${Object.values(AESTHETIC_PACK_SEO)
              .map((p) => `<a href="${p.canonical}">${escapeHtmlText(p.heading)}</a>`)
              .join('\n            ')}
            ${Object.values(AESTHETIC_CLUSTER_SEO)
              .map((c) => `<a href="${c.canonical}">${escapeHtmlText(c.heading)}</a>`)
              .join('\n            ')}
          </nav>
        </article>`;
      } else if (matchedGuide) {
        canonicalUrl = matchedGuide.canonical;
        pageTitle = matchedGuide.title;
        pageDesc = matchedGuide.description;
        ogType = 'article';
        extraHeadMeta += `\n    <meta name="wallpaper:style" content="${escapeHtmlText(matchedGuide.shortLabel)}" />`;
        extraSemanticHtml = `
        <article>
          <h2>${escapeHtmlText(matchedGuide.heading)}</h2>
          <p>${escapeHtmlText(matchedGuide.summary)}</p>
          ${matchedGuide.sections
            .map((sec) => `<h3>${escapeHtmlText(sec.heading)}</h3>${sec.paragraphs.map((p) => `<p>${escapeHtmlText(p)}</p>`).join('')}`)
            .join('\n          ')}
          <h3>Workspace Styling Checklist</h3>
          <ul>${matchedGuide.designChecklist.map((c) => `<li>${escapeHtmlText(c)}</li>`).join('')}</ul>
          <h3>Frequently Asked Questions</h3>
          ${matchedGuide.faqs.map((faq) => `<h4>${escapeHtmlText(faq.question)}</h4><p>${escapeHtmlText(faq.answer)}</p>`).join('\n          ')}
          <nav aria-label="Guide Ecosystem">
            <a href="${HARDWARE_HUB_SEO[matchedGuide.relatedHubSlug].canonical}">${escapeHtmlText(HARDWARE_HUB_SEO[matchedGuide.relatedHubSlug].heading)}</a>
            <a href="${AESTHETIC_CLUSTER_SEO[matchedGuide.relatedAestheticSlug].canonical}">${escapeHtmlText(AESTHETIC_CLUSTER_SEO[matchedGuide.relatedAestheticSlug].heading)}</a>
            <a href="${AESTHETIC_PACK_SEO[matchedGuide.relatedPackSlug].canonical}">${escapeHtmlText(AESTHETIC_PACK_SEO[matchedGuide.relatedPackSlug].heading)}</a>
            <a href="https://mydesktop.club/creator/bricktop">Bricktop Creator Portfolio</a>
            <a href="https://mydesktop.club/trends/${CURRENT_TREND_RADAR_SLUG}">Trending Desktop Aesthetics</a>
          </nav>
        </article>`;
      } else if (isTrendRadarRoute) {
        const trendPreview = computeTrendRadarData([], trendMonthSlug);
        canonicalUrl = trendPreview.canonical;
        pageTitle = trendPreview.title;
        pageDesc = trendPreview.description;
        extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(trendPreview.heading)}</h2>
          <p>${escapeHtmlText(trendPreview.editorialSummary)}</p>
          <nav aria-label="Trending Aesthetics &amp; Creators">
            <a href="https://mydesktop.club/aesthetics/retro-futurism">Retro-Futurism Entity Hub</a>
            <a href="https://mydesktop.club/aesthetics/minimalist-workspace">Minimalist Workspace Hub</a>
            <a href="https://mydesktop.club/guides/moody-cyberpunk-desk-setup">How to Style a Moody Cyberpunk Desk Setup</a>
            <a href="https://mydesktop.club/creator/bricktop">Bricktop Creator Portfolio</a>
          </nav>
        </section>`;
      } else if (cleanCreatorMatch || creatorPathMatch) {
        const requestedNicheSlug = creatorPathMatch?.[1] ? decodeURIComponent(creatorPathMatch[1]).toLowerCase() : 'ai-art';
        const creatorKeyParam = cleanCreatorMatch?.[1]
          ? decodeURIComponent(cleanCreatorMatch[1])
          : creatorPathMatch?.[2]
          ? decodeURIComponent(creatorPathMatch[2])
          : '';
        if (creatorKeyParam) {
          try {
            const db = getDB();
            const normalizedKeySlug = slugifyCreatorName(creatorKeyParam);
            let userRow: { id: string; name?: string; bio?: string; setup_gear?: string; avatar?: string } | undefined;
            try {
              userRow = db.prepare(`
                SELECT id, name, bio, setup_gear, avatar
                FROM users
                WHERE id = ? OR LOWER(REPLACE(TRIM(name), ' ', '-')) = ?
                LIMIT 1
              `).get(creatorKeyParam, normalizedKeySlug) as
                | { id: string; name?: string; bio?: string; setup_gear?: string; avatar?: string }
                | undefined;
            } catch {}

            const creatorWorks = db.prepare(`
              SELECT id, title, description, url, thumbnail, width, height, orientation, resolution_tier,
                     category_id, category_path_json, tags_json, uploader_id, uploader_name, dominant_colors_json, created_at
              FROM wallpapers
              WHERE LOWER(status) = 'approved'
                AND (is_nsfw IS NULL OR is_nsfw = 0)
                AND (
                  uploader_id = ?
                  ${userRow?.id ? 'OR uploader_id = ?' : ''}
                  OR LOWER(REPLACE(TRIM(uploader_name), ' ', '-')) = ?
                )
              ORDER BY created_at DESC
              LIMIT 24
            `).all(
              ...(userRow?.id
                ? [creatorKeyParam, userRow.id, normalizedKeySlug]
                : [creatorKeyParam, normalizedKeySlug])
            ) as any[];

            const mappedCreatorWorks = creatorWorks.map((cw) => {
              let category_path: string[] = [];
              let tags: string[] = [];
              let dominant_colors: string[] = [];
              try { category_path = JSON.parse(cw.category_path_json || '[]'); } catch {}
              try { tags = JSON.parse(cw.tags_json || '[]'); } catch {}
              try { dominant_colors = JSON.parse(cw.dominant_colors_json || '[]'); } catch {}
              return { ...cw, category_path, tags, dominant_colors };
            });

            const actualNiche = resolveCreatorNiche(mappedCreatorWorks);
            const creatorDisplayName =
              userRow?.name ||
              mappedCreatorWorks[0]?.uploader_name ||
              (normalizedKeySlug === 'bricktop' ? 'Bricktop' : creatorKeyParam);
            const creatorCleanSlug = slugifyCreatorName(creatorDisplayName);
            const creatorBio = (userRow?.bio || '').trim();
            const creatorGear = (userRow?.setup_gear || 'Designs 4K/8K ultrawide & OLED desktop backgrounds with AI Studio and color calibration tools.').trim();
            const creatorHubLinks = computeCreatorHubLinks(mappedCreatorWorks);

            canonicalUrl = `https://mydesktop.club/creator/${encodeURIComponent(creatorCleanSlug)}`;
            pageTitle = `${creatorDisplayName} – 4K/8K Wallpaper Creator Portfolio | mydesktop.club`;
            pageDesc = `${creatorBio ? `${creatorBio} · ` : ''}Setup & Tools: ${creatorGear} Explore ${mappedCreatorWorks.length} ${actualNiche.label.toLowerCase()} wallpapers by ${creatorDisplayName} on mydesktop.club.`;

            // Prevent empty placeholder pages from diluting search index
            if (mappedCreatorWorks.length < 1) {
              robotsContent = 'noindex, follow';
            }

            if (mappedCreatorWorks[0]) {
              const firstMedia = resolveThumbnailAndMasterUrls(mappedCreatorWorks[0].thumbnail, mappedCreatorWorks[0].url);
              ogImage = firstMedia.thumbAbs;
            }

            customJsonLdGraph = [
              {
                '@type': 'BreadcrumbList',
                itemListElement: [
                  { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://mydesktop.club/' },
                  { '@type': 'ListItem', position: 2, name: actualNiche.label, item: actualNiche.hubUrl },
                  { '@type': 'ListItem', position: 3, name: creatorDisplayName, item: canonicalUrl },
                ],
              },
              {
                '@type': 'ProfilePage',
                '@id': `${canonicalUrl}#profile`,
                url: canonicalUrl,
                name: pageTitle,
                description: pageDesc,
                isPartOf: { '@type': 'CollectionPage', url: actualNiche.hubUrl, name: actualNiche.label },
                mainEntity: {
                  '@type': 'Person',
                  name: creatorDisplayName,
                  url: canonicalUrl,
                  description: `${creatorBio || `${actualNiche.label} Creator`} — ${creatorGear}`,
                  knowsAbout: [actualNiche.label, creatorGear, ...creatorHubLinks.map((h) => h.label)],
                },
                hasPart: {
                  '@type': 'ItemList',
                  numberOfItems: mappedCreatorWorks.length,
                  itemListElement: mappedCreatorWorks.slice(0, 12).map((cw, idx) => {
                    const media = resolveThumbnailAndMasterUrls(cw.thumbnail, cw.url);
                    const entities = extractVisualEntities(cw);
                    return {
                      '@type': 'ListItem',
                      position: idx + 1,
                      item: {
                        '@type': 'ImageObject',
                        name: cw.title || 'Ultra HD Wallpaper',
                        url: `https://mydesktop.club/wallpaper/${encodeURIComponent(cw.id)}`,
                        contentUrl: media.thumbAbs,
                        thumbnailUrl: media.thumbAbs,
                        downloadUrl: media.masterAbs,
                        encodingFormat: media.mime,
                        artform: entities.textureStyle,
                        color: entities.dominantColor,
                        acquireLicensePage: `https://mydesktop.club/wallpaper/${encodeURIComponent(cw.id)}`,
                      },
                    };
                  }),
                },
              },
            ];

            extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(creatorDisplayName)} (${escapeHtmlText(actualNiche.label)})</h2>
          <p>${escapeHtmlText(pageDesc)}</p>
          <p><strong>Creator Hardware &amp; Tools:</strong> ${escapeHtmlText(creatorGear)}</p>
          <nav aria-label="Ecosystem Cross-Links">
            ${creatorHubLinks.map((link) => `<a href="${link.url}">${escapeHtmlText(link.label)}</a>`).join('\n            ')}
            <a href="${actualNiche.hubUrl}">${escapeHtmlText(actualNiche.label)} Hub</a>
            <a href="https://mydesktop.club/gallery">All Wallpapers</a>
          </nav>
          ${mappedCreatorWorks.length > 0 ? `<ul>${mappedCreatorWorks.map((cw) => `<li><a href="https://mydesktop.club/wallpaper/${encodeURIComponent(cw.id)}">${escapeHtmlText(cw.title)}</a></li>`).join('')}</ul>` : ''}
        </section>`;
          } catch {
            robotsContent = 'noindex, follow';
          }
        } else {
          const nicheMeta = CREATOR_NICHE_HUBS[requestedNicheSlug] || CREATOR_NICHE_HUBS['ai-art'];
          canonicalUrl = `https://mydesktop.club/creators/${nicheMeta.slug}`;
          pageTitle = `${nicheMeta.label} Creators | mydesktop.club`;
          pageDesc = `Discover top community creators specializing in ${nicheMeta.label} 4K and 8K wallpapers on mydesktop.club.`;
        }
      } else if (matchedLanding) {
        canonicalUrl = matchedLanding.canonical;
        pageTitle = matchedLanding.title;
        pageDesc = matchedLanding.description;
        extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(matchedLanding.heading)}</h2>
          <p>${escapeHtmlText(matchedLanding.summary)}</p>
          <nav>
            <a href="https://mydesktop.club/wallpapers/4k">4K Wallpapers</a>
            <a href="https://mydesktop.club/wallpapers/8k">8K Wallpapers</a>
            <a href="https://mydesktop.club/wallpapers/qhd">QHD Wallpapers</a>
            <a href="https://mydesktop.club/wallpapers/ultrawide">Ultrawide Wallpapers</a>
            <a href="https://mydesktop.club/wallpapers/oled">OLED Wallpapers</a>
            <a href="https://mydesktop.club/hubs/macbook-pro-minimalist">MacBook Pro Hub</a>
            <a href="https://mydesktop.club/hubs/ultrawide-32-9-cinematic">Ultrawide 32:9 Hub</a>
            <a href="https://mydesktop.club/ai-studio">AI Wallpaper Generator</a>
          </nav>
        </section>`;
      } else if (lowerPath === '/ai-studio' || lowerPath === '/ai-wallpaper-generator') {
        canonicalUrl = 'https://mydesktop.club/ai-studio';
        pageTitle = 'AI Wallpaper Studio – Text to 4K Wallpaper Generator | mydesktop.club';
        pageDesc = 'Create custom AI-generated desktop and OLED wallpapers from text prompts with consistent characters, upscaling, and lossless sharing on mydesktop.club.';
        customJsonLdGraph = [
          {
            '@type': 'WebApplication',
            '@id': 'https://mydesktop.club/ai-studio#app',
            name: 'mydesktop.club AI Wallpaper Studio',
            url: 'https://mydesktop.club/ai-studio',
            applicationCategory: 'DesignApplication',
            operatingSystem: 'All',
            description: pageDesc,
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
          },
        ];
        extraSemanticHtml = `
        <section>
          <h2>Text-to-Wallpaper Generator &amp; AI Desktop Backgrounds</h2>
          <p>Generate high-resolution cinematic, minimalist, cyberpunk, anime, and OLED dark desktop wallpapers from natural text prompts and publish prompts for the community.</p>
        </section>`;
      } else if (lowerPath.startsWith('/tools/')) {
        const toolSlug = lowerPath.replace(/^\/tools\//, '').split('/')[0];
        const toolMeta = INTERACTIVE_TOOL_SEO[toolSlug];
        if (toolMeta) {
          canonicalUrl = toolMeta.canonical;
          pageTitle = toolMeta.title;
          pageDesc = toolMeta.description;
          customJsonLdGraph = [
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://mydesktop.club/' },
                { '@type': 'ListItem', position: 2, name: toolMeta.heading, item: toolMeta.canonical },
              ],
            },
            {
              '@type': ['WebApplication', 'SoftwareApplication'],
              '@id': `${toolMeta.canonical}#app`,
              name: toolMeta.heading,
              url: toolMeta.canonical,
              applicationCategory: toolMeta.applicationCategory,
              operatingSystem: 'All',
              description: toolMeta.description,
              isAccessibleForFree: true,
              featureList: toolMeta.featureList,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
              publisher: {
                '@type': 'Organization',
                '@id': 'https://mydesktop.club/#organization',
                name: 'mydesktop.club',
              },
            },
            {
              '@type': 'FAQPage',
              mainEntity: toolMeta.faqs.map((faq) => ({
                '@type': 'Question',
                name: faq.question,
                acceptedAnswer: { '@type': 'Answer', text: faq.answer },
              })),
            },
          ];
          extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(toolMeta.heading)}</h2>
          <p>${escapeHtmlText(toolMeta.summary)}</p>
          <ul>${toolMeta.featureList.map((f) => `<li>${escapeHtmlText(f)}</li>`).join('')}</ul>
          <nav>
            <a href="https://mydesktop.club/tools/ai-prompt-wallpaper-converter">Free AI Prompt to Wallpaper Converter</a>
            <a href="https://mydesktop.club/tools/dual-monitor-wallpaper-cropper">Dual-Monitor Wallpaper Cropping Tool</a>
            <a href="https://mydesktop.club/wallpapers/4k">4K Wallpapers</a>
            <a href="https://mydesktop.club/wallpapers/8k">8K Wallpapers</a>
          </nav>
        </section>`;
        }
      } else if (lowerPath.startsWith('/tag/') || lowerPath.startsWith('/tags/') || tagParam) {
        const rawTag = tagParam || decodeURIComponent(pathname.replace(/^\/tags?\//i, '').split('/')[0]).replace(/-/g, ' ');
        const resolved = resolveCanonicalTagTarget(rawTag);
        canonicalUrl = resolved.canonicalUrl;
        pageTitle = `${resolved.masterCategoryName} – mydesktop.club`;
        pageDesc = `Browse curated ${resolved.masterCategoryName} in 4K, 8K, and ultrawide resolutions on mydesktop.club.`;
        // Crawl-budget containment: empty tags get strict noindex, nofollow; populated tags fold via noindex, follow
        let hasTagMatches = false;
        try {
          const cleanTagNeedle = rawTag.trim().toLowerCase();
          if (cleanTagNeedle) {
            const db = getDB();
            const matchRow = db.prepare(`
              SELECT COUNT(*) as cnt FROM wallpapers
              WHERE LOWER(status) = 'approved'
                AND (LOWER(tags_json) LIKE ? OR LOWER(title) LIKE ?)
            `).get(`%${cleanTagNeedle}%`, `%${cleanTagNeedle}%`) as { cnt: number } | undefined;
            hasTagMatches = (matchRow?.cnt || 0) > 0;
          }
        } catch {}
        robotsContent = hasTagMatches ? 'noindex, follow' : 'noindex, nofollow';
      } else if (lowerPath.startsWith('/category/') || categoryId) {
        const rawCat = categoryId || decodeURIComponent(pathname.replace(/^\/category\//i, '').split('/')[0]);
        const resolved = resolveCanonicalTagTarget(rawCat);
        matchedCategoryResolution = resolved;
        canonicalUrl = resolved.canonicalUrl;
        pageTitle = `${resolved.masterCategoryName} Wallpapers 4K & 8K – mydesktop.club`;
        pageDesc = `Explore curated ${resolved.masterCategoryName} wallpapers in 4K, 8K, and Ultrawide resolutions on mydesktop.club with creator attribution and zero compression.`;
        if (hasSearchOrFilterPermutation || lowerPath.startsWith('/category/')) {
          robotsContent = 'noindex, follow';
        }
      } else if (lowerPath === '/gallery' || lowerPath.startsWith('/gallery/')) {
        canonicalUrl = 'https://mydesktop.club/gallery';
        pageTitle = 'Wallpaper Gallery – 4K & 8K Free Wallpapers | mydesktop.club';
        pageDesc = 'Explore the full community gallery of ultra-high definition 4K and 8K desktop wallpapers, dual-monitor backgrounds, and mobile wallpapers.';
        if (hasSearchOrFilterPermutation) {
          robotsContent = 'noindex, nofollow';
        }
      } else if (lowerPath === '/clubhouse' || lowerPath.startsWith('/clubhouse/')) {
        canonicalUrl = 'https://mydesktop.club/clubhouse';
        pageTitle = 'Clubhouse Forum – Community Discussions | mydesktop.club';
        pageDesc = 'Connect with digital artists, photographers, and desktop customizers in the mydesktop.club community forum.';
      } else if (lowerPath === '/wallscan') {
        canonicalUrl = 'https://mydesktop.club/wallscan';
        pageTitle = 'WallScan – AI Wallpaper Search & Visual Discovery | mydesktop.club';
        pageDesc = 'Discover wallpapers with visual similarity search and advanced keyword indexing on mydesktop.club.';
      } else if (
        lowerPath === '/goshawk' ||
        lowerPath.startsWith('/goshawk/') ||
        lowerPath === '/apexos' ||
        lowerPath.startsWith('/apexos/')
      ) {
        canonicalUrl = 'https://goshawk-os.com/';
        pageTitle = 'Goshawk OS — Precision Desktop Linux for Speed & Clarity';
        pageDesc = 'Official Goshawk OS (goshawk-os.com): fast, zero-terminal Arch & CachyOS Linux desktop with KDE Plasma 6, direct Cloudflare R2 ISO & BitTorrent downloads, complete installation and feature guides, FAQs, and community support forum.';
        ogImage = 'https://goshawk-os.com/images/goshawk-hero.jpg';
        ogImageAlt = 'Goshawk OS dark obsidian KDE Plasma 6 desktop interface displayed on an ultrawide monitor';
        ogWidth = '1376';
        ogHeight = '768';
        customJsonLdGraph = [
          {
            '@type': 'SoftwareApplication',
            '@id': 'https://goshawk-os.com/#os',
            name: 'Goshawk OS',
            alternateName: 'Goshawk OS Linux Desktop',
            softwareVersion: '1.0-beta',
            applicationCategory: 'OperatingSystem',
            operatingSystem: 'Linux (Arch-based x86-64-v3, KDE Plasma 6)',
            url: 'https://goshawk-os.com/',
            downloadUrl: 'https://goshawk-os.com/download',
            fileSize: '5.33 GB',
            description:
              'Goshawk OS (goshawk-os.com) is a high-performance Arch-based desktop Linux distribution tailored for Windows switchers, gamers, and creators — delivering zero-terminal app management, a low-latency BORE gaming kernel with scx_lavd scheduler, automatic NVIDIA & AMD drivers, and four curated KDE Plasma 6 themes.',
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'USD',
            },
            publisher: {
              '@type': 'Organization',
              name: 'Goshawk OS',
              url: 'https://goshawk-os.com/',
            },
          },
        ];
        extraSemanticHtml = `
        <section id="goshawk-overview">
          <h2>Goshawk OS (goshawk-os.com) — Fast. Familiar. Zero Terminal.</h2>
          <p>Goshawk OS pairs an x86-64-v3 compiled Arch Linux core and low-latency BORE gaming kernel with a curated KDE Plasma 6 desktop built for Windows switchers, gamers, and creators.</p>
          <p>Download ISO and BitTorrent releases from Cloudflare R2, read complete installation &amp; feature guides, browse FAQs, or join the Goshawk OS Support Forum at <a href="https://goshawk-os.com/forum">goshawk-os.com/forum</a>.</p>
        </section>`;
      } else if (lowerPath === '/features') {
        canonicalUrl = 'https://mydesktop.club/features';
        pageTitle = 'Site Architecture & Features | mydesktop.club';
        pageDesc = 'Discover the complete engineering features, moderation pipeline, and technical specs powering mydesktop.club.';
      } else if (lowerPath === '/guidelines' || lowerPath === '/rules') {
        canonicalUrl = 'https://mydesktop.club/rules';
        pageTitle = 'Community Guidelines, Rules & Wallpaper Licensing | mydesktop.club';
        pageDesc = 'Review community standards, creator copyright attribution, personal-use licensing terms, and upload rules on mydesktop.club.';
        extraSemanticHtml = `
        <section id="licensing">
          <h2>Personal Use, Creator Licensing &amp; Visual Search Indexing</h2>
          <p>All community wallpapers and AI creations shared on mydesktop.club are free for personal desktop, laptop, and mobile display customization. Creators retain full credit and rights to their original works; bulk commercial redistribution or re-licensing without explicit creator consent is prohibited.</p>
          <p>All full-resolution images are stored cleanly without corner watermarks or promotional overlays so computer-vision tools, reverse visual lookups, and setup discovery engines accurately trace clean artwork directly to the creator's canonical mydesktop.club page with verified ImageObject Licensable metadata.</p>
        </section>`;
      } else if (hasSearchOrFilterPermutation) {
        robotsContent = 'noindex, nofollow';
      }

      // Replace canonical tag, robots directive, & URL tags
      html = html.replace(
        /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
        `<link rel="canonical" href="${canonicalUrl}" />`
      );
      html = html.replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="robots" content="${robotsContent}" />`
      );
      html = html.replace(
        /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:type" content="${ogType}" />`
      );
      html = html.replace(
        /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:url" content="${canonicalUrl}" />`
      );
      html = html.replace(
        /<meta\s+name="twitter:url"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="twitter:url" content="${canonicalUrl}" />`
      );

      // Replace title & description using clean escaped attributes
      const cleanTitle = escapeHtmlText(pageTitle);
      const cleanDesc = escapeHtmlText(pageDesc);
      const cleanAlt = escapeHtmlText(ogImageAlt);

      if (pageTitle) {
        html = html.replace(/<title>[^<]*<\/title>/i, `<title>${cleanTitle}</title>`);
        html = html.replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${cleanTitle}" />`);
        html = html.replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${cleanTitle}" />`);
      }
      if (pageDesc) {
        html = html.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${cleanDesc}" />`);
        html = html.replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${cleanDesc}" />`);
        html = html.replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${cleanDesc}" />`);
      }
      if (ogImage) {
        const lowerImg = ogImage.toLowerCase();
        const imgMime = lowerImg.endsWith('.png')
          ? 'image/png'
          : lowerImg.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';

        html = html.replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${ogImage}" />`);
        html = html.replace(/<meta\s+property="og:image:secure_url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:secure_url" content="${ogImage}" />`);
        html = html.replace(/<meta\s+property="og:image:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:type" content="${imgMime}" />`);
        html = html.replace(/<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:alt" content="${cleanAlt}" />`);
        html = html.replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${ogImage}" />`);

        if (/property="og:image:width"/i.test(html)) {
          html = html.replace(/<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:width" content="${ogWidth}" />`);
        } else {
          html = html.replace(
            /(<meta\s+property="og:image:secure_url"[^>]*>)/i,
            `$1\n    <meta property="og:image:width" content="${ogWidth}" />\n    <meta property="og:image:height" content="${ogHeight}" />`
          );
        }
        if (/property="og:image:height"/i.test(html)) {
          html = html.replace(/<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:image:height" content="${ogHeight}" />`);
        }
      }

      const fbAppId = (process.env.FACEBOOK_APP_ID || process.env.VITE_FACEBOOK_APP_ID || '').trim();
      if (fbAppId && /^\d+$/.test(fbAppId)) {
        if (/property="fb:app_id"/i.test(html)) {
          html = html.replace(/<meta\s+property="fb:app_id"\s+content="[^"]*"\s*\/?>/i, `<meta property="fb:app_id" content="${fbAppId}" />`);
        } else {
          html = html.replace(
            /(<meta\s+property="og:type"[^>]*>)/i,
            `<meta property="fb:app_id" content="${fbAppId}" />\n    $1`
          );
        }
      }

      // SSR Bootstrap Hydration + LCP Hero Image Preload + Instant First-Paint Visual Shell
      let bootSiteConfig: Record<string, any> | undefined;
      const bootWallpapers: any[] = [];
      let heroAlt = cleanTitle;

      try {
        const db = getDB();
        try {
          const cfgRow = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
          if (cfgRow?.value_json) {
            const parsed = JSON.parse(cfgRow.value_json);
            bootSiteConfig = {
              siteVersion: parsed.siteVersion,
              maintenance_settings: parsed.maintenance_settings,
              form_settings: parsed.form_settings,
            };
          }
        } catch {}

        const mapDbRow = (r: any) => {
          let category_path: string[] = [];
          let tags: string[] = [];
          let dominant_colors: string[] = [];
          try { category_path = JSON.parse(r.category_path_json || '[]'); } catch {}
          try { tags = JSON.parse(r.tags_json || '[]'); } catch {}
          try { dominant_colors = JSON.parse(r.dominant_colors_json || '[]'); } catch {}
          return {
            id: r.id,
            title: r.title,
            description: r.description || '',
            url: r.url,
            thumbnail: r.thumbnail,
            width: r.width,
            height: r.height,
            file_size_bytes: r.file_size_bytes,
            file_size_formatted: r.file_size_formatted,
            orientation: r.orientation,
            resolution_tier: r.resolution_tier,
            category_id: r.category_id,
            category_path,
            tags,
            dominant_colors,
            uploader_id: r.uploader_id,
            uploader_name: r.uploader_name || 'Bricktop',
            status: r.status,
            is_nsfw: Boolean(r.is_nsfw),
            views: r.views || 0,
            downloads: r.downloads || 0,
            favorites_count: r.favorites_count || 0,
            rating_avg: r.rating_avg || 0,
            rating_count: r.rating_count || 0,
            watermark_status: r.watermark_status,
            watermark_note: r.watermark_note,
            possible_duplicate: Boolean(r.possible_duplicate),
            random_key: r.random_key || 0,
            created_at: r.created_at,
          };
        };

        try {
          const recentApproved = db.prepare(`
            SELECT *
            FROM wallpapers
            WHERE LOWER(status) = 'approved'
              AND (is_nsfw IS NULL OR is_nsfw = 0)
            ORDER BY created_at DESC
            LIMIT 160
          `).all() as any[];

          const mapped = recentApproved
            .filter((r) => r && r.url && !String(r.url).startsWith('data:') && (!r.thumbnail || !String(r.thumbnail).startsWith('data:')))
            .map(mapDbRow);

          // Prioritize matching landing filter, category, hardware hub, aesthetic cluster, bundle pack, or default view
          const matchingRows = mapped.filter((w) => {
            const hay = `${w.title || ''} ${w.description || ''} ${w.category_id || ''} ${(w.tags || []).join(' ')}`.toLowerCase();
            if (matchedCategoryResolution && matchedCategoryResolution.masterCategoryId !== 'all') {
              const targetMaster = matchedCategoryResolution.masterCategoryId;
              const wpMaster = resolveCanonicalTagTarget(w.category_id || (w.category_path?.[0] || '')).masterCategoryId;
              return wpMaster === targetMaster || (w.category_id || '').toLowerCase() === targetMaster;
            }
            if (matchedHub) {
              if (matchedHub.targetResolution !== 'All' && w.resolution_tier !== matchedHub.targetResolution) return false;
              if (matchedHub.targetOrientation !== 'All' && w.orientation !== matchedHub.targetOrientation) return false;
              if (matchedHub.targetOledMode === 'oled_master') {
                if (!(w.tags || []).some((t: string) => ['oled', 'dark', 'black', 'amoled'].includes(t.toLowerCase()))) return false;
              }
              if (matchedHub.searchHint && !hay.includes(matchedHub.searchHint.toLowerCase())) {
                return false;
              }
              return true;
            }
            if (matchedAesthetic) {
              return matchedAesthetic.keywords.some((kw) => hay.includes(kw.toLowerCase()));
            }
            if (matchedGuide) {
              return matchedGuide.filterKeywords.some((kw) => hay.includes(kw.toLowerCase()));
            }
            if (isTrendRadarRoute) {
              return true;
            }
            if (matchedPack) {
              if (matchedPack.targetOledMode === 'oled_master') {
                return (w.tags || []).some((t: string) => ['oled', 'dark', 'black', 'amoled'].includes(t.toLowerCase())) ||
                  matchedPack.filterKeywords.some((kw) => hay.includes(kw.toLowerCase()));
              }
              return matchedPack.filterKeywords.some((kw) => hay.includes(kw.toLowerCase()));
            }
            if (wallpapersSubSlug === '4k') return w.resolution_tier === '4K';
            if (wallpapersSubSlug === '8k') return w.resolution_tier === '8K';
            if (wallpapersSubSlug === 'qhd' || wallpapersSubSlug === '2k') return w.resolution_tier === 'QHD';
            if (wallpapersSubSlug === 'ultrawide') return w.orientation === 'Ultrawide';
            if (wallpapersSubSlug === 'mobile') return w.orientation === 'Portrait';
            if (wallpapersSubSlug === 'oled') return (w.tags || []).some((t: string) => t.toLowerCase() === 'oled');
            if (lowerPath === '/gallery') return true;
            return isWallpaperAiCreated(w);
          });

          const liveTrendSnapshot = isTrendRadarRoute ? computeTrendRadarData(mapped, trendMonthSlug) : null;
          if (liveTrendSnapshot) {
            pageTitle = liveTrendSnapshot.title;
            pageDesc = liveTrendSnapshot.description;
            const liveCreators = Array.from(new Set(mapped.slice(0, 20).map((w) => w.uploader_name || 'Bricktop'))).slice(0, 5);
            extraSemanticHtml = `
        <section>
          <h2>${escapeHtmlText(liveTrendSnapshot.heading)}</h2>
          <p>${escapeHtmlText(liveTrendSnapshot.editorialSummary)}</p>
          <h3>Fast-Rising Setup Tags</h3>
          <ul>${liveTrendSnapshot.risingTags.map((t) => `<li>#${escapeHtmlText(t.tag)} (${escapeHtmlText(t.growthLabel)})</li>`).join('')}</ul>
          <h3>Trending Creators (${escapeHtmlText(liveTrendSnapshot.monthLabel)})</h3>
          <nav aria-label="Trending Creators">${liveCreators.map((name) => `<a href="https://mydesktop.club/creator/${encodeURIComponent(slugifyCreatorName(name))}">${escapeHtmlText(name)}</a>`).join(' ')}</nav>
        </section>`;
          } else if ((matchedHub || matchedAesthetic || matchedPack) && mapped.length > 0) {
            const hubCreators = Array.from(new Set((matchingRows.length > 0 ? matchingRows : mapped).map((w) => w.uploader_name || 'Bricktop'))).slice(0, 5);
            extraSemanticHtml += `\n        <nav aria-label="Featured Hub Creators">${hubCreators.map((name) => `<a href="https://mydesktop.club/creator/${encodeURIComponent(slugifyCreatorName(name))}">${escapeHtmlText(name)} Creator Portfolio</a>`).join(' ')}</nav>`;
          }

          const seen = new Set<string>();
          const sourceOrdered = liveTrendSnapshot ? liveTrendSnapshot.topWallpapers : [...matchingRows, ...mapped];
          for (const w of sourceOrdered) {
            if (!seen.has(w.id)) {
              seen.add(w.id);
              bootWallpapers.push(w);
            }
            if (bootWallpapers.length >= 16) break;
          }

          if (wallpaperId && ogImage && ogImage !== 'https://mydesktop.club/og-cover.jpg') {
            lcpPreloadUrl = ogImage.replace(/^https:\/\/mydesktop\.club\//i, '/');
          } else if (matchingRows.length > 0 || bootWallpapers.length > 0) {
            const hero = matchingRows[0] || bootWallpapers[0];
            const candidate = hero.thumbnail || hero.url || '';
            if (candidate && !candidate.startsWith('data:') && !candidate.startsWith('blob:')) {
              lcpPreloadUrl = candidate;
              if (hero.title) {
                heroAlt = `${hero.title} – ${hero.resolution_tier || '4K'} ${hero.orientation || 'Desktop'} Wallpaper`;
              }
            }
          }

          // Build ItemPage + nested ImageObject ItemList graph for gallery, landing vaults, & hardware hubs
          if (!customJsonLdGraph && bootWallpapers.length > 0 && !isUtilityNoindexRoute) {
            const heroEntities = extractVisualEntities(bootWallpapers[0]);
            if (!matchedHub) {
              extraHeadMeta += `\n    <meta name="wallpaper:dominant-color" content="${escapeHtmlText(heroEntities.dominantColor)}" />` +
                `\n    <meta name="wallpaper:color-palette" content="${escapeHtmlText(heroEntities.paletteNames.join(', '))}" />` +
                `\n    <meta name="wallpaper:style" content="${escapeHtmlText(heroEntities.textureStyle)}" />` +
                `\n    <meta name="wallpaper:finish" content="${escapeHtmlText(heroEntities.finishType)}" />`;
            }

            const ecosystemTerms = matchedAesthetic
              ? matchedAesthetic.relatedEcosystemTerms
              : matchedPack
              ? matchedPack.includedEcosystem
              : [];

            const itemPageNode: Record<string, any> = {
              '@type': ['CollectionPage', 'ItemPage'],
              '@id': `${canonicalUrl}#itempage`,
              url: canonicalUrl,
              name: pageTitle,
              description: pageDesc,
              isPartOf: { '@id': 'https://mydesktop.club/#website' },
              ...(ecosystemTerms.length > 0
                ? { about: ecosystemTerms.map((term) => ({ '@type': 'DefinedTerm', name: term })) }
                : {}),
              mainEntity: {
                '@type': 'ItemList',
                numberOfItems: Math.min(8, bootWallpapers.length),
                itemListElement: bootWallpapers.slice(0, 8).map((bw, idx) => {
                  const media = resolveThumbnailAndMasterUrls(bw.thumbnail, bw.url);
                  const bwEntities = extractVisualEntities(bw);
                  const wpUrl = `https://mydesktop.club/wallpaper/${encodeURIComponent(bw.id)}`;
                  const bwCreator = bw.uploader_name || 'Bricktop';
                  const bwYear = (() => {
                    try {
                      return bw.created_at ? new Date(bw.created_at).getUTCFullYear() : new Date().getUTCFullYear();
                    } catch {
                      return new Date().getUTCFullYear();
                    }
                  })();
                  return {
                    '@type': 'ListItem',
                    position: idx + 1,
                    item: {
                      '@type': ['ImageObject', 'CreativeWork'],
                      '@id': `${wpUrl}#image`,
                      name: bw.title || 'Ultra HD Wallpaper',
                      url: wpUrl,
                      contentUrl: media.thumbAbs,
                      thumbnailUrl: media.thumbAbs,
                      downloadUrl: media.masterAbs,
                      associatedMedia: {
                        '@type': 'DataDownload',
                        contentUrl: media.masterAbs,
                        encodingFormat: media.mime,
                      },
                      encodingFormat: media.mime,
                      artform: bwEntities.textureStyle,
                      artMedium: bwEntities.artMedium,
                      color: `${bwEntities.dominantColor}, ${bwEntities.paletteNames.slice(0, 3).join(', ')}`,
                      additionalProperty: [
                        { '@type': 'PropertyValue', name: 'dominantColor', value: bwEntities.dominantColor },
                        { '@type': 'PropertyValue', name: 'palette', value: bwEntities.paletteNames.join(', ') },
                        { '@type': 'PropertyValue', name: 'style', value: bwEntities.textureStyle },
                        { '@type': 'PropertyValue', name: 'finish', value: bwEntities.finishType },
                      ],
                      isAccessibleForFree: true,
                      license: 'https://mydesktop.club/rules#licensing',
                      acquireLicensePage: wpUrl,
                      usageInfo: 'https://mydesktop.club/rules#licensing',
                      creditText: `${bwCreator} — mydesktop.club`,
                      copyrightNotice: `© ${bwYear} ${bwCreator}. Shared for personal desktop & mobile wallpaper use via mydesktop.club.`,
                      copyrightHolder: { '@type': 'Person', name: bwCreator },
                      creator: { '@type': 'Person', name: bwCreator },
                    },
                  };
                }),
              },
            };

            const pageLabel = matchedGuide?.shortLabel || (isTrendRadarRoute ? formatTrendMonthLabel(trendMonthSlug).heading : undefined) || matchedHub?.heading || matchedAesthetic?.heading || matchedPack?.heading || matchedLanding?.heading || 'Gallery';
            if (canonicalUrl === 'https://mydesktop.club/') {
              customJsonLdGraph = [itemPageNode];
            } else {
              customJsonLdGraph = [
                {
                  '@type': 'BreadcrumbList',
                  itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://mydesktop.club/' },
                    { '@type': 'ListItem', position: 2, name: pageLabel, item: canonicalUrl },
                  ],
                },
                itemPageNode,
              ];
              if (matchedGuide) {
                customJsonLdGraph.push({
                  '@type': 'Article',
                  '@id': `${matchedGuide.canonical}#article`,
                  headline: matchedGuide.heading,
                  description: matchedGuide.description,
                  datePublished: matchedGuide.updatedDate,
                  dateModified: matchedGuide.updatedDate,
                  articleBody: matchedGuide.sections.map((s) => `${s.heading}: ${s.paragraphs.join(' ')}`).join(' '),
                  author: { '@type': 'Organization', name: 'mydesktop.club Editorial' },
                  publisher: { '@type': 'Organization', '@id': 'https://mydesktop.club/#organization', name: 'mydesktop.club' },
                });
                if (matchedGuide.faqs.length > 0) {
                  customJsonLdGraph.push({
                    '@type': 'FAQPage',
                    mainEntity: matchedGuide.faqs.map((faq) => ({
                      '@type': 'Question',
                      name: faq.question,
                      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
                    })),
                  });
                }
              } else if (matchedPack && matchedPack.faqs.length > 0) {
                customJsonLdGraph.push({
                  '@type': 'FAQPage',
                  mainEntity: matchedPack.faqs.map((faq) => ({
                    '@type': 'Question',
                    name: faq.question,
                    acceptedAnswer: { '@type': 'Answer', text: faq.answer },
                  })),
                });
              }
            }
          }
        } catch {}

        if (extraHeadMeta) {
          html = html.replace('</head>', `${extraHeadMeta}\n  </head>`);
        }

        if (customJsonLdGraph) {
          const jsonLdString = JSON.stringify({ '@context': 'https://schema.org', '@graph': customJsonLdGraph })
            .replace(/</g, '\\u003c');
          html = html.replace(
            /<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
            `<script type="application/ld+json">${jsonLdString}</script>`
          );
        }

        // Inject LCP image preload immediately after viewport meta at top of <head> for earliest browser fetch
        if (lcpPreloadUrl && (lcpPreloadUrl.startsWith('/') || lcpPreloadUrl.startsWith('http'))) {
          const escLcp = escapeHtmlText(lcpPreloadUrl);
          const isLocalThumbPreload = lcpPreloadUrl.startsWith('/uploads/thumbnails/');
          const sep = lcpPreloadUrl.includes('?') ? '&' : '?';
          const preloadLink = isLocalThumbPreload
            ? `<link rel="preload" as="image" href="${escLcp}${sep}w=480" imagesrcset="${escLcp}${sep}w=320 320w, ${escLcp}${sep}w=480 480w" imagesizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 320px" fetchpriority="high" />`
            : `<link rel="preload" as="image" href="${escLcp}" fetchpriority="high" />`;
          if (/<meta\s+name="viewport"[^>]*>/i.test(html)) {
            html = html.replace(/(<meta\s+name="viewport"[^>]*>)/i, `$1\n    ${preloadLink}`);
          } else {
            html = html.replace('</head>', `    ${preloadLink}\n  </head>`);
          }
        }

        const bootPayload = {
          isInstalled: isInstalled(),
          ...(bootSiteConfig ? { siteConfig: bootSiteConfig } : {}),
          ...(bootSelectedWallpaper ? { selectedWallpaper: bootSelectedWallpaper } : {}),
          ...(bootWallpapers.length > 0 ? { wallpapers: bootSelectedWallpaper ? [bootSelectedWallpaper, ...bootWallpapers.filter((w) => w.id !== bootSelectedWallpaper!.id)] : bootWallpapers } : {}),
        };
        html = html.replace(
          '</head>',
          `    <script>window.__MYWP_BOOT__=${JSON.stringify(bootPayload).replace(/</g, '\\u003c')};</script>\n  </head>`
        );
      } catch {}

      // Render Instant First-Paint SSR Visual Shell on public gallery landing, category & hardware hub routes
      const isSiteWideMaintenance = Boolean(bootSiteConfig?.maintenance_settings?.siteWide?.enabled);
      const isGalleryLandingRoute =
        !isSiteWideMaintenance &&
        !isUtilityNoindexRoute &&
        !wallpaperId &&
        !cleanCreatorMatch &&
        !creatorPathMatch &&
        lowerPath !== '/lite' &&
        !lowerPath.startsWith('/lite/') &&
        !lowerPath.startsWith('/tools/') &&
        !lowerPath.startsWith('/goshawk') &&
        !lowerPath.startsWith('/apexos') &&
        !lowerPath.startsWith('/clubhouse') &&
        !lowerPath.startsWith('/wallscan') &&
        !lowerPath.startsWith('/features') &&
        !lowerPath.startsWith('/rules') &&
        !lowerPath.startsWith('/guidelines') &&
        Boolean(lcpPreloadUrl);

      if (isGalleryLandingRoute) {
        const ssrHeroHeading = matchedCategoryResolution && matchedCategoryResolution.masterCategoryId !== 'all'
          ? escapeHtmlText(`${matchedCategoryResolution.masterCategoryName} Wallpapers (4K & 8K)`)
          : matchedGuide?.heading
          ? escapeHtmlText(matchedGuide.heading)
          : isTrendRadarRoute
          ? escapeHtmlText(computeTrendRadarData([], trendMonthSlug).heading)
          : matchedHub?.heading
          ? escapeHtmlText(matchedHub.heading)
          : matchedAesthetic?.heading
          ? escapeHtmlText(matchedAesthetic.heading)
          : matchedPack?.heading
          ? escapeHtmlText(matchedPack.heading)
          : matchedLanding?.heading
          ? escapeHtmlText(matchedLanding.heading)
          : lowerPath === '/gallery'
          ? 'Complete 4K &amp; 8K Community Wallpaper Archive'
          : 'Free 4K &amp; 8K AI &amp; Community Desktop Wallpapers';
        const ssrHeroSummary = matchedCategoryResolution && matchedCategoryResolution.masterCategoryId !== 'all'
          ? escapeHtmlText(pageDesc)
          : matchedGuide?.summary
          ? escapeHtmlText(matchedGuide.summary)
          : isTrendRadarRoute
          ? escapeHtmlText(pageDesc)
          : matchedHub?.summary
          ? escapeHtmlText(matchedHub.summary)
          : matchedAesthetic?.summary
          ? escapeHtmlText(matchedAesthetic.summary)
          : matchedPack?.summary
          ? escapeHtmlText(matchedPack.summary)
          : matchedLanding?.summary
          ? escapeHtmlText(matchedLanding.summary)
          : lowerPath === '/gallery'
          ? 'Explore every approved 4K, 5K, 8K, ultrawide, and OLED wallpaper shared by mydesktop.club members with instant zero-compression downloads.'
          : 'Exclusively curated 4K, 5K, 8K, and Ultrawide AI-created and community desktop wallpapers with zero compression.';

        const ssrCardsHtml = bootWallpapers.slice(0, 12).map((bw, idx) => {
          const wpHref = `/wallpaper/${encodeURIComponent(bw.id)}`;
          const rawThumb = bw.thumbnail || bw.url || '/og-cover.jpg';
          const escThumb = escapeHtmlText(rawThumb);
          const isLocalThumb = rawThumb.startsWith('/uploads/thumbnails/');
          const sep = rawThumb.includes('?') ? '&' : '?';
          const imgSrc = isLocalThumb ? `${escThumb}${sep}w=480` : escThumb;
          const responsiveAttrs = isLocalThumb
            ? ` srcset="${escThumb}${sep}w=320 320w, ${escThumb}${sep}w=480 480w" sizes="(max-width: 639px) 92vw, (max-width: 1023px) 46vw, 320px"`
            : '';
          const wpTitle = escapeHtmlText(bw.title || '4K Community Wallpaper');
          const wpAlt = escapeHtmlText(`${bw.title || '4K Wallpaper'} – ${bw.resolution_tier || '4K'} ${bw.orientation || 'Desktop'} Wallpaper`);
          const isPrimary = idx === 0;
          return `<article class="ssr-card"${isPrimary ? ' itemprop="primaryImageOfPage"' : ''} itemscope itemtype="https://schema.org/ImageObject">
              <a href="${wpHref}" style="display:block;text-decoration:none;color:inherit;">
                <div class="ssr-imgbox"><img itemprop="thumbnail" src="${imgSrc}"${responsiveAttrs} alt="${wpAlt}" width="640" height="360"${isPrimary ? ' fetchpriority="high" decoding="sync" loading="eager"' : ' loading="lazy" decoding="async"'} /></div>
                <meta itemprop="contentUrl" content="${escThumb}" />
                <meta itemprop="acquireLicensePage" content="https://mydesktop.club${wpHref}" />
                <div class="ssr-meta"><div itemprop="name" style="font-size:13px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${wpTitle}</div><div style="font-size:11px;color:#94a3b8;margin-top:4px">${escapeHtmlText(bw.resolution_tier || '4K')} · ${escapeHtmlText(bw.orientation || 'Desktop')}</div></div>
              </a>
            </article>`;
        }).join('\n            ');

        const ssrShellHtml = `<div id="root">
      <style>
        body{margin:0;background:#05070D;color:#F5F5F7;font-family:Inter,system-ui,-apple-system,sans-serif}
        .ssr-shell{min-height:100vh;background:linear-gradient(180deg,#0A2A5E 0%,#061530 40%,#05070D 100%);color:#F5F5F7;font-family:Inter,system-ui,-apple-system,sans-serif;padding:12px 16px}
        @media(min-width:640px){.ssr-shell{padding:16px 24px}}
        @media(min-width:1024px){.ssr-shell{padding:16px 32px}}
        .ssr-nav{height:52px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(6,12,28,.32);display:flex;align-items:center;justify-content:space-between;padding:0 14px;margin-bottom:16px}
        .ssr-brand{font-size:18px;font-weight:800;letter-spacing:-.02em;color:#F5F5F7;text-decoration:none}
        .ssr-brand span{color:#409CFF}
        .ssr-nav-links{display:flex;gap:12px;font-size:12px}
        .ssr-nav-links a{color:#cbd5e1;text-decoration:none}
        .ssr-hero{border-radius:14px;border:1px solid rgba(255,255,255,.15);background:rgba(8,15,30,.92);padding:14px;margin-bottom:14px}
        @media(min-width:640px){.ssr-hero{padding:24px}}
        .ssr-hero h1{margin:6px 0;font-size:20px;line-height:1.25;font-weight:800;color:#fff}
        @media(min-width:640px){.ssr-hero h1{font-size:24px}}
        .ssr-hero p{margin:0;font-size:13px;line-height:1.5;color:#cbd5e1;max-width:640px}
        .ssr-grid{display:grid;grid-template-columns:1fr;gap:14px}
        @media(min-width:640px){.ssr-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(min-width:1024px){.ssr-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}}
        .ssr-card{border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(7,13,26,.45);overflow:hidden}
        .ssr-imgbox{width:100%;height:208px;background:#070D1B;overflow:hidden}
        @media(min-width:640px){.ssr-imgbox{height:224px}}
        .ssr-imgbox img{width:100%;height:100%;object-fit:cover;display:block}
        .ssr-meta{padding:12px;height:68px}
        .ssr-footer-links{margin-top:20px;padding-top:14px;border-top:1px solid rgba(255,255,255,.12);display:flex;flex-wrap:wrap;gap:10px;font-size:12px}
        .ssr-footer-links a{color:#60a5fa;text-decoration:none}
      </style>
      <div class="ssr-shell">
        <header class="ssr-nav">
          <a href="/" class="ssr-brand">mydesktop<span>.club</span></a>
          <nav class="ssr-nav-links" aria-label="Primary Navigation">
            <a href="/gallery">Gallery</a>
            <a href="/wallpapers/4k">4K</a>
            <a href="/wallpapers/8k">8K</a>
            <a href="/wallpapers/ultrawide">Ultrawide</a>
            <a href="/wallpapers/oled">OLED</a>
            <a href="/ai-studio">AI Studio</a>
            <a href="/clubhouse">Clubhouse</a>
          </nav>
        </header>
        <main itemscope itemtype="https://schema.org/ItemPage">
          <section class="ssr-hero">
            <div style="font-size:12px;font-weight:700;color:#409CFF">mydesktop.club · Zero Compression 4K &amp; 8K Vault</div>
            <h1 itemprop="name">${ssrHeroHeading}</h1>
            <p>${ssrHeroSummary}</p>
          </section>
          <div class="ssr-grid">
            ${ssrCardsHtml}
          </div>${extraSemanticHtml ? `\n          <section style="margin-top:20px;font-size:13px;color:#cbd5e1;">${extraSemanticHtml}</section>` : ''}
          <nav class="ssr-footer-links" aria-label="Collections &amp; Categories">
            <a href="/gallery?category=abstract">Abstract</a>
            <a href="/gallery?category=nature">Nature</a>
            <a href="/gallery?category=oceans">Oceans</a>
            <a href="/gallery?category=architecture">Architecture</a>
            <a href="/gallery?category=digital-art">Digital Art</a>
            <a href="/gallery?category=vehicles">Vehicles</a>
            <a href="/gallery?category=space">Space</a>
            <a href="/hubs/macbook-pro-minimalist">MacBook Pro Hub</a>
            <a href="/hubs/ultrawide-32-9-cinematic">Ultrawide 32:9 Hub</a>
            <a href="/aesthetics/retro-futurism">Retro-Futurism</a>
            <a href="/packs/ultimate-minimalist-workspace">Minimalist Pack</a>
            <a href="/guides/moody-cyberpunk-desk-setup">Cyberpunk Setup Guide</a>
            <a href="/trends/${CURRENT_TREND_RADAR_SLUG}">Trend Radar</a>
          </nav>
        </main>
      </div>
    </div>`;
        html = html.replace(/<div id="root">[\s\S]*?<\/div>/, ssrShellHtml);
        // Make bundled Tailwind CSS non-render-blocking when the styled SSR shell is present (main.tsx awaits load before hydrating)
        html = html.replace(
          /<link\s+rel="stylesheet"\s+crossorigin\s+href="(\/assets\/index-[^"]+\.css)"\s*\/?>/i,
          '<link rel="preload" as="style" crossorigin href="$1" />\n    <link id="mywp-main-css" rel="stylesheet" crossorigin href="$1" media="print" onload="this.media=\'all\';this.dataset.loaded=\'1\';" />\n    <noscript><link rel="stylesheet" crossorigin href="$1" /></noscript>'
        );
      } else {
        const semanticFallback = `<div id="root">
      <div style="min-height:100vh;background:linear-gradient(180deg,#0A2A5E 0%,#061530 40%,#05070D 100%);color:#F5F5F7;font-family:Inter,system-ui,-apple-system,sans-serif;padding:20px 24px;">
        <header style="max-width:1120px;margin:0 auto 20px;display:flex;align-items:center;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,.15);">
          <a href="/" style="font-size:18px;font-weight:800;color:#F5F5F7;text-decoration:none;">mydesktop<span style="color:#409CFF;">.club</span></a>
          <nav style="display:flex;gap:14px;font-size:12px;">
            <a href="/gallery" style="color:#cbd5e1;text-decoration:none;">Gallery</a>
            <a href="/wallpapers/4k" style="color:#cbd5e1;text-decoration:none;">4K Wallpapers</a>
            <a href="/wallpapers/8k" style="color:#cbd5e1;text-decoration:none;">8K Wallpapers</a>
            <a href="/clubhouse" style="color:#cbd5e1;text-decoration:none;">Clubhouse</a>
            <a href="/rules" style="color:#cbd5e1;text-decoration:none;">Rules</a>
          </nav>
        </header>
        <main style="max-width:1120px;margin:0 auto;">
          <h1 style="font-size:24px;font-weight:800;margin:0 0 10px;color:#fff;">${cleanTitle}</h1>
          <p style="font-size:14px;line-height:1.55;color:#cbd5e1;max-width:760px;">${cleanDesc}</p>${extraSemanticHtml}
        </main>
      </div>
    </div>`;
        html = html.replace(/<div id="root">[\s\S]*?<\/div>/, semanticFallback);
      }
    } catch {}

    return { html, statusCode };
  };

  if (!isProd) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production: serve built static files from appRootDir/dist with anti-stale caching rules
    const distDir = path.resolve(appRootDir, 'dist');
    app.use(express.static(distDir, {
      index: false,
      setHeaders: (res, filePath) => {
        const normalized = filePath.replace(/\\/g, '/');
        // Entrypoint HTML, service worker & manifest must NEVER be cached so deploys take effect immediately
        if (
          normalized.endsWith('/index.html') ||
          normalized.endsWith('/sw.js') ||
          normalized.endsWith('/registerSW.js') ||
          normalized.endsWith('/manifest.webmanifest')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else if (normalized.includes('/assets/') && normalized.match(/\.(js|css|woff2?|png|jpe?g|webp|svg|ico)$/i)) {
          // Only Vite content-hashed /assets/* files are safe for 1-year immutable caching
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (normalized.match(/\.(png|jpe?g|webp|svg|ico)$/i)) {
          // Unhashed brand/preview images revalidate quickly so logo/wallpaper updates show promptly
          res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
        }
      },
    }));
    app.get('*', (req, res) => {
      const ua = String(req.headers['user-agent'] || '').toLowerCase();
      const isSearchEngineBot =
        ua.includes('googlebot') ||
        ua.includes('bingbot') ||
        ua.includes('slurp') ||
        ua.includes('duckduckbot') ||
        ua.includes('baiduspider') ||
        ua.includes('yandex') ||
        ua.includes('applebot');
      const isSocialOrSearchBot =
        isSearchEngineBot ||
        ua.includes('facebookexternalhit') ||
        ua.includes('facebot') ||
        ua.includes('meta-externalfetcher') ||
        ua.includes('pinterest') ||
        ua.includes('twitterbot') ||
        ua.includes('redditbot') ||
        ua.includes('whatsapp') ||
        ua.includes('slackbot') ||
        ua.includes('discordbot') ||
        ua.includes('linkedinbot') ||
        ua.includes('telegrambot');

      // Return proper HTTP 503 + Retry-After to search crawlers whenever site-wide maintenance is enabled
      if (isSearchEngineBot) {
        try {
          const db = getDB();
          const row = db.prepare("SELECT value_json FROM site_config WHERE key = 'global'").get() as { value_json: string } | undefined;
          if (row?.value_json) {
            const cfg = JSON.parse(row.value_json);
            const siteWide = cfg?.maintenance_settings?.siteWide || cfg?.maintenanceSettings?.siteWide;
            if (siteWide?.enabled) {
              res.status(503);
              res.setHeader('Retry-After', '3600');
              res.setHeader('Cache-Control', 'no-store, must-revalidate');
              const maintFile = path.resolve(appRootDir, 'public', 'maintenance.html');
              if (fs.existsSync(maintFile)) {
                return res.sendFile(maintFile);
              }
              return res.send('Site is undergoing temporary scheduled maintenance. Please retry shortly.');
            }
          }
        } catch {}
      }

      const isWallpaperSharePage =
        req.path.startsWith('/wallpaper/') ||
        req.path.startsWith('/wallpapers/') ||
        req.path.startsWith('/hubs/') ||
        req.path.startsWith('/aesthetics/') ||
        req.path.startsWith('/packs/') ||
        req.path.startsWith('/guides/') ||
        req.path.startsWith('/trends') ||
        req.path.startsWith('/creator/') ||
        req.path.startsWith('/creators/') ||
        req.path.startsWith('/ai-studio') ||
        typeof req.query.wallpaper === 'string';

      if (isSocialOrSearchBot) {
        // Social & search scrapers (Meta/Facebook, Pinterest, X, Reddit) require cache-friendly public headers
        res.removeHeader('Vary');
        res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
        if (
          !req.path.startsWith('/api/') &&
          !req.path.startsWith('/assets/') &&
          !req.path.startsWith('/uploads/')
        ) {
          try {
            recordAnalyticsEvent(getDB(), req, {
              eventType: 'page_view',
              path: req.path || '/',
              targetLabel: 'bot_crawl',
              referrer: (req.headers.referer as string) || null,
            });
          } catch {}
        }
      } else if (isWallpaperSharePage) {
        res.removeHeader('Vary');
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      } else {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      }
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '');
      const { html, statusCode } = renderIndexHtmlWithSeo(req.url, reqHost);
      res.status(statusCode).send(html);
    });
  }

  if (typeof PORT === 'number') {
    const serverInstance = app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running at http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
    });
    serverInstance.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[Server] Port ${PORT} in use. Attempting port 3000 fallback...`);
        if (PORT !== 3000) {
          app.listen(3000, '0.0.0.0', () => {
            console.log(`Server running at http://0.0.0.0:3000 (${isProd ? 'production' : 'development'})`);
          });
        }
      } else {
        console.error('[Server Error]:', err);
      }
    });
  }

  // Automatic background startup compression of any oversized thumbnails (> 150 KB)
  setTimeout(async () => {
    try {
      const result = await optimizeOversizedThumbnailsToWebp(getDB(), 150_000);
      const mbSaved = (result.bytesSaved / (1024 * 1024)).toFixed(2);
      if (result.converted > 0 || result.oversizedRemaining > 0) {
        console.log(
          `[Thumbnail Optimizer] Checked ${result.checked} thumbnails: compressed ${result.converted} (${mbSaved} MB saved), ${result.oversizedRemaining} oversized remaining.`
        );
      }
    } catch (err: any) {
      console.warn('[Thumbnail Optimizer] Background pass notice:', err?.message);
    }
  }, 500);

  // Optional background media verification & link normalization (enable via ENABLE_STARTUP_MEDIA_SYNC=true)
  if (process.env.ENABLE_STARTUP_MEDIA_SYNC === 'true') {
    setTimeout(async () => {
      try {
        const { normalizeAllMediaToLocalDisk } = await import('./server/storage.js');
        const result = await normalizeAllMediaToLocalDisk(getDB());
        if (result.newlyDownloaded > 0 || result.updatedLinks > 0) {
          console.log(`[Media Sync] Local storage synchronized: ${result.verifiedCount} verified, ${result.newlyDownloaded} downloaded, ${result.updatedLinks} links updated.`);
        }
      } catch (err: any) {
        console.warn('[Media Sync] Startup check notice:', err?.message);
      }
    }, 4500);
  }
}

startServer();
