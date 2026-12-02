#!/usr/bin/env python3
"""Lyrebird Online Album Art Search & High-Resolution Downloader.

Uses only Python standard library (`urllib.request`, `json`) with zero extra dependencies:
  1. iTunes Search API — fast, official studio covers upgraded to 1200x1200
  2. MusicBrainz + Cover Art Archive — deep catalog fallback for indie/vinyl/reissues
"""

from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = "LyrebirdMusicPlayer/1.1 (+https://goshawk-os.com)"
MAX_IMAGE_BYTES = 12 * 1024 * 1024

_NOISE_RE = re.compile(
    r"(\[[^\]]*\]|\((?:deluxe|remaster(?:ed)?|expanded|anniversary|special|bonus|collector|edition|explicit|clean|disc\s*\d+|cd\s*\d+|\d{4})[^)]*\)|\b(?:cd|disc)\s*\d+\b|\b(?:flac|mp3|320kbps|24bit|16bit|web|vinyl|rip)\b)",
    re.IGNORECASE,
)


def normalize_query_text(text: str) -> str:
    cleaned = _NOISE_RE.sub(" ", text or "")
    cleaned = re.sub(r"[_•·]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -–—:;,.")
    return cleaned


def _norm_tokens(text: str) -> set[str]:
    s = re.sub(r"[^a-z0-9\s]", " ", normalize_query_text(text).lower())
    return {tok for tok in s.split() if len(tok) > 1 or tok.isdigit()}


def _score_match(
    query_artist: str,
    query_album: str,
    res_artist: str,
    res_album: str,
) -> float:
    qa = _norm_tokens(query_artist)
    qb = _norm_tokens(query_album)
    ra = _norm_tokens(res_artist)
    rb = _norm_tokens(res_album)

    album_score = 0.0
    if qb and rb:
        inter = len(qb & rb)
        album_score = inter / max(len(qb), 1)
        if normalize_query_text(query_album).lower() == normalize_query_text(res_album).lower():
            album_score = 1.0
    elif not qb:
        album_score = 0.5

    artist_score = 0.0
    if qa and ra:
        inter = len(qa & ra)
        artist_score = inter / max(len(qa), 1)
        if normalize_query_text(query_artist).lower() in normalize_query_text(res_artist).lower():
            artist_score = max(artist_score, 0.9)
    elif not qa or query_artist.strip().lower() in ("various artists", "unknown artist", ""):
        artist_score = 0.7

    return round(album_score * 0.65 + artist_score * 0.35, 3)


def _fetch_json(url: str, timeout: float = 8.0) -> Any:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read(2 * 1024 * 1024)
    return json.loads(raw.decode("utf-8", errors="replace"))


def _search_itunes(artist: str, album: str, query: str = "", limit: int = 10) -> list[dict[str, Any]]:
    term = query.strip() if query.strip() else f"{normalize_query_text(artist)} {normalize_query_text(album)}".strip()
    if not term:
        return []
    params = urllib.parse.urlencode(
        {
            "term": term,
            "media": "music",
            "entity": "album",
            "limit": str(min(20, max(4, limit))),
        }
    )
    url = f"https://itunes.apple.com/search?{params}"
    try:
        data = _fetch_json(url, timeout=8.0)
    except Exception:
        return []

    results: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in data.get("results") or []:
        art_100 = str(item.get("artworkUrl100") or "")
        if not art_100:
            continue
        high_res = re.sub(r"\d+x\d+bb\.", "1200x1200bb.", art_100)
        preview = re.sub(r"\d+x\d+bb\.", "400x400bb.", art_100)
        if high_res in seen:
            continue
        seen.add(high_res)

        res_artist = str(item.get("artistName") or "")
        res_album = str(item.get("collectionName") or "")
        release_date = str(item.get("releaseDate") or "")
        year = int(release_date[:4]) if len(release_date) >= 4 and release_date[:4].isdigit() else None
        score = _score_match(artist, album, res_artist, res_album)
        results.append(
            {
                "id": f"itunes:{item.get('collectionId', len(results))}",
                "source": "iTunes",
                "title": res_album,
                "artist": res_artist,
                "year": year,
                "preview_url": preview,
                "image_url": high_res,
                "resolution": "1200×1200",
                "score": score,
            }
        )
    return results


