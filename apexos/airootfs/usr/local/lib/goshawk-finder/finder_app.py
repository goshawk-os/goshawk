#!/usr/bin/env python3
"""
Goshawk Finder — Native PyQt6 macOS-inspired File Manager for Goshawk Coast.
Provides a true full-height frosted sidebar, unified Finder headerbar,
Grid / List / Miller Columns views, Quick Look (Space), Get Info, Trash,
clickable path bar, and uncropped free-space counter.
"""

from __future__ import annotations

import datetime
import json
import mimetypes
import os
import re
import shlex
import shutil
import stat
import subprocess
import sys
import urllib.parse
from pathlib import Path
from typing import Any

from PyQt6.QtCore import (
    QFileSystemWatcher,
    QMimeData,
    QPoint,
    QPointF,
    QRectF,
    QSize,
    Qt,
    QTimer,
    QUrl,
)
from PyQt6.QtGui import (
    QAction,
    QBrush,
    QColor,
    QFont,
    QIcon,
    QImageReader,
    QKeySequence,
    QPainter,
    QPainterPath,
    QPen,
    QPixmap,
    QShortcut,
)
from PyQt6.QtWidgets import (
    QAbstractItemView,
    QApplication,
    QDialog,
    QFrame,
    QHBoxLayout,
    QHeaderView,
    QInputDialog,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMenu,
    QMessageBox,
    QPlainTextEdit,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QSplitter,
    QStackedWidget,
    QTreeWidget,
    QTreeWidgetItem,
    QVBoxLayout,
    QWidget,
)

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".ico"}
TEXT_EXTS = {
    ".txt", ".md", ".py", ".sh", ".bash", ".zsh", ".js", ".ts", ".tsx", ".jsx",
    ".json", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".css", ".html",
    ".xml", ".svg", ".c", ".h", ".cpp", ".rs", ".go", ".java", ".qml", ".rc",
    ".log", ".csv", ".env", ".desktop", ".service", ".colors", ".kvconfig",
}


def detect_coast_mode() -> str:
    """Detect whether Coast Light or Coast Dark is active from ~/.config/kdeglobals."""
    kdeglobals = Path.home() / ".config" / "kdeglobals"
    if kdeglobals.is_file():
        try:
            text = kdeglobals.read_text(encoding="utf-8", errors="ignore")
            for line in text.splitlines():
                s = line.strip()
                if s.lower().startswith("colorscheme="):
                    val = s.split("=", 1)[1].strip().lower()
                    if "light" in val or "bright" in val or val == "breeze":
                        return "light"
                    if "dark" in val:
                        return "dark"
        except OSError:
            pass
    return "dark"


def format_size(num_bytes: int) -> str:
    if num_bytes < 0:
        return "—"
    units = ["B", "KB", "MB", "GB", "TB"]
    size = float(num_bytes)
    for u in units:
        if size < 1024.0 or u == units[-1]:
            if u == "B":
                return f"{int(size)} B"
            return f"{size:.1f} {u}"
        size /= 1024.0
    return f"{num_bytes} B"


def format_mtime(ts: float) -> str:
    try:
        dt = datetime.datetime.fromtimestamp(ts)
        now = datetime.datetime.now()
        if dt.date() == now.date():
            return dt.strftime("Today, %H:%M")
        if dt.date() == (now - datetime.timedelta(days=1)).date():
            return dt.strftime("Yesterday, %H:%M")
        if dt.year == now.year:
            return dt.strftime("%d %b, %H:%M")
        return dt.strftime("%d %b %Y")
    except Exception:
        return "—"


def describe_kind(path: Path) -> str:
    if path.is_dir():
        return "Folder"
    ext = path.suffix.lower()
    mapping = {
        ".png": "PNG Image",
        ".jpg": "JPEG Image",
        ".jpeg": "JPEG Image",
        ".webp": "WebP Image",
        ".svg": "SVG Vector",
        ".gif": "GIF Image",
        ".pdf": "PDF Document",
        ".md": "Markdown Document",
        ".txt": "Plain Text",
        ".py": "Python Script",
        ".sh": "Shell Script",
        ".js": "JavaScript",
        ".ts": "TypeScript",
        ".json": "JSON Data",
        ".zip": "ZIP Archive",
        ".tar": "TAR Archive",
        ".gz": "GZip Archive",
        ".xz": "XZ Archive",
        ".zst": "Zstandard Archive",
        ".appimage": "AppImage Application",
        ".desktop": "Desktop Entry",
        ".exe": "Windows Installer",
        ".msi": "Windows Installer",
        ".mp3": "MP3 Audio",
        ".flac": "FLAC Audio",
        ".wav": "WAV Audio",
        ".mp4": "MP4 Video",
        ".mkv": "MKV Video",
        ".webm": "WebM Video",
        ".docx": "Word Document",
        ".odt": "OpenDocument Text",
    }
    if ext in mapping:
        return mapping[ext]
    mime, _ = mimetypes.guess_type(path.name)
    if mime:
        return mime.split("/")[-1].upper() + " File"
    return (ext[1:].upper() + " File") if ext else "Document"


def draw_vector_icon(kind: str, color_hex: str, size: int = 18) -> QIcon:
    """Draw crisp macOS-style stroke icons directly with QPainter (zero external deps)."""
    pm = QPixmap(size * 2, size * 2)
    pm.setDevicePixelRatio(2.0)
    pm.fill(Qt.GlobalColor.transparent)
    p = QPainter(pm)
    p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    pen = QPen(QColor(color_hex), 1.65)
    pen.setCapStyle(Qt.PenCapStyle.RoundCap)
    pen.setJoinStyle(Qt.PenJoinStyle.RoundJoin)
    p.setPen(pen)
    p.setBrush(Qt.BrushStyle.NoBrush)

    s = float(size)
    m = s * 0.14

    if kind == "home":
        path = QPainterPath()
        path.moveTo(s * 0.15, s * 0.50)
        path.lineTo(s * 0.50, s * 0.18)
        path.lineTo(s * 0.85, s * 0.50)
        p.drawPath(path)
        p.drawRoundedRect(QRectF(s * 0.25, s * 0.48, s * 0.50, s * 0.36), 1.5, 1.5)
    elif kind == "clock":
        p.drawEllipse(QRectF(m, m, s - 2 * m, s - 2 * m))
        p.drawLine(QPointF(s * 0.50, s * 0.28), QPointF(s * 0.50, s * 0.52))
        p.drawLine(QPointF(s * 0.50, s * 0.52), QPointF(s * 0.68, s * 0.60))
    elif kind == "desktop":
        p.drawRoundedRect(QRectF(s * 0.13, s * 0.20, s * 0.74, s * 0.48), 2.0, 2.0)
        p.drawLine(QPointF(s * 0.38, s * 0.80), QPointF(s * 0.62, s * 0.80))
        p.drawLine(QPointF(s * 0.50, s * 0.68), QPointF(s * 0.50, s * 0.80))
    elif kind == "documents":
        path = QPainterPath()
        path.moveTo(s * 0.24, s * 0.14)
        path.lineTo(s * 0.58, s * 0.14)
        path.lineTo(s * 0.76, s * 0.32)
        path.lineTo(s * 0.76, s * 0.86)
        path.lineTo(s * 0.24, s * 0.86)
        path.closeSubpath()
        p.drawPath(path)
        p.drawLine(QPointF(s * 0.35, s * 0.48), QPointF(s * 0.65, s * 0.48))
        p.drawLine(QPointF(s * 0.35, s * 0.64), QPointF(s * 0.60, s * 0.64))
    elif kind == "downloads":
        p.drawEllipse(QRectF(m, m, s - 2 * m, s - 2 * m))
        p.drawLine(QPointF(s * 0.50, s * 0.30), QPointF(s * 0.50, s * 0.68))
        p.drawLine(QPointF(s * 0.34, s * 0.54), QPointF(s * 0.50, s * 0.70))
        p.drawLine(QPointF(s * 0.66, s * 0.54), QPointF(s * 0.50, s * 0.70))
    elif kind == "pictures":
        p.drawRoundedRect(QRectF(s * 0.14, s * 0.20, s * 0.72, s * 0.60), 2.2, 2.2)
        p.drawEllipse(QRectF(s * 0.28, s * 0.32, s * 0.12, s * 0.12))
        path = QPainterPath()
        path.moveTo(s * 0.18, s * 0.74)
        path.lineTo(s * 0.42, s * 0.52)
        path.lineTo(s * 0.56, s * 0.64)
        path.lineTo(s * 0.72, s * 0.46)
        path.lineTo(s * 0.84, s * 0.74)
        p.drawPath(path)
    elif kind == "music":
        p.drawLine(QPointF(s * 0.38, s * 0.70), QPointF(s * 0.38, s * 0.26))
        p.drawLine(QPointF(s * 0.74, s * 0.64), QPointF(s * 0.74, s * 0.20))
        p.drawLine(QPointF(s * 0.38, s * 0.26), QPointF(s * 0.74, s * 0.20))
        p.drawEllipse(QRectF(s * 0.22, s * 0.64, s * 0.18, s * 0.16))
        p.drawEllipse(QRectF(s * 0.58, s * 0.58, s * 0.18, s * 0.16))
    elif kind == "videos":
        p.drawRoundedRect(QRectF(s * 0.14, s * 0.24, s * 0.72, s * 0.52), 2.2, 2.2)
        tri = QPainterPath()
        tri.moveTo(s * 0.43, s * 0.38)
        tri.lineTo(s * 0.63, s * 0.50)
        tri.lineTo(s * 0.43, s * 0.62)
        tri.closeSubpath()
        p.setBrush(QBrush(QColor(color_hex)))
        p.drawPath(tri)
    elif kind == "apps":
        gap = s * 0.08
        box = s * 0.28
        for r in range(2):
            for c in range(2):
                p.drawRoundedRect(
                    QRectF(s * 0.18 + c * (box + gap), s * 0.18 + r * (box + gap), box, box),
                    2.0,
                    2.0,
                )
    elif kind == "trash":
        p.drawLine(QPointF(s * 0.20, s * 0.28), QPointF(s * 0.80, s * 0.28))
        p.drawLine(QPointF(s * 0.38, s * 0.18), QPointF(s * 0.62, s * 0.18))
        p.drawRoundedRect(QRectF(s * 0.26, s * 0.28, s * 0.48, s * 0.56), 2.0, 2.0)
        p.drawLine(QPointF(s * 0.42, s * 0.42), QPointF(s * 0.42, s * 0.72))
        p.drawLine(QPointF(s * 0.58, s * 0.42), QPointF(s * 0.58, s * 0.72))
    elif kind == "drive":
        p.drawRoundedRect(QRectF(s * 0.14, s * 0.26, s * 0.72, s * 0.48), 3.0, 3.0)
        p.drawLine(QPointF(s * 0.16, s * 0.56), QPointF(s * 0.84, s * 0.56))
        p.setBrush(QBrush(QColor(color_hex)))
        p.drawEllipse(QRectF(s * 0.66, s * 0.62, s * 0.09, s * 0.09))
    elif kind == "back":
        p.drawLine(QPointF(s * 0.62, s * 0.24), QPointF(s * 0.36, s * 0.50))
        p.drawLine(QPointF(s * 0.36, s * 0.50), QPointF(s * 0.62, s * 0.76))
    elif kind == "forward":
        p.drawLine(QPointF(s * 0.38, s * 0.24), QPointF(s * 0.64, s * 0.50))
        p.drawLine(QPointF(s * 0.64, s * 0.50), QPointF(s * 0.38, s * 0.76))
    elif kind == "grid":
        for r in range(2):
            for c in range(2):
                p.drawRoundedRect(
                    QRectF(s * 0.16 + c * s * 0.38, s * 0.16 + r * s * 0.38, s * 0.28, s * 0.28),
                    1.6,
                    1.6,
                )
    elif kind == "list":
        for y in (0.28, 0.50, 0.72):
            p.drawLine(QPointF(s * 0.18, s * y), QPointF(s * 0.82, s * y))
    elif kind == "columns":
        p.drawRoundedRect(QRectF(s * 0.14, s * 0.20, s * 0.72, s * 0.60), 2.0, 2.0)
        p.drawLine(QPointF(s * 0.38, s * 0.20), QPointF(s * 0.38, s * 0.80))
        p.drawLine(QPointF(s * 0.62, s * 0.20), QPointF(s * 0.62, s * 0.80))
    elif kind == "usb":
        p.drawRoundedRect(QRectF(s * 0.30, s * 0.28, s * 0.40, s * 0.56), 2.5, 2.5)
        p.drawRoundedRect(QRectF(s * 0.38, s * 0.14, s * 0.24, s * 0.14), 1.0, 1.0)
        p.drawLine(QPointF(s * 0.44, s * 0.50), QPointF(s * 0.56, s * 0.50))
        p.drawLine(QPointF(s * 0.44, s * 0.64), QPointF(s * 0.56, s * 0.64))
    elif kind == "eject":
        tri = QPainterPath()
        tri.moveTo(s * 0.24, s * 0.56)
        tri.lineTo(s * 0.50, s * 0.26)
        tri.lineTo(s * 0.76, s * 0.56)
        tri.closeSubpath()
        p.setBrush(QBrush(QColor(color_hex)))
        p.drawPath(tri)
        p.drawLine(QPointF(s * 0.24, s * 0.74), QPointF(s * 0.76, s * 0.74))
    elif kind == "plus":
        p.drawLine(QPointF(s * 0.50, s * 0.22), QPointF(s * 0.50, s * 0.78))
        p.drawLine(QPointF(s * 0.22, s * 0.50), QPointF(s * 0.78, s * 0.50))
    elif kind == "sort":
        p.drawLine(QPointF(s * 0.20, s * 0.30), QPointF(s * 0.80, s * 0.30))
        p.drawLine(QPointF(s * 0.28, s * 0.50), QPointF(s * 0.72, s * 0.50))
        p.drawLine(QPointF(s * 0.38, s * 0.70), QPointF(s * 0.62, s * 0.70))
    else:
        p.drawRoundedRect(QRectF(s * 0.14, s * 0.26, s * 0.72, s * 0.52), 2.5, 2.5)

    p.end()
    return QIcon(pm)


