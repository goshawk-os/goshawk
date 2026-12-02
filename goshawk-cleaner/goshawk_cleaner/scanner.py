"""Vulture — Safe System Scanner, Cleaner, Smart Cookie Manager & Quick Uninstaller.

All filesystem deletions are strictly confined to explicit allowlisted user cache, trash,
and browser profile paths. Privileged system operations (package caches, orphan packages,
systemd journal vacuum, SSD trim, and package removal) are delegated to the audited
Polkit-protected helper `/usr/local/bin/vulture-helper` via list-form subprocess
calls (never shell=True).
"""

from __future__ import annotations

import configparser
import json
import os
import re
import shutil
import sqlite3
import subprocess
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Optional


# ---------------------------------------------------------------------------
# Configuration & Constants
# ---------------------------------------------------------------------------

def _resolve_helper_path() -> Path:
    for p in (
        Path("/usr/local/bin/vulture-helper"),
        Path("/usr/local/bin/goshawk-cleaner-helper"),
        Path(__file__).resolve().parent.parent / "bin" / "goshawk-cleaner-helper",
    ):
        if p.exists():
            return p
    return Path("/usr/local/bin/vulture-helper")


HELPER_PATH = _resolve_helper_path()
CONFIG_DIR = Path.home() / ".config" / "vulture"
LEGACY_CONFIG_FILE = Path.home() / ".config" / "goshawk-cleaner" / "settings.json"
CONFIG_FILE = CONFIG_DIR / "settings.json"
if not CONFIG_FILE.exists() and LEGACY_CONFIG_FILE.exists():
    try:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(LEGACY_CONFIG_FILE, CONFIG_FILE)
    except OSError:
        pass

DEFAULT_KEEP_COOKIE_DOMAINS: list[str] = [
    "google.com",
    "youtube.com",
    "gmail.com",
    "github.com",
    "microsoft.com",
    "live.com",
    "apple.com",
    "steampowered.com",
    "steamcommunity.com",
    "discord.com",
    "reddit.com",
    "wikipedia.org",
    "bbc.co.uk",
    "goshawk-os.com",
    "mydesktop.club",
    "proton.me",
    "amazon.com",
    "amazon.co.uk",
    "paypal.com",
]

# Essential Goshawk OS / Linux packages that must NEVER be shown for quick uninstall
PROTECTED_PACKAGES: set[str] = {
    "base",
    "base-devel",
    "glibc",
    "gcc-libs",
    "bash",
    "coreutils",
    "filesystem",
    "systemd",
    "systemd-sysvcompat",
    "pacman",
    "pacman-contrib",
    "archlinux-keyring",
    "cachyos-keyring",
    "sudo",
    "polkit",
    "polkit-kde-agent",
    "dbus",
    "dbus-broker",
    "linux",
    "linux-lts",
    "linux-cachyos",
    "linux-cachyos-headers",
    "linux-cachyos-nvidia-open",
    "linux-firmware",
    "mkinitcpio",
    "grub",
    "efibootmgr",
    "networkmanager",
    "pipewire",
    "pipewire-pulse",
    "wireplumber",
    "plasma-desktop",
    "plasma-workspace",
    "kwin",
    "sddm",
    "qt6-base",
    "qt6-wayland",
    "python",
    "python-pyqt6",
    "flatpak",
    "breeze",
    "konsole",
    "dolphin",
    "vulture",
    "goshawk-cleaner",
}

PROTECTED_CACHE_ENTRIES: set[str] = {
    "vulture.log",
    "goshawk-cleaner.log",
    "goshawk-control-centre.log",
    "fontconfig",
    "mesa_shader_cache",
    "mesa_shader_cache_db",
    "nvidia",
    "dconf",
    "ibus",
    "ksycoca6",
    "kioexec",
    "pipewire",
    "wireplumber",
    "gstreamer-1.0",
    "xcompose",
    "icon-cache.kcache",
    "qmlcache",
    "lyrebird",
}

PROTECTED_CACHE_PREFIXES: tuple[str, ...] = (
    "ksycoca",
    "plasma_theme",
    "plasma-svgelements",
    "plasma_",
    "icon-cache",
    "qtshadercache",
    "qt_compose_cache",
    "qmlcache",
    "mesa_shader_cache",
    "radv_builtin_shaders",
    "goshawk-",
    "kwin",
    "sddm",
)

BROWSER_CACHE_DIR_NAMES: set[str] = {
    "BraveSoftware",
    "google-chrome",
    "chromium",
    "vivaldi",
    "microsoft-edge",
    "mozilla",
    "librewolf",
    "zen",
}


def _should_skip_user_cache_entry(name: str) -> bool:
    if name in PROTECTED_CACHE_ENTRIES or name in BROWSER_CACHE_DIR_NAMES or name in ("thumbnails", "yay", "paru"):
        return True
    low = name.lower()
    return any(low.startswith(pref.lower()) for pref in PROTECTED_CACHE_PREFIXES)

PKG_NAME_RE = re.compile(r"^[a-zA-Z0-9@._+-]{1,128}$")
FLATPAK_ID_RE = re.compile(r"^[a-zA-Z0-9._-]{3,160}$")


# ---------------------------------------------------------------------------
# Data Models
# ---------------------------------------------------------------------------

@dataclass
class CleanCategory:
    key: str
    title: str
    subtitle: str
    group: str  # "everyday" | "system" | "browser"
    estimated_bytes: int = 0
    item_count: int = 0
    requires_admin: bool = False
    default_checked: bool = True
    details: list[str] = field(default_factory=list)


@dataclass
class BrowserProfile:
    browser_id: str
    browser_name: str
    engine: str  # "chromium" | "firefox"
    profile_name: str
    profile_dir: Path
    cache_dirs: list[Path] = field(default_factory=list)
    history_db: Optional[Path] = None
    cookies_db: Optional[Path] = None
    process_names: list[str] = field(default_factory=list)
    cache_bytes: int = 0
    cache_files: int = 0
    history_bytes: int = 0
    history_entries: int = 0
    total_cookies: int = 0
    kept_cookies: int = 0
    removable_cookies: int = 0
    is_running: bool = False


@dataclass
class InstalledApp:
    pkg_id: str
    display_name: str
    description: str
    source: str  # "pacman" | "flatpak"
    size_bytes: int
    version: str = ""
    icon_name: str = ""


@dataclass
class StartupItem:
    name: str
    comment: str
    exec_cmd: str
    desktop_file: Path
    user_override_file: Path
    enabled: bool
    is_system: bool


@dataclass
class CleanReport:
    freed_bytes: int = 0
    items_removed: int = 0
    summary_lines: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Helpers: Formatting, Settings & Safe Filesystem Operations
# ---------------------------------------------------------------------------

def format_bytes(num_bytes: int) -> str:
    value = float(max(0, num_bytes))
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if value < 1024.0 or unit == "TB":
            if unit in ("B", "KB"):
                return f"{int(round(value))} {unit}"
            return f"{value:.1f} {unit}"
        value /= 1024.0
    return "0 B"


