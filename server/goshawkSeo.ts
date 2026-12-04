import type express from 'express';
import type Database from 'better-sqlite3';

export const GOSHAWK_SITE_ORIGIN = 'https://goshawk-os.com';

export function isGoshawkSiteRequest(_req?: Pick<express.Request, 'headers'> | null): boolean {
  return true;
}

export const GOSHAWK_ROBOTS_TXT = `# robots.txt for goshawk-os.com
User-agent: *
Allow: /
Allow: /download
Allow: /install
Allow: /features
Allow: /faqs
Allow: /forum
Allow: /sitemap.xml
Allow: /robots.txt
Allow: /llms.txt
Allow: /.well-known/ard.json

Disallow: /api/
Disallow: /account
Disallow: /admin
Disallow: /staff

Sitemap: https://goshawk-os.com/sitemap.xml
`;

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(raw?: string | null): string {
  if (raw) {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

interface GoshawkSitemapEntry {
  loc: string;
  lastmod: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export function buildGoshawkSitemapXml(getDb?: () => Database.Database): string {
  const today = new Date().toISOString().slice(0, 10);

  const entries: GoshawkSitemapEntry[] = [
    { loc: `${GOSHAWK_SITE_ORIGIN}/`, lastmod: today, changefreq: 'weekly', priority: '1.0' },
    { loc: `${GOSHAWK_SITE_ORIGIN}/download`, lastmod: today, changefreq: 'weekly', priority: '0.95' },
    { loc: `${GOSHAWK_SITE_ORIGIN}/features`, lastmod: today, changefreq: 'monthly', priority: '0.9' },
    { loc: `${GOSHAWK_SITE_ORIGIN}/install`, lastmod: today, changefreq: 'monthly', priority: '0.9' },
    { loc: `${GOSHAWK_SITE_ORIGIN}/forum`, lastmod: today, changefreq: 'daily', priority: '0.85' },
    { loc: `${GOSHAWK_SITE_ORIGIN}/faqs`, lastmod: today, changefreq: 'monthly', priority: '0.8' },
  ];

  // Append public support forum threads if SQLite database & table are present
  if (getDb) {
    try {
      const db = getDb();
      const tableCheck = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'goshawk_forum_threads'")
        .get() as { name?: string } | undefined;

      if (tableCheck?.name) {
        const threads = db
          .prepare(
            `SELECT id, updated_at, created_at
             FROM goshawk_forum_threads
             ORDER BY updated_at DESC
             LIMIT 500`
          )
          .all() as Array<{ id: string; updated_at: string | null; created_at: string | null }>;

        for (const t of threads) {
          if (!t?.id) continue;
          entries.push({
            loc: `${GOSHAWK_SITE_ORIGIN}/forum/${encodeURIComponent(t.id)}`,
            lastmod: toIsoDate(t.updated_at || t.created_at),
            changefreq: 'weekly',
            priority: '0.65',
          });
        }
      }
    } catch {
      // Fall back cleanly to core Goshawk OS pages if DB is unavailable
    }
  }

  const urlNodes = entries
    .map(
      (entry) =>
        `  <url>\n` +
        `    <loc>${xmlEscape(entry.loc)}</loc>\n` +
        `    <lastmod>${xmlEscape(entry.lastmod)}</lastmod>\n` +
        `    <changefreq>${entry.changefreq}</changefreq>\n` +
        `    <priority>${entry.priority}</priority>\n` +
        `  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;
}

export function buildGoshawkLlmsTxt(getDb?: () => Database.Database): string {
  let markdown = `# Goshawk OS (goshawk-os.com)

> A fast, free, easy-to-use PC operating system built for everyday people—install in about 15 minutes, add or remove programs with one click, and never type a single command.

## Main Pages

- [Goshawk OS Overview](https://goshawk-os.com/): Plain-English overview, simple setup highlights, and an interactive desktop preview you can click through right in your browser.
- [Download Goshawk OS](https://goshawk-os.com/download): Free direct download and torrent download for Goshawk OS, plus standalone Mockingbird VM Studio and Aegis Private Browser packages.
- [Easy Setup Guide](https://goshawk-os.com/install): Step-by-step plain-English guide to trying Goshawk OS from a USB stick and installing it in 15 minutes (with an option to keep Windows).
- [Features & Everyday Guide](https://goshawk-os.com/features): Built-in Goshawk apps (Condor, Mockingbird VM Studio, Merlin Assistant, Vulture, Lyrebird, Aegis), redesigned Goshawk App Launcher, native Plasma 6 Windows Start Menu widget, themes, hybrid Optimus gaming, and Windows Coherence mode.
- [Common Questions (FAQs)](https://goshawk-os.com/faqs): Plain-English answers about everyday use, installing programs, keeping Windows, Office documents, printers, and updates.
- [Friendly Help Forum](https://goshawk-os.com/forum): Community help forum for everyday questions, setup help, and tips.

## Crawling & Discovery

- [XML Sitemap](https://goshawk-os.com/sitemap.xml): Live canonical XML sitemap for goshawk-os.com.
- [Robots Policy](https://goshawk-os.com/robots.txt): Crawler rules for goshawk-os.com.
`;

  if (getDb) {
    try {
      const db = getDb();
      const tableCheck = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'goshawk_forum_threads'")
        .get() as { name?: string } | undefined;

      if (tableCheck?.name) {
        const recentThreads = db
          .prepare(
            `SELECT id, title, category
             FROM goshawk_forum_threads
             ORDER BY is_pinned DESC, updated_at DESC
             LIMIT 10`
          )
          .all() as Array<{ id: string; title: string; category: string }>;

        if (recentThreads.length > 0) {
          const lines = recentThreads.map((row) => {
            const safeTitle = String(row.title || 'Forum Thread')
              .replace(/[\[\]\r\n]/g, ' ')
              .trim();
            return `- [${safeTitle}](https://goshawk-os.com/forum/${encodeURIComponent(row.id)}): ${row.category} discussion.`;
          });
          markdown = `${markdown.trimEnd()}\n\n## Recent Support Forum Threads\n\n${lines.join('\n')}\n`;
        }
      }
    } catch {
      // Serve core markdown if DB is unavailable
    }
  }

  return markdown;
}

export function buildGoshawkArdManifest() {
  return {
    entries: [
      {
        '@context': 'https://agenticresourcediscovery.org/context/v1',
        identifier: 'urn:air:goshawk-os.com:docs:llms-txt',
        displayName: 'Goshawk OS Agent & LLM Index',
        type: 'text/markdown; profile="urn:air:agent-skills"',
        url: 'https://goshawk-os.com/llms.txt',
        representativeQueries: [
          'Download Goshawk OS Linux ISO and verify SHA-256 checksum',
          'Read the Goshawk OS installation guide, features manual, and FAQs',
        ],
      },
      {
        '@context': 'https://agenticresourcediscovery.org/context/v1',
        identifier: 'urn:air:goshawk-os.com:release:info-api',
        displayName: 'Goshawk OS Release Metadata API',
        type: 'application/json',
        url: 'https://goshawk-os.com/api/goshawk/release-info',
        representativeQueries: [
          'Check current Goshawk OS release version, kernel, desktop environment, and download endpoints',
        ],
      },
      {
        '@context': 'https://agenticresourcediscovery.org/context/v1',
        identifier: 'urn:air:goshawk-os.com:sitemap:main',
        displayName: 'Goshawk OS Canonical XML Sitemap',
        type: 'application/xml',
        url: 'https://goshawk-os.com/sitemap.xml',
        representativeQueries: [
          'Discover all canonical Goshawk OS documentation, download, and community forum URLs',
        ],
      },
    ],
  };
}
