import { Wallpaper } from '../types';

export const CANONICAL_SITE_ORIGIN = 'https://mydesktop.club';

const FALLBACK_OG_IMAGE = 'https://mydesktop.club/og-cover.jpg';

/**
 * Returns the canonical public share page URL for a wallpaper.
 * Always resolves to https://mydesktop.club/wallpaper/:id so external social
 * crawlers (Facebook, Pinterest, X, Reddit) can reliably fetch OpenGraph tags
 * even when triggered from localhost or preview environments.
 */
export function getCanonicalWallpaperShareUrl(wallpaperId: string): string {
  return `${CANONICAL_SITE_ORIGIN}/wallpaper/${encodeURIComponent(wallpaperId)}`;
}

/**
 * Resolves a public, crawlable HTTPS image URL for Pinterest media pins and OG previews.
 * Prefers optimized thumbnails (< 5MB) and safely avoids data:/blob: local URIs.
 */
export function getAbsoluteShareMediaUrl(thumbnail?: string, fullUrl?: string): string {
  const candidates = [thumbnail, fullUrl];

  for (const raw of candidates) {
    if (!raw || typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
      continue;
    }

    let resolved = trimmed.replace(/^https?:\/\/(www\.)?mydesktop\.club/i, CANONICAL_SITE_ORIGIN);
    if (resolved.startsWith('http://')) {
      resolved = `https://${resolved.slice('http://'.length)}`;
    } else if (!resolved.startsWith('https://')) {
      resolved = `${CANONICAL_SITE_ORIGIN}${resolved.startsWith('/') ? '' : '/'}${resolved}`;
    }

    try {
      // Safely encode spaces or unescaped path segments without double-encoding
      return new URL(resolved).toString();
    } catch {
      return encodeURI(resolved);
    }
  }

  return FALLBACK_OG_IMAGE;
}

/**
 * Builds clean alphanumeric hashtags from a wallpaper's tags & resolution tier.
 */
export function buildWallpaperHashtags(wallpaper: Wallpaper, maxCount = 8): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  const pushTag = (raw: string) => {
    const clean = raw.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (clean.length >= 2 && clean.length <= 28 && !seen.has(clean)) {
      seen.add(clean);
      tags.push(clean);
    }
  };

  if (Array.isArray(wallpaper.tags)) {
    for (const t of wallpaper.tags) {
      pushTag(String(t));
      if (tags.length >= maxCount - 2) break;
    }
  }

  if (wallpaper.resolution_tier) {
    pushTag(`${wallpaper.resolution_tier}wallpaper`);
  }

  for (const fallback of ['wallpaper', 'desktopwallpaper', '4kwallpaper', 'mydesktopclub']) {
    if (tags.length >= maxCount) break;
    pushTag(fallback);
  }

  return tags.slice(0, maxCount);
}

/**
 * Generates a ready-to-paste Instagram caption with specs, link, and hashtags.
 */
export function buildInstagramShareCaption(wallpaper: Wallpaper): string {
  const shareUrl = getCanonicalWallpaperShareUrl(wallpaper.id);
  const title = wallpaper.title?.trim() || 'Ultra HD Wallpaper';
  const specs =
    wallpaper.width && wallpaper.height
      ? `${wallpaper.width}x${wallpaper.height}${wallpaper.resolution_tier ? ` • ${wallpaper.resolution_tier} UHD` : ''}`
      : wallpaper.resolution_tier
      ? `${wallpaper.resolution_tier} UHD`
      : 'Full HD / 4K';

  const hashtags = buildWallpaperHashtags(wallpaper, 10)
    .map((t) => `#${t}`)
    .join(' ');

  return `${title} (${specs})\n\nFree full-resolution download on mydesktop.club:\n${shareUrl}\n\n${hashtags}`;
}

/**
 * Generates descriptive, search-friendly HTML alt text incorporating title,
 * resolution tier, orientation, primary category, and pixel dimensions.
 */