def load_settings() -> dict:
    defaults = {
        "cookie_mode": "keep_useful",  # "keep_useful" | "keep_all" | "clear_all"
        "keep_cookie_domains": list(DEFAULT_KEEP_COOKIE_DOMAINS),
        "browser_clean_cache": True,
        "browser_clean_history": True,
    }
    if CONFIG_FILE.exists():
        try:
            raw = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                merged = dict(defaults)
                if raw.get("cookie_mode") in ("keep_useful", "keep_all", "clear_all"):
                    merged["cookie_mode"] = raw["cookie_mode"]
                domains = raw.get("keep_cookie_domains")
                if isinstance(domains, list):
                    cleaned = []
                    for d in domains:
                        norm = normalize_domain(str(d))
                        if norm and norm not in cleaned:
                            cleaned.append(norm)
                    merged["keep_cookie_domains"] = cleaned
                merged["browser_clean_cache"] = bool(raw.get("browser_clean_cache", True))
                merged["browser_clean_history"] = bool(raw.get("browser_clean_history", True))
                return merged
        except (OSError, ValueError):
            pass
    return defaults


def save_settings(settings: dict) -> None:
    try:
        CONFIG_DIR.mkdir(parents=True, exist_ok=True)
        CONFIG_FILE.write_text(json.dumps(settings, indent=2), encoding="utf-8")
    except OSError:
        pass


def normalize_domain(raw: str) -> str:
    text = raw.strip().lower()
    text = re.sub(r"^https?://", "", text)
    text = text.split("/", 1)[0].split(":", 1)[0]
    text = text.lstrip(".")
    if text.startswith("www."):
        text = text[4:]
    if not text or "." not in text or len(text) > 120:
        return ""
    if not re.match(r"^[a-z0-9.-]+$", text):
        return ""
    return text


def domain_matches_keep_list(host_key: str, keep_domains: list[str]) -> bool:
    host = (host_key or "").strip().lower().lstrip(".")
    if not host:
        return False
    for allowed in keep_domains:
        d = allowed.strip().lower().lstrip(".")
        if not d:
            continue
        if host == d or host.endswith("." + d):
            return True
    return False


def _is_within(path: Path, allowed_root: Path) -> bool:
    try:
        resolved = path.resolve(strict=False)
        root = allowed_root.resolve(strict=False)
        return resolved == root or str(resolved).startswith(str(root) + os.sep)
    except OSError:
        return False


def measure_path(path: Path, max_files: int = 25000) -> tuple[int, int]:
    """Safely measure total bytes and file count without following symlinks."""
    total_bytes = 0
    count = 0
    if not path.exists() and not path.is_symlink():
        return 0, 0
    if path.is_symlink() or path.is_file():
        try:
            st = path.lstat()
            return st.st_size, 1
        except OSError:
            return 0, 0
    stack = [path]
    while stack:
        current = stack.pop()
        try:
            with os.scandir(current) as it:
                for entry in it:
                    count += 1
                    if count > max_files:
                        return total_bytes, count
                    try:
                        if entry.is_symlink() or entry.is_file(follow_symlinks=False):
                            total_bytes += entry.stat(follow_symlinks=False).st_size
                        elif entry.is_dir(follow_symlinks=False):
                            stack.append(Path(entry.path))
                    except OSError:
                        continue
        except OSError:
            continue
    return total_bytes, count


def _rmtree_readonly_safe(path: Path, allowed_root: Path) -> None:
    """Remove a directory tree safely inside allowed_root, handling read-only cache files."""
    if not _is_within(path, allowed_root):
        return

    def _handle_err(func, fpath, _exc_info):
        try:
            target = Path(fpath)
            if _is_within(target, allowed_root) and not target.is_symlink():
                os.chmod(target, 0o700 if target.is_dir() else 0o600)
                func(fpath)
        except OSError:
            pass

    shutil.rmtree(path, onerror=_handle_err)


def safe_clear_directory(
    target_dir: Path,
    allowed_root: Path,
    skip_names: Optional[set[str]] = None,
    skip_predicate: Optional[Callable[[str], bool]] = None,
) -> tuple[int, int]:
    """Delete contents inside target_dir while keeping target_dir itself intact."""
    if not target_dir.exists() or target_dir.is_symlink():
        return 0, 0
    if not _is_within(target_dir, allowed_root):
        return 0, 0

    freed = 0
    removed = 0
    skip = skip_names or set()
    try:
        entries = list(os.scandir(target_dir))
    except OSError:
        return 0, 0

    for entry in entries:
        if entry.name in skip or (skip_predicate and skip_predicate(entry.name)):
            continue
        p = Path(entry.path)
        if not _is_within(p, allowed_root):
            continue
        size_before, cnt_before = measure_path(p)
        try:
            if entry.is_symlink() or entry.is_file(follow_symlinks=False):
                try:
                    p.unlink(missing_ok=True)
                except PermissionError:
                    try:
                        os.chmod(p, 0o600)
                        p.unlink(missing_ok=True)
                    except OSError:
                        pass
            elif entry.is_dir(follow_symlinks=False):
                _rmtree_readonly_safe(p, allowed_root)
        except OSError:
            pass
        size_after, cnt_after = measure_path(p) if (p.exists() or p.is_symlink()) else (0, 0)
        freed += max(0, size_before - size_after)
        removed += max(0, cnt_before - cnt_after)
    return freed, removed


def is_process_running(names: list[str]) -> bool:
    if not names:
        return False
    lowered = {n.lower() for n in names}
    proc_root = Path("/proc")
    if not proc_root.exists():
        return False
    try:
        for entry in os.scandir(proc_root):
            if not entry.name.isdigit():
                continue
            comm = Path(entry.path) / "comm"
            try:
                pname = comm.read_text(encoding="utf-8", errors="ignore").strip().lower()
                if pname in lowered:
                    return True
            except OSError:
                continue
    except OSError:
        return False
    return False


def get_disk_and_memory_health() -> dict:
    """Return plain-English disk and RAM numbers for the home drive."""
    home = Path.home()
    try:
        usage = shutil.disk_usage(home)
        disk_total = usage.total
        disk_used = usage.used
        disk_free = usage.free
        disk_pct = int(round((disk_used / disk_total) * 100)) if disk_total else 0
    except OSError:
        disk_total = disk_used = disk_free = disk_pct = 0

    mem_total = 0
    mem_avail = 0
    try:
        for line in Path("/proc/meminfo").read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("MemTotal:"):
                mem_total = int(line.split()[1]) * 1024
            elif line.startswith("MemAvailable:"):
                mem_avail = int(line.split()[1]) * 1024
    except (OSError, ValueError):
        pass
    mem_used = max(0, mem_total - mem_avail)
    mem_pct = int(round((mem_used / mem_total) * 100)) if mem_total else 0

    return {
        "disk_total": disk_total,
        "disk_used": disk_used,
        "disk_free": disk_free,
        "disk_pct": disk_pct,
        "mem_total": mem_total,
        "mem_used": mem_used,
        "mem_avail": mem_avail,
        "mem_pct": mem_pct,
    }


# ---------------------------------------------------------------------------
# Browser Detection & Smart Cookie Analysis / Cleaning
# ---------------------------------------------------------------------------

def _chromium_browsers(home: Path) -> list[tuple[str, str, Path, Path, list[str]]]:
    cfg = home / ".config"
    cache = home / ".cache"
    return [
        ("brave", "Brave Browser", cfg / "BraveSoftware" / "Brave-Browser", cache / "BraveSoftware" / "Brave-Browser", ["brave"]),
        ("chrome", "Google Chrome", cfg / "google-chrome", cache / "google-chrome", ["chrome"]),
        ("chromium", "Chromium", cfg / "chromium", cache / "chromium", ["chromium"]),
        ("vivaldi", "Vivaldi", cfg / "vivaldi", cache / "vivaldi", ["vivaldi-bin"]),
        ("edge", "Microsoft Edge", cfg / "microsoft-edge", cache / "microsoft-edge", ["msedge"]),
    ]