def _search_musicbrainz(artist: str, album: str, query: str = "", limit: int = 6) -> list[dict[str, Any]]:
    clean_artist = normalize_query_text(artist)
    clean_album = normalize_query_text(album)
    if query.strip() and not clean_album:
        mb_q = query.strip()
    else:
        parts = []
        if clean_album:
            parts.append(f'release:"{clean_album}"')
        if clean_artist and clean_artist.lower() not in ("various artists", "unknown artist"):
            parts.append(f'artist:"{clean_artist}"')
        mb_q = " AND ".join(parts) if parts else query.strip()

    if not mb_q:
        return []

    params = urllib.parse.urlencode({"query": mb_q, "fmt": "json", "limit": str(min(10, limit))})
    url = f"https://musicbrainz.org/ws/2/release/?{params}"
    try:
        data = _fetch_json(url, timeout=8.0)
    except Exception:
        return []

    results: list[dict[str, Any]] = []
    seen_rg: set[str] = set()
    for rel in data.get("releases") or []:
        mbid = str(rel.get("id") or "")
        if not mbid:
            continue
        rg_id = str((rel.get("release-group") or {}).get("id") or mbid)
        if rg_id in seen_rg:
            continue
        seen_rg.add(rg_id)

        # Verify cover exists via Cover Art Archive metadata endpoint (fast JSON check)
        try:
            caa = _fetch_json(f"https://coverartarchive.org/release/{mbid}", timeout=5.0)
        except Exception:
            continue
        images = caa.get("images") or []
        front = next((img for img in images if img.get("front")), images[0] if images else None)
        if not front:
            continue
        thumbs = front.get("thumbnails") or {}
        img_url = str(thumbs.get("1200") or thumbs.get("large") or front.get("image") or "")
        prev_url = str(thumbs.get("500") or thumbs.get("small") or img_url)
        if not img_url:
            continue

        credit = rel.get("artist-credit") or []
        res_artist = "".join(str(c.get("name") or "") + str(c.get("joinphrase") or "") for c in credit).strip()
        res_album = str(rel.get("title") or "")
        date_s = str(rel.get("date") or "")
        year = int(date_s[:4]) if len(date_s) >= 4 and date_s[:4].isdigit() else None
        score = _score_match(artist, album, res_artist, res_album)
        results.append(
            {
                "id": f"caa:{mbid}",
                "source": "Cover Art Archive",
                "title": res_album,
                "artist": res_artist,
                "year": year,
                "preview_url": prev_url,
                "image_url": img_url,
                "resolution": "1200×1200" if thumbs.get("1200") else "Original",
                "score": score,
            }
        )
        if len(results) >= 4:
            break
    return results


def search_online_artwork(
    artist: str = "",
    album: str = "",
    query: str = "",
    include_musicbrainz: bool = True,
) -> list[dict[str, Any]]:
    """Search online album artwork from iTunes + MusicBrainz/Cover Art Archive."""
    results = _search_itunes(artist, album, query=query, limit=12)

    # Also query album-only on iTunes if combined artist+album yielded too few results
    if len(results) < 3 and album.strip() and not query.strip():
        fallback = _search_itunes("", album, query=normalize_query_text(album), limit=8)
        existing_urls = {r["image_url"] for r in results}
        for item in fallback:
            if item["image_url"] not in existing_urls:
                item["score"] = _score_match(artist, album, item["artist"], item["title"])
                results.append(item)
                existing_urls.add(item["image_url"])

    # Query Cover Art Archive when requested (or when iTunes has no strong match)
    top_score = max((r["score"] for r in results), default=0.0)
    if include_musicbrainz and (len(results) < 6 or top_score < 0.72):
        mb_results = _search_musicbrainz(artist, album, query=query, limit=5)
        results.extend(mb_results)

    results.sort(key=lambda r: (r["score"], 1 if r["source"] == "iTunes" else 0), reverse=True)
    return results[:16]


def download_artwork_url(url: str, timeout: float = 12.0) -> bytes:
    parsed = urllib.parse.urlparse(url.strip())
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("Invalid artwork URL")
    req = urllib.request.Request(
        url.strip(),
        headers={"User-Agent": USER_AGENT, "Accept": "image/*,*/*;q=0.8"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read(MAX_IMAGE_BYTES + 1)
    if len(data) > MAX_IMAGE_BYTES:
        raise ValueError("Artwork image exceeds 12 MB limit")
    if len(data) < 64:
        raise ValueError("Downloaded artwork image is empty or corrupted")
    is_jpg = data[:2] == b"\xff\xd8"
    is_png = data.startswith(b"\x89PNG\r\n\x1a\n")
    is_webp = data.startswith(b"RIFF") and data[8:12] == b"WEBP"
    if not (is_jpg or is_png or is_webp):
        raise ValueError("URL did not return a valid JPEG, PNG, or WebP image")
    return data


def find_best_artwork_bytes(artist: str, album: str) -> tuple[bytes, dict[str, Any]] | None:
    """Automatic high-confidence cover finder used by Auto-Fetch Missing Art."""
    clean_album = normalize_query_text(album)
    if not clean_album or clean_album.lower() in ("unknown album", "singles", "misc", "music", "downloads"):
        return None

    candidates = search_online_artwork(artist=artist, album=album, include_musicbrainz=True)
    for cand in candidates[:4]:
        if cand["score"] < 0.55:
            continue
        try:
            raw = download_artwork_url(cand["image_url"])
            return raw, cand
        except Exception:
            # Fallback to preview URL if 1200x1200 isn't available on CDN
            try:
                raw = download_artwork_url(cand["preview_url"])
                return raw, cand
            except Exception:
                continue
    return None