UUID_LIKE_RE = re.compile(
    r"^(?:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
    r"|[0-9a-fA-F]{16}|[0-9a-fA-F]{4}-[0-9a-fA-F]{4})$"
)
GENERIC_PARTLABELS = {
    "basic data partition",
    "microsoft reserved partition",
    "efi system partition",
    "linux filesystem",
    "linux filesystem data",
    "primary",
    "root",
}
SKIP_MOUNT_PREFIXES = (
    "/boot",
    "/efi",
    "/var",
    "/tmp",
    "/usr",
    "/etc",
    "/proc",
    "/sys",
    "/dev",
    "/snap",
    "/.snapshots",
    "/run/credentials",
    "/run/user",
    "/run/lock",
)


def _is_system_mount(mp: str) -> bool:
    if not mp or mp == "[SWAP]":
        return True
    if mp == "/":
        return False
    if mp.startswith("/run/media/") or mp.startswith("/media/") or mp.startswith("/mnt/"):
        return False
    for pref in SKIP_MOUNT_PREFIXES:
        if mp == pref or mp.startswith(pref + "/"):
            return True
    return False


def discover_mounted_drives() -> list[dict[str, Any]]:
    """Return all mounted internal drives, partitions, and USB sticks with accurate names."""
    drives: list[dict[str, Any]] = []
    seen_mounts: set[str] = set()
    root_kname = ""
    root_parent_disk = ""

    def _clean(val: Any) -> str:
        return str(val).strip() if val is not None else ""

    def _is_truthy(val: Any) -> bool:
        if isinstance(val, bool):
            return val
        return str(val).strip().lower() in ("1", "true", "yes")

    try:
        proc = subprocess.run(
            [
                "lsblk",
                "-J",
                "-o",
                "NAME,KNAME,LABEL,PARTLABEL,MODEL,SIZE,MOUNTPOINT,MOUNTPOINTS,RM,HOTPLUG,FSTYPE,TYPE,TRAN",
            ],
            capture_output=True,
            text=True,
            timeout=3.0,
            check=False,
        )
        data = json.loads(proc.stdout) if proc.returncode == 0 and proc.stdout.strip() else {}
    except Exception:
        data = {}

    raw_nodes: list[dict[str, Any]] = []

    def walk(node: dict[str, Any], parent_meta: dict[str, Any]) -> None:
        dev_type = _clean(node.get("type")).lower()
        if dev_type in ("loop", "zram"):
            return
        kname = _clean(node.get("kname") or node.get("name"))
        model = _clean(node.get("model")) or parent_meta.get("model", "")
        tran = _clean(node.get("tran")).lower() or parent_meta.get("tran", "")
        rm = _is_truthy(node.get("rm")) or parent_meta.get("rm", False)
        hotplug = _is_truthy(node.get("hotplug")) or parent_meta.get("hotplug", False)
        disk_name = kname if dev_type == "disk" else parent_meta.get("disk_name", kname)

        meta = {
            "model": model,
            "tran": tran,
            "rm": rm,
            "hotplug": hotplug,
            "disk_name": disk_name,
        }

        mps: list[str] = []
        raw_mps = node.get("mountpoints")
        if isinstance(raw_mps, list):
            for m in raw_mps:
                ms = _clean(m)
                if ms:
                    mps.append(ms)
        mp_single = _clean(node.get("mountpoint"))
        if mp_single and mp_single not in mps:
            mps.append(mp_single)

        fstype = _clean(node.get("fstype")).lower()
        if mps and fstype not in ("swap", "squashfs", "zram"):
            raw_nodes.append(
                {
                    "kname": kname,
                    "label": _clean(node.get("label")),
                    "partlabel": _clean(node.get("partlabel")),
                    "model": model,
                    "size": _clean(node.get("size")),
                    "mountpoints": mps,
                    "rm": rm,
                    "hotplug": hotplug,
                    "tran": tran,
                    "fstype": fstype,
                    "disk_name": disk_name,
                }
            )

        for child in node.get("children") or []:
            if isinstance(child, dict):
                walk(child, meta)

    for top in data.get("blockdevices") or []:
        if isinstance(top, dict):
            walk(top, {})

    # Identify root device first so Btrfs /home subvolume on same root partition isn't duplicated
    for item in raw_nodes:
        if "/" in item["mountpoints"]:
            root_kname = item["kname"]
            root_parent_disk = item["disk_name"]
            break

    for item in raw_nodes:
        for mp in item["mountpoints"]:
            if _is_system_mount(mp) or mp in seen_mounts:
                continue
            if mp == "/home" and item["kname"] == root_kname:
                continue
            if not Path(mp).is_dir():
                continue

            seen_mounts.add(mp)
            label = item["label"]
            partlabel = item["partlabel"]
            if partlabel.lower() in GENERIC_PARTLABELS:
                partlabel = ""
            mp_folder = Path(mp).name if mp != "/" else ""
            if mp_folder and UUID_LIKE_RE.match(mp_folder):
                mp_folder = ""

            model = re.sub(r"\s+", " ", item["model"]).strip()
            size = item["size"]
            removable = bool(
                item["rm"]
                or item["hotplug"]
                or item["tran"] == "usb"
                or mp.startswith("/run/media/")
                or mp.startswith("/media/")
            )

            if label:
                display = label
            elif partlabel:
                display = partlabel
            elif mp_folder and (mp.startswith("/run/media/") or mp.startswith("/media/") or mp.startswith("/mnt/")):
                display = mp_folder
            elif model:
                display = f"{model} ({size})" if size else model
            elif mp == "/":
                display = f"System Drive ({size})" if size else "System Drive"
            elif mp_folder:
                display = mp_folder
            else:
                display = f"{size} Volume" if size else item["kname"]

            # Keep tooltip rich with device, model, size, filesystem & mount path
            tip_parts = [display]
            if model and model not in display:
                tip_parts.append(model)
            if size:
                tip_parts.append(size)
            if item["fstype"]:
                tip_parts.append(item["fstype"].upper())
            tip_parts.append(mp)

            drives.append(
                {
                    "name": display,
                    "mountpoint": mp,
                    "device": f"/dev/{item['kname']}" if item["kname"] else "",
                    "removable": removable,
                    "is_root": mp == "/",
                    "same_root_disk": item["disk_name"] == root_parent_disk,
                    "tooltip": "  •  ".join(tip_parts),
                }
            )

    # Supplement with any FUSE / MTP / network / USB mounts under /run/media/$USER, /media, /mnt
    user = os.environ.get("USER", "")
    for mroot in (Path(f"/run/media/{user}"), Path("/media"), Path("/mnt")):
        if not mroot.is_dir():
            continue
        try:
            for entry in sorted(mroot.iterdir()):
                mp = str(entry)
                if entry.is_dir() and mp not in seen_mounts and os.path.ismount(mp):
                    seen_mounts.add(mp)
                    drives.append(
                        {
                            "name": entry.name,
                            "mountpoint": mp,
                            "device": "",
                            "removable": True,
                            "is_root": False,
                            "same_root_disk": False,
                            "tooltip": f"{entry.name}  •  {mp}",
                        }
                    )
        except OSError:
            pass

    if not any(d["is_root"] for d in drives):
        drives.insert(
            0,
            {
                "name": "System Drive",
                "mountpoint": "/",
                "device": "",
                "removable": False,
                "is_root": True,
                "same_root_disk": True,
                "tooltip": "System Drive  •  /",
            },
        )

    drives.sort(key=lambda d: (0 if d["is_root"] else (2 if d["removable"] else 1), d["name"].lower()))
    return drives


def parse_desktop_entry(path: Path) -> dict[str, str] | None:
    """Parse a freedesktop .desktop file's [Desktop Entry] section safely."""
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except OSError:
        return None
    in_entry = False
    info: dict[str, str] = {}
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("["):
            if line == "[Desktop Entry]":
                in_entry = True
                continue
            if in_entry:
                break
            continue
        if not in_entry or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        if "[" in k:
            continue
        if k not in info:
            info[k] = v.strip()

    if info.get("Type", "Application") != "Application":
        return None
    if info.get("NoDisplay", "").lower() == "true" or info.get("Hidden", "").lower() == "true":
        return None
    if not info.get("Name") or not info.get("Exec"):
        return None
    return info


def list_installed_applications(query: str = "") -> list[dict[str, Any]]:
    """Collect installed desktop apps + ~/Applications AppImages for macOS Applications view."""
    by_id: dict[str, dict[str, Any]] = {}
    search_dirs = [
        Path("/usr/share/applications"),
        Path("/usr/local/share/applications"),
        Path("/var/lib/flatpak/exports/share/applications"),
        Path.home() / ".local/share/flatpak/exports/share/applications",
        Path.home() / ".local/share/applications",
    ]
    for d in search_dirs:
        if not d.is_dir():
            continue
        try:
            for f in d.iterdir():
                if f.suffix != ".desktop" or not f.is_file():
                    continue
                parsed = parse_desktop_entry(f)
                if not parsed:
                    by_id.pop(f.name, None)
                    continue
                by_id[f.name] = {
                    "name": parsed["Name"],
                    "icon": parsed.get("Icon", ""),
                    "exec": parsed["Exec"],
                    "comment": parsed.get("Comment", ""),
                    "path": f,
                    "is_desktop": True,
                }
        except OSError:
            pass

    items: list[dict[str, Any]] = list(by_id.values())

    user_apps = Path.home() / "Applications"
    if user_apps.is_dir():
        try:
            for f in user_apps.iterdir():
                if f.name.startswith("."):
                    continue
                items.append(
                    {
                        "name": f.stem if f.suffix.lower() == ".appimage" else f.name,
                        "icon": "",
                        "exec": "",
                        "comment": str(f),
                        "path": f,
                        "is_desktop": False,
                    }
                )
        except OSError:
            pass

    q = query.strip().lower()
    if q:
        items = [a for a in items if q in a["name"].lower() or q in a["comment"].lower()]
    items.sort(key=lambda a: a["name"].lower())
    return items


def launch_desktop_app(path: Path, exec_line: str = "") -> None:
    """Launch a .desktop entry cleanly without shell=True."""
    if shutil.which("kioclient"):
        subprocess.Popen(["kioclient", "exec", str(path)], start_new_session=True)
        return
    if shutil.which("gio"):
        subprocess.Popen(["gio", "launch", str(path)], start_new_session=True)
        return
    if exec_line:
        try:
            tokens = [
                tok
                for tok in shlex.split(exec_line)
                if tok not in ("%u", "%U", "%f", "%F", "%i", "%c", "%k", "%d", "%D", "%n", "%N")
            ]
            if tokens:
                subprocess.Popen(tokens, start_new_session=True)
        except Exception:
            pass


def make_folder_pixmap(size: int = 64, dark: bool = True) -> QPixmap:
    """Crisp macOS Coast Blue folder icon fallback."""
    pm = QPixmap(size * 2, size * 2)
    pm.setDevicePixelRatio(2.0)
    pm.fill(Qt.GlobalColor.transparent)
    p = QPainter(pm)
    p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    s = float(size)

    # Back tab
    tab = QPainterPath()
    tab.addRoundedRect(QRectF(s * 0.08, s * 0.18, s * 0.42, s * 0.24), s * 0.06, s * 0.06)
    p.fillPath(tab, QColor("#2489E8" if dark else "#1F84E8"))

    # Main folder body
    body = QPainterPath()
    body.addRoundedRect(QRectF(s * 0.08, s * 0.28, s * 0.84, s * 0.58), s * 0.09, s * 0.09)
    p.fillPath(body, QColor("#4EB8FF" if dark else "#45AEFA"))

    # Subtle top highlight line
    p.setPen(QPen(QColor(255, 255, 255, 95), 1.2))
    p.drawLine(QPointF(s * 0.14, s * 0.31), QPointF(s * 0.86, s * 0.31))
    p.end()
    return pm