def _firefox_browsers(home: Path) -> list[tuple[str, str, Path, Path, list[str]]]:
    return [
        ("firefox", "Firefox", home / ".mozilla" / "firefox", home / ".cache" / "mozilla" / "firefox", ["firefox", "firefox-bin"]),
        ("librewolf", "LibreWolf", home / ".librewolf", home / ".cache" / "librewolf", ["librewolf"]),
        ("zen", "Zen Browser", home / ".zen", home / ".cache" / "zen", ["zen-bin", "zen"]),
    ]


def _inspect_cookies_db(db_path: Path, engine: str, keep_domains: list[str]) -> tuple[int, int, int]:
    """Return (total_cookies, kept_cookies, removable_cookies) via read-only snapshot."""
    if not db_path.exists():
        return 0, 0, 0
    col = "host_key" if engine == "chromium" else "host"
    table = "cookies" if engine == "chromium" else "moz_cookies"
    try:
        conn = sqlite3.connect(f"file:{db_path}?mode=ro&immutable=1", uri=True, timeout=1.5)
        try:
            cur = conn.execute(f"SELECT {col} FROM {table}")
            total = 0
            kept = 0
            for (host,) in cur:
                total += 1
                if domain_matches_keep_list(str(host or ""), keep_domains):
                    kept += 1
            return total, kept, max(0, total - kept)
        finally:
            conn.close()
    except sqlite3.Error:
        return 0, 0, 0


def _inspect_history_db(db_path: Path, engine: str) -> tuple[int, int]:
    """Return (history_entry_count, reclaimable_bytes) via read-only snapshot."""
    if not db_path.exists():
        return 0, 0
    table = "visits" if engine == "chromium" else "moz_historyvisits"
    try:
        conn = sqlite3.connect(f"file:{db_path}?mode=ro&immutable=1", uri=True, timeout=1.5)
        try:
            row = conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()
            entries = int(row[0]) if row else 0
            if entries <= 0:
                return 0, 0
            # Only report history size as reclaimable when visit rows actually exist
            return entries, db_path.stat().st_size
        finally:
            conn.close()
    except (sqlite3.Error, OSError):
        return 0, 0


def scan_browsers(keep_domains: list[str]) -> list[BrowserProfile]:
    home = Path.home()
    profiles: list[BrowserProfile] = []

    # Chromium-family browsers
    for bid, bname, cfg_root, cache_root, procs in _chromium_browsers(home):
        if not cfg_root.exists():
            continue
        running = is_process_running(procs)
        candidate_dirs: list[Path] = []
        default_dir = cfg_root / "Default"
        if default_dir.is_dir():
            candidate_dirs.append(default_dir)
        try:
            for item in sorted(cfg_root.iterdir()):
                if item.is_dir() and item.name.startswith("Profile "):
                    candidate_dirs.append(item)
        except OSError:
            pass

        for pdir in candidate_dirs:
            cache_dirs = [
                cache_root / pdir.name / "Cache",
                cache_root / pdir.name / "Code Cache",
                pdir / "Cache",
                pdir / "Code Cache",
                pdir / "GPUCache",
                pdir / "Service Worker" / "CacheStorage",
            ]
            existing_caches = [d for d in cache_dirs if d.exists() and d.is_dir()]
            cache_bytes = 0
            cache_files = 0
            for d in existing_caches:
                b, c = measure_path(d)
                cache_bytes += b
                cache_files += c

            history_db = pdir / "History"
            history_entries, history_bytes = _inspect_history_db(history_db, "chromium")

            cookies_db = pdir / "Cookies"
            if not cookies_db.exists() and (pdir / "Network" / "Cookies").exists():
                cookies_db = pdir / "Network" / "Cookies"
            total_c, kept_c, rem_c = _inspect_cookies_db(cookies_db, "chromium", keep_domains)

            profiles.append(
                BrowserProfile(
                    browser_id=bid,
                    browser_name=bname,
                    engine="chromium",
                    profile_name=pdir.name,
                    profile_dir=pdir,
                    cache_dirs=existing_caches,
                    history_db=history_db if history_db.exists() else None,
                    cookies_db=cookies_db if cookies_db.exists() else None,
                    process_names=procs,
                    cache_bytes=cache_bytes,
                    cache_files=cache_files,
                    history_bytes=history_bytes,
                    history_entries=history_entries,
                    total_cookies=total_c,
                    kept_cookies=kept_c,
                    removable_cookies=rem_c,
                    is_running=running,
                )
            )

    # Firefox-family browsers
    for bid, bname, cfg_root, cache_root, procs in _firefox_browsers(home):
        if not cfg_root.exists():
            continue
        running = is_process_running(procs)
        try:
            subdirs = [d for d in sorted(cfg_root.iterdir()) if d.is_dir() and (d / "places.sqlite").exists()]
        except OSError:
            subdirs = []

        for pdir in subdirs:
            cache_dirs = [
                cache_root / pdir.name / "cache2",
                cache_root / pdir.name / "startupCache",
                pdir / "cache2",
            ]
            existing_caches = [d for d in cache_dirs if d.exists() and d.is_dir()]
            cache_bytes = 0
            cache_files = 0
            for d in existing_caches:
                b, c = measure_path(d)
                cache_bytes += b
                cache_files += c

            history_db = pdir / "places.sqlite"
            history_entries, history_bytes = _inspect_history_db(history_db, "firefox")

            cookies_db = pdir / "cookies.sqlite"
            total_c, kept_c, rem_c = _inspect_cookies_db(cookies_db, "firefox", keep_domains)

            profiles.append(
                BrowserProfile(
                    browser_id=bid,
                    browser_name=bname,
                    engine="firefox",
                    profile_name=pdir.name,
                    profile_dir=pdir,
                    cache_dirs=existing_caches,
                    history_db=history_db if history_db.exists() else None,
                    cookies_db=cookies_db if cookies_db.exists() else None,
                    process_names=procs,
                    cache_bytes=cache_bytes,
                    cache_files=cache_files,
                    history_bytes=history_bytes,
                    history_entries=history_entries,
                    total_cookies=total_c,
                    kept_cookies=kept_c,
                    removable_cookies=rem_c,
                    is_running=running,
                )
            )

    return profiles