export function buildWallpaperAltText(wallpaper: Wallpaper): string {
  const title = (wallpaper.title || 'Desktop Wallpaper').trim();
  const tier = wallpaper.resolution_tier ? `${wallpaper.resolution_tier} ` : '';
  const orientation = wallpaper.orientation ? `${wallpaper.orientation} ` : '';
  const category =
    Array.isArray(wallpaper.category_path) && wallpaper.category_path.length > 0
      ? `${wallpaper.category_path[wallpaper.category_path.length - 1]} `
      : '';
  const dims =
    wallpaper.width && wallpaper.height
      ? ` (${Math.round(wallpaper.width)}×${Math.round(wallpaper.height)})`
      : '';
  return `${title} – ${tier}${orientation}${category}Wallpaper${dims}`.replace(/\s{2,}/g, ' ').trim();
}

export interface SocialShareLinks {
  shareUrl: string;
  mediaUrl: string;
  shareTitle: string;
  shareText: string;
  instagramCaption: string;
  pinterest: string;
  facebook: string;
  facebookPopup: string;
  facebookDialog: string | null;
  facebookHasAppId: boolean;
  facebookHome: string;
  instagram: string;
  x: string;
  reddit: string;
}

function getConfiguredFacebookAppId(): string {
  try {
    if (typeof document !== 'undefined') {
      const metaContent = document
        .querySelector('meta[property="fb:app_id"]')
        ?.getAttribute('content')
        ?.trim();
      if (metaContent && /^\d+$/.test(metaContent)) {
        return metaContent;
      }
    }
    const envAppId = String((import.meta as any)?.env?.VITE_FACEBOOK_APP_ID || '').trim();
    if (envAppId && /^\d+$/.test(envAppId)) {
      return envAppId;
    }
  } catch {}
  return '';
}

/**
 * Builds verified direct web-intent / sharer URLs for Pinterest, Facebook,
 * Instagram, X (Twitter), and Reddit.
 */
export function buildSocialShareLinks(wallpaper: Wallpaper): SocialShareLinks {
  const shareUrl = getCanonicalWallpaperShareUrl(wallpaper.id);
  const mediaUrl = getAbsoluteShareMediaUrl(wallpaper.thumbnail, wallpaper.url);
  const shareTitle = wallpaper.title?.trim() || 'Ultra HD Wallpaper';
  const tierLabel = wallpaper.resolution_tier ? `${wallpaper.resolution_tier} ` : '4K ';
  const shareText = `${shareTitle} — Free ${tierLabel}Wallpaper on mydesktop.club`;

  const xHashtags = buildWallpaperHashtags(wallpaper, 3).join(',');
  const xText = `${shareTitle} (${wallpaper.width && wallpaper.height ? `${wallpaper.width}×${wallpaper.height}` : `${tierLabel.trim()}`}) — Free wallpaper on mydesktop.club`;
  const redditTitle = `${shareTitle} [${wallpaper.width || 3840}×${wallpaper.height || 2160}]`;

  const fbAppId = getConfiguredFacebookAppId();
  // Keep sharer.php as the primary Facebook target even when fb:app_id is configured:
  // Meta's dialog/share only targets personal feeds/groups and removes "Share on a Page you manage",
  // whereas sharer.php (opened in a sized popup) supports posting to managed Pages while fb:app_id
  // remains active in <meta property="fb:app_id"> for OpenGraph & Sharing Debugger validation.
  const facebookSharerPage = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&display=page`;
  const facebookSharerPopup = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&display=popup`;
  const facebookDialog = fbAppId
    ? `https://www.facebook.com/dialog/share?app_id=${encodeURIComponent(fbAppId)}&display=page&href=${encodeURIComponent(shareUrl)}&redirect_uri=${encodeURIComponent(shareUrl)}`
    : null;

  return {
    shareUrl,
    mediaUrl,
    shareTitle,
    shareText,
    instagramCaption: buildInstagramShareCaption(wallpaper),
    pinterest: `https://www.pinterest.com/pin/create/button/?url=${encodeURIComponent(shareUrl)}&media=${encodeURIComponent(mediaUrl)}&description=${encodeURIComponent(shareText)}`,
    facebook: facebookSharerPage,
    facebookPopup: facebookSharerPopup,
    facebookDialog,
    facebookHasAppId: Boolean(fbAppId),
    facebookHome: 'https://www.facebook.com/',
    instagram: 'https://www.instagram.com/',
    x: `https://x.com/intent/post?text=${encodeURIComponent(xText)}&url=${encodeURIComponent(shareUrl)}${xHashtags ? `&hashtags=${encodeURIComponent(xHashtags)}` : ''}`,
    reddit: `https://www.reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(redditTitle)}`,
  };
}