class IconProviderCache:
    """Fast file icon + image thumbnail cache."""

    def __init__(self) -> None:
        self._thumb_cache: dict[tuple[str, int, float], QIcon] = {}
        self._theme_cache: dict[str, QIcon] = {}

    def icon_for(self, path: Path, size: int = 64, dark: bool = True) -> QIcon:
        if path.is_dir():
            name = path.name.lower()
            theme_map = {
                "downloads": "folder-downloads",
                "documents": "folder-documents",
                "pictures": "folder-pictures",
                "music": "folder-music",
                "videos": "folder-videos",
                "desktop": "user-desktop",
            }
            tname = theme_map.get(name, "folder")
            ico = QIcon.fromTheme(tname)
            if not ico.isNull():
                return ico
            return QIcon(make_folder_pixmap(size, dark))

        ext = path.suffix.lower()
        if ext in IMAGE_EXTS and size >= 32:
            try:
                st = path.stat()
                if st.st_size < 18 * 1024 * 1024:
                    key = (str(path), size, st.st_mtime)
                    cached = self._thumb_cache.get(key)
                    if cached is not None:
                        return cached
                    reader = QImageReader(str(path))
                    reader.setAutoTransform(True)
                    orig = reader.size()
                    if orig.isValid() and orig.width() > 0 and orig.height() > 0:
                        scaled = orig.scaled(
                            QSize(size * 2, size * 2),
                            Qt.AspectRatioMode.KeepAspectRatio,
                        )
                        reader.setScaledSize(scaled)
                    img = reader.read()
                    if not img.isNull():
                        pm = QPixmap.fromImage(img)
                        pm.setDevicePixelRatio(2.0)
                        ico = QIcon(pm)
                        if len(self._thumb_cache) > 400:
                            self._thumb_cache.clear()
                        self._thumb_cache[key] = ico
                        return ico
            except OSError:
                pass

        mime, _ = mimetypes.guess_type(path.name)
        candidates: list[str] = []
        if ext == ".appimage":
            candidates.extend(["application-x-executable", "application-vnd.appimage"])
        elif ext in (".exe", ".msi"):
            candidates.extend(["application-x-ms-dos-executable", "application-x-executable"])
        elif ext in (".zip", ".tar", ".gz", ".xz", ".zst", ".7z", ".rar"):
            candidates.extend(["application-x-archive", "package-x-generic"])
        elif ext == ".pdf":
            candidates.extend(["application-pdf"])
        elif mime:
            candidates.append(mime.replace("/", "-"))
            candidates.append(mime.split("/")[0] + "-x-generic")
        candidates.extend(["text-x-generic", "application-octet-stream"])

        for cname in candidates:
            if cname in self._theme_cache:
                return self._theme_cache[cname]
            ico = QIcon.fromTheme(cname)
            if not ico.isNull():
                self._theme_cache[cname] = ico
                return ico

        return QApplication.style().standardIcon(
            QApplication.style().StandardPixmap.SP_FileIcon
        )