def clean_browser_profile(
    profile: BrowserProfile,
    clean_cache: bool,
    clean_history: bool,
    cookie_mode: str,
    keep_domains: list[str],
) -> tuple[int, int, list[str]]:
    """Clean one browser profile cleanly. Returns (freed_bytes, items_removed, warnings)."""
    freed = 0
    removed = 0
    warnings: list[str] = []
    home = Path.home()

    if clean_cache:
        for cdir in profile.cache_dirs:
            root = home / ".cache" if _is_within(cdir, home / ".cache") else profile.profile_dir
            b, c = safe_clear_directory(cdir, root)
            freed += b
            removed += c

    needs_db_write = clean_history or cookie_mode in ("keep_useful", "clear_all")
    if needs_db_write and is_process_running(profile.process_names):
        warnings.append(
            f"{profile.browser_name} is currently open — close it first to clear its history or cookies."
        )
        return freed, removed, warnings

    if clean_history and profile.history_db and profile.history_db.exists():
        before = profile.history_db.stat().st_size
        try:
            conn = sqlite3.connect(str(profile.history_db), timeout=3.0)
            try:
                if profile.engine == "chromium":
                    for tbl in ("visits", "visit_source", "urls", "downloads", "downloads_url_chains", "keyword_search_terms"):
                        try:
                            conn.execute(f"DELETE FROM {tbl}")
                        except sqlite3.Error:
                            pass
                else:
                    for sql in (
                        "DELETE FROM moz_historyvisits",
                        "DELETE FROM moz_inputhistory",
                        "DELETE FROM moz_places WHERE id NOT IN (SELECT fk FROM moz_bookmarks WHERE fk IS NOT NULL)",
                    ):
                        try:
                            conn.execute(sql)
                        except sqlite3.Error:
                            pass
                conn.commit()
                try:
                    conn.execute("VACUUM")
                except sqlite3.Error:
                    pass
                removed += 1
            finally:
                conn.close()
            after = profile.history_db.stat().st_size
            freed += max(0, before - after)
        except sqlite3.Error as exc:
            warnings.append(f"Could not clean history in {profile.browser_name}: {exc}")

    if cookie_mode in ("keep_useful", "clear_all") and profile.cookies_db and profile.cookies_db.exists():
        before = profile.cookies_db.stat().st_size
        col = "host_key" if profile.engine == "chromium" else "host"
        table = "cookies" if profile.engine == "chromium" else "moz_cookies"
        try:
            conn = sqlite3.connect(str(profile.cookies_db), timeout=3.0)
            try:
                if cookie_mode == "clear_all":
                    cur = conn.execute(f"DELETE FROM {table}")
                    removed += max(0, cur.rowcount)
                else:
                    rows = conn.execute(f"SELECT rowid, {col} FROM {table}").fetchall()
                    to_delete = [
                        (rid,)
                        for rid, host in rows
                        if not domain_matches_keep_list(str(host or ""), keep_domains)
                    ]
                    if to_delete:
                        conn.executemany(f"DELETE FROM {table} WHERE rowid = ?", to_delete)
                        removed += len(to_delete)
                conn.commit()
                try:
                    conn.execute("VACUUM")
                except sqlite3.Error:
                    pass
            finally:
                conn.close()
            after = profile.cookies_db.stat().st_size
            freed += max(0, before - after)
        except sqlite3.Error as exc:
            warnings.append(f"Could not clean cookies in {profile.browser_name}: {exc}")

    return freed, removed, warnings


# ---------------------------------------------------------------------------
# System Scan Categories
# ---------------------------------------------------------------------------

