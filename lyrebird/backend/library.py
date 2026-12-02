#!/usr/bin/env python3
"""Lyrebird SQLite Library Engine & High-Speed Background Scanner."""

from __future__ import annotations

import hashlib
import os
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

from artwork import find_best_artwork_bytes
from tagger import (
    AUDIO_EXTENSIONS,
    IMAGE_EXTENSIONS,
    embed_art_in_file,
    extract_track_metadata,
    read_lyrics_for_track,
    save_art_to_cache,
    write_track_tags,
)


def make_album_key(album_artist: str, album: str) -> str:
    norm = f"{album_artist.strip().lower()}::{album.strip().lower()}"
    return hashlib.sha1(norm.encode("utf-8")).hexdigest()[:16]


class MusicLibrary:
    def __init__(self, data_dir: Path, cache_dir: Path) -> None:
        self.data_dir = data_dir
        self.cache_dir = cache_dir
        self.art_dir = cache_dir / "art"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.art_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = self.data_dir / "library.db"
        self._write_lock = threading.Lock()
        self._scan_lock = threading.Lock()
        self._scan_state: dict[str, Any] = {
            "scanning": False,
            "total_files": 0,
            "processed_files": 0,
            "added": 0,
            "updated": 0,
            "removed": 0,
            "current_file": "",
            "error": None,
            "last_finished": None,
        }
        self._art_lock = threading.Lock()
        self._art_stop_event = threading.Event()
        self._art_state: dict[str, Any] = {
            "running": False,
            "total_albums": 0,
            "processed_albums": 0,
            "found": 0,
            "skipped": 0,
            "current_album": "",
            "error": None,
            "last_finished": None,
        }
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=30.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        return conn

    def _init_db(self) -> None:
        with self._write_lock:
            conn = self._connect()
            try:
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS folders (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        path TEXT NOT NULL UNIQUE,
                        added_at INTEGER NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS tracks (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        path TEXT NOT NULL UNIQUE,
                        mtime REAL NOT NULL,
                        file_size INTEGER NOT NULL,
                        title TEXT NOT NULL,
                        artist TEXT NOT NULL,
                        album_artist TEXT NOT NULL,
                        album TEXT NOT NULL,
                        album_key TEXT NOT NULL,
                        genre TEXT NOT NULL DEFAULT '',
                        year INTEGER,
                        track_num INTEGER NOT NULL DEFAULT 0,
                        track_total INTEGER NOT NULL DEFAULT 0,
                        disc_num INTEGER NOT NULL DEFAULT 1,
                        disc_total INTEGER NOT NULL DEFAULT 0,
                        composer TEXT NOT NULL DEFAULT '',
                        comment TEXT NOT NULL DEFAULT '',
                        publisher TEXT NOT NULL DEFAULT '',
                        bpm INTEGER NOT NULL DEFAULT 0,
                        duration REAL NOT NULL DEFAULT 0,
                        bitrate INTEGER NOT NULL DEFAULT 0,
                        sample_rate INTEGER NOT NULL DEFAULT 0,
                        bit_depth INTEGER NOT NULL DEFAULT 0,
                        format TEXT NOT NULL DEFAULT 'AUDIO',
                        art_hash TEXT,
                        rating INTEGER NOT NULL DEFAULT 0,
                        loved INTEGER NOT NULL DEFAULT 0,
                        play_count INTEGER NOT NULL DEFAULT 0,
                        last_played INTEGER,
                        date_added INTEGER NOT NULL
                    );

                    CREATE INDEX IF NOT EXISTS idx_tracks_album_key ON tracks(album_key);
                    CREATE INDEX IF NOT EXISTS idx_tracks_album_artist ON tracks(album_artist);
                    CREATE INDEX IF NOT EXISTS idx_tracks_artist ON tracks(artist);
                    CREATE INDEX IF NOT EXISTS idx_tracks_genre ON tracks(genre);
                    CREATE INDEX IF NOT EXISTS idx_tracks_year ON tracks(year);
                    CREATE INDEX IF NOT EXISTS idx_tracks_date_added ON tracks(date_added DESC);
                    CREATE INDEX IF NOT EXISTS idx_tracks_play_count ON tracks(play_count DESC);
                    CREATE INDEX IF NOT EXISTS idx_tracks_rating ON tracks(rating DESC);

                    CREATE TABLE IF NOT EXISTS playlists (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        name TEXT NOT NULL,
                        created_at INTEGER NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS playlist_tracks (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
                        track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
                        position INTEGER NOT NULL
                    );

                    CREATE INDEX IF NOT EXISTS idx_playlist_tracks_pid ON playlist_tracks(playlist_id, position);

                    CREATE TABLE IF NOT EXISTS settings (
                        key TEXT PRIMARY KEY,
                        value TEXT NOT NULL
                    );
                    """
                )
                # Seamlessly migrate existing databases created before extended tags
                existing_cols = {r["name"] for r in conn.execute("PRAGMA table_info(tracks)").fetchall()}
                migrations = [
                    ("track_total", "INTEGER NOT NULL DEFAULT 0"),
                    ("disc_total", "INTEGER NOT NULL DEFAULT 0"),
                    ("composer", "TEXT NOT NULL DEFAULT ''"),
                    ("comment", "TEXT NOT NULL DEFAULT ''"),
                    ("publisher", "TEXT NOT NULL DEFAULT ''"),
                    ("bpm", "INTEGER NOT NULL DEFAULT 0"),
                ]
                for col_name, col_def in migrations:
                    if col_name not in existing_cols:
                        conn.execute(f"ALTER TABLE tracks ADD COLUMN {col_name} {col_def}")
                conn.execute("INSERT OR IGNORE INTO settings(key, value) VALUES('auto_fetch_art', '1')")
                conn.execute("INSERT OR IGNORE INTO settings(key, value) VALUES('embed_fetched_art', '1')")
                conn.commit()
            finally:
                conn.close()

    def get_settings(self) -> dict[str, Any]:
        conn = self._connect()
        try:
            rows = conn.execute("SELECT key, value FROM settings").fetchall()
            raw = {r["key"]: r["value"] for r in rows}
            return {
                "auto_fetch_art": raw.get("auto_fetch_art", "1") == "1",
                "embed_fetched_art": raw.get("embed_fetched_art", "1") == "1",
            }
        finally:
            conn.close()

    def update_settings(self, updates: dict[str, Any]) -> dict[str, Any]:
        with self._write_lock:
            conn = self._connect()
            try:
                if "auto_fetch_art" in updates:
                    conn.execute(
                        "INSERT OR REPLACE INTO settings(key, value) VALUES('auto_fetch_art', ?)",
                        ("1" if bool(updates["auto_fetch_art"]) else "0",),
                    )
                if "embed_fetched_art" in updates:
                    conn.execute(
                        "INSERT OR REPLACE INTO settings(key, value) VALUES('embed_fetched_art', ?)",
                        ("1" if bool(updates["embed_fetched_art"]) else "0",),
                    )
                conn.commit()
            finally:
                conn.close()
        return self.get_settings()

    def get_folders(self) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute("SELECT id, path, added_at FROM folders ORDER BY id ASC").fetchall()
            return [
                {"id": r["id"], "path": r["path"], "added_at": r["added_at"], "exists": Path(r["path"]).is_dir()}
                for r in rows
            ]
        finally:
            conn.close()

    def add_folder(self, raw_path: str) -> dict[str, Any]:
        p = Path(raw_path).expanduser().resolve()
        if not p.is_dir():
            raise ValueError(f"Folder does not exist: {p}")
        now = int(time.time())
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute("INSERT OR IGNORE INTO folders(path, added_at) VALUES(?, ?)", (str(p), now))
                conn.commit()
                row = conn.execute("SELECT id, path, added_at FROM folders WHERE path = ?", (str(p),)).fetchone()
                return {"id": row["id"], "path": row["path"], "added_at": row["added_at"], "exists": True}
            finally:
                conn.close()

    def remove_folder(self, folder_id: int) -> None:
        with self._write_lock:
            conn = self._connect()
            try:
                row = conn.execute("SELECT path FROM folders WHERE id = ?", (folder_id,)).fetchone()
                if not row:
                    return
                folder_path = row["path"].rstrip(os.sep) + os.sep
                conn.execute("DELETE FROM folders WHERE id = ?", (folder_id,))
                remaining = [r["path"].rstrip(os.sep) + os.sep for r in conn.execute("SELECT path FROM folders").fetchall()]
                if not any(folder_path.startswith(rem) for rem in remaining):
                    conn.execute("DELETE FROM tracks WHERE path LIKE ?", (folder_path + "%",))
                conn.commit()
            finally:
                conn.close()

    def get_scan_status(self) -> dict[str, Any]:
        return dict(self._scan_state)

    def start_scan(self, full_rescan: bool = False) -> bool:
        with self._scan_lock:
            if self._scan_state["scanning"]:
                return False
            self._scan_state.update(
                {
                    "scanning": True,
                    "total_files": 0,
                    "processed_files": 0,
                    "added": 0,
                    "updated": 0,
                    "removed": 0,
                    "current_file": "Discovering audio files...",
                    "error": None,
                }
            )
        t = threading.Thread(target=self._run_scan, args=(full_rescan,), daemon=True)
        t.start()
        return True

    def _run_scan(self, full_rescan: bool) -> None:
        try:
            folders = [f["path"] for f in self.get_folders() if f["exists"]]
            discovered: list[Path] = []
            for root_str in folders:
                for dirpath, dirnames, filenames in os.walk(root_str):
                    dirnames[:] = [d for d in dirnames if not d.startswith(".")]
                    for fname in filenames:
                        if fname.startswith("."):
                            continue
                        if os.path.splitext(fname)[1].lower() in AUDIO_EXTENSIONS:
                            discovered.append(Path(dirpath) / fname)

            self._scan_state["total_files"] = len(discovered)

            conn = self._connect()
            try:
                existing: dict[str, tuple[float, int, str | None]] = {
                    r["path"]: (r["mtime"], r["file_size"], r["art_hash"])
                    for r in conn.execute("SELECT path, mtime, file_size, art_hash FROM tracks").fetchall()
                }
            finally:
                conn.close()

            discovered_set = {str(p) for p in discovered}
            folder_art_cache: dict[str, str | None] = {}
            cached_art_hashes: set[str] = set()
            try:
                if self.art_dir.is_dir():
                    cached_art_hashes = {item.stem for item in self.art_dir.iterdir() if item.is_file()}
            except OSError:
                pass
            now = int(time.time())
            batch_insert: list[tuple[Any, ...]] = []
            batch_update: list[tuple[Any, ...]] = []

            def flush_batches() -> None:
                if not batch_insert and not batch_update:
                    return
                with self._write_lock:
                    c = self._connect()
                    try:
                        if batch_insert:
                            c.executemany(
                                """
                                INSERT OR REPLACE INTO tracks (
                                    path, mtime, file_size, title, artist, album_artist, album, album_key,
                                    genre, year, track_num, track_total, disc_num, disc_total,
                                    composer, comment, publisher, bpm,
                                    duration, bitrate, sample_rate, bit_depth, format, art_hash, date_added
                                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                                """,
                                batch_insert,
                            )
                            batch_insert.clear()
                        if batch_update:
                            c.executemany(
                                """
                                UPDATE tracks SET
                                    mtime=?, file_size=?, title=?, artist=?, album_artist=?, album=?, album_key=?,
                                    genre=?, year=?, track_num=?, track_total=?, disc_num=?, disc_total=?,
                                    composer=?, comment=?, publisher=?, bpm=?,
                                    duration=?, bitrate=?, sample_rate=?, bit_depth=?, format=?, art_hash=?
                                WHERE path=?
                                """,
                                batch_update,
                            )
                            batch_update.clear()
                        c.commit()
                    finally:
                        c.close()

            for idx, p in enumerate(discovered, start=1):
                p_str = str(p)
                self._scan_state["processed_files"] = idx
                if idx % 15 == 1 or idx == len(discovered):
                    self._scan_state["current_file"] = p.name

                try:
                    st = p.stat()
                except OSError:
                    continue

                prev = existing.get(p_str)
                if not full_rescan and prev is not None:
                    prev_mtime, prev_size, prev_art_hash = prev
                    if abs(prev_mtime - st.st_mtime) < 0.01 and prev_size == st.st_size:
                        if not prev_art_hash or prev_art_hash in cached_art_hashes:
                            continue

                meta = extract_track_metadata(p, self.art_dir, folder_art_cache)
                if meta.get("art_hash"):
                    cached_art_hashes.add(str(meta["art_hash"]))
                album_key = make_album_key(meta["album_artist"], meta["album"])

                if prev is None:
                    batch_insert.append(
                        (
                            p_str, meta["mtime"], meta["file_size"], meta["title"], meta["artist"],
                            meta["album_artist"], meta["album"], album_key, meta["genre"], meta["year"],
                            meta["track_num"], meta["track_total"], meta["disc_num"], meta["disc_total"],
                            meta["composer"], meta["comment"], meta["publisher"], meta["bpm"],
                            meta["duration"], meta["bitrate"], meta["sample_rate"], meta["bit_depth"],
                            meta["format"], meta["art_hash"], now,
                        )
                    )
                    self._scan_state["added"] += 1
                else:
                    batch_update.append(
                        (
                            meta["mtime"], meta["file_size"], meta["title"], meta["artist"],
                            meta["album_artist"], meta["album"], album_key, meta["genre"], meta["year"],
                            meta["track_num"], meta["track_total"], meta["disc_num"], meta["disc_total"],
                            meta["composer"], meta["comment"], meta["publisher"], meta["bpm"],
                            meta["duration"], meta["bitrate"], meta["sample_rate"], meta["bit_depth"],
                            meta["format"], meta["art_hash"], p_str,
                        )
                    )
                    self._scan_state["updated"] += 1

                if len(batch_insert) + len(batch_update) >= 120:
                    flush_batches()

            flush_batches()

            removed_paths = [p for p in existing.keys() if p not in discovered_set]
            if removed_paths and folders:
                with self._write_lock:
                    c = self._connect()
                    try:
                        c.executemany("DELETE FROM tracks WHERE path = ?", [(p,) for p in removed_paths])
                        c.commit()
                    finally:
                        c.close()
                self._scan_state["removed"] = len(removed_paths)

            self._scan_state["current_file"] = ""
            self._scan_state["last_finished"] = int(time.time())
        except Exception as exc:
            self._scan_state["error"] = str(exc)
        finally:
            self._scan_state["scanning"] = False
            # Automatically kick off missing album artwork lookup if enabled
            try:
                settings = self.get_settings()
                if settings.get("auto_fetch_art") and self.get_missing_art_count() > 0:
                    self.start_auto_artwork(embed_in_files=bool(settings.get("embed_fetched_art", True)))
            except Exception:
                pass

    def ingest_single_file(self, path: Path) -> dict[str, Any] | None:
        if not path.is_file() or path.suffix.lower() not in AUDIO_EXTENSIONS:
            return None
        p_str = str(path.resolve())
        conn = self._connect()
        try:
            row = conn.execute("SELECT * FROM tracks WHERE path = ?", (p_str,)).fetchone()
            if row:
                return self._row_to_track(row)
        finally:
            conn.close()

        meta = extract_track_metadata(path.resolve(), self.art_dir, {})
        album_key = make_album_key(meta["album_artist"], meta["album"])
        now = int(time.time())
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO tracks (
                        path, mtime, file_size, title, artist, album_artist, album, album_key,
                        genre, year, track_num, track_total, disc_num, disc_total,
                        composer, comment, publisher, bpm,
                        duration, bitrate, sample_rate, bit_depth, format, art_hash, date_added
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        p_str, meta["mtime"], meta["file_size"], meta["title"], meta["artist"],
                        meta["album_artist"], meta["album"], album_key, meta["genre"], meta["year"],
                        meta["track_num"], meta["track_total"], meta["disc_num"], meta["disc_total"],
                        meta["composer"], meta["comment"], meta["publisher"], meta["bpm"],
                        meta["duration"], meta["bitrate"], meta["sample_rate"], meta["bit_depth"],
                        meta["format"], meta["art_hash"], now,
                    ),
                )
                conn.commit()
                row = conn.execute("SELECT * FROM tracks WHERE path = ?", (p_str,)).fetchone()
                return self._row_to_track(row) if row else None
            finally:
                conn.close()

    @staticmethod
    def _row_to_track(r: sqlite3.Row) -> dict[str, Any]:
        keys = set(r.keys())
        return {
            "id": r["id"], "path": r["path"], "title": r["title"], "artist": r["artist"],
            "album_artist": r["album_artist"], "album": r["album"], "album_key": r["album_key"],
            "genre": r["genre"], "year": r["year"], "track_num": r["track_num"],
            "track_total": r["track_total"] if "track_total" in keys else 0,
            "disc_num": r["disc_num"],
            "disc_total": r["disc_total"] if "disc_total" in keys else 0,
            "composer": r["composer"] if "composer" in keys else "",
            "comment": r["comment"] if "comment" in keys else "",
            "publisher": r["publisher"] if "publisher" in keys else "",
            "bpm": r["bpm"] if "bpm" in keys else 0,
            "duration": r["duration"], "bitrate": r["bitrate"], "sample_rate": r["sample_rate"],
            "bit_depth": r["bit_depth"], "format": r["format"], "file_size": r["file_size"],
            "art_hash": r["art_hash"], "rating": r["rating"], "loved": bool(r["loved"]),
            "play_count": r["play_count"], "last_played": r["last_played"], "date_added": r["date_added"],
        }

    def get_missing_art_count(self) -> int:
        conn = self._connect()
        try:
            row = conn.execute(
                """
                SELECT COUNT(*) AS cnt FROM (
                    SELECT album_key, MAX(art_hash) AS ah, album
                    FROM tracks
                    GROUP BY album_key
                    HAVING (ah IS NULL OR ah = '') AND LOWER(TRIM(album)) NOT IN ('', 'unknown album')
                )
                """
            ).fetchone()
            return int(row["cnt"] or 0)
        finally:
            conn.close()

    def get_stats(self) -> dict[str, Any]:
        conn = self._connect()
        try:
            row = conn.execute(
                """
                SELECT
                    COUNT(*) AS tracks,
                    COUNT(DISTINCT album_key) AS albums,
                    COUNT(DISTINCT album_artist) AS artists,
                    COUNT(DISTINCT CASE WHEN genre != '' THEN genre END) AS genres,
                    COALESCE(SUM(duration), 0) AS total_duration,
                    COALESCE(SUM(file_size), 0) AS total_size,
                    SUM(CASE WHEN format IN ('FLAC', 'WAV', 'AIFF', 'AIF', 'ALAC', 'WV') THEN 1 ELSE 0 END) AS lossless_count
                FROM tracks
                """
            ).fetchone()
            missing_art = conn.execute(
                """
                SELECT COUNT(*) AS cnt FROM (
                    SELECT album_key, MAX(art_hash) AS ah, album
                    FROM tracks
                    GROUP BY album_key
                    HAVING (ah IS NULL OR ah = '') AND LOWER(TRIM(album)) NOT IN ('', 'unknown album')
                )
                """
            ).fetchone()["cnt"]
            return {
                "tracks": row["tracks"] or 0, "albums": row["albums"] or 0,
                "artists": row["artists"] or 0, "genres": row["genres"] or 0,
                "total_duration": float(row["total_duration"] or 0),
                "total_size": int(row["total_size"] or 0),
                "lossless_count": int(row["lossless_count"] or 0),
                "missing_art_albums": int(missing_art or 0),
            }
        finally:
            conn.close()

    def get_albums(self, q: str = "", artist: str = "", genre: str = "", lossless: bool = False, sort: str = "artist") -> list[dict[str, Any]]:
        where = ["1=1"]
        params: list[Any] = []
        if q:
            like = f"%{q}%"
            where.append("(album LIKE ? OR album_artist LIKE ? OR artist LIKE ? OR title LIKE ? OR genre LIKE ?)")
            params.extend([like, like, like, like, like])
        if artist:
            where.append("album_artist = ?")
            params.append(artist)
        if genre:
            where.append("genre = ?")
            params.append(genre)
        if lossless:
            where.append("format IN ('FLAC', 'WAV', 'AIFF', 'AIF', 'ALAC', 'WV')")

        order_map = {
            "artist": "album_artist COLLATE NOCASE ASC, COALESCE(year, 9999) ASC, album COLLATE NOCASE ASC",
            "album": "album COLLATE NOCASE ASC, album_artist COLLATE NOCASE ASC",
            "year_desc": "COALESCE(year, 0) DESC, album_artist COLLATE NOCASE ASC, album COLLATE NOCASE ASC",
            "year_asc": "COALESCE(year, 9999) ASC, album_artist COLLATE NOCASE ASC, album COLLATE NOCASE ASC",
            "recent": "MAX(date_added) DESC, album COLLATE NOCASE ASC",
            "plays": "SUM(play_count) DESC, album COLLATE NOCASE ASC",
            "rating": "AVG(CASE WHEN rating > 0 THEN rating END) DESC, album COLLATE NOCASE ASC",
        }
        order_sql = order_map.get(sort, order_map["artist"])

        conn = self._connect()
        try:
            rows = conn.execute(
                f"""
                SELECT
                    album_key, album, album_artist, MAX(year) AS year, MAX(genre) AS genre,
                    COUNT(*) AS track_count, COALESCE(SUM(duration), 0) AS total_duration,
                    MAX(art_hash) AS art_hash, GROUP_CONCAT(DISTINCT format) AS formats,
                    COALESCE(AVG(CASE WHEN rating > 0 THEN rating END), 0) AS avg_rating,
                    COALESCE(SUM(play_count), 0) AS total_plays, MAX(date_added) AS date_added
                FROM tracks
                WHERE {' AND '.join(where)}
                GROUP BY album_key
                ORDER BY {order_sql}
                """,
                params,
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()

    def get_artists(self, q: str = "", genre: str = "") -> list[dict[str, Any]]:
        where = ["1=1"]
        params: list[Any] = []
        if q:
            like = f"%{q}%"
            where.append("(album_artist LIKE ? OR artist LIKE ? OR album LIKE ?)")
            params.extend([like, like, like])
        if genre:
            where.append("genre = ?")
            params.append(genre)

        conn = self._connect()
        try:
            rows = conn.execute(
                f"""
                SELECT
                    album_artist AS name, COUNT(DISTINCT album_key) AS album_count,
                    COUNT(*) AS track_count, COALESCE(SUM(duration), 0) AS total_duration,
                    GROUP_CONCAT(DISTINCT art_hash) AS art_hashes
                FROM tracks
                WHERE {' AND '.join(where)}
                GROUP BY album_artist
                ORDER BY album_artist COLLATE NOCASE ASC
                """,
                params,
            ).fetchall()
            return [
                {
                    "name": r["name"], "album_count": r["album_count"], "track_count": r["track_count"],
                    "total_duration": float(r["total_duration"] or 0),
                    "art_hashes": [h for h in (r["art_hashes"] or "").split(",") if h][:4],
                }
                for r in rows
            ]
        finally:
            conn.close()

    def get_genres(self) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                """
                SELECT
                    CASE WHEN genre = '' THEN 'Unspecified' ELSE genre END AS name,
                    COUNT(*) AS track_count, COUNT(DISTINCT album_key) AS album_count,
                    GROUP_CONCAT(DISTINCT art_hash) AS art_hashes
                FROM tracks
                GROUP BY name
                ORDER BY track_count DESC, name COLLATE NOCASE ASC
                """
            ).fetchall()
            return [
                {
                    "name": r["name"], "track_count": r["track_count"], "album_count": r["album_count"],
                    "art_hashes": [h for h in (r["art_hashes"] or "").split(",") if h][:4],
                }
                for r in rows
            ]
        finally:
            conn.close()

    def get_tracks(
        self, q: str = "", album_key: str = "", artist: str = "", genre: str = "",
        filter_mode: str = "", playlist_id: int | None = None, sort: str = "album",
        limit: int = 2000, offset: int = 0,
    ) -> dict[str, Any]:
        conn = self._connect()
        try:
            if playlist_id is not None:
                rows = conn.execute(
                    """
                    SELECT t.* FROM playlist_tracks pt
                    JOIN tracks t ON t.id = pt.track_id
                    WHERE pt.playlist_id = ?
                    ORDER BY pt.position ASC, pt.id ASC
                    """,
                    (playlist_id,),
                ).fetchall()
                tracks = [self._row_to_track(r) for r in rows]
                return {"tracks": tracks, "total": len(tracks)}

            where = ["1=1"]
            params: list[Any] = []
            if q:
                like = f"%{q}%"
                where.append("(title LIKE ? OR artist LIKE ? OR album_artist LIKE ? OR album LIKE ? OR genre LIKE ?)")
                params.extend([like, like, like, like, like])
            if album_key:
                where.append("album_key = ?")
                params.append(album_key)
            if artist:
                where.append("album_artist = ?")
                params.append(artist)
            if genre:
                if genre == "Unspecified":
                    where.append("genre = ''")
                else:
                    where.append("genre = ?")
                    params.append(genre)
            if filter_mode == "loved":
                where.append("loved = 1")
            elif filter_mode == "top_rated":
                where.append("rating >= 4")
            elif filter_mode == "most_played":
                where.append("play_count > 0")
            elif filter_mode == "lossless":
                where.append("format IN ('FLAC', 'WAV', 'AIFF', 'AIF', 'ALAC', 'WV')")

            order_map = {
                "album": "album_artist COLLATE NOCASE ASC, COALESCE(year, 9999) ASC, album COLLATE NOCASE ASC, disc_num ASC, track_num ASC, title COLLATE NOCASE ASC",
                "title": "title COLLATE NOCASE ASC",
                "artist": "artist COLLATE NOCASE ASC, album COLLATE NOCASE ASC, disc_num ASC, track_num ASC",
                "year_desc": "COALESCE(year, 0) DESC, album COLLATE NOCASE ASC, disc_num ASC, track_num ASC",
                "recent": "date_added DESC, album COLLATE NOCASE ASC, disc_num ASC, track_num ASC",
                "plays": "play_count DESC, last_played DESC",
                "rating": "rating DESC, play_count DESC, title COLLATE NOCASE ASC",
                "duration": "duration DESC",
            }
            order_sql = order_map.get(sort, order_map["album"])
            if filter_mode == "recent" and sort == "album":
                order_sql = order_map["recent"]
            elif filter_mode == "most_played" and sort == "album":
                order_sql = order_map["plays"]
            elif filter_mode == "top_rated" and sort == "album":
                order_sql = order_map["rating"]

            where_sql = " AND ".join(where)
            total = conn.execute(f"SELECT COUNT(*) FROM tracks WHERE {where_sql}", params).fetchone()[0]
            rows = conn.execute(
                f"SELECT * FROM tracks WHERE {where_sql} ORDER BY {order_sql} LIMIT ? OFFSET ?",
                [*params, limit, offset],
            ).fetchall()
            return {"tracks": [self._row_to_track(r) for r in rows], "total": total}
        finally:
            conn.close()

    def get_track(self, track_id: int) -> dict[str, Any] | None:
        conn = self._connect()
        try:
            row = conn.execute("SELECT * FROM tracks WHERE id = ?", (track_id,)).fetchone()
            return self._row_to_track(row) if row else None
        finally:
            conn.close()

    def get_autodj_tracks(self, seed_track_id: int | None, exclude_ids: list[int], count: int = 8) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            genre, artist = "", ""
            if seed_track_id:
                row = conn.execute("SELECT genre, album_artist FROM tracks WHERE id = ?", (seed_track_id,)).fetchone()
                if row:
                    genre = row["genre"] or ""
                    artist = row["album_artist"] or ""
            excluded = set(exclude_ids)
            picks: list[dict[str, Any]] = []
            for sql, args in [
                ("SELECT * FROM tracks WHERE genre = ? ORDER BY RANDOM() LIMIT ?", (genre, count * 2)) if genre else (None, ()),
                ("SELECT * FROM tracks WHERE album_artist = ? ORDER BY RANDOM() LIMIT ?", (artist, count)) if artist else (None, ()),
                ("SELECT * FROM tracks ORDER BY RANDOM() LIMIT ?", (count * 2,)),
            ]:
                if not sql or len(picks) >= count:
                    continue
                for r in conn.execute(sql, args).fetchall():
                    if r["id"] not in excluded and len(picks) < count:
                        picks.append(self._row_to_track(r))
                        excluded.add(r["id"])
            return picks
        finally:
            conn.close()

    def update_rating(self, track_id: int, rating: int | None = None, loved: bool | None = None) -> dict[str, Any] | None:
        with self._write_lock:
            conn = self._connect()
            try:
                if rating is not None:
                    conn.execute("UPDATE tracks SET rating = ? WHERE id = ?", (max(0, min(5, int(rating))), track_id))
                if loved is not None:
                    conn.execute("UPDATE tracks SET loved = ? WHERE id = ?", (1 if loved else 0, track_id))
                conn.commit()
                row = conn.execute("SELECT * FROM tracks WHERE id = ?", (track_id,)).fetchone()
                return self._row_to_track(row) if row else None
            finally:
                conn.close()

    def record_play(self, track_id: int) -> None:
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute("UPDATE tracks SET play_count = play_count + 1, last_played = ? WHERE id = ?", (int(time.time()), track_id))
                conn.commit()
            finally:
                conn.close()

    def get_lyrics(self, track_id: int) -> dict[str, Any]:
        track = self.get_track(track_id)
        return read_lyrics_for_track(Path(track["path"])) if track else {"synced": [], "plain": "", "source": ""}

    def update_track_metadata(
        self,
        track_id: int,
        updates: dict[str, Any],
        art_bytes: bytes | None = None,
        apply_art_to_album: bool = False,
        embed_art_in_album: bool = True,
    ) -> dict[str, Any]:
        track = self.get_track(track_id)
        if not track:
            raise ValueError("Track not found")

        new_title = str(updates.get("title", track["title"])).strip() or track["title"]
        new_artist = str(updates.get("artist", track["artist"])).strip() or track["artist"]
        new_album_artist = str(updates.get("album_artist", track["album_artist"])).strip() or new_artist
        new_album = str(updates.get("album", track["album"])).strip() or track["album"]
        new_genre = str(updates.get("genre", track["genre"])).strip()
        raw_year = updates.get("year", track["year"])
        new_year = int(raw_year) if str(raw_year or "").isdigit() else None
        new_track_num = int(updates.get("track_num", track["track_num"]) or 0)
        new_track_total = int(updates.get("track_total", track.get("track_total", 0)) or 0)
        new_disc_num = int(updates.get("disc_num", track["disc_num"]) or 1)
        new_disc_total = int(updates.get("disc_total", track.get("disc_total", 0)) or 0)
        new_composer = str(updates.get("composer", track.get("composer", ""))).strip()
        new_comment = str(updates.get("comment", track.get("comment", ""))).strip()
        new_publisher = str(updates.get("publisher", track.get("publisher", ""))).strip()
        new_bpm = max(0, int(updates.get("bpm", track.get("bpm", 0)) or 0))
        new_rating = max(0, min(5, int(updates.get("rating", track["rating"]) or 0)))
        new_album_key = make_album_key(new_album_artist, new_album)

        new_art_hash = track["art_hash"]
        if art_bytes:
            saved_hash = save_art_to_cache(art_bytes, self.art_dir)
            if saved_hash:
                new_art_hash = saved_hash

        file_written, msg = write_track_tags(
            Path(track["path"]),
            {
                "title": new_title,
                "artist": new_artist,
                "album_artist": new_album_artist,
                "album": new_album,
                "genre": new_genre,
                "year": new_year,
                "track_num": new_track_num,
                "track_total": new_track_total,
                "disc_num": new_disc_num,
                "disc_total": new_disc_total,
                "composer": new_composer,
                "comment": new_comment,
                "publisher": new_publisher,
                "bpm": new_bpm,
                "lyrics": updates.get("lyrics"),
            },
            art_bytes=art_bytes,
        )

        new_mtime = track["date_added"]
        try:
            new_mtime = Path(track["path"]).stat().st_mtime
        except OSError:
            pass

        album_sibling_paths: list[str] = []
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute(
                    """
                    UPDATE tracks SET
                        title=?, artist=?, album_artist=?, album=?, album_key=?,
                        genre=?, year=?, track_num=?, track_total=?, disc_num=?, disc_total=?,
                        composer=?, comment=?, publisher=?, bpm=?, rating=?, art_hash=?, mtime=?
                    WHERE id=?
                    """,
                    (
                        new_title, new_artist, new_album_artist, new_album, new_album_key,
                        new_genre, new_year, new_track_num, new_track_total, new_disc_num, new_disc_total,
                        new_composer, new_comment, new_publisher, new_bpm, new_rating, new_art_hash, new_mtime, track_id,
                    ),
                )
                if art_bytes and new_art_hash and apply_art_to_album:
                    sibs = conn.execute(
                        "SELECT id, path FROM tracks WHERE album_key IN (?, ?) AND id != ?",
                        (track["album_key"], new_album_key, track_id),
                    ).fetchall()
                    album_sibling_paths = [r["path"] for r in sibs]
                    conn.execute(
                        "UPDATE tracks SET art_hash = ? WHERE album_key IN (?, ?)",
                        (new_art_hash, track["album_key"], new_album_key),
                    )
                conn.commit()
                row = conn.execute("SELECT * FROM tracks WHERE id = ?", (track_id,)).fetchone()
                updated_track = self._row_to_track(row)
            finally:
                conn.close()

        # Also save cover.jpg in album directory and embed into sibling tracks if requested
        if art_bytes and apply_art_to_album:
            folder = Path(track["path"]).parent
            if folder.is_dir():
                ext = ".png" if art_bytes.startswith(b"\x89PNG\r\n\x1a\n") else ".jpg"
                try:
                    (folder / f"cover{ext}").write_bytes(art_bytes)
                except OSError:
                    pass
            if embed_art_in_album and album_sibling_paths:
                for sp in album_sibling_paths:
                    p_sib = Path(sp)
                    if embed_art_in_file(p_sib, art_bytes):
                        try:
                            mt = p_sib.stat().st_mtime
                            with self._write_lock:
                                c = self._connect()
                                try:
                                    c.execute("UPDATE tracks SET mtime = ? WHERE path = ?", (mt, sp))
                                    c.commit()
                                finally:
                                    c.close()
                        except OSError:
                            pass

        return {"track": updated_track, "file_written": file_written, "message": msg}

    def update_album_metadata(
        self,
        album_key: str,
        updates: dict[str, Any],
        track_updates: list[dict[str, Any]] | None = None,
        art_bytes: bytes | None = None,
        save_cover_file: bool = True,
        embed_art_in_files: bool = True,
    ) -> dict[str, Any]:
        """MusicBee-style batch album metadata editor (updates SQLite + writes to every audio file)."""
        conn = self._connect()
        try:
            rows = conn.execute(
                "SELECT * FROM tracks WHERE album_key = ? ORDER BY disc_num ASC, track_num ASC, title COLLATE NOCASE ASC",
                (album_key,),
            ).fetchall()
            tracks = [self._row_to_track(r) for r in rows]
        finally:
            conn.close()

        if not tracks:
            raise ValueError("Album not found")

        per_track_map = {int(item["id"]): item for item in (track_updates or []) if "id" in item}
        new_art_hash: str | None = None
        if art_bytes:
            new_art_hash = save_art_to_cache(art_bytes, self.art_dir)

        files_written = 0
        final_album_key = album_key
        first_dir = Path(tracks[0]["path"]).parent

        for tr in tracks:
            ov = per_track_map.get(tr["id"], {})
            merged_title = str(ov.get("title", tr["title"])).strip() or tr["title"]
            merged_artist = str(ov.get("artist", updates["artist"] if updates.get("apply_artist_to_all") and "artist" in updates else tr["artist"])).strip() or tr["artist"]
            merged_album_artist = str(updates.get("album_artist", tr["album_artist"])).strip() or tr["album_artist"]
            merged_album = str(updates.get("album", tr["album"])).strip() or tr["album"]
            merged_genre = str(updates.get("genre", tr["genre"])).strip() if "genre" in updates else tr["genre"]
            if "year" in updates:
                ry = updates.get("year")
                merged_year = int(ry) if str(ry or "").isdigit() else None
            else:
                merged_year = tr["year"]
            merged_track_num = int(ov.get("track_num", tr["track_num"]) or 0)
            merged_track_total = int(updates.get("track_total", tr.get("track_total", 0)) or 0) if "track_total" in updates else tr.get("track_total", 0)
            merged_disc_num = int(ov.get("disc_num", tr["disc_num"]) or 1)
            merged_disc_total = int(updates.get("disc_total", tr.get("disc_total", 0)) or 0) if "disc_total" in updates else tr.get("disc_total", 0)
            merged_composer = str(updates.get("composer", tr.get("composer", ""))).strip() if "composer" in updates else tr.get("composer", "")
            merged_comment = str(updates.get("comment", tr.get("comment", ""))).strip() if "comment" in updates else tr.get("comment", "")
            merged_publisher = str(updates.get("publisher", tr.get("publisher", ""))).strip() if "publisher" in updates else tr.get("publisher", "")
            merged_album_key = make_album_key(merged_album_artist, merged_album)
            final_album_key = merged_album_key
            merged_art_hash = new_art_hash or tr["art_hash"]

            tag_payload: dict[str, Any] = {
                "title": merged_title,
                "artist": merged_artist,
                "album_artist": merged_album_artist,
                "album": merged_album,
                "genre": merged_genre,
                "year": merged_year,
                "track_num": merged_track_num,
                "track_total": merged_track_total,
                "disc_num": merged_disc_num,
                "disc_total": merged_disc_total,
                "composer": merged_composer,
                "comment": merged_comment,
                "publisher": merged_publisher,
            }
            ok, _ = write_track_tags(
                Path(tr["path"]),
                tag_payload,
                art_bytes=art_bytes if embed_art_in_files else None,
            )
            if ok:
                files_written += 1

            new_mtime = tr["date_added"]
            try:
                new_mtime = Path(tr["path"]).stat().st_mtime
            except OSError:
                pass

            with self._write_lock:
                c = self._connect()
                try:
                    c.execute(
                        """
                        UPDATE tracks SET
                            title=?, artist=?, album_artist=?, album=?, album_key=?,
                            genre=?, year=?, track_num=?, track_total=?, disc_num=?, disc_total=?,
                            composer=?, comment=?, publisher=?, art_hash=?, mtime=?
                        WHERE id=?
                        """,
                        (
                            merged_title, merged_artist, merged_album_artist, merged_album, merged_album_key,
                            merged_genre, merged_year, merged_track_num, merged_track_total, merged_disc_num, merged_disc_total,
                            merged_composer, merged_comment, merged_publisher, merged_art_hash, new_mtime, tr["id"],
                        ),
                    )
                    c.commit()
                finally:
                    c.close()

        saved_folder_cover = False
        if art_bytes and save_cover_file and first_dir.is_dir():
            ext = ".png" if art_bytes.startswith(b"\x89PNG\r\n\x1a\n") else ".jpg"
            try:
                (first_dir / f"cover{ext}").write_bytes(art_bytes)
                saved_folder_cover = True
            except OSError:
                pass

        return {
            "album_key": final_album_key,
            "updated_tracks": len(tracks),
            "files_written": files_written,
            "art_hash": new_art_hash,
            "saved_folder_cover": saved_folder_cover,
            "message": f"Updated {len(tracks)} track(s) ({files_written} audio files written).",
        }

    def update_album_art(
        self,
        album_key: str,
        art_bytes: bytes,
        save_cover_file: bool = True,
        embed_in_files: bool = True,
    ) -> dict[str, Any]:
        art_hash = save_art_to_cache(art_bytes, self.art_dir)
        if not art_hash:
            raise ValueError("Invalid image data")
        with self._write_lock:
            conn = self._connect()
            try:
                rows = conn.execute("SELECT id, path FROM tracks WHERE album_key = ?", (album_key,)).fetchall()
                conn.execute("UPDATE tracks SET art_hash = ? WHERE album_key = ?", (art_hash, album_key))
                conn.commit()
            finally:
                conn.close()
        saved_folder_cover = False
        embedded_files = 0
        if rows:
            first_dir = Path(rows[0]["path"]).parent
            if save_cover_file and first_dir.is_dir():
                ext = ".png" if art_bytes.startswith(b"\x89PNG\r\n\x1a\n") else ".jpg"
                try:
                    (first_dir / f"cover{ext}").write_bytes(art_bytes)
                    saved_folder_cover = True
                except OSError:
                    pass
            if embed_in_files:
                mtime_updates: list[tuple[float, int]] = []
                for r in rows:
                    p = Path(r["path"])
                    if embed_art_in_file(p, art_bytes):
                        embedded_files += 1
                        try:
                            mtime_updates.append((p.stat().st_mtime, int(r["id"])))
                        except OSError:
                            pass
                if mtime_updates:
                    with self._write_lock:
                        c = self._connect()
                        try:
                            c.executemany("UPDATE tracks SET mtime = ? WHERE id = ?", mtime_updates)
                            c.commit()
                        finally:
                            c.close()
        return {
            "art_hash": art_hash,
            "saved_folder_cover": saved_folder_cover,
            "embedded_files": embedded_files,
        }

    def get_auto_artwork_status(self) -> dict[str, Any]:
        return dict(self._art_state)

    def stop_auto_artwork(self) -> None:
        self._art_stop_event.set()

    def start_auto_artwork(
        self,
        embed_in_files: bool | None = None,
        save_cover_file: bool = True,
    ) -> bool:
        with self._art_lock:
            if self._art_state["running"]:
                return False
            self._art_stop_event.clear()
            if embed_in_files is None:
                embed_in_files = bool(self.get_settings().get("embed_fetched_art", True))
            self._art_state.update(
                {
                    "running": True,
                    "total_albums": 0,
                    "processed_albums": 0,
                    "found": 0,
                    "skipped": 0,
                    "current_album": "Finding albums missing artwork...",
                    "error": None,
                }
            )
        t = threading.Thread(
            target=self._run_auto_artwork,
            args=(bool(embed_in_files), bool(save_cover_file)),
            daemon=True,
        )
        t.start()
        return True

    def _run_auto_artwork(self, embed_in_files: bool, save_cover_file: bool) -> None:
        try:
            conn = self._connect()
            try:
                rows = conn.execute(
                    """
                    SELECT album_key, album, album_artist, MAX(art_hash) AS ah
                    FROM tracks
                    GROUP BY album_key
                    HAVING (ah IS NULL OR ah = '') AND LOWER(TRIM(album)) NOT IN ('', 'unknown album')
                    ORDER BY album_artist COLLATE NOCASE ASC, album COLLATE NOCASE ASC
                    """
                ).fetchall()
                missing = [dict(r) for r in rows]
            finally:
                conn.close()

            self._art_state["total_albums"] = len(missing)
            for idx, alb in enumerate(missing, start=1):
                if self._art_stop_event.is_set():
                    break
                self._art_state["current_album"] = f"{alb['album_artist']} — {alb['album']}"
                self._art_state["processed_albums"] = idx - 1
                try:
                    found = find_best_artwork_bytes(alb["album_artist"], alb["album"])
                    if found:
                        raw_bytes, _meta = found
                        self.update_album_art(
                            alb["album_key"],
                            raw_bytes,
                            save_cover_file=save_cover_file,
                            embed_in_files=embed_in_files,
                        )
                        self._art_state["found"] += 1
                    else:
                        self._art_state["skipped"] += 1
                except Exception:
                    self._art_state["skipped"] += 1
                self._art_state["processed_albums"] = idx
                # Gentle pacing so we never trip iTunes / MusicBrainz rate limits
                if idx < len(missing) and not self._art_stop_event.is_set():
                    time.sleep(0.35)

            self._art_state["current_album"] = ""
            self._art_state["last_finished"] = int(time.time())
        except Exception as exc:
            self._art_state["error"] = str(exc)
        finally:
            self._art_state["running"] = False

    def resolve_art_path(self, art_hash: str) -> Path | None:
        if not art_hash or not all(c in "0123456789abcdef" for c in art_hash.lower()):
            return None
        for ext in IMAGE_EXTENSIONS:
            candidate = self.art_dir / f"{art_hash}{ext}"
            if candidate.is_file():
                return candidate
        return None

    def get_playlists(self) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                """
                SELECT p.id, p.name, p.created_at, COUNT(pt.id) AS track_count, GROUP_CONCAT(DISTINCT t.art_hash) AS art_hashes
                FROM playlists p
                LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
                LEFT JOIN tracks t ON t.id = pt.track_id
                GROUP BY p.id
                ORDER BY p.name COLLATE NOCASE ASC
                """
            ).fetchall()
            return [
                {
                    "id": r["id"], "name": r["name"], "created_at": r["created_at"],
                    "track_count": r["track_count"],
                    "art_hashes": [h for h in (r["art_hashes"] or "").split(",") if h][:4],
                }
                for r in rows
            ]
        finally:
            conn.close()

    def create_playlist(self, name: str) -> dict[str, Any]:
        clean = name.strip()
        if not clean:
            raise ValueError("Playlist name cannot be empty")
        now = int(time.time())
        with self._write_lock:
            conn = self._connect()
            try:
                cur = conn.execute("INSERT INTO playlists(name, created_at) VALUES(?, ?)", (clean, now))
                conn.commit()
                return {"id": cur.lastrowid, "name": clean, "created_at": now, "track_count": 0, "art_hashes": []}
            finally:
                conn.close()

    def rename_playlist(self, playlist_id: int, name: str) -> None:
        clean = name.strip()
        if not clean:
            raise ValueError("Playlist name cannot be empty")
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute("UPDATE playlists SET name = ? WHERE id = ?", (clean, playlist_id))
                conn.commit()
            finally:
                conn.close()

    def delete_playlist(self, playlist_id: int) -> None:
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM playlists WHERE id = ?", (playlist_id,))
                conn.commit()
            finally:
                conn.close()

    def add_tracks_to_playlist(self, playlist_id: int, track_ids: list[int]) -> None:
        if not track_ids:
            return
        with self._write_lock:
            conn = self._connect()
            try:
                row = conn.execute("SELECT COALESCE(MAX(position), 0) AS max_pos FROM playlist_tracks WHERE playlist_id = ?", (playlist_id,)).fetchone()
                pos = int(row["max_pos"] or 0)
                for tid in track_ids:
                    pos += 1
                    conn.execute("INSERT INTO playlist_tracks(playlist_id, track_id, position) VALUES(?, ?, ?)", (playlist_id, int(tid), pos))
                conn.commit()
            finally:
                conn.close()

    def remove_track_from_playlist(self, playlist_id: int, track_id: int) -> None:
        with self._write_lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?", (playlist_id, track_id))
                conn.commit()
            finally:
                conn.close()