class QuickLookDialog(QDialog):
    """macOS Quick Look modal preview (triggered with Space)."""

    def __init__(self, path: Path, dark: bool, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.path = path
        self.setWindowTitle(f"Quick Look — {path.name}")
        self.resize(680, 500)
        bg = "#1E1F24" if dark else "#FFFFFF"
        hdr = "#25262C" if dark else "#F5F6F8"
        fg = "#F5F5F7" if dark else "#1D1D1F"
        muted = "#989BA6" if dark else "#6E6E73"
        bdr = "rgba(255,255,255,0.10)" if dark else "rgba(0,0,0,0.10)"
        accent = "#0A84FF" if dark else "#007AFF"
        self.setStyleSheet(
            f"""
            QDialog {{ background: {bg}; color: {fg}; }}
            QFrame#QLHeader {{ background: {hdr}; border-bottom: 1px solid {bdr}; }}
            QLabel {{ color: {fg}; }}
            QLabel#QLMuted {{ color: {muted}; font-size: 12px; }}
            QPushButton#QLOpen {{
                background: {accent}; color: #FFFFFF; border: none;
                border-radius: 6px; padding: 6px 14px; font-weight: 600;
            }}
            QPushButton#QLOpen:hover {{ background: #2A96FF; }}
            QPlainTextEdit {{
                background: {bg}; color: {fg}; border: none;
                font-family: monospace; font-size: 12.5px; padding: 12px;
            }}
            """
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(0)

        header = QFrame(self)
        header.setObjectName("QLHeader")
        hl = QHBoxLayout(header)
        hl.setContentsMargins(16, 10, 16, 10)
        title = QLabel(path.name)
        title.setFont(QFont("", 12, QFont.Weight.DemiBold))
        hl.addWidget(title)
        hl.addStretch(1)
        open_btn = QPushButton("Open")
        open_btn.setObjectName("QLOpen")
        open_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        open_btn.clicked.connect(self._open_target)
        hl.addWidget(open_btn)
        root.addWidget(header)

        body = QVBoxLayout()
        body.setContentsMargins(18, 18, 18, 18)
        body.setAlignment(Qt.AlignmentFlag.AlignCenter)

        ext = path.suffix.lower()
        if path.is_file() and ext in IMAGE_EXTS:
            lbl = QLabel()
            lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            pm = QPixmap(str(path))
            if not pm.isNull():
                lbl.setPixmap(
                    pm.scaled(
                        620,
                        390,
                        Qt.AspectRatioMode.KeepAspectRatio,
                        Qt.TransformationMode.SmoothTransformation,
                    )
                )
                body.addWidget(lbl)
        elif path.is_file() and (ext in TEXT_EXTS or (path.stat().st_size < 65536 and self._looks_text(path))):
            editor = QPlainTextEdit()
            editor.setReadOnly(True)
            try:
                raw = path.read_bytes()[:65536]
                editor.setPlainText(raw.decode("utf-8", errors="replace"))
            except OSError as exc:
                editor.setPlainText(f"Could not read file: {exc}")
            root.addWidget(editor, 1)
            return
        else:
            info_box = QVBoxLayout()
            info_box.setAlignment(Qt.AlignmentFlag.AlignCenter)
            info_box.setSpacing(8)
            ico_lbl = QLabel()
            ico_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            ico_lbl.setPixmap(IconProviderCache().icon_for(path, 96, dark).pixmap(96, 96))
            info_box.addWidget(ico_lbl)
            name_lbl = QLabel(path.name)
            name_lbl.setFont(QFont("", 14, QFont.Weight.DemiBold))
            name_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            info_box.addWidget(name_lbl)
            try:
                st = path.stat()
                sz = "Folder" if path.is_dir() else format_size(st.st_size)
                meta = f"{describe_kind(path)}  •  {sz}  •  Modified {format_mtime(st.st_mtime)}"
            except OSError:
                meta = describe_kind(path)
            meta_lbl = QLabel(meta)
            meta_lbl.setObjectName("QLMuted")
            meta_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            info_box.addWidget(meta_lbl)
            body.addLayout(info_box)

        root.addLayout(body, 1)

    @staticmethod
    def _looks_text(path: Path) -> bool:
        try:
            sample = path.read_bytes()[:1024]
            return b"\x00" not in sample
        except OSError:
            return False

    def _open_target(self) -> None:
        subprocess.Popen(["xdg-open", str(self.path)], start_new_session=True)
        self.accept()

    def keyPressEvent(self, event: Any) -> None:
        if event.key() in (Qt.Key.Key_Space, Qt.Key.Key_Escape):
            self.accept()
            return
        super().keyPressEvent(event)


class FinderListItem(QTreeWidgetItem):
    """Tree item with numeric size/timestamp sorting."""

    def __init__(self, cols: list[str], sort_size: int, sort_mtime: float, is_dir: bool) -> None:
        super().__init__(cols)
        self._sort_size = sort_size
        self._sort_mtime = sort_mtime
        self._is_dir = is_dir

    def __lt__(self, other: QTreeWidgetItem) -> bool:
        if not isinstance(other, FinderListItem):
            return super().__lt__(other)
        tree = self.treeWidget()
        col = tree.sortColumn() if tree else 0
        if self._is_dir != other._is_dir:
            return self._is_dir
        if col == 1:
            return self._sort_mtime < other._sort_mtime
        if col == 2:
            return self._sort_size < other._sort_size
        return self.text(col).lower() < other.text(col).lower()


class SidebarButton(QPushButton):
    """macOS Finder sidebar item with active Coast Blue pill and drop-to-move support."""

    def __init__(
        self,
        label: str,
        icon_kind: str,
        target: str,
        on_activate: Any,
        on_drop_paths: Any,
        parent: QWidget | None = None,
    ) -> None:
        super().__init__(label, parent)
        self.icon_kind = icon_kind
        self.target = target
        self._on_drop_paths = on_drop_paths
        self._active = False
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setCheckable(False)
        self.setFlat(True)
        self.setIconSize(QSize(16, 16))
        self.setFixedHeight(28)
        self.setAcceptDrops(not target.startswith("virtual:") or target == "virtual:applications")
        self.clicked.connect(lambda: on_activate(target))

    def set_active_style(self, active: bool, dark: bool) -> None:
        self._active = active
        self.setProperty("active", active)
        accent = "#0A84FF" if dark else "#007AFF"
        ico_color = "#FFFFFF" if active else accent
        self.setIcon(draw_vector_icon(self.icon_kind, ico_color, 16))
        self.style().unpolish(self)
        self.style().polish(self)

    def dragEnterEvent(self, event: Any) -> None:
        if event.mimeData().hasUrls() and (
            not self.target.startswith("virtual:") or self.target == "virtual:applications"
        ):
            event.acceptProposedAction()

    def dropEvent(self, event: Any) -> None:
        urls = event.mimeData().urls()
        paths = [Path(u.toLocalFile()) for u in urls if u.isLocalFile()]
        if paths:
            dest = Path.home() / "Applications" if self.target == "virtual:applications" else Path(self.target)
            if self.target == "virtual:applications":
                dest.mkdir(parents=True, exist_ok=True)
            self._on_drop_paths(paths, dest)
            event.acceptProposedAction()


class GoshawkFinderWindow(QMainWindow):
    def __init__(self, start_dir: Path, select_path: Path | None = None) -> None:
        super().__init__()
        self.setWindowTitle("Finder")
        self.setWindowIcon(QIcon.fromTheme("goshawk-finder", QIcon.fromTheme("system-file-manager")))
        self.resize(1060, 680)
        self.setMinimumSize(780, 480)

        self.dark = detect_coast_mode() == "dark"
        self.icon_cache = IconProviderCache()
        self.current_target: str = str(start_dir)
        self.history: list[str] = [self.current_target]
        self.history_idx: int = 0
        self.view_mode: str = "grid"  # grid | list | columns
        self.sort_key: str = "name"   # name | mtime | size | kind
        self.sort_desc: bool = False
        self.show_hidden: bool = False
        self.clipboard_paths: list[Path] = []
        self.clipboard_cut: bool = False
        self.sidebar_buttons: list[SidebarButton] = []
        self.eject_buttons: list[QPushButton] = []
        self.mounted_drives: list[dict[str, Any]] = []
        self._app_meta_map: dict[str, dict[str, Any]] = {}
        self._mount_sig: str = ""

        self._build_ui()
        self._build_global_menubar()
        self._setup_shortcuts()
        self._setup_theme_watcher()
        self._setup_mount_watcher()
        self._apply_theme()
        self.navigate(self.current_target, record_history=False)
        if select_path is not None:
            self._select_item_by_path(select_path)

    def _build_global_menubar(self) -> None:
        """Populate native QMenuBar so KDE Plasma Global Menu displays Finder menus."""
        mb = self.menuBar()
        mb.setNativeMenuBar(True)

        m_file = mb.addMenu("File")
        m_file.addAction("New Finder Window", lambda: subprocess.Popen(["/usr/local/bin/goshawk-finder"], start_new_session=True))
        m_file.addAction("New Folder", self.create_new_folder)
        m_file.addSeparator()
        m_file.addAction("Open", self._open_selected)
        m_file.addAction("Quick Look", self.open_quick_look)
        m_file.addAction("Get Info", self.show_get_info)
        m_file.addSeparator()
        m_file.addAction("Rename…", self.rename_selected)
        m_file.addAction("Duplicate", self.duplicate_selected)
        m_file.addAction("Move to Trash", self.trash_selected)
        m_file.addSeparator()
        if shutil.which("dolphin"):
            m_file.addAction("Open in Dolphin", self._open_in_dolphin)
        m_file.addAction("Close Window", self.close)

        m_edit = mb.addMenu("Edit")
        m_edit.addAction("Cut", lambda: self.copy_selected(cut=True))
        m_edit.addAction("Copy", lambda: self.copy_selected(cut=False))
        m_edit.addAction("Paste", self.paste_clipboard)
        m_edit.addSeparator()
        m_edit.addAction("Select All", self._select_all)
        m_edit.addAction("Find…", lambda: self.search_input.setFocus())

        m_view = mb.addMenu("View")
        m_view.addAction("as Icons", lambda: self.set_view_mode("grid"))
        m_view.addAction("as List", lambda: self.set_view_mode("list"))
        m_view.addAction("as Columns", lambda: self.set_view_mode("columns"))
        m_view.addSeparator()
        m_view.addAction("Sort by Name", lambda: self._set_sort("name"))
        m_view.addAction("Sort by Date Modified", lambda: self._set_sort("mtime"))
        m_view.addAction("Sort by Size", lambda: self._set_sort("size"))
        m_view.addAction("Sort by Kind", lambda: self._set_sort("kind"))
        m_view.addSeparator()
        m_view.addAction("Toggle Hidden Files", self.toggle_hidden)
        m_view.addAction("Refresh", self.refresh)

        home = Path.home()
        m_go = mb.addMenu("Go")
        m_go.addAction("Back", self.go_back)
        m_go.addAction("Forward", self.go_forward)
        m_go.addAction("Enclosing Folder", self.go_up)
        m_go.addSeparator()
        m_go.addAction("Recents", lambda: self.navigate("virtual:recents"))
        m_go.addAction("Applications", lambda: self.navigate("virtual:applications"))
        m_go.addAction("Home", lambda: self.navigate(str(home)))
        m_go.addAction("Desktop", lambda: self.navigate(str(home / "Desktop")))
        m_go.addAction("Documents", lambda: self.navigate(str(home / "Documents")))
        m_go.addAction("Downloads", lambda: self.navigate(str(home / "Downloads")))
        m_go.addAction("Pictures", lambda: self.navigate(str(home / "Pictures")))
        m_go.addAction("Trash", lambda: self.navigate(str(home / ".local/share/Trash/files")))
        m_go.addSeparator()
        m_go.addAction("Go to Folder…", self.go_to_folder_dialog)
        m_go.addAction("Open Terminal Here", self._open_terminal_here)

        m_win = mb.addMenu("Window")
        m_win.addAction("Minimize", self.showMinimized)
        m_win.addAction("Zoom", lambda: self.showNormal() if self.isMaximized() else self.showMaximized())
        m_win.addSeparator()
        m_win.addAction("Close", self.close)

        m_help = mb.addMenu("Help")
        m_help.addAction(
            "About Goshawk Finder",
            lambda: QMessageBox.information(
                self,
                "About Goshawk Finder",
                "Goshawk Finder — Native Coast File Manager for Goshawk OS.",
            ),
        )

    def _select_all(self) -> None:
        if self.view_mode == "grid":
            self.grid_view.selectAll()
        elif self.view_mode == "list":
            self.list_view.selectAll()
        else:
            self.col_list.selectAll()

    def _select_item_by_path(self, target: Path) -> None:
        wanted = str(target.resolve())
        if self.view_mode == "grid":
            for i in range(self.grid_view.count()):
                it = self.grid_view.item(i)
                if it and it.data(Qt.ItemDataRole.UserRole) == wanted:
                    it.setSelected(True)
                    self.grid_view.scrollToItem(it)
                    break
        elif self.view_mode == "list":
            for i in range(self.list_view.topLevelItemCount()):
                it = self.list_view.topLevelItem(i)
                if it and it.data(0, Qt.ItemDataRole.UserRole) == wanted:
                    it.setSelected(True)
                    self.list_view.scrollToItem(it)
                    break

    # ------------------------------------------------------------------
    # UI Construction (Full-height Sidebar + Unified Finder Headerbar)
    # ------------------------------------------------------------------
    def _build_ui(self) -> None:
        central = QWidget(self)
        self.setCentralWidget(central)
        root_h = QHBoxLayout(central)
        root_h.setContentsMargins(0, 0, 0, 0)
        root_h.setSpacing(0)

        # 1. FULL-HEIGHT LEFT SIDEBAR
        self.sidebar = QFrame(central)
        self.sidebar.setObjectName("Sidebar")
        self.sidebar.setFixedWidth(212)
        sb_outer = QVBoxLayout(self.sidebar)
        sb_outer.setContentsMargins(0, 0, 0, 0)
        sb_outer.setSpacing(0)

        self.sb_scroll = QScrollArea(self.sidebar)
        self.sb_scroll.setObjectName("SidebarScroll")
        self.sb_scroll.setWidgetResizable(True)
        self.sb_scroll.setFrameShape(QFrame.Shape.NoFrame)
        self.sb_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        sb_outer.addWidget(self.sb_scroll)

        self.sb_inner = QWidget()
        self.sb_inner.setObjectName("SidebarInner")
        self.sb_layout = QVBoxLayout(self.sb_inner)
        self.sb_layout.setContentsMargins(10, 12, 10, 12)
        self.sb_layout.setSpacing(2)
        self.sb_scroll.setWidget(self.sb_inner)
        self._populate_sidebar()

        root_h.addWidget(self.sidebar)

        # 2. RIGHT PANE (Headerbar + Trash Banner + View Stack + Path/Status Bar)
        self.right_pane = QWidget(central)
        self.right_pane.setObjectName("RightPane")
        right_v = QVBoxLayout(self.right_pane)
        right_v.setContentsMargins(0, 0, 0, 0)
        right_v.setSpacing(0)

        # Unified Finder Headerbar
        self.header = QFrame(self.right_pane)
        self.header.setObjectName("HeaderBar")
        self.header.setFixedHeight(48)
        hl = QHBoxLayout(self.header)
        hl.setContentsMargins(12, 0, 12, 0)
        hl.setSpacing(6)

        self.btn_back = QPushButton()
        self.btn_back.setObjectName("NavBtn")
        self.btn_back.setFixedSize(28, 26)
        self.btn_back.setToolTip("Back (Alt+Left)")
        self.btn_back.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_back.clicked.connect(self.go_back)

        self.btn_fwd = QPushButton()
        self.btn_fwd.setObjectName("NavBtn")
        self.btn_fwd.setFixedSize(28, 26)
        self.btn_fwd.setToolTip("Forward (Alt+Right)")
        self.btn_fwd.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_fwd.clicked.connect(self.go_forward)

        self.title_label = QLabel("Home")
        self.title_label.setObjectName("HeaderTitle")
        self.title_label.setContentsMargins(6, 0, 8, 0)

        hl.addWidget(self.btn_back)
        hl.addWidget(self.btn_fwd)
        hl.addWidget(self.title_label)
        hl.addStretch(1)

        # macOS Segmented View Switcher [ Grid | List | Columns ]
        self.seg_frame = QFrame(self.header)
        self.seg_frame.setObjectName("SegmentedControl")
        seg_l = QHBoxLayout(self.seg_frame)
        seg_l.setContentsMargins(2, 2, 2, 2)
        seg_l.setSpacing(2)

        self.btn_grid = QPushButton()
        self.btn_grid.setObjectName("SegBtn")
        self.btn_grid.setFixedSize(30, 22)
        self.btn_grid.setToolTip("Icon Grid View")
        self.btn_grid.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_grid.clicked.connect(lambda: self.set_view_mode("grid"))

        self.btn_list = QPushButton()
        self.btn_list.setObjectName("SegBtn")
        self.btn_list.setFixedSize(30, 22)
        self.btn_list.setToolTip("List View")
        self.btn_list.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_list.clicked.connect(lambda: self.set_view_mode("list"))

        self.btn_cols = QPushButton()
        self.btn_cols.setObjectName("SegBtn")
        self.btn_cols.setFixedSize(30, 22)
        self.btn_cols.setToolTip("Columns View")
        self.btn_cols.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_cols.clicked.connect(lambda: self.set_view_mode("columns"))

        seg_l.addWidget(self.btn_grid)
        seg_l.addWidget(self.btn_list)
        seg_l.addWidget(self.btn_cols)
        hl.addWidget(self.seg_frame)

        self.btn_sort = QPushButton()
        self.btn_sort.setObjectName("NavBtn")
        self.btn_sort.setFixedSize(28, 26)
        self.btn_sort.setToolTip("Sort & View Options")
        self.btn_sort.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_sort.clicked.connect(self._show_options_menu)
        hl.addWidget(self.btn_sort)

        self.btn_new_folder = QPushButton()
        self.btn_new_folder.setObjectName("NavBtn")
        self.btn_new_folder.setFixedSize(28, 26)
        self.btn_new_folder.setToolTip("New Folder (Ctrl+Shift+N)")
        self.btn_new_folder.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_new_folder.clicked.connect(self.create_new_folder)
        hl.addWidget(self.btn_new_folder)

        self.search_input = QLineEdit()
        self.search_input.setObjectName("SearchInput")
        self.search_input.setPlaceholderText("Search")
        self.search_input.setClearButtonEnabled(True)
        self.search_input.setFixedWidth(176)
        self.search_input.setFixedHeight(27)
        self.search_input.textChanged.connect(self._on_search_changed)
        hl.addWidget(self.search_input)

        right_v.addWidget(self.header)

        # Optional Trash Banner
        self.trash_banner = QFrame(self.right_pane)
        self.trash_banner.setObjectName("TrashBanner")
        tb_l = QHBoxLayout(self.trash_banner)
        tb_l.setContentsMargins(16, 6, 16, 6)
        tb_lbl = QLabel("Items in Trash can be restored or permanently removed.")
        tb_lbl.setObjectName("BannerText")
        tb_l.addWidget(tb_lbl)
        tb_l.addStretch(1)
        self.btn_empty_trash = QPushButton("Empty Trash")
        self.btn_empty_trash.setObjectName("PillActionBtn")
        self.btn_empty_trash.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_empty_trash.clicked.connect(self._empty_trash)
        tb_l.addWidget(self.btn_empty_trash)
        self.trash_banner.hide()
        right_v.addWidget(self.trash_banner)

        # View Stack (Grid / List / Columns)
        self.stack = QStackedWidget(self.right_pane)

        # Grid View
        self.grid_view = QListWidget()
        self.grid_view.setObjectName("GridView")
        self.grid_view.setViewMode(QListWidget.ViewMode.IconMode)
        self.grid_view.setIconSize(QSize(64, 64))
        self.grid_view.setGridSize(QSize(112, 108))
        self.grid_view.setResizeMode(QListWidget.ResizeMode.Adjust)
        self.grid_view.setMovement(QListWidget.Movement.Static)
        self.grid_view.setWrapping(True)
        self.grid_view.setWordWrap(True)
        self.grid_view.setSpacing(6)
        self.grid_view.setSelectionMode(QAbstractItemView.SelectionMode.ExtendedSelection)
        self.grid_view.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.grid_view.customContextMenuRequested.connect(self._show_context_menu)
        self.grid_view.itemDoubleClicked.connect(self._on_grid_double_click)
        self.grid_view.itemSelectionChanged.connect(self._update_status_selection)
        self.stack.addWidget(self.grid_view)

        # List View
        self.list_view = QTreeWidget()
        self.list_view.setObjectName("ListView")
        self.list_view.setColumnCount(4)
        self.list_view.setHeaderLabels(["Name", "Date Modified", "Size", "Kind"])
        self.list_view.setRootIsDecorated(False)
        self.list_view.setUniformRowHeights(True)
        self.list_view.setAlternatingRowColors(True)
        self.list_view.setSortingEnabled(True)
        self.list_view.setIconSize(QSize(20, 20))
        self.list_view.setSelectionMode(QAbstractItemView.SelectionMode.ExtendedSelection)
        self.list_view.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.list_view.customContextMenuRequested.connect(self._show_context_menu)
        self.list_view.itemDoubleClicked.connect(self._on_list_double_click)
        self.list_view.itemSelectionChanged.connect(self._update_status_selection)
        hdr = self.list_view.header()
        hdr.setSectionResizeMode(0, QHeaderView.ResizeMode.Stretch)
        hdr.setSectionResizeMode(1, QHeaderView.ResizeMode.ResizeToContents)
        hdr.setSectionResizeMode(2, QHeaderView.ResizeMode.ResizeToContents)
        hdr.setSectionResizeMode(3, QHeaderView.ResizeMode.ResizeToContents)
        self.stack.addWidget(self.list_view)

        # Miller Columns + Inspector View
        self.col_splitter = QSplitter(Qt.Orientation.Horizontal)
        self.col_splitter.setObjectName("ColumnSplitter")

        self.col_list = QListWidget()
        self.col_list.setObjectName("ColumnList")
        self.col_list.setIconSize(QSize(18, 18))
        self.col_list.setSelectionMode(QAbstractItemView.SelectionMode.ExtendedSelection)
        self.col_list.setContextMenuPolicy(Qt.ContextMenuPolicy.CustomContextMenu)
        self.col_list.customContextMenuRequested.connect(self._show_context_menu)
        self.col_list.itemSelectionChanged.connect(self._on_column_select)
        self.col_list.itemDoubleClicked.connect(self._on_grid_double_click)
        self.col_splitter.addWidget(self.col_list)

        self.sub_col_list = QListWidget()
        self.sub_col_list.setObjectName("ColumnList")
        self.sub_col_list.setIconSize(QSize(18, 18))
        self.sub_col_list.itemSelectionChanged.connect(self._on_sub_column_select)
        self.sub_col_list.itemDoubleClicked.connect(self._on_grid_double_click)
        self.col_splitter.addWidget(self.sub_col_list)

        # Preview Inspector
        self.inspector = QFrame()
        self.inspector.setObjectName("InspectorPane")
        insp_v = QVBoxLayout(self.inspector)
        insp_v.setContentsMargins(18, 22, 18, 18)
        insp_v.setSpacing(8)
        insp_v.setAlignment(Qt.AlignmentFlag.AlignTop | Qt.AlignmentFlag.AlignHCenter)

        self.insp_thumb = QLabel()
        self.insp_thumb.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.insp_thumb.setMinimumHeight(130)
        insp_v.addWidget(self.insp_thumb)

        self.insp_name = QLabel("Select an item")
        self.insp_name.setObjectName("InspectorName")
        self.insp_name.setWordWrap(True)
        self.insp_name.setAlignment(Qt.AlignmentFlag.AlignCenter)
        insp_v.addWidget(self.insp_name)

        self.insp_meta = QLabel("")
        self.insp_meta.setObjectName("InspectorMeta")
        self.insp_meta.setWordWrap(True)
        self.insp_meta.setAlignment(Qt.AlignmentFlag.AlignCenter)
        insp_v.addWidget(self.insp_meta)

        insp_v.addSpacing(8)
        self.insp_open_btn = QPushButton("Open")
        self.insp_open_btn.setObjectName("PillActionBtn")
        self.insp_open_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.insp_open_btn.clicked.connect(self._open_selected)
        self.insp_open_btn.hide()
        insp_v.addWidget(self.insp_open_btn)

        self.insp_ql_btn = QPushButton("Quick Look")
        self.insp_ql_btn.setObjectName("SubtleActionBtn")
        self.insp_ql_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.insp_ql_btn.clicked.connect(self.open_quick_look)
        self.insp_ql_btn.hide()
        insp_v.addWidget(self.insp_ql_btn)

        insp_v.addStretch(1)
        self.col_splitter.addWidget(self.inspector)
        self.col_splitter.setSizes([260, 260, 320])
        self.stack.addWidget(self.col_splitter)

        right_v.addWidget(self.stack, 1)

        # Bottom Path Bar + Uncropped Free Space Counter
        self.bottom_bar = QFrame(self.right_pane)
        self.bottom_bar.setObjectName("BottomBar")
        self.bottom_bar.setFixedHeight(30)
        bl = QHBoxLayout(self.bottom_bar)
        bl.setContentsMargins(12, 0, 14, 0)
        bl.setSpacing(4)

        self.path_container = QWidget()
        self.path_layout = QHBoxLayout(self.path_container)
        self.path_layout.setContentsMargins(0, 0, 0, 0)
        self.path_layout.setSpacing(2)
        bl.addWidget(self.path_container)
        bl.addStretch(1)

        self.status_label = QLabel("")
        self.status_label.setObjectName("StatusText")
        bl.addWidget(self.status_label)

        right_v.addWidget(self.bottom_bar)
        root_h.addWidget(self.right_pane, 1)

    def _populate_sidebar(self) -> None:
        while self.sb_layout.count():
            item = self.sb_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()
        self.sidebar_buttons.clear()
        self.eject_buttons.clear()

        home = Path.home()
        fav_hdr = QLabel("FAVORITES")
        fav_hdr.setObjectName("SidebarSection")
        self.sb_layout.addWidget(fav_hdr)

        favorites: list[tuple[str, str, str]] = [
            ("Recents", "clock", "virtual:recents"),
            ("Applications", "apps", "virtual:applications"),
            ("Home", "home", str(home)),
            ("Desktop", "desktop", str(home / "Desktop")),
            ("Documents", "documents", str(home / "Documents")),
            ("Downloads", "downloads", str(home / "Downloads")),
            ("Pictures", "pictures", str(home / "Pictures")),
            ("Music", "music", str(home / "Music")),
            ("Videos", "videos", str(home / "Videos")),
        ]
        trash_files = home / ".local" / "share" / "Trash" / "files"
        favorites.append(("Trash", "trash", str(trash_files)))

        for label, kind, target in favorites:
            if not target.startswith("virtual:") and target != str(trash_files):
                if not Path(target).is_dir():
                    continue
            btn = SidebarButton(label, kind, target, self.navigate, self._move_paths_to_dir)
            self.sb_layout.addWidget(btn)
            self.sidebar_buttons.append(btn)

        self.sb_layout.addSpacing(12)
        loc_hdr = QLabel("LOCATIONS")
        loc_hdr.setObjectName("SidebarSection")
        self.sb_layout.addWidget(loc_hdr)

        self.mounted_drives = discover_mounted_drives()
        for drv in self.mounted_drives:
            icon_kind = "usb" if drv["removable"] else "drive"
            if drv["removable"]:
                row_w = QWidget()
                row_l = QHBoxLayout(row_w)
                row_l.setContentsMargins(0, 0, 0, 0)
                row_l.setSpacing(2)
                btn = SidebarButton(
                    drv["name"], icon_kind, drv["mountpoint"], self.navigate, self._move_paths_to_dir
                )
                btn.setToolTip(drv["tooltip"])
                row_l.addWidget(btn, 1)

                ej = QPushButton()
                ej.setObjectName("EjectBtn")
                ej.setFixedSize(22, 22)
                ej.setToolTip(f"Eject {drv['name']}")
                ej.setCursor(Qt.CursorShape.PointingHandCursor)
                ej.clicked.connect(
                    lambda _c=False, d=drv: self._eject_drive(d)
                )
                row_l.addWidget(ej)
                self.sb_layout.addWidget(row_w)
                self.sidebar_buttons.append(btn)
                self.eject_buttons.append(ej)
            else:
                btn = SidebarButton(
                    drv["name"], icon_kind, drv["mountpoint"], self.navigate, self._move_paths_to_dir
                )
                btn.setToolTip(drv["tooltip"])
                self.sb_layout.addWidget(btn)
                self.sidebar_buttons.append(btn)

        self.sb_layout.addStretch(1)

    def _setup_mount_watcher(self) -> None:
        self._mount_sig = self._read_mount_signature()
        self._mount_timer = QTimer(self)
        self._mount_timer.setInterval(3000)
        self._mount_timer.timeout.connect(self._check_mounts_changed)
        self._mount_timer.start()

    @staticmethod
    def _read_mount_signature() -> str:
        try:
            return Path("/proc/self/mountinfo").read_text(encoding="utf-8", errors="ignore")
        except OSError:
            return ""

    def _check_mounts_changed(self) -> None:
        sig = self._read_mount_signature()
        if sig and sig != self._mount_sig:
            self._mount_sig = sig
            self._populate_sidebar()
            self._apply_eject_icons()
            self._sync_sidebar_highlight()
            if not self.current_target.startswith("virtual:") and not Path(self.current_target).is_dir():
                self.navigate(str(Path.home()), record_history=False)

    def _eject_drive(self, drv: dict[str, Any]) -> None:
        mp = drv["mountpoint"]
        dev = drv.get("device", "")
        if not self.current_target.startswith("virtual:") and self.current_target.startswith(mp):
            self.navigate(str(Path.home()))
        ok = False
        err = ""
        if dev and shutil.which("udisksctl"):
            res = subprocess.run(["udisksctl", "unmount", "-b", dev], capture_output=True, text=True, check=False)
            ok = res.returncode == 0
            err = (res.stderr or res.stdout).strip()
        if not ok and shutil.which("gio"):
            res = subprocess.run(["gio", "mount", "-u", mp], capture_output=True, text=True, check=False)
            ok = res.returncode == 0
            err = (res.stderr or res.stdout).strip()
        if ok:
            self._mount_sig = self._read_mount_signature()
            self._populate_sidebar()
            self._apply_eject_icons()
            self._sync_sidebar_highlight()
        else:
            QMessageBox.warning(self, "Eject Failed", f"Could not eject {drv['name']}:\n{err or 'Device is busy'}")

    def _apply_eject_icons(self) -> None:
        col = "#989BA6" if self.dark else "#6E6E73"
        ico = draw_vector_icon("eject", col, 13)
        for ej in self.eject_buttons:
            ej.setIcon(ico)

    def _setup_shortcuts(self) -> None:
        QShortcut(QKeySequence("Alt+Left"), self, activated=self.go_back)
        QShortcut(QKeySequence("Alt+Right"), self, activated=self.go_forward)
        QShortcut(QKeySequence("Alt+Up"), self, activated=self.go_up)
        QShortcut(QKeySequence("Backspace"), self, activated=self._backspace_up)
        QShortcut(QKeySequence("Ctrl+H"), self, activated=self.toggle_hidden)
        QShortcut(QKeySequence("Ctrl+Shift+N"), self, activated=self.create_new_folder)
        QShortcut(QKeySequence("Ctrl+F"), self, activated=lambda: self.search_input.setFocus())
        QShortcut(QKeySequence("Ctrl+L"), self, activated=self.go_to_folder_dialog)
        QShortcut(QKeySequence("F5"), self, activated=self.refresh)
        QShortcut(QKeySequence("Ctrl+R"), self, activated=self.refresh)
        QShortcut(QKeySequence("F2"), self, activated=self.rename_selected)
        QShortcut(QKeySequence("Delete"), self, activated=self.trash_selected)
        QShortcut(QKeySequence("Shift+Delete"), self, activated=self.permanent_delete_selected)
        QShortcut(QKeySequence("Ctrl+C"), self, activated=lambda: self.copy_selected(cut=False))
        QShortcut(QKeySequence("Ctrl+X"), self, activated=lambda: self.copy_selected(cut=True))
        QShortcut(QKeySequence("Ctrl+V"), self, activated=self.paste_clipboard)
        QShortcut(QKeySequence("Space"), self, activated=self._space_quick_look)
        QShortcut(QKeySequence("Return"), self, activated=self._enter_open)

    def _setup_theme_watcher(self) -> None:
        self._watcher = QFileSystemWatcher(self)
        kdeglobals = Path.home() / ".config" / "kdeglobals"
        if kdeglobals.is_file():
            self._watcher.addPath(str(kdeglobals))
        self._watcher.fileChanged.connect(self._on_kdeglobals_changed)

    def _on_kdeglobals_changed(self) -> None:
        QTimer.singleShot(250, self._recheck_theme)

    def _recheck_theme(self) -> None:
        kdeglobals = Path.home() / ".config" / "kdeglobals"
        if kdeglobals.is_file() and str(kdeglobals) not in self._watcher.files():
            self._watcher.addPath(str(kdeglobals))
        new_dark = detect_coast_mode() == "dark"
        if new_dark != self.dark:
            self.dark = new_dark
            self._apply_theme()
            self.refresh()

    # ------------------------------------------------------------------
    # Coast Dark / Coast Light Palette (Zero Blue Focus Ovals!)
    # ------------------------------------------------------------------
    def _apply_theme(self) -> None:
        if self.dark:
            c = {
                "sidebar": "#17181D",
                "pane": "#1E1F24",
                "alt_row": "#23242B",
                "header": "#25262C",
                "bottom": "#1C1D22",
                "border": "rgba(255,255,255,0.09)",
                "fg": "#F5F5F7",
                "muted": "#8E919C",
                "hover": "rgba(255,255,255,0.08)",
                "seg_bg": "rgba(255,255,255,0.07)",
                "seg_active": "rgba(255,255,255,0.18)",
                "input_bg": "rgba(255,255,255,0.07)",
                "input_bdr": "rgba(255,255,255,0.12)",
                "input_focus": "rgba(255,255,255,0.28)",
                "accent": "#0A84FF",
                "icon_fg": "#E6E8EE",
                "icon_dim": "#60636E",
                "menu_bg": "#24252B",
                "menu_bdr": "rgba(255,255,255,0.14)",
            }
        else:
            c = {
                "sidebar": "#E9ECF1",
                "pane": "#FFFFFF",
                "alt_row": "#F6F7FA",
                "header": "#F5F6F8",
                "bottom": "#F3F4F7",
                "border": "rgba(0,0,0,0.09)",
                "fg": "#1D1D1F",
                "muted": "#6E6E73",
                "hover": "rgba(0,0,0,0.06)",
                "seg_bg": "rgba(0,0,0,0.05)",
                "seg_active": "#FFFFFF",
                "input_bg": "rgba(0,0,0,0.05)",
                "input_bdr": "rgba(0,0,0,0.11)",
                "input_focus": "rgba(0,0,0,0.28)",
                "accent": "#007AFF",
                "icon_fg": "#2C2E33",
                "icon_dim": "#A5A8B2",
                "menu_bg": "#FFFFFF",
                "menu_bdr": "rgba(0,0,0,0.14)",
            }

        self.setStyleSheet(
            f"""
            * {{ outline: none; }}
            QMainWindow, QWidget#RightPane {{ background: {c['pane']}; color: {c['fg']}; }}
            QFrame#Sidebar, QScrollArea#SidebarScroll, QWidget#SidebarInner {{
                background: {c['sidebar']};
            }}
            QFrame#Sidebar {{ border-right: 1px solid {c['border']}; }}
            QLabel#SidebarSection {{
                color: {c['muted']};
                font-size: 10.5px;
                font-weight: 700;
                letter-spacing: 0.6px;
                padding: 4px 8px 3px 8px;
            }}
            QPushButton[active="false"] {{
                background: transparent;
                color: {c['fg']};
                border: none;
                border-radius: 7px;
                text-align: left;
                padding: 4px 10px;
                font-size: 12.5px;
                font-weight: 500;
            }}
            QPushButton[active="false"]:hover {{
                background: {c['hover']};
            }}
            QPushButton[active="true"] {{
                background: {c['accent']};
                color: #FFFFFF;
                border: none;
                border-radius: 7px;
                text-align: left;
                padding: 4px 10px;
                font-size: 12.5px;
                font-weight: 600;
            }}
            QFrame#HeaderBar {{
                background: {c['header']};
                border-bottom: 1px solid {c['border']};
            }}
            QLabel#HeaderTitle {{
                color: {c['fg']};
                font-size: 14px;
                font-weight: 700;
            }}
            QPushButton#NavBtn {{
                background: transparent;
                border: none;
                border-radius: 6px;
            }}
            QPushButton#NavBtn:hover {{ background: {c['hover']}; }}
            QPushButton#NavBtn:disabled {{ opacity: 0.35; }}
            QFrame#SegmentedControl {{
                background: {c['seg_bg']};
                border: 1px solid {c['border']};
                border-radius: 7px;
            }}
            QPushButton#SegBtn {{
                background: transparent;
                border: none;
                border-radius: 5px;
            }}
            QPushButton#SegBtn:hover {{ background: {c['hover']}; }}
            QPushButton#SegBtn[segActive="true"] {{
                background: {c['seg_active']};
            }}
            QLineEdit#SearchInput {{
                background: {c['input_bg']};
                color: {c['fg']};
                border: 1px solid {c['input_bdr']};
                border-radius: 7px;
                padding: 2px 10px;
                font-size: 12px;
                selection-background-color: {c['accent']};
                selection-color: #FFFFFF;
            }}
            QLineEdit#SearchInput:focus {{
                border: 1px solid {c['input_focus']};
            }}
            QFrame#TrashBanner {{
                background: {c['header']};
                border-bottom: 1px solid {c['border']};
            }}
            QLabel#BannerText {{ color: {c['muted']}; font-size: 12px; }}
            QPushButton#PillActionBtn {{
                background: {c['accent']};
                color: #FFFFFF;
                border: none;
                border-radius: 6px;
                padding: 5px 12px;
                font-size: 12px;
                font-weight: 600;
            }}
            QPushButton#PillActionBtn:hover {{ background: #2A96FF; }}
            QPushButton#SubtleActionBtn {{
                background: {c['hover']};
                color: {c['fg']};
                border: 1px solid {c['border']};
                border-radius: 6px;
                padding: 5px 12px;
                font-size: 12px;
                font-weight: 500;
            }}
            QListWidget#GridView {{
                background: {c['pane']};
                color: {c['fg']};
                border: none;
                padding: 12px;
                font-size: 12px;
            }}
            QListWidget#GridView::item {{
                border-radius: 8px;
                padding: 6px 4px;
                color: {c['fg']};
            }}
            QListWidget#GridView::item:hover {{
                background: {c['hover']};
            }}
            QListWidget#GridView::item:selected {{
                background: {c['accent']};
                color: #FFFFFF;
            }}
            QTreeWidget#ListView {{
                background: {c['pane']};
                alternate-background-color: {c['alt_row']};
                color: {c['fg']};
                border: none;
                font-size: 12.5px;
            }}
            QTreeWidget#ListView::item {{
                height: 28px;
                padding: 2px 6px;
            }}
            QTreeWidget#ListView::item:hover {{
                background: {c['hover']};
            }}
            QTreeWidget#ListView::item:selected {{
                background: {c['accent']};
                color: #FFFFFF;
            }}
            QHeaderView::section {{
                background: {c['header']};
                color: {c['muted']};
                border: none;
                border-bottom: 1px solid {c['border']};
                padding: 5px 10px;
                font-size: 11.5px;
                font-weight: 600;
            }}
            QListWidget#ColumnList {{
                background: {c['pane']};
                color: {c['fg']};
                border: none;
                border-right: 1px solid {c['border']};
                padding: 6px;
                font-size: 12.5px;
            }}
            QListWidget#ColumnList::item {{
                height: 26px;
                border-radius: 6px;
                padding: 2px 8px;
            }}
            QListWidget#ColumnList::item:selected {{
                background: {c['accent']};
                color: #FFFFFF;
            }}
            QFrame#InspectorPane {{
                background: {c['pane']};
            }}
            QLabel#InspectorName {{
                color: {c['fg']};
                font-size: 14px;
                font-weight: 700;
            }}
            QLabel#InspectorMeta {{
                color: {c['muted']};
                font-size: 12px;
                line-height: 1.4;
            }}
            QFrame#BottomBar {{
                background: {c['bottom']};
                border-top: 1px solid {c['border']};
            }}
            QPushButton#CrumbBtn {{
                background: transparent;
                color: {c['muted']};
                border: none;
                border-radius: 4px;
                padding: 2px 5px;
                font-size: 11.5px;
                font-weight: 500;
            }}
            QPushButton#CrumbBtn:hover {{
                background: {c['hover']};
                color: {c['fg']};
            }}
            QLabel#CrumbSep, QLabel#StatusText {{
                color: {c['muted']};
                font-size: 11.5px;
            }}
            QMenu {{
                background: {c['menu_bg']};
                color: {c['fg']};
                border: 1px solid {c['menu_bdr']};
                border-radius: 8px;
                padding: 5px;
            }}
            QMenu::item {{
                padding: 6px 16px;
                border-radius: 5px;
                font-size: 12.5px;
            }}
            QMenu::item:selected {{
                background: {c['accent']};
                color: #FFFFFF;
            }}
            QMenu::separator {{
                height: 1px;
                background: {c['border']};
                margin: 4px 8px;
            }}
            QPushButton#EjectBtn {{
                background: transparent;
                border: none;
                border-radius: 5px;
            }}
            QPushButton#EjectBtn:hover {{
                background: {c['hover']};
            }}
            QScrollBar:vertical {{
                background: transparent;
                width: 8px;
                margin: 2px;
            }}
            QScrollBar::handle:vertical {{
                background: rgba(130, 134, 146, 0.45);
                border-radius: 4px;
                min-height: 28px;
            }}
            QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {{ height: 0; }}
            """
        )

        # Update toolbar icons to match light/dark foreground
        fg = c["icon_fg"]
        self.btn_back.setIcon(draw_vector_icon("back", fg, 16))
        self.btn_fwd.setIcon(draw_vector_icon("forward", fg, 16))
        self.btn_grid.setIcon(draw_vector_icon("grid", fg, 14))
        self.btn_list.setIcon(draw_vector_icon("list", fg, 14))
        self.btn_cols.setIcon(draw_vector_icon("columns", fg, 14))
        self.btn_sort.setIcon(draw_vector_icon("sort", fg, 15))
        self.btn_new_folder.setIcon(draw_vector_icon("plus", fg, 15))
        self._apply_eject_icons()
        self._sync_segmented_buttons()
        self._sync_sidebar_highlight()

    def _sync_segmented_buttons(self) -> None:
        for btn, mode in (
            (self.btn_grid, "grid"),
            (self.btn_list, "list"),
            (self.btn_cols, "columns"),
        ):
            btn.setProperty("segActive", self.view_mode == mode)
            btn.style().unpolish(btn)
            btn.style().polish(btn)

    def _sync_sidebar_highlight(self) -> None:
        cur = self.current_target
        for btn in self.sidebar_buttons:
            is_act = btn.target == cur
            if not is_act and not cur.startswith("virtual:") and not btn.target.startswith("virtual:"):
                try:
                    is_act = Path(btn.target).resolve() == Path(cur).resolve()
                except OSError:
                    is_act = False
            btn.set_active_style(is_act, self.dark)

    # ------------------------------------------------------------------
    # Navigation & Directory Loading
    # ------------------------------------------------------------------
    def navigate(self, target: str, record_history: bool = True) -> None:
        if not target.startswith("virtual:"):
            p = Path(target).expanduser()
            if str(p).endswith("/Trash/files"):
                p.mkdir(parents=True, exist_ok=True)
            if not p.exists():
                p = Path.home()
            target = str(p.resolve())

        if record_history and target != self.current_target:
            self.history = self.history[: self.history_idx + 1]
            self.history.append(target)
            self.history_idx = len(self.history) - 1

        self.current_target = target
        self.search_input.blockSignals(True)
        self.search_input.clear()
        self.search_input.blockSignals(False)

        self.btn_back.setEnabled(self.history_idx > 0)
        self.btn_fwd.setEnabled(self.history_idx < len(self.history) - 1)
        self._sync_sidebar_highlight()
        self._update_header_and_crumbs()
        self.refresh()

    def go_back(self) -> None:
        if self.history_idx > 0:
            self.history_idx -= 1
            self.navigate(self.history[self.history_idx], record_history=False)

    def go_forward(self) -> None:
        if self.history_idx < len(self.history) - 1:
            self.history_idx += 1
            self.navigate(self.history[self.history_idx], record_history=False)

    def go_up(self) -> None:
        if self.current_target.startswith("virtual:"):
            return
        parent = Path(self.current_target).parent
        if str(parent) != self.current_target:
            self.navigate(str(parent))

    def _backspace_up(self) -> None:
        if self.search_input.hasFocus():
            return
        self.go_up()

    def set_view_mode(self, mode: str) -> None:
        self.view_mode = mode
        idx = {"grid": 0, "list": 1, "columns": 2}.get(mode, 0)
        self.stack.setCurrentIndex(idx)
        self._sync_segmented_buttons()
        self.refresh()

    def toggle_hidden(self) -> None:
        self.show_hidden = not self.show_hidden
        self.refresh()

    def _on_search_changed(self) -> None:
        self.refresh()

    def _drive_name_for_path(self, target_path: str) -> tuple[str, str]:
        best_mp = "/"
        best_name = "System Drive"
        for drv in self.mounted_drives:
            mp = drv["mountpoint"]
            if target_path == mp or (mp != "/" and target_path.startswith(mp + "/")) or (mp == "/" and best_mp == "/"):
                if len(mp) >= len(best_mp):
                    best_mp = mp
                    best_name = drv["name"]
        return best_name, best_mp

    def _update_header_and_crumbs(self) -> None:
        trash_dir = str((Path.home() / ".local/share/Trash/files").resolve())
        is_trash = self.current_target == trash_dir
        self.trash_banner.setVisible(is_trash)

        matched_drive = next((d for d in self.mounted_drives if d["mountpoint"] == self.current_target), None)
        if self.current_target == "virtual:recents":
            title = "Recents"
        elif self.current_target == "virtual:applications":
            title = "Applications"
        elif is_trash:
            title = "Trash"
        elif matched_drive is not None:
            title = matched_drive["name"]
        else:
            title = Path(self.current_target).name or "System Drive"

        self.title_label.setText(title)
        self.setWindowTitle(f"{title} — Finder")

        # Rebuild clickable path breadcrumbs
        while self.path_layout.count():
            item = self.path_layout.takeAt(0)
            if item.widget():
                item.widget().deleteLater()

        if self.current_target == "virtual:recents":
            lbl = QLabel("Recent Files")
            lbl.setObjectName("StatusText")
            self.path_layout.addWidget(lbl)
            return
        if self.current_target == "virtual:applications":
            lbl = QLabel("Installed Applications")
            lbl.setObjectName("StatusText")
            self.path_layout.addWidget(lbl)
            return

        root_name, root_mp = self._drive_name_for_path(self.current_target)
        p = Path(self.current_target)
        base = Path(root_mp)
        parts: list[tuple[str, str]] = [(root_name, root_mp)]
        try:
            rel = p.relative_to(base)
            acc = base
            for part in rel.parts:
                acc = acc / part
                parts.append((part, str(acc)))
        except ValueError:
            pass

        for i, (label, full_p) in enumerate(parts):
            if i > 0:
                sep = QLabel("›")
                sep.setObjectName("CrumbSep")
                self.path_layout.addWidget(sep)
            btn = QPushButton(label)
            btn.setObjectName("CrumbBtn")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _checked=False, target=full_p: self.navigate(target))
            self.path_layout.addWidget(btn)

    def _icon_for_app(self, app_info: dict[str, Any], size: int) -> QIcon:
        ico_name = app_info.get("icon", "")
        if ico_name:
            if Path(ico_name).is_file():
                return QIcon(ico_name)
            ico = QIcon.fromTheme(ico_name)
            if not ico.isNull():
                return ico
        return self.icon_cache.icon_for(app_info["path"], size, self.dark)

    def _collect_entries(self) -> list[Path]:
        query = self.search_input.text().strip().lower()
        entries: list[Path] = []

        if self.current_target == "virtual:recents":
            home = Path.home()
            scan_dirs = [
                home / "Desktop",
                home / "Documents",
                home / "Downloads",
                home / "Pictures",
            ]
            found: list[tuple[float, Path]] = []
            for d in scan_dirs:
                if not d.is_dir():
                    continue
                try:
                    for item in d.iterdir():
                        if not self.show_hidden and item.name.startswith("."):
                            continue
                        if item.is_file():
                            if query and query not in item.name.lower():
                                continue
                            try:
                                found.append((item.stat().st_mtime, item))
                            except OSError:
                                pass
                except OSError:
                    pass
            found.sort(key=lambda pair: pair[0], reverse=True)
            return [p for _, p in found[:60]]

        cur = Path(self.current_target)
        try:
            for item in cur.iterdir():
                if not self.show_hidden and item.name.startswith("."):
                    continue
                if query and query not in item.name.lower():
                    continue
                entries.append(item)
        except OSError:
            return []

        def sort_tuple(p: Path) -> Any:
            is_dir = p.is_dir()
            try:
                st = p.stat()
                sz = st.st_size
                mt = st.st_mtime
            except OSError:
                sz = 0
                mt = 0.0
            if self.sort_key == "mtime":
                primary: Any = -mt if not self.sort_desc else mt
            elif self.sort_key == "size":
                primary = -sz if not self.sort_desc else sz
            elif self.sort_key == "kind":
                primary = describe_kind(p).lower()
            else:
                primary = p.name.lower()
            return (0 if is_dir else 1, primary, p.name.lower())

        entries.sort(key=sort_tuple, reverse=(self.sort_desc and self.sort_key in ("name", "kind")))
        return entries

    def refresh(self) -> None:
        self._app_meta_map.clear()

        if self.current_target == "virtual:applications":
            apps = list_installed_applications(self.search_input.text())
            self._last_count = len(apps)
            for app_info in apps:
                self._app_meta_map[str(app_info["path"])] = app_info

            if self.view_mode == "grid":
                self.grid_view.clear()
                for app_info in apps:
                    item = QListWidgetItem(self._icon_for_app(app_info, 64), app_info["name"])
                    item.setData(Qt.ItemDataRole.UserRole, str(app_info["path"]))
                    item.setTextAlignment(Qt.AlignmentFlag.AlignHCenter | Qt.AlignmentFlag.AlignTop)
                    item.setToolTip(app_info.get("comment") or app_info["name"])
                    self.grid_view.addItem(item)
            elif self.view_mode == "list":
                self.list_view.setSortingEnabled(False)
                self.list_view.clear()
                for app_info in apps:
                    p = app_info["path"]
                    try:
                        st = p.stat()
                        mt = st.st_mtime
                    except OSError:
                        mt = 0.0
                    row = FinderListItem(
                        [app_info["name"], format_mtime(mt), "—", "Application"],
                        -1,
                        mt,
                        False,
                    )
                    row.setIcon(0, self._icon_for_app(app_info, 20))
                    row.setData(0, Qt.ItemDataRole.UserRole, str(p))
                    self.list_view.addTopLevelItem(row)
                self.list_view.setSortingEnabled(True)
            else:
                self.col_list.clear()
                self.sub_col_list.clear()
                for app_info in apps:
                    item = QListWidgetItem(self._icon_for_app(app_info, 18), app_info["name"])
                    item.setData(Qt.ItemDataRole.UserRole, str(app_info["path"]))
                    self.col_list.addItem(item)
                self._clear_inspector()

            self._update_status_selection()
            return

        entries = self._collect_entries()
        self._last_count = len(entries)

        if self.view_mode == "grid":
            self.grid_view.clear()
            for p in entries:
                item = QListWidgetItem(self.icon_cache.icon_for(p, 64, self.dark), p.name)
                item.setData(Qt.ItemDataRole.UserRole, str(p))
                item.setTextAlignment(Qt.AlignmentFlag.AlignHCenter | Qt.AlignmentFlag.AlignTop)
                item.setToolTip(str(p))
                self.grid_view.addItem(item)
        elif self.view_mode == "list":
            self.list_view.setSortingEnabled(False)
            self.list_view.clear()
            for p in entries:
                is_dir = p.is_dir()
                try:
                    st = p.stat()
                    sz = -1 if is_dir else st.st_size
                    mt = st.st_mtime
                except OSError:
                    sz = -1
                    mt = 0.0
                row = FinderListItem(
                    [p.name, format_mtime(mt), "—" if is_dir else format_size(sz), describe_kind(p)],
                    sz,
                    mt,
                    is_dir,
                )
                row.setIcon(0, self.icon_cache.icon_for(p, 20, self.dark))
                row.setData(0, Qt.ItemDataRole.UserRole, str(p))
                self.list_view.addTopLevelItem(row)
            self.list_view.setSortingEnabled(True)
        else:
            self.col_list.clear()
            self.sub_col_list.clear()
            for p in entries:
                suffix = "  ›" if p.is_dir() else ""
                item = QListWidgetItem(self.icon_cache.icon_for(p, 18, self.dark), p.name + suffix)
                item.setData(Qt.ItemDataRole.UserRole, str(p))
                self.col_list.addItem(item)
            self._clear_inspector()

        self._update_status_selection()

    def _update_status_selection(self) -> None:
        selected = self.selected_paths()
        count = getattr(self, "_last_count", 0)
        usage_target = Path.home() if self.current_target.startswith("virtual:") else Path(self.current_target)
        try:
            du = shutil.disk_usage(usage_target)
            avail = format_size(du.free)
        except OSError:
            avail = ""

        noun = "item" if count == 1 else "items"
        if selected:
            sel_txt = f"{len(selected)} of {count} selected"
        else:
            sel_txt = f"{count} {noun}"
        self.status_label.setText(f"{sel_txt}   •   {avail} available" if avail else sel_txt)

    # ------------------------------------------------------------------
    # Selection, Column Inspector & Opening
    # ------------------------------------------------------------------
    def selected_paths(self) -> list[Path]:
        if self.view_mode == "grid":
            return [Path(i.data(Qt.ItemDataRole.UserRole)) for i in self.grid_view.selectedItems()]
        if self.view_mode == "list":
            return [Path(i.data(0, Qt.ItemDataRole.UserRole)) for i in self.list_view.selectedItems()]
        sub_sel = self.sub_col_list.selectedItems()
        if sub_sel:
            return [Path(i.data(Qt.ItemDataRole.UserRole)) for i in sub_sel]
        return [Path(i.data(Qt.ItemDataRole.UserRole)) for i in self.col_list.selectedItems()]

    def _on_column_select(self) -> None:
        self._update_status_selection()
        items = self.col_list.selectedItems()
        self.sub_col_list.clear()
        if not items:
            self._clear_inspector()
            return
        p = Path(items[0].data(Qt.ItemDataRole.UserRole))
        if p.is_dir():
            try:
                children = sorted(
                    [c for c in p.iterdir() if self.show_hidden or not c.name.startswith(".")],
                    key=lambda x: (0 if x.is_dir() else 1, x.name.lower()),
                )
                for c in children[:300]:
                    ci = QListWidgetItem(
                        self.icon_cache.icon_for(c, 18, self.dark),
                        c.name + ("  ›" if c.is_dir() else ""),
                    )
                    ci.setData(Qt.ItemDataRole.UserRole, str(c))
                    self.sub_col_list.addItem(ci)
            except OSError:
                pass
        self._update_inspector(p)

    def _on_sub_column_select(self) -> None:
        items = self.sub_col_list.selectedItems()
        if items:
            self._update_inspector(Path(items[0].data(Qt.ItemDataRole.UserRole)))

    def _clear_inspector(self) -> None:
        self.insp_thumb.clear()
        self.insp_name.setText("Select an item")
        self.insp_meta.setText("")
        self.insp_open_btn.hide()
        self.insp_ql_btn.hide()

    def _update_inspector(self, p: Path) -> None:
        app_meta = self._app_meta_map.get(str(p))
        if app_meta is not None:
            self.insp_thumb.setPixmap(self._icon_for_app(app_meta, 84).pixmap(84, 84))
            self.insp_name.setText(app_meta["name"])
            desc = app_meta.get("comment") or "Installed Application"
            self.insp_meta.setText(f"Application\n{desc}")
            self.insp_open_btn.show()
            self.insp_ql_btn.hide()
            return

        if p.is_file() and p.suffix.lower() in IMAGE_EXTS:
            pm = QPixmap(str(p))
            if not pm.isNull():
                self.insp_thumb.setPixmap(
                    pm.scaled(220, 150, Qt.AspectRatioMode.KeepAspectRatio, Qt.TransformationMode.SmoothTransformation)
                )
        else:
            self.insp_thumb.setPixmap(self.icon_cache.icon_for(p, 84, self.dark).pixmap(84, 84))

        self.insp_name.setText(p.name)
        try:
            st = p.stat()
            sz = "Folder" if p.is_dir() else format_size(st.st_size)
            perms = stat.filemode(st.st_mode)
            self.insp_meta.setText(
                f"{describe_kind(p)}\nSize: {sz}\nModified: {format_mtime(st.st_mtime)}\nPermissions: {perms}"
            )
        except OSError:
            self.insp_meta.setText(describe_kind(p))
        self.insp_open_btn.show()
        self.insp_ql_btn.setVisible(p.is_file())

    def _on_grid_double_click(self, item: QListWidgetItem) -> None:
        p = Path(item.data(Qt.ItemDataRole.UserRole))
        self.open_path(p)

    def _on_list_double_click(self, item: QTreeWidgetItem, _col: int) -> None:
        p = Path(item.data(0, Qt.ItemDataRole.UserRole))
        self.open_path(p)

    def _enter_open(self) -> None:
        if self.search_input.hasFocus():
            return
        self._open_selected()

    def _open_selected(self) -> None:
        paths = self.selected_paths()
        if paths:
            self.open_path(paths[0])

    def open_path(self, p: Path) -> None:
        app_meta = self._app_meta_map.get(str(p))
        if app_meta and app_meta.get("is_desktop"):
            launch_desktop_app(p, app_meta.get("exec", ""))
            return
        if p.is_dir():
            self.navigate(str(p))
            return
        ext = p.suffix.lower()
        if ext == ".desktop":
            parsed = parse_desktop_entry(p)
            launch_desktop_app(p, parsed.get("Exec", "") if parsed else "")
            return
        if ext in (".exe", ".msi") and shutil.which("apexos-exe-helper"):
            subprocess.Popen(["apexos-exe-helper", str(p)], start_new_session=True)
            return
        if ext == ".appimage" and shutil.which("condor") and not os.access(p, os.X_OK):
            subprocess.Popen(["condor", str(p)], start_new_session=True)
            return
        subprocess.Popen(["xdg-open", str(p)], start_new_session=True)

    def _space_quick_look(self) -> None:
        if self.search_input.hasFocus():
            return
        self.open_quick_look()

    def open_quick_look(self) -> None:
        paths = self.selected_paths()
        if not paths:
            return
        dlg = QuickLookDialog(paths[0], self.dark, self)
        dlg.exec()

    # ------------------------------------------------------------------
    # File Actions & Context Menu
    # ------------------------------------------------------------------
    def _show_options_menu(self) -> None:
        menu = QMenu(self)
        for key, label in (
            ("name", "Sort by Name"),
            ("mtime", "Sort by Date Modified"),
            ("size", "Sort by Size"),
            ("kind", "Sort by Kind"),
        ):
            act = QAction(label, self)
            act.setCheckable(True)
            act.setChecked(self.sort_key == key)
            act.triggered.connect(lambda _c=False, k=key: self._set_sort(k))
            menu.addAction(act)

        menu.addSeparator()
        act_hidden = QAction("Show Hidden Files (Ctrl+H)", self)
        act_hidden.setCheckable(True)
        act_hidden.setChecked(self.show_hidden)
        act_hidden.triggered.connect(self.toggle_hidden)
        menu.addAction(act_hidden)

        menu.addSeparator()
        menu.addAction("Go to Folder… (Ctrl+L)", self.go_to_folder_dialog)
        menu.addAction("Open Terminal Here", self._open_terminal_here)
        if shutil.which("dolphin"):
            menu.addAction("Open in Dolphin", self._open_in_dolphin)
        menu.exec(self.btn_sort.mapToGlobal(QPoint(0, self.btn_sort.height() + 4)))

    def _set_sort(self, key: str) -> None:
        if self.sort_key == key:
            self.sort_desc = not self.sort_desc
        else:
            self.sort_key = key
            self.sort_desc = False
        self.refresh()

    def _show_context_menu(self, pos: QPoint) -> None:
        sender = self.sender()
        paths = self.selected_paths()
        menu = QMenu(self)

        if paths:
            menu.addAction("Open", self._open_selected)
            menu.addAction("Quick Look (Space)", self.open_quick_look)
            menu.addSeparator()
            menu.addAction("Copy", lambda: self.copy_selected(cut=False))
            menu.addAction("Cut", lambda: self.copy_selected(cut=True))
            if len(paths) == 1:
                menu.addAction("Rename…", self.rename_selected)
                menu.addAction("Duplicate", self.duplicate_selected)
                menu.addAction("Copy Path", lambda: QApplication.clipboard().setText(str(paths[0])))
            menu.addSeparator()
            menu.addAction("Move to Trash", self.trash_selected)
            menu.addAction("Get Info", self.show_get_info)
            menu.addSeparator()

        if self._clipboard_has_files() and not self.current_target.startswith("virtual:"):
            menu.addAction("Paste", self.paste_clipboard)
            menu.addSeparator()

        if not self.current_target.startswith("virtual:"):
            menu.addAction("New Folder", self.create_new_folder)
            menu.addAction("Open Terminal Here", self._open_terminal_here)
            if shutil.which("dolphin"):
                menu.addAction("Open in Dolphin", self._open_in_dolphin)
            menu.addSeparator()

        act_hid = QAction("Show Hidden Files", self)
        act_hid.setCheckable(True)
        act_hid.setChecked(self.show_hidden)
        act_hid.triggered.connect(self.toggle_hidden)
        menu.addAction(act_hid)

        if isinstance(sender, QWidget):
            menu.exec(sender.mapToGlobal(pos))

    def create_new_folder(self) -> None:
        if self.current_target.startswith("virtual:"):
            return
        name, ok = QInputDialog.getText(self, "New Folder", "Folder name:", text="Untitled Folder")
        if not ok or not name.strip():
            return
        clean = name.strip().replace("/", "_")
        target = Path(self.current_target) / clean
        try:
            target.mkdir(parents=False, exist_ok=False)
            self.refresh()
        except Exception as exc:
            QMessageBox.warning(self, "New Folder", f"Could not create folder:\n{exc}")

    def go_to_folder_dialog(self) -> None:
        start = str(Path.home()) if self.current_target.startswith("virtual:") else self.current_target
        text, ok = QInputDialog.getText(self, "Go to Folder", "Enter path:", text=start)
        if ok and text.strip():
            dest = Path(text.strip()).expanduser()
            if dest.is_dir():
                self.navigate(str(dest))
            else:
                QMessageBox.warning(self, "Go to Folder", f"Folder not found:\n{dest}")

    def rename_selected(self) -> None:
        paths = self.selected_paths()
        if len(paths) != 1:
            return
        src = paths[0]
        new_name, ok = QInputDialog.getText(self, "Rename", "New name:", text=src.name)
        if not ok or not new_name.strip() or new_name.strip() == src.name:
            return
        clean = new_name.strip().replace("/", "_")
        dst = src.parent / clean
        try:
            src.rename(dst)
            self.refresh()
        except Exception as exc:
            QMessageBox.warning(self, "Rename Failed", str(exc))

    def duplicate_selected(self) -> None:
        paths = self.selected_paths()
        if len(paths) != 1:
            return
        src = paths[0]
        stem, suf = (src.name, "") if src.is_dir() else (src.stem, src.suffix)
        idx = 1
        while True:
            label = " copy" if idx == 1 else f" copy {idx}"
            dst = src.parent / f"{stem}{label}{suf}"
            if not dst.exists():
                break
            idx += 1
        try:
            if src.is_dir():
                shutil.copytree(src, dst)
            else:
                shutil.copy2(src, dst)
            self.refresh()
        except Exception as exc:
            QMessageBox.warning(self, "Duplicate Failed", str(exc))

    def copy_selected(self, cut: bool = False) -> None:
        paths = self.selected_paths()
        if not paths:
            return
        self.clipboard_paths = paths
        self.clipboard_cut = cut
        mime = QMimeData()
        mime.setUrls([QUrl.fromLocalFile(str(p)) for p in paths])
        QApplication.clipboard().setMimeData(mime)

    def _clipboard_has_files(self) -> bool:
        if self.clipboard_paths:
            return True
        md = QApplication.clipboard().mimeData()
        return bool(md and md.hasUrls())

    def paste_clipboard(self) -> None:
        if self.current_target.startswith("virtual:"):
            return
        dest_dir = Path(self.current_target)
        sources = list(self.clipboard_paths)
        if not sources:
            md = QApplication.clipboard().mimeData()
            if md and md.hasUrls():
                sources = [Path(u.toLocalFile()) for u in md.urls() if u.isLocalFile()]
        if not sources:
            return
        for src in sources:
            if not src.exists():
                continue
            dst = dest_dir / src.name
            if dst.exists():
                stem, suf = (src.name, "") if src.is_dir() else (src.stem, src.suffix)
                i = 1
                while (dest_dir / f"{stem} ({i}){suf}").exists():
                    i += 1
                dst = dest_dir / f"{stem} ({i}){suf}"
            try:
                if self.clipboard_cut:
                    shutil.move(str(src), str(dst))
                elif src.is_dir():
                    shutil.copytree(src, dst)
                else:
                    shutil.copy2(src, dst)
            except Exception as exc:
                QMessageBox.warning(self, "Paste Failed", f"{src.name}: {exc}")
        if self.clipboard_cut:
            self.clipboard_paths = []
            self.clipboard_cut = False
        self.refresh()

    def _move_paths_to_dir(self, paths: list[Path], dest_dir: Path) -> None:
        if not dest_dir.is_dir():
            return
        for src in paths:
            if not src.exists() or src.parent == dest_dir or src == dest_dir:
                continue
            try:
                shutil.move(str(src), str(dest_dir / src.name))
            except Exception as exc:
                QMessageBox.warning(self, "Move Failed", f"{src.name}: {exc}")
        self.refresh()

    def trash_selected(self) -> None:
        paths = self.selected_paths()
        if not paths:
            return
        trash_files = Path.home() / ".local/share/Trash/files"
        trash_info = Path.home() / ".local/share/Trash/info"
        trash_files.mkdir(parents=True, exist_ok=True)
        trash_info.mkdir(parents=True, exist_ok=True)

        for p in paths:
            if str(p).startswith(str(trash_files)):
                self.permanent_delete_selected()
                return
            if shutil.which("gio"):
                res = subprocess.run(["gio", "trash", str(p)], check=False)
                if res.returncode == 0:
                    continue
            if shutil.which("kioclient"):
                res = subprocess.run(["kioclient", "move", str(p), "trash:/"], check=False)
                if res.returncode == 0:
                    continue
            # Safe freedesktop Trash fallback
            dst_name = p.name
            i = 1
            while (trash_files / dst_name).exists():
                dst_name = f"{p.stem}.{i}{p.suffix}"
                i += 1
            try:
                shutil.move(str(p), str(trash_files / dst_name))
                ts = datetime.datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
                (trash_info / f"{dst_name}.trashinfo").write_text(
                    f"[Trash Info]\nPath={urllib.parse.quote(str(p))}\nDeletionDate={ts}\n",
                    encoding="utf-8",
                )
            except Exception as exc:
                QMessageBox.warning(self, "Trash Failed", f"{p.name}: {exc}")
        self.refresh()

    def permanent_delete_selected(self) -> None:
        paths = self.selected_paths()
        if not paths:
            return
        names = ", ".join(p.name for p in paths[:4]) + ("…" if len(paths) > 4 else "")
        ans = QMessageBox.question(
            self,
            "Delete Permanently",
            f"Permanently delete {len(paths)} item(s) ({names})? This cannot be undone.",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if ans != QMessageBox.StandardButton.Yes:
            return
        for p in paths:
            try:
                if p.is_dir() and not p.is_symlink():
                    shutil.rmtree(p)
                else:
                    p.unlink(missing_ok=True)
            except Exception as exc:
                QMessageBox.warning(self, "Delete Failed", f"{p.name}: {exc}")
        self.refresh()

    def _empty_trash(self) -> None:
        ans = QMessageBox.question(
            self,
            "Empty Trash",
            "Permanently erase all items in the Trash?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if ans != QMessageBox.StandardButton.Yes:
            return
        for sub in ("files", "info"):
            d = Path.home() / ".local/share/Trash" / sub
            if d.is_dir():
                for child in d.iterdir():
                    try:
                        if child.is_dir() and not child.is_symlink():
                            shutil.rmtree(child)
                        else:
                            child.unlink(missing_ok=True)
                    except OSError:
                        pass
        self.refresh()

    def show_get_info(self) -> None:
        paths = self.selected_paths()
        if not paths:
            return
        p = paths[0]
        try:
            st = p.stat()
            size_str = "Folder" if p.is_dir() else f"{format_size(st.st_size)} ({st.st_size:,} bytes)"
            mod_str = format_mtime(st.st_mtime)
            perms = stat.filemode(st.st_mode)
        except OSError:
            size_str, mod_str, perms = "—", "—", "—"
        QMessageBox.information(
            self,
            f"{p.name} Info",
            f"Name: {p.name}\nKind: {describe_kind(p)}\nSize: {size_str}\n"
            f"Where: {p.parent}\nModified: {mod_str}\nPermissions: {perms}",
        )

    def _open_terminal_here(self) -> None:
        wd = str(Path.home()) if self.current_target.startswith("virtual:") else self.current_target
        if shutil.which("konsole"):
            subprocess.Popen(["konsole", "--workdir", wd], start_new_session=True)
        elif shutil.which("xterm"):
            subprocess.Popen(["xterm"], cwd=wd, start_new_session=True)

    def _open_in_dolphin(self) -> None:
        wd = str(Path.home()) if self.current_target.startswith("virtual:") else self.current_target
        if shutil.which("dolphin"):
            subprocess.Popen(["dolphin", wd], start_new_session=True)


def parse_launch_args(argv: list[str]) -> tuple[Path, Path | None]:
    select_file: Path | None = None
    start_dir: Path | None = None
    i = 1
    while i < len(argv):
        arg = argv[i]
        if arg == "--select" and i + 1 < len(argv):
            raw = argv[i + 1]
            if raw.startswith("file://"):
                raw = urllib.parse.unquote(raw[7:])
            p = Path(raw).expanduser()
            if p.is_file():
                select_file = p
                start_dir = p.parent
            elif p.is_dir():
                start_dir = p
            i += 2
            continue
        if not arg.startswith("-"):
            raw = arg
            if raw.startswith("file://"):
                raw = urllib.parse.unquote(raw[7:])
            p = Path(raw).expanduser()
            if p.is_dir():
                start_dir = p
            elif p.is_file():
                select_file = p
                start_dir = p.parent
        i += 1
    return (start_dir or Path.home()), select_file


def main() -> int:
    qt_argv = ["goshawk-finder", *sys.argv[1:]]
    app = QApplication(qt_argv)
    app.setAttribute(Qt.ApplicationAttribute.AA_DontUseNativeMenuBar, False)
    app.setApplicationName("goshawk-finder")
    app.setApplicationDisplayName("Finder")
    app.setDesktopFileName("goshawk-finder")
    app.setStyle("Fusion")
    start_dir, select_file = parse_launch_args(sys.argv)
    win = GoshawkFinderWindow(start_dir, select_path=select_file)
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