def _get_orphan_packages() -> list[str]:
    if not shutil.which("pacman"):
        return []
    try:
        proc = subprocess.run(
            ["pacman", "-Qtdq"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if proc.returncode != 0:
            return []
        return [
            line.strip()
            for line in proc.stdout.splitlines()
            if line.strip() and line.strip() not in PROTECTED_PACKAGES
        ]
    except (OSError, subprocess.SubprocessError):
        return []


def _get_unused_flatpaks() -> list[str]:
    if not shutil.which("flatpak"):
        return []
    try:
        proc = subprocess.run(
            ["flatpak", "uninstall", "--unused", "--assumeno"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        lines = []
        for raw in (proc.stdout + "\n" + proc.stderr).splitlines():
            s = raw.strip()
            if re.match(r"^\d+\.\s+\S+", s):
                lines.append(s)
        return lines
    except (OSError, subprocess.SubprocessError):
        return []


def _estimate_journal_bytes() -> int:
    if not shutil.which("journalctl"):
        return 0
    try:
        proc = subprocess.run(
            ["journalctl", "--disk-usage"],
            capture_output=True,
            text=True,
            timeout=8,
            check=False,
        )
        m = re.search(r"take up\s+([\d.]+)\s*([KMGTP]?)", proc.stdout)
        if not m:
            return 0
        val = float(m.group(1))
        unit = m.group(2).upper()
        mult = {"": 1, "K": 1024, "M": 1024**2, "G": 1024**3, "T": 1024**4}.get(unit, 1)
        total = int(val * mult)
        # We vacuum down to 100 MB, so reclaimable is anything over 100 MB
        return max(0, total - 100 * 1024 * 1024)
    except (OSError, subprocess.SubprocessError, ValueError):
        return 0


def _find_broken_shortcuts() -> list[Path]:
    apps_dir = Path.home() / ".local" / "share" / "applications"
    broken: list[Path] = []
    if not apps_dir.exists():
        return broken
    for f in apps_dir.glob("*.desktop"):
        try:
            text = f.read_text(encoding="utf-8", errors="ignore")
            for line in text.splitlines():
                if line.startswith("Exec="):
                    cmd = line.split("=", 1)[1].strip().strip('"').split()[0]
                    if cmd.startswith("/") and not Path(cmd).exists():
                        broken.append(f)
                    break
        except (OSError, IndexError):
            continue
    return broken


def _parse_paccache_dry_run(args: list[str]) -> tuple[int, int]:
    """Run paccache in read-only dry-run mode and return (reclaimable_bytes, candidate_count)."""
    if not shutil.which("paccache"):
        return 0, 0
    env = dict(os.environ)
    env["LANG"] = "C"
    env["LC_ALL"] = "C"
    try:
        proc = subprocess.run(
            ["paccache", *args],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
            env=env,
        )
        out = (proc.stdout or "") + "\n" + (proc.stderr or "")
        if "no candidate packages found" in out.lower():
            return 0, 0
        m = re.search(
            r"(\d+)\s+candidates?\s+\(disk space saved:\s*([\d.]+)\s*([KMGTP]?i?B)\)",
            out,
            re.IGNORECASE,
        )
        if not m:
            return 0, 0
        cand_count = int(m.group(1))
        saved_bytes = _parse_pacman_size(f"{m.group(2)} {m.group(3)}")
        return saved_bytes, cand_count
    except (OSError, subprocess.SubprocessError, ValueError):
        return 0, 0


def _estimate_paccache_reclaimable() -> tuple[int, int]:
    """Return exact (bytes, file_count) that clean-paccache (-rk1 and -ruk0) will remove."""
    if not Path("/var/cache/pacman/pkg").exists():
        return 0, 0
    b1, c1 = _parse_paccache_dry_run(["-dk1"])
    b2, c2 = _parse_paccache_dry_run(["-duk0"])
    return b1 + b2, c1 + c2


def scan_all_categories(settings: dict) -> tuple[list[CleanCategory], list[BrowserProfile]]:
    """Scan the whole system safely (read-only) and return all cleanable categories + browsers."""
    home = Path.home()
    categories: list[CleanCategory] = []

    # 1. Recycle Bin / Trash
    trash_files = home / ".local" / "share" / "Trash" / "files"
    trash_bytes, trash_count = measure_path(trash_files)
    categories.append(
        CleanCategory(
            key="trash",
            title="Empty Recycle Bin (Trash)",
            subtitle="Permanently clears files and folders you already deleted.",
            group="everyday",
            estimated_bytes=trash_bytes,
            item_count=trash_count,
            requires_admin=False,
            default_checked=(trash_bytes > 0 or trash_count > 0),
        )
    )

    # 2. Thumbnail Previews
    thumb_dir = home / ".cache" / "thumbnails"
    thumb_bytes, thumb_count = measure_path(thumb_dir)
    categories.append(
        CleanCategory(
            key="thumbnails",
            title="Old Picture & Video Thumbnails",
            subtitle="Safe preview copies created by the file manager — rebuilt automatically as needed.",
            group="everyday",
            estimated_bytes=thumb_bytes,
            item_count=thumb_count,
            requires_admin=False,
            default_checked=(thumb_bytes > 0 or thumb_count > 0),
        )
    )

    # 3. Unneeded Temporary & App Cache Files
    cache_root = home / ".cache"
    cache_bytes = 0
    cache_count = 0
    if cache_root.exists():
        try:
            for entry in os.scandir(cache_root):
                if _should_skip_user_cache_entry(entry.name):
                    continue
                b, c = measure_path(Path(entry.path), max_files=6000)
                cache_bytes += b
                cache_count += c
        except OSError:
            pass
    # Also user-owned stale files in /tmp older than 24 hours
    uid = os.getuid()
    cutoff = time.time() - 86400
    tmp_dir = Path("/tmp")
    if tmp_dir.exists():
        try:
            for entry in os.scandir(tmp_dir):
                try:
                    st = entry.stat(follow_symlinks=False)
                    if st.st_uid == uid and st.st_mtime < cutoff and not entry.name.startswith((".X", "dbus", "ssh", "gpg", "wayland", "plasma", "sddm")):
                        b, c = measure_path(Path(entry.path), max_files=1000)
                        cache_bytes += b
                        cache_count += c
                except OSError:
                    continue
        except OSError:
            pass

    categories.append(
        CleanCategory(
            key="temp_cache",
            title="Temporary & App Cache Files",
            subtitle="Scratch files left behind by everyday programs (your documents and settings stay untouched).",
            group="everyday",
            estimated_bytes=cache_bytes,
            item_count=cache_count,
            requires_admin=False,
            default_checked=(cache_bytes > 0 or cache_count > 0),
        )
    )

    # 4. Browser Data (Cache + History + Smart Cookie Choice)
    keep_domains = settings.get("keep_cookie_domains", DEFAULT_KEEP_COOKIE_DOMAINS)
    browsers = scan_browsers(keep_domains)
    cookie_mode = settings.get("cookie_mode", "keep_useful")
    clean_b_cache = bool(settings.get("browser_clean_cache", True))
    clean_b_hist = bool(settings.get("browser_clean_history", True))

    browser_bytes = 0
    browser_items = 0
    browser_details: list[str] = []
    open_browsers: list[str] = []
    for bp in browsers:
        if clean_b_cache:
            browser_bytes += bp.cache_bytes
            browser_items += bp.cache_files
        if clean_b_hist and bp.history_entries > 0:
            browser_bytes += bp.history_bytes
            browser_items += bp.history_entries
        if cookie_mode == "keep_useful":
            browser_items += bp.removable_cookies
        elif cookie_mode == "clear_all":
            browser_items += bp.total_cookies

        if bp.is_running and bp.browser_name not in open_browsers:
            open_browsers.append(bp.browser_name)

        bits = [f"{format_bytes(bp.cache_bytes)} cache"]
        if clean_b_hist:
            bits.append(f"{bp.history_entries} history" if bp.history_entries else "history clean")
        if cookie_mode == "keep_useful":
            bits.append(f"keeping {bp.kept_cookies} useful cookies, {bp.removable_cookies} removable")
        elif cookie_mode == "clear_all":
            bits.append(f"{bp.total_cookies} cookies to clear")
        else:
            bits.append("keeping all cookies")
        if bp.is_running:
            bits.append("currently open — close to clean history/cookies")
        browser_details.append(f"{bp.browser_name} ({', '.join(bits)})")

    cookie_summary = {
        "keep_useful": "Keeping your useful sign-in cookies while removing tracking cookies.",
        "keep_all": "Keeping all cookies so you stay signed in everywhere.",
        "clear_all": "Clearing all website cookies for a completely fresh start.",
    }.get(cookie_mode, "")
    if open_browsers:
        cookie_summary += f" Close {', '.join(open_browsers)} first to clear history & cookies."

    categories.append(
        CleanCategory(
            key="browsers",
            title="Web Browser Junk, History & Cookies",
            subtitle=cookie_summary if browsers else "No supported browser profiles found yet.",
            group="browser",
            estimated_bytes=browser_bytes,
            item_count=browser_items,
            requires_admin=False,
            default_checked=(browser_bytes > 0 or browser_items > 0),
            details=browser_details,
        )
    )

    # 5. Old Package Installers & Build Leftovers (exact paccache dry-run + yay/paru cache)
    pkg_cache_bytes, pkg_cache_count = _estimate_paccache_reclaimable()
    for aur_dir in (home / ".cache" / "yay", home / ".cache" / "paru"):
        if aur_dir.exists():
            b, c = measure_path(aur_dir)
            pkg_cache_bytes += b
            pkg_cache_count += c

    categories.append(
        CleanCategory(
            key="pkg_cache",
            title="Old Software Installers & Build Leftovers",
            subtitle=(
                "Removes old downloaded setup files while keeping the latest backup copy for safety."
                if (pkg_cache_bytes > 0 or pkg_cache_count > 0)
                else "No old setup files left — only your latest safety backups remain."
            ),
            group="system",
            estimated_bytes=pkg_cache_bytes,
            item_count=pkg_cache_count,
            requires_admin=True,
            default_checked=(pkg_cache_bytes > 0 or pkg_cache_count > 0),
        )
    )

    # 6. Obsolete Leftover Code (Orphan Packages & Unused Flatpak Runtimes)
    orphans = _get_orphan_packages()
    unused_flatpaks = _get_unused_flatpaks()
    orphan_count = len(orphans) + len(unused_flatpaks)
    # Estimate ~18 MB average per orphan/runtime if we don't query every size
    orphan_est_bytes = len(orphans) * 12 * 1024 * 1024 + len(unused_flatpaks) * 85 * 1024 * 1024
    categories.append(
        CleanCategory(
            key="obsolete_code",
            title="Obsolete Leftover Code & Unused Libraries",
            subtitle=(
                f"Found {len(orphans)} unused system libraries and {len(unused_flatpaks)} unused app runtimes."
                if orphan_count
                else "No leftover libraries found — your system is already tidy."
            ),
            group="system",
            estimated_bytes=orphan_est_bytes,
            item_count=orphan_count,
            requires_admin=bool(orphans),
            default_checked=orphan_count > 0,
            details=orphans[:15] + unused_flatpaks[:10],
        )
    )

    # 7. Old System Logs & Crash Reports
    journal_bytes = _estimate_journal_bytes()
    coredump_bytes, coredump_count = measure_path(Path("/var/lib/systemd/coredump"))
    categories.append(
        CleanCategory(
            key="system_logs",
            title="Old System Logs & Crash Reports",
            subtitle="Trims logs older than 7 days and clears old crash dumps (keeps recent logs for support).",
            group="system",
            estimated_bytes=journal_bytes + coredump_bytes,
            item_count=coredump_count + (1 if journal_bytes > 0 else 0),
            requires_admin=True,
            default_checked=(journal_bytes + coredump_bytes) > 0,
        )
    )

    # 8. Broken App Shortcuts & Recent File List
    broken = _find_broken_shortcuts()
    recent_file = home / ".local" / "share" / "recently-used.xbel"
    recent_size = recent_file.stat().st_size if recent_file.exists() else 0
    categories.append(
        CleanCategory(
            key="broken_shortcuts",
            title="Broken App Shortcuts & Recent File History",
            subtitle=(
                f"{len(broken)} broken shortcut(s) pointing to removed apps, plus recent file list."
                if broken
                else "Clears your recent-files list and removes any dead app shortcuts."
            ),
            group="everyday",
            estimated_bytes=recent_size + len(broken) * 1024,
            item_count=len(broken) + (1 if recent_file.exists() else 0),
            requires_admin=False,
            default_checked=False,
            details=[b.name for b in broken],
        )
    )

    return categories, browsers


# ---------------------------------------------------------------------------
# Cleaning Execution
# ---------------------------------------------------------------------------

def run_privileged_helper(args: list[str], timeout: int = 240) -> tuple[bool, str]:
    """Run audited root helper via pkexec (never shell=True).

    Uses ``pkexec --disable-internal-agent`` with detached stdin/session so launching
    Goshawk Cleaner from a terminal never causes pkexec to hang on a hidden TTY
    password prompt, and safely handles PermissionError when signalling setuid pkexec
    if a command exceeds its timeout.
    """
    helper = _resolve_helper_path()
    if not helper.exists():
        return False, "Privileged helper is not installed yet — please run ./install.sh first."
    is_root = os.geteuid() == 0
    if not is_root and not shutil.which("pkexec"):
        return False, "Password prompt helper (pkexec) is not installed on this PC."

    cmd = (
        [str(helper), *args]
        if is_root
        else ["pkexec", "--disable-internal-agent", str(helper), *args]
    )
    proc: Optional[subprocess.Popen[str]] = None
    try:
        proc = subprocess.Popen(
            cmd,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            start_new_session=not is_root,
        )
        out_raw, err_raw = proc.communicate(timeout=timeout)
        out = (out_raw or "").strip()
        err = (err_raw or "").strip()
        low = f"{err}\n{out}".lower()

        if "no authentication agent" in low:
            return (
                False,
                "Could not open the administrator password popup because no desktop authentication agent is running (polkit-kde-agent).",
            )
        if proc.returncode == 126 or "dismissed" in low:
            return False, "Administrator password prompt was cancelled."
        if proc.returncode == 127:
            return False, err or "Administrator authentication was cancelled or denied."
        if proc.returncode != 0:
            return False, err or out or f"Helper exited with code {proc.returncode}"
        return True, out or "Done."
    except subprocess.TimeoutExpired:
        if proc is not None:
            for sig_fn in (proc.terminate, proc.kill):
                try:
                    sig_fn()
                except (PermissionError, OSError):
                    # Cannot signal setuid-root pkexec as an unprivileged user
                    pass
            for stream in (proc.stdout, proc.stderr):
                if stream is not None:
                    try:
                        stream.close()
                    except OSError:
                        pass
        return (
            False,
            "This operation timed out waiting to finish. If a password prompt appeared behind another window, please try again.",
        )
    except (OSError, subprocess.SubprocessError) as exc:
        return False, str(exc)


def execute_clean(
    selected_keys: list[str],
    settings: dict,
    browsers: list[BrowserProfile],
    progress_cb: Optional[Callable[[int, str], None]] = None,
) -> CleanReport:
    report = CleanReport()
    home = Path.home()
    total = max(1, len(selected_keys))

    def emit(step_idx: int, msg: str) -> None:
        if progress_cb:
            pct = min(100, int(round((step_idx / total) * 100)))
            progress_cb(pct, msg)

    # Batch privileged actions into ONE pkexec call so the user is prompted for their password at most once!
    priv_actions: list[str] = []
    if "pkg_cache" in selected_keys and _estimate_paccache_reclaimable()[0] > 0:
        priv_actions.append("clean-paccache")
    if "obsolete_code" in selected_keys and _get_orphan_packages():
        priv_actions.append("clean-orphans")
    if "system_logs" in selected_keys and (
        _estimate_journal_bytes() > 0 or measure_path(Path("/var/lib/systemd/coredump"))[0] > 0
    ):
        priv_actions.append("clean-logs")

    step = 0

    if "trash" in selected_keys:
        step += 1
        emit(step, "Emptying Recycle Bin...")
        trash_root = home / ".local" / "share" / "Trash"
        b1, c1 = safe_clear_directory(trash_root / "files", trash_root)
        b2, c2 = safe_clear_directory(trash_root / "info", trash_root)
        report.freed_bytes += b1 + b2
        report.items_removed += c1 + c2
        report.summary_lines.append(f"Emptied Recycle Bin ({format_bytes(b1 + b2)} freed)")

    if "thumbnails" in selected_keys:
        step += 1
        emit(step, "Clearing old picture & video thumbnails...")
        b, c = safe_clear_directory(home / ".cache" / "thumbnails", home / ".cache")
        report.freed_bytes += b
        report.items_removed += c
        report.summary_lines.append(f"Cleared thumbnails ({format_bytes(b)} freed)")

    if "temp_cache" in selected_keys:
        step += 1
        emit(step, "Removing temporary & app cache files...")
        b, c = safe_clear_directory(
            home / ".cache",
            home / ".cache",
            skip_predicate=_should_skip_user_cache_entry,
        )
        # Also remove stale user-owned /tmp files > 24h old
        uid = os.getuid()
        cutoff = time.time() - 86400
        tmp_dir = Path("/tmp")
        if tmp_dir.exists():
            try:
                for entry in os.scandir(tmp_dir):
                    try:
                        st = entry.stat(follow_symlinks=False)
                        if st.st_uid == uid and st.st_mtime < cutoff and not entry.name.startswith((".X", "dbus", "ssh", "gpg", "wayland", "plasma", "sddm")):
                            p = Path(entry.path)
                            sb, sc = measure_path(p, max_files=1000)
                            if entry.is_symlink() or entry.is_file(follow_symlinks=False):
                                p.unlink(missing_ok=True)
                            elif entry.is_dir(follow_symlinks=False):
                                _rmtree_readonly_safe(p, tmp_dir)
                            sa, ca = measure_path(p, max_files=1000) if (p.exists() or p.is_symlink()) else (0, 0)
                            b += max(0, sb - sa)
                            c += max(0, sc - ca)
                    except OSError:
                        continue
            except OSError:
                pass
        report.freed_bytes += b
        report.items_removed += c
        report.summary_lines.append(f"Cleaned temporary & cache files ({format_bytes(b)} freed)")

    if "browsers" in selected_keys:
        step += 1
        emit(step, "Cleaning web browser junk, history & cookies...")
        keep_domains = settings.get("keep_cookie_domains", DEFAULT_KEEP_COOKIE_DOMAINS)
        cookie_mode = settings.get("cookie_mode", "keep_useful")
        clean_b_cache = bool(settings.get("browser_clean_cache", True))
        clean_b_hist = bool(settings.get("browser_clean_history", True))
        b_total = 0
        c_total = 0
        for bp in browsers:
            b, c, warns = clean_browser_profile(bp, clean_b_cache, clean_b_hist, cookie_mode, keep_domains)
            b_total += b
            c_total += c
            report.warnings.extend(warns)
        report.freed_bytes += b_total
        report.items_removed += c_total
        report.summary_lines.append(f"Cleaned browser data ({format_bytes(b_total)} freed)")

    if "pkg_cache" in selected_keys:
        # User-level AUR caches don't need admin
        aur_freed = 0
        aur_cnt = 0
        for aur_dir in (home / ".cache" / "yay", home / ".cache" / "paru"):
            if aur_dir.exists():
                b, c = safe_clear_directory(aur_dir, home / ".cache")
                aur_freed += b
                aur_cnt += c
        report.freed_bytes += aur_freed
        report.items_removed += aur_cnt

    if "obsolete_code" in selected_keys and shutil.which("flatpak"):
        try:
            subprocess.run(
                ["flatpak", "uninstall", "--unused", "-y", "--noninteractive"],
                capture_output=True,
                text=True,
                timeout=120,
                check=False,
            )
        except (OSError, subprocess.SubprocessError):
            pass

    if "broken_shortcuts" in selected_keys:
        step += 1
        emit(step, "Removing broken shortcuts & recent file history...")
        b_total = 0
        c_total = 0
        for broken_path in _find_broken_shortcuts():
            try:
                b_total += broken_path.stat().st_size
                broken_path.unlink(missing_ok=True)
                c_total += 1
            except OSError:
                pass
        recent_file = home / ".local" / "share" / "recently-used.xbel"
        if recent_file.exists():
            try:
                b_total += recent_file.stat().st_size
                recent_file.unlink(missing_ok=True)
                c_total += 1
            except OSError:
                pass
        report.freed_bytes += b_total
        report.items_removed += c_total
        report.summary_lines.append(f"Cleaned shortcuts & recent files ({c_total} items)")

    # Execute batched privileged system actions in a single prompt
    if priv_actions:
        step += 1
        emit(step, "Cleaning system package cache, leftover code & old logs (password may be requested)...")
        before_pkg = measure_path(Path("/var/cache/pacman/pkg"))[0] if "clean-paccache" in priv_actions else 0
        before_log = _estimate_journal_bytes() if "clean-logs" in priv_actions else 0
        ok, msg = run_privileged_helper(["batch", *priv_actions])
        if ok:
            if "clean-paccache" in priv_actions:
                after_pkg = measure_path(Path("/var/cache/pacman/pkg"))[0]
                delta = max(0, before_pkg - after_pkg)
                report.freed_bytes += delta
                report.summary_lines.append(f"Cleaned old software installers ({format_bytes(delta)} freed)")
            if "clean-orphans" in priv_actions:
                report.summary_lines.append("Removed obsolete leftover system libraries")
            if "clean-logs" in priv_actions:
                after_log = _estimate_journal_bytes()
                delta = max(0, before_log - after_log)
                report.freed_bytes += delta
                report.summary_lines.append(f"Trimmed old system logs ({format_bytes(delta)} freed)")
        else:
            report.warnings.append(f"System cleanup skipped: {msg}")

    emit(total, "All done!")
    return report


# ---------------------------------------------------------------------------
# Quick Uninstall Apps (Pacman + Flatpak)
# ---------------------------------------------------------------------------

def _parse_pacman_size(raw: str) -> int:
    m = re.match(r"([\d.]+)\s*([KMGTP]?i?B)", raw.strip(), re.IGNORECASE)
    if not m:
        return 0
    val = float(m.group(1))
    unit = m.group(2).upper()
    mult = {
        "B": 1,
        "KIB": 1024,
        "KB": 1000,
        "MIB": 1024**2,
        "MB": 1000**2,
        "GIB": 1024**3,
        "GB": 1000**3,
    }.get(unit, 1)
    return int(val * mult)


def _desktop_friendly_map() -> dict[str, tuple[str, str]]:
    """Map executable/package hints to human-friendly app names from .desktop entries."""
    mapping: dict[str, tuple[str, str]] = {}
    dirs = [Path("/usr/share/applications"), Path.home() / ".local" / "share" / "applications"]
    for d in dirs:
        if not d.exists():
            continue
        for f in d.glob("*.desktop"):
            try:
                name = ""
                comment = ""
                icon = ""
                no_display = False
                for line in f.read_text(encoding="utf-8", errors="ignore").splitlines():
                    if line.startswith("Name=") and not name:
                        name = line.split("=", 1)[1].strip()
                    elif line.startswith("Comment=") and not comment:
                        comment = line.split("=", 1)[1].strip()
                    elif line.startswith("Icon=") and not icon:
                        icon = line.split("=", 1)[1].strip()
                    elif line.strip() == "NoDisplay=true":
                        no_display = True
                if name and not no_display:
                    stem = f.stem.lower()
                    mapping[stem] = (name, icon)
                    if "." in stem:
                        mapping[stem.split(".")[-1]] = (name, icon)
            except OSError:
                continue
    return mapping


def list_uninstallable_apps() -> list[InstalledApp]:
    """Return user-installed Pacman & Flatpak apps, excluding protected OS core packages."""
    apps: list[InstalledApp] = []
    friendly = _desktop_friendly_map()

    # 1. Explicitly installed Pacman packages
    if shutil.which("pacman"):
        try:
            proc = subprocess.run(
                ["pacman", "-Qei"],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if proc.returncode == 0:
                blocks = proc.stdout.strip().split("\n\n")
                for block in blocks:
                    name = version = desc = size_str = ""
                    for line in block.splitlines():
                        if line.startswith("Name            :"):
                            name = line.split(":", 1)[1].strip()
                        elif line.startswith("Version         :"):
                            version = line.split(":", 1)[1].strip()
                        elif line.startswith("Description     :"):
                            desc = line.split(":", 1)[1].strip()
                        elif line.startswith("Installed Size  :"):
                            size_str = line.split(":", 1)[1].strip()
                    if not name:
                        continue
                    low = name.lower()
                    if (
                        low in PROTECTED_PACKAGES
                        or low.startswith(("linux-", "lib32-", "kde-", "kf6-", "plasma-", "qt6-", "kwin", "sddm", "xorg-", "mesa", "vulkan-", "nvidia-", "amd-", "intel-"))
                    ):
                        continue
                    disp, icon = friendly.get(low, (name.replace("-", " ").title(), ""))
                    apps.append(
                        InstalledApp(
                            pkg_id=name,
                            display_name=disp,
                            description=desc or "Installed software package",
                            source="pacman",
                            size_bytes=_parse_pacman_size(size_str),
                            version=version,
                            icon_name=icon,
                        )
                    )
        except (OSError, subprocess.SubprocessError):
            pass

    # 2. Installed Flatpak apps
    if shutil.which("flatpak"):
        try:
            proc = subprocess.run(
                ["flatpak", "list", "--app", "--columns=application,name,version,size,description"],
                capture_output=True,
                text=True,
                timeout=12,
                check=False,
            )
            if proc.returncode == 0:
                for line in proc.stdout.splitlines():
                    parts = line.split("\t")
                    if len(parts) < 2:
                        continue
                    app_id = parts[0].strip()
                    name = parts[1].strip() or app_id
                    ver = parts[2].strip() if len(parts) > 2 else ""
                    size_s = parts[3].strip().replace("\xa0", " ") if len(parts) > 3 else ""
                    desc = parts[4].strip() if len(parts) > 4 else "Flatpak application"
                    if not app_id:
                        continue
                    apps.append(
                        InstalledApp(
                            pkg_id=app_id,
                            display_name=name,
                            description=desc or "Flatpak application",
                            source="flatpak",
                            size_bytes=_parse_pacman_size(size_s),
                            version=ver,
                            icon_name=app_id,
                        )
                    )
        except (OSError, subprocess.SubprocessError):
            pass

    apps.sort(key=lambda a: (-a.size_bytes, a.display_name.lower()))
    return apps


def uninstall_app(app: InstalledApp) -> tuple[bool, str]:
    """Safely uninstall a user-selected Pacman or Flatpak app."""
    if app.source == "flatpak":
        if not FLATPAK_ID_RE.match(app.pkg_id):
            return False, "Invalid Flatpak app identifier."
        try:
            proc = subprocess.run(
                ["flatpak", "uninstall", "-y", "--noninteractive", "--delete-data", app.pkg_id],
                capture_output=True,
                text=True,
                timeout=180,
                check=False,
            )
            if proc.returncode != 0:
                return False, (proc.stderr or proc.stdout or "Flatpak uninstall failed.").strip()
            return True, f"{app.display_name} was uninstalled cleanly."
        except (OSError, subprocess.SubprocessError) as exc:
            return False, str(exc)

    # Pacman package
    if not PKG_NAME_RE.match(app.pkg_id) or app.pkg_id.lower() in PROTECTED_PACKAGES:
        return False, "This core system package is protected so Goshawk OS stays safe."
    ok, msg = run_privileged_helper(["pkg-remove", app.pkg_id], timeout=180)
    if ok:
        return True, f"{app.display_name} and its unused files were removed cleanly."
    return False, msg


# ---------------------------------------------------------------------------
# Startup Apps & One-Click Optimisers
# ---------------------------------------------------------------------------

def list_startup_apps() -> list[StartupItem]:
    """List autostart desktop entries so users can disable slow login programs."""
    home = Path.home()
    user_dir = home / ".config" / "autostart"
    sys_dir = Path("/etc/xdg/autostart")
    seen: dict[str, Path] = {}

    if sys_dir.exists():
        for f in sorted(sys_dir.glob("*.desktop")):
            seen[f.name] = f
    if user_dir.exists():
        for f in sorted(user_dir.glob("*.desktop")):
            seen[f.name] = f

    items: list[StartupItem] = []
    # Skip essential KDE Plasma desktop core services so users don't break their desktop
    skip_prefixes = ("plasma-", "kaccess", "org.kde.plasmashell", "org.kde.kwin", "polkit-", "xdg-", "pipewire", "wireplumber", "baloo_file", "ksmserver", "powerdevil", "kded")

    for fname, path in sorted(seen.items()):
        if fname.lower().startswith(skip_prefixes):
            continue
        cp = configparser.ConfigParser(interpolation=None)
        try:
            cp.read(path, encoding="utf-8")
            if "Desktop Entry" not in cp:
                continue
            de = cp["Desktop Entry"]
            name = de.get("Name", fname.replace(".desktop", "")).strip()
            comment = de.get("Comment", "").strip()
            exec_cmd = de.get("Exec", "").strip()
            hidden = de.get("Hidden", "false").strip().lower() == "true"
            gnome_enabled = de.get("X-GNOME-Autostart-enabled", "true").strip().lower() != "false"
            enabled = (not hidden) and gnome_enabled
            is_sys = str(path).startswith("/etc/")
            items.append(
                StartupItem(
                    name=name,
                    comment=comment or "Starts automatically when you sign in",
                    exec_cmd=exec_cmd,
                    desktop_file=path,
                    user_override_file=user_dir / fname,
                    enabled=enabled,
                    is_system=is_sys,
                )
            )
        except (OSError, configparser.Error):
            continue

    items.sort(key=lambda x: x.name.lower())
    return items


def set_startup_app_enabled(item: StartupItem, enabled: bool) -> tuple[bool, str]:
    try:
        user_dir = item.user_override_file.parent
        user_dir.mkdir(parents=True, exist_ok=True)
        src = item.user_override_file if item.user_override_file.exists() else item.desktop_file
        lines = src.read_text(encoding="utf-8", errors="ignore").splitlines()
        out_lines = [
            ln for ln in lines
            if not ln.startswith("Hidden=") and not ln.startswith("X-GNOME-Autostart-enabled=")
        ]
        out_lines.append(f"Hidden={'false' if enabled else 'true'}")
        out_lines.append(f"X-GNOME-Autostart-enabled={'true' if enabled else 'false'}")
        item.user_override_file.write_text("\n".join(out_lines) + "\n", encoding="utf-8")
        return True, f"{item.name} will {'now start' if enabled else 'no longer start'} automatically at login."
    except OSError as exc:
        return False, str(exc)


def run_optimise_task(task_key: str) -> tuple[bool, str]:
    """Execute one safe everyday Goshawk OS optimisation with clear plain-English feedback."""
    try:
        if task_key == "ssd_trim":
            return run_privileged_helper(["fstrim"], timeout=360)

        if task_key == "refresh_menu":
            msgs: list[str] = []
            if shutil.which("kbuildsycoca6"):
                try:
                    subprocess.run(["kbuildsycoca6", "--noincremental"], capture_output=True, timeout=25, check=False)
                    msgs.append("Start menu index refreshed")
                except (OSError, subprocess.SubprocessError):
                    pass
            if shutil.which("update-desktop-database"):
                local_apps = Path.home() / ".local" / "share" / "applications"
                if local_apps.exists():
                    try:
                        subprocess.run(["update-desktop-database", str(local_apps)], capture_output=True, timeout=15, check=False)
                        msgs.append("app shortcuts updated")
                    except (OSError, subprocess.SubprocessError):
                        pass
            if shutil.which("fc-cache"):
                try:
                    subprocess.run(["fc-cache"], capture_output=True, timeout=20, check=False)
                    msgs.append("font cache refreshed")
                except (OSError, subprocess.SubprocessError):
                    pass
            if msgs:
                return True, "All done: " + ", ".join(msgs) + "."
            return True, "Desktop menu and caches refreshed."

        if task_key == "clean_orphans":
            orphans = _get_orphan_packages()
            flatpak_removed = False
            if shutil.which("flatpak") and _get_unused_flatpaks():
                try:
                    subprocess.run(
                        ["flatpak", "uninstall", "--unused", "-y", "--noninteractive"],
                        capture_output=True,
                        text=True,
                        timeout=120,
                        check=False,
                    )
                    flatpak_removed = True
                except (OSError, subprocess.SubprocessError):
                    pass
            if not orphans:
                if flatpak_removed:
                    return True, "Removed unused Flatpak runtimes. No leftover system libraries remained."
                return True, "Your PC already has zero leftover unused libraries — nothing needed removing."
            return run_privileged_helper(["clean-orphans"], timeout=180)

        if task_key == "clean_paccache":
            home = Path.home()
            aur_freed = 0
            for aur_dir in (home / ".cache" / "yay", home / ".cache" / "paru"):
                if aur_dir.exists():
                    b, _ = safe_clear_directory(aur_dir, home / ".cache")
                    aur_freed += b
            reclaim_bytes, _ = _estimate_paccache_reclaimable()
            if reclaim_bytes <= 0:
                if aur_freed > 0:
                    return True, f"Cleared {format_bytes(aur_freed)} of build leftovers. No old system installers needed clearing."
                return True, "No old software installers left to remove — only your latest safety backups remain."
            before_pkg = measure_path(Path("/var/cache/pacman/pkg"))[0]
            ok, msg = run_privileged_helper(["clean-paccache"], timeout=180)
            if ok:
                after_pkg = measure_path(Path("/var/cache/pacman/pkg"))[0]
                delta = max(0, before_pkg - after_pkg) + aur_freed
                return True, f"Cleared old software installers ({format_bytes(delta)} freed)."
            return False, msg

        return False, "Unknown optimisation task."
    except Exception as exc:
        return False, f"Could not complete tune-up: {exc}"
