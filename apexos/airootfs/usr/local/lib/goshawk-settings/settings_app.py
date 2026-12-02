#!/usr/bin/env python3
"""
Goshawk Settings — Native PyQt6 macOS-inspired System Settings for Goshawk Coast.
Replicates macOS System Settings & the Goshawk Coast live preview with a frosted
left category sidebar, colorful rounded-square badges, grouped rounded cards,
smooth Coast Blue toggle switches, and real KDE Plasma 6 / Linux controls.
"""

from __future__ import annotations

import getpass
import os
import platform
import re
import shutil
import socket
import subprocess
import sys
from pathlib import Path
from typing import Any

from PyQt6.QtCore import (
    QFileSystemWatcher,
    QPointF,
    QRectF,
    QSize,
    Qt,
    QThread,
    QTimer,
    pyqtSignal,
)
from PyQt6.QtGui import (
    QAction,
    QBrush,
    QColor,
    QFont,
    QIcon,
    QImageReader,
    QKeySequence,
    QLinearGradient,
    QPainter,
    QPainterPath,
    QPen,
    QPixmap,
)
from PyQt6.QtWidgets import (
    QAbstractButton,
    QApplication,
    QFileDialog,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMainWindow,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QScrollArea,
    QSizePolicy,
    QSlider,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)


def detect_coast_mode() -> str:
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


def detect_active_theme_id() -> str:
    state_file = Path.home() / ".config" / "apexos-layout.state"
    if state_file.is_file():
        val = state_file.read_text(encoding="utf-8", errors="ignore").strip().lower()
        if val in ("coast-dark", "coast-light", "dark", "light"):
            return val
    return "coast-light" if detect_coast_mode() == "light" else "coast-dark"


def run_cmd(args: list[str], timeout: float = 3.0) -> tuple[int, str]:
    try:
        proc = subprocess.run(
            args,
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
        )
        return proc.returncode, (proc.stdout or proc.stderr or "").strip()
    except Exception:
        return 1, ""


def launch_detached(args: list[str]) -> None:
    try:
        subprocess.Popen(args, start_new_session=True)
    except Exception:
        pass


def open_kcm(module: str) -> None:
    if shutil.which("kcmshell6"):
        launch_detached(["kcmshell6", module])
    elif shutil.which("systemsettings"):
        launch_detached(["systemsettings", module])


def kwrite(file_name: str, groups: list[str], key: str, value: str) -> None:
    tool = shutil.which("kwriteconfig6") or shutil.which("kwriteconfig5")
    if not tool:
        return
    cmd = [tool, "--file", file_name]
    for g in groups:
        cmd.extend(["--group", g])
    cmd.extend(["--key", key, value])
    run_cmd(cmd, timeout=2.0)


def kread(file_name: str, groups: list[str], key: str, default: str = "") -> str:
    """Fast in-process KDE config reader (~0.1ms vs ~60ms spawning kreadconfig6)."""
    cfg_path = Path(file_name) if os.path.isabs(file_name) else (Path.home() / ".config" / file_name)
    if cfg_path.is_file():
        target_section = "".join(f"[{g}]" for g in groups)
        in_section = not bool(groups)
        try:
            for raw in cfg_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                s = raw.strip()
                if not s or s.startswith("#") or s.startswith(";"):
                    continue
                if s.startswith("["):
                    in_section = (s == target_section)
                    continue
                if in_section and "=" in s:
                    k, v = s.split("=", 1)
                    if k.strip() == key:
                        return v.strip()
            return default
        except OSError:
            pass
    return default


def load_scaled_pixmap(path: Path, max_w: int, max_h: int) -> QPixmap:
    """Decode images directly at thumbnail resolution so 4K wallpapers load in milliseconds."""
    reader = QImageReader(str(path))
    reader.setAutoTransform(True)
    orig = reader.size()
    if orig.isValid() and orig.width() > 0 and orig.height() > 0:
        scaled = orig.scaled(max_w, max_h, Qt.AspectRatioMode.KeepAspectRatioByExpanding)
        reader.setScaledSize(scaled)
    img = reader.read()
    if img.isNull():
        return QPixmap()
    pm = QPixmap.fromImage(img)
    if pm.width() > max_w or pm.height() > max_h:
        x = max(0, (pm.width() - max_w) // 2)
        y = max(0, (pm.height() - max_h) // 2)
        pm = pm.copy(x, y, min(max_w, pm.width()), min(max_h, pm.height()))
    return pm


class WifiScanWorker(QThread):
    finished_scan = pyqtSignal(list)

    def run(self) -> None:
        rc, out = run_cmd(
            ["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "dev", "wifi", "list", "--rescan", "no"],
            timeout=2.5,
        )
        if rc != 0 or not out:
            rc, out = run_cmd(
                ["nmcli", "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "dev", "wifi", "list"],
                timeout=4.0,
            )
        rows: list[tuple[str, str, str, str]] = []
        seen: set[str] = set()
        if rc == 0 and out:
            for line in out.splitlines():
                parts = line.split(":")
                if len(parts) < 3:
                    continue
                in_use, ssid, sig = parts[0].strip(), parts[1].strip(), parts[2].strip()
                sec = parts[3].strip() if len(parts) > 3 else ""
                if not ssid or ssid in seen:
                    continue
                seen.add(ssid)
                rows.append((in_use, ssid, sig, sec))
                if len(rows) >= 8:
                    break
        self.finished_scan.emit(rows)


def format_bytes(n: int) -> str:
    size = float(max(n, 0))
    for u in ("B", "KB", "MB", "GB", "TB"):
        if size < 1024.0 or u == "TB":
            return f"{int(size)} B" if u == "B" else f"{size:.1f} {u}"
        size /= 1024.0
    return f"{n} B"


# ----------------------------------------------------------------------
# Crisp macOS Colorful Rounded-Square Sidebar Badges (QPainter)
# ----------------------------------------------------------------------
def draw_badge_icon(badge_color: str, glyph: str, size: int = 22) -> QIcon:
    pm = QPixmap(size * 2, size * 2)
    pm.setDevicePixelRatio(2.0)
    pm.fill(Qt.GlobalColor.transparent)
    p = QPainter(pm)
    p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    s = float(size)

    # Rounded square badge with subtle vertical gradient
    base = QColor(badge_color)
    grad = QLinearGradient(0, 0, 0, s)
    grad.setColorAt(0.0, base.lighter(115))
    grad.setColorAt(1.0, base.darker(108))
    p.setPen(Qt.PenStyle.NoPen)
    p.setBrush(QBrush(grad))
    p.drawRoundedRect(QRectF(1.0, 1.0, s - 2.0, s - 2.0), 5.5, 5.5)

    # Crisp white symbol inside
    pen = QPen(QColor("#FFFFFF"), 1.6)
    pen.setCapStyle(Qt.PenCapStyle.RoundCap)
    pen.setJoinStyle(Qt.PenJoinStyle.RoundJoin)
    p.setPen(pen)
    p.setBrush(Qt.BrushStyle.NoBrush)

    if glyph == "wifi":
        p.drawArc(QRectF(s * 0.22, s * 0.28, s * 0.56, s * 0.56), 40 * 16, 100 * 16)
        p.drawArc(QRectF(s * 0.33, s * 0.42, s * 0.34, s * 0.34), 40 * 16, 100 * 16)
        p.setBrush(QBrush(QColor("#FFFFFF")))
        p.drawEllipse(QRectF(s * 0.45, s * 0.64, s * 0.10, s * 0.10))
    elif glyph == "bluetooth":
        path = QPainterPath()
        path.moveTo(s * 0.36, s * 0.36)
        path.lineTo(s * 0.64, s * 0.62)
        path.lineTo(s * 0.50, s * 0.76)
        path.lineTo(s * 0.50, s * 0.24)
        path.lineTo(s * 0.64, s * 0.38)
        path.lineTo(s * 0.36, s * 0.64)
        p.drawPath(path)
    elif glyph == "appearance":
        p.drawEllipse(QRectF(s * 0.26, s * 0.26, s * 0.48, s * 0.48))
        p.setBrush(QBrush(QColor("#FFFFFF")))
        p.drawChord(QRectF(s * 0.26, s * 0.26, s * 0.48, s * 0.48), 90 * 16, 180 * 16)
    elif glyph == "wallpaper":
        p.drawRoundedRect(QRectF(s * 0.22, s * 0.26, s * 0.56, s * 0.48), 2.0, 2.0)
        path = QPainterPath()
        path.moveTo(s * 0.26, s * 0.66)
        path.lineTo(s * 0.44, s * 0.48)
        path.lineTo(s * 0.56, s * 0.58)
        path.lineTo(s * 0.68, s * 0.44)
        path.lineTo(s * 0.76, s * 0.66)
        p.drawPath(path)
    elif glyph == "displays":
        p.drawRoundedRect(QRectF(s * 0.20, s * 0.24, s * 0.60, s * 0.40), 2.0, 2.0)
        p.drawLine(QPointF(s * 0.50, s * 0.64), QPointF(s * 0.50, s * 0.76))
        p.drawLine(QPointF(s * 0.36, s * 0.76), QPointF(s * 0.64, s * 0.76))
    elif glyph == "sound":
        path = QPainterPath()
        path.moveTo(s * 0.26, s * 0.42)
        path.lineTo(s * 0.38, s * 0.42)
        path.lineTo(s * 0.52, s * 0.30)
        path.lineTo(s * 0.52, s * 0.70)
        path.lineTo(s * 0.38, s * 0.58)
        path.lineTo(s * 0.26, s * 0.58)
        path.closeSubpath()
        p.setBrush(QBrush(QColor("#FFFFFF")))
        p.drawPath(path)
        p.setBrush(Qt.BrushStyle.NoBrush)
        p.drawArc(QRectF(s * 0.52, s * 0.36, s * 0.22, s * 0.28), -50 * 16, 100 * 16)
    elif glyph == "dock":
        p.drawRoundedRect(QRectF(s * 0.20, s * 0.24, s * 0.60, s * 0.52), 2.5, 2.5)
        p.drawLine(QPointF(s * 0.28, s * 0.66), QPointF(s * 0.72, s * 0.66))
    elif glyph == "notifications":
        p.drawArc(QRectF(s * 0.30, s * 0.26, s * 0.40, s * 0.40), 0, 180 * 16)
        p.drawLine(QPointF(s * 0.30, s * 0.46), QPointF(s * 0.26, s * 0.64))
        p.drawLine(QPointF(s * 0.70, s * 0.46), QPointF(s * 0.74, s * 0.64))
        p.drawLine(QPointF(s * 0.24, s * 0.64), QPointF(s * 0.76, s * 0.64))
        p.drawLine(QPointF(s * 0.45, s * 0.72), QPointF(s * 0.55, s * 0.72))
    elif glyph == "power":
        path = QPainterPath()
        path.moveTo(s * 0.54, s * 0.22)
        path.lineTo(s * 0.32, s * 0.54)
        path.lineTo(s * 0.50, s * 0.54)
        path.lineTo(s * 0.44, s * 0.78)
        path.lineTo(s * 0.68, s * 0.46)
        path.lineTo(s * 0.50, s * 0.46)
        path.closeSubpath()
        p.setBrush(QBrush(QColor("#FFFFFF")))
        p.drawPath(path)
    elif glyph == "storage":
        p.drawRoundedRect(QRectF(s * 0.20, s * 0.32, s * 0.60, s * 0.36), 2.5, 2.5)
        p.drawLine(QPointF(s * 0.22, s * 0.54), QPointF(s * 0.78, s * 0.54))
    elif glyph == "apps":
        for r in range(2):
            for c in range(2):
                p.drawRoundedRect(
                    QRectF(s * 0.24 + c * s * 0.30, s * 0.24 + r * s * 0.30, s * 0.22, s * 0.22),
                    1.5,
                    1.5,
                )
    elif glyph == "input":
        p.drawRoundedRect(QRectF(s * 0.34, s * 0.22, s * 0.32, s * 0.56), 6.0, 6.0)
        p.drawLine(QPointF(s * 0.50, s * 0.32), QPointF(s * 0.50, s * 0.44))
    elif glyph == "security":
        path = QPainterPath()
        path.moveTo(s * 0.50, s * 0.22)
        path.lineTo(s * 0.74, s * 0.32)
        path.lineTo(s * 0.70, s * 0.58)
        path.lineTo(s * 0.50, s * 0.78)
        path.lineTo(s * 0.30, s * 0.58)
        path.lineTo(s * 0.26, s * 0.32)
        path.closeSubpath()
        p.drawPath(path)
    elif glyph == "users":
        p.drawEllipse(QRectF(s * 0.38, s * 0.24, s * 0.24, s * 0.24))
        p.drawArc(QRectF(s * 0.24, s * 0.52, s * 0.52, s * 0.36), 0, 180 * 16)
    else:  # general / gear
        p.drawEllipse(QRectF(s * 0.32, s * 0.32, s * 0.36, s * 0.36))
        p.drawEllipse(QRectF(s * 0.22, s * 0.22, s * 0.56, s * 0.56))

    p.end()
    return QIcon(pm)


def draw_theme_thumbnail(theme_id: str, w: int = 160, h: int = 96) -> QPixmap:
    """Render a crisp mini desktop preview tile for each of the 4 Goshawk themes."""
    pm = QPixmap(w * 2, h * 2)
    pm.setDevicePixelRatio(2.0)
    pm.fill(Qt.GlobalColor.transparent)
    p = QPainter(pm)
    p.setRenderHint(QPainter.RenderHint.Antialiasing, True)

    clip = QPainterPath()
    clip.addRoundedRect(QRectF(0, 0, w, h), 8, 8)
    p.setClipPath(clip)

    # Wallpaper gradient
    grad = QLinearGradient(0, 0, w, h)
    if theme_id == "coast-dark":
        grad.setColorAt(0.0, QColor("#0B2A4A"))
        grad.setColorAt(0.55, QColor("#18568C"))
        grad.setColorAt(1.0, QColor("#0E2138"))
    elif theme_id == "coast-light":
        grad.setColorAt(0.0, QColor("#7CC8FF"))
        grad.setColorAt(0.55, QColor("#D5ECFF"))
        grad.setColorAt(1.0, QColor("#A8D8F8"))
    elif theme_id == "dark":
        grad.setColorAt(0.0, QColor("#121926"))
        grad.setColorAt(0.55, QColor("#1F3B5C"))
        grad.setColorAt(1.0, QColor("#0D1117"))
    else:
        grad.setColorAt(0.0, QColor("#D6DCE6"))
        grad.setColorAt(0.55, QColor("#EBF0F7"))
        grad.setColorAt(1.0, QColor("#B9C5D6"))
    p.fillRect(0, 0, w, h, grad)

    is_coast = theme_id.startswith("coast-")
    is_light = theme_id.endswith("light")

    if is_coast:
        # Top menu bar
        p.fillRect(0, 0, w, 10, QColor(255, 255, 255, 190) if is_light else QColor(22, 24, 30, 185))
        # Split macOS window
        win_bg = QColor("#FFFFFF") if is_light else QColor("#1E1F24")
        sb_bg = QColor("#E9ECF1") if is_light else QColor("#17181D")
        p.setPen(QPen(QColor(0, 0, 0, 40) if is_light else QColor(255, 255, 255, 45), 1))
        p.setBrush(QBrush(win_bg))
        p.drawRoundedRect(QRectF(22, 17, w - 44, h - 38), 6, 6)
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(QBrush(sb_bg))
        p.drawRoundedRect(QRectF(23, 18, 34, h - 40), 5, 5)
        # Traffic lights
        for idx, col in enumerate(("#FF5F57", "#FEBC2E", "#28C840")):
            p.setBrush(QBrush(QColor(col)))
            p.drawEllipse(QRectF(27 + idx * 7, 22, 4.5, 4.5))
        # Coast Blue active pill
        p.setBrush(QBrush(QColor("#007AFF" if is_light else "#0A84FF")))
        p.drawRoundedRect(QRectF(26, 33, 28, 7), 3, 3)
        # Floating glass bottom dock
        p.setBrush(QBrush(QColor(245, 246, 250, 215) if is_light else QColor(28, 30, 38, 210)))
        p.drawRoundedRect(QRectF(w * 0.22, h - 14, w * 0.56, 10), 5, 5)
    else:
        # Classic Goshawk window + bottom taskbar
        win_bg = QColor("#F2F3F5") if is_light else QColor("#1E2025")
        p.setPen(QPen(QColor(0, 0, 0, 35) if is_light else QColor(255, 255, 255, 40), 1))
        p.setBrush(QBrush(win_bg))
        p.drawRoundedRect(QRectF(22, 14, w - 44, h - 34), 5, 5)
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(QBrush(QColor("#2B506E" if is_light else "#38BDF8")))
        p.drawRoundedRect(QRectF(28, 28, 32, 7), 3, 3)
        # Bottom full-width taskbar
        p.fillRect(0, h - 13, w, 13, QColor(232, 234, 238, 230) if is_light else QColor(24, 26, 32, 230))

    p.end()
    return pm


# ----------------------------------------------------------------------
# Custom macOS Pill Toggle Switch
# ----------------------------------------------------------------------
class MacToggle(QAbstractButton):
    toggled_bool = pyqtSignal(bool)

    def __init__(self, checked: bool = False, accent: str = "#0A84FF", parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setCheckable(True)
        self.setChecked(checked)
        self._accent = accent
        self._dark = True
        self.setFixedSize(40, 22)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.clicked.connect(lambda: self.toggled_bool.emit(self.isChecked()))

    def set_palette_mode(self, dark: bool) -> None:
        self._dark = dark
        self._accent = "#0A84FF" if dark else "#007AFF"
        self.update()

    def paintEvent(self, _event: Any) -> None:
        p = QPainter(self)
        p.setRenderHint(QPainter.RenderHint.Antialiasing, True)
        r = self.rect()
        if self.isChecked():
            track = QColor(self._accent)
        else:
            track = QColor("#3E404A") if self._dark else QColor("#D1D4DC")
        p.setPen(Qt.PenStyle.NoPen)
        p.setBrush(QBrush(track))
        p.drawRoundedRect(QRectF(0, 0, r.width(), r.height()), 11, 11)

        knob_x = r.width() - 20 if self.isChecked() else 2
        p.setBrush(QBrush(QColor("#FFFFFF")))
        p.drawEllipse(QRectF(knob_x, 2, 18, 18))
        p.end()


# ----------------------------------------------------------------------
# Sidebar Category Button
# ----------------------------------------------------------------------
class CategoryButton(QPushButton):
    def __init__(
        self,
        cat_id: str,
        label: str,
        badge_color: str,
        glyph: str,
        keywords: str,
        on_select: Any,
    ) -> None:
        super().__init__(label)
        self.cat_id = cat_id
        self.label_text = label
        self.keywords = f"{label} {keywords}".lower()
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setFlat(True)
        self.setFixedHeight(32)
        self.setIcon(draw_badge_icon(badge_color, glyph, 22))
        self.setIconSize(QSize(22, 22))
        self.setProperty("active", False)
        self.clicked.connect(lambda: on_select(cat_id))

    def set_active(self, active: bool) -> None:
        self.setProperty("active", active)
        self.style().unpolish(self)
        self.style().polish(self)


# ----------------------------------------------------------------------
# Grouped macOS Settings Card Helper
# ----------------------------------------------------------------------
class SettingsGroupCard(QFrame):
    def __init__(self, parent: QWidget | None = None) -> None:
        super().__init__(parent)
        self.setObjectName("GroupCard")
        self.vbox = QVBoxLayout(self)
        self.vbox.setContentsMargins(0, 0, 0, 0)
        self.vbox.setSpacing(0)
        self._row_count = 0

    def add_row(
        self,
        title: str,
        subtitle: str = "",
        control: QWidget | None = None,
    ) -> QFrame:
        if self._row_count > 0:
            sep = QFrame()
            sep.setObjectName("CardDivider")
            sep.setFixedHeight(1)
            self.vbox.addWidget(sep)

        row = QFrame()
        row.setObjectName("CardRow")
        hl = QHBoxLayout(row)
        hl.setContentsMargins(16, 11, 16, 11)
        hl.setSpacing(12)

        text_col = QVBoxLayout()
        text_col.setContentsMargins(0, 0, 0, 0)
        text_col.setSpacing(2)
        t_lbl = QLabel(title)
        t_lbl.setObjectName("RowTitle")
        text_col.addWidget(t_lbl)
        if subtitle:
            s_lbl = QLabel(subtitle)
            s_lbl.setObjectName("RowSub")
            s_lbl.setWordWrap(True)
            text_col.addWidget(s_lbl)
        hl.addLayout(text_col, 1)

        if control is not None:
            hl.addWidget(control, 0, Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)

        self.vbox.addWidget(row)
        self._row_count += 1
        return row


# ----------------------------------------------------------------------
# Main Goshawk Settings Window
# ----------------------------------------------------------------------
CATEGORIES: list[tuple[str, str, str, str, str]] = [
    ("network", "Wi-Fi & Network", "#0A84FF", "wifi", "wifi internet ethernet vpn dns ip"),
    ("bluetooth", "Bluetooth", "#007AFF", "bluetooth", "bluetooth pair headphones audio wireless"),
    ("themes", "Appearance", "#BF5AF2", "appearance", "theme dark light coast accent animation"),
    ("wallpaper", "Wallpaper", "#32ADE6", "wallpaper", "wallpaper background image picture desktop"),
    ("displays", "Displays", "#0A84FF", "displays", "monitor screen resolution refresh hz scale night light"),
    ("sound", "Sound", "#FF375F", "sound", "audio volume speaker mute microphone pipewire"),
    ("dock", "Desktop & Dock", "#5E5CE6", "dock", "dock taskbar panel clock blur floating"),
    ("notifications", "Notifications", "#FF453A", "notifications", "alerts do not disturb dnd banners"),
    ("power", "Power & Battery", "#30D158", "power", "battery energy performance balanced saver sleep"),
    ("storage", "Storage", "#8E8E93", "storage", "disk drive space nvme cleaner vulture cache"),
    ("apps", "Apps & Updates", "#FF9F0A", "apps", "condor flatpak pacman startup autostart update"),
    ("input", "Keyboard & Mouse", "#636366", "input", "mouse touchpad natural scroll tap keyboard shortcuts"),
    ("security", "Privacy & Security", "#0A84FF", "security", "firewall ufw lock screen password privacy"),
    ("users", "Users & Accounts", "#5AC8FA", "users", "user account profile avatar password login"),
    ("about", "General & About", "#8E8E93", "general", "about pc specs cpu gpu ram kernel hostname"),
]


class GoshawkSettingsWindow(QMainWindow):
    def __init__(self, initial_page: str = "themes") -> None:
        super().__init__()
        self.setWindowTitle("System Settings")
        self.setWindowIcon(QIcon.fromTheme("goshawk-settings", QIcon.fromTheme("preferences-system")))
        self.resize(980, 680)
        self.setMinimumSize(780, 520)

        self.dark = detect_coast_mode() == "dark"
        self.toggles: list[MacToggle] = []
        self.cat_buttons: dict[str, CategoryButton] = {}
        self.page_indices: dict[str, int] = {}
        self._page_builders: dict[str, Any] = {}
        self._page_layouts: dict[str, QVBoxLayout] = {}
        self._page_built: set[str] = set()
        self._wifi_worker: WifiScanWorker | None = None
        self.history: list[str] = []
        self.history_idx: int = -1
        self.current_page: str = ""
        self.theme_cards: dict[str, QPushButton] = {}

        self._build_ui()
        self._build_global_menubar()
        self._setup_theme_watcher()
        self._apply_theme()

        valid_ids = {c[0] for c in CATEGORIES}
        start_id = initial_page if initial_page in valid_ids else "themes"
        self.select_page(start_id)

    def _build_ui(self) -> None:
        central = QWidget(self)
        self.setCentralWidget(central)
        root_h = QHBoxLayout(central)
        root_h.setContentsMargins(0, 0, 0, 0)
        root_h.setSpacing(0)

        # 1. FULL-HEIGHT LEFT SIDEBAR
        self.sidebar = QFrame(central)
        self.sidebar.setObjectName("Sidebar")
        self.sidebar.setFixedWidth(252)
        sb_v = QVBoxLayout(self.sidebar)
        sb_v.setContentsMargins(12, 12, 12, 12)
        sb_v.setSpacing(8)

        # Search Box
        self.search_input = QLineEdit()
        self.search_input.setObjectName("SearchInput")
        self.search_input.setPlaceholderText("Search")
        self.search_input.setClearButtonEnabled(True)
        self.search_input.setFixedHeight(29)
        self.search_input.textChanged.connect(self._filter_sidebar)
        sb_v.addWidget(self.search_input)

        # User Profile Card
        user = getpass.getuser()
        host = socket.gethostname()
        self.profile_btn = QPushButton()
        self.profile_btn.setObjectName("ProfileCard")
        self.profile_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.profile_btn.setFixedHeight(52)
        self.profile_btn.clicked.connect(lambda: self.select_page("users"))
        pl = QHBoxLayout(self.profile_btn)
        pl.setContentsMargins(8, 6, 8, 6)
        pl.setSpacing(10)

        avatar = QLabel(user[:1].upper() or "K")
        avatar.setObjectName("ProfileAvatar")
        avatar.setFixedSize(36, 36)
        avatar.setAlignment(Qt.AlignmentFlag.AlignCenter)
        pl.addWidget(avatar)

        pt = QVBoxLayout()
        pt.setContentsMargins(0, 0, 0, 0)
        pt.setSpacing(1)
        u_lbl = QLabel(user)
        u_lbl.setObjectName("ProfileName")
        h_lbl = QLabel(f"{user}@{host}")
        h_lbl.setObjectName("ProfileSub")
        pt.addWidget(u_lbl)
        pt.addWidget(h_lbl)
        pl.addLayout(pt, 1)
        sb_v.addWidget(self.profile_btn)

        # Scrollable Category List
        sb_scroll = QScrollArea()
        sb_scroll.setObjectName("SidebarScroll")
        sb_scroll.setWidgetResizable(True)
        sb_scroll.setFrameShape(QFrame.Shape.NoFrame)
        sb_scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        cat_container = QWidget()
        cat_container.setObjectName("SidebarInner")
        cat_l = QVBoxLayout(cat_container)
        cat_l.setContentsMargins(0, 2, 0, 6)
        cat_l.setSpacing(2)

        for idx, (cid, label, bcol, glyph, kw) in enumerate(CATEGORIES):
            if idx in (2, 7, 11, 13):
                div = QFrame()
                div.setObjectName("SidebarDivider")
                div.setFixedHeight(1)
                cat_l.addSpacing(4)
                cat_l.addWidget(div)
                cat_l.addSpacing(4)
            btn = CategoryButton(cid, label, bcol, glyph, kw, self.select_page)
            self.cat_buttons[cid] = btn
            cat_l.addWidget(btn)
        cat_l.addStretch(1)
        sb_scroll.setWidget(cat_container)
        sb_v.addWidget(sb_scroll, 1)

        # Bottom shortcut to full KDE System Settings
        self.kde_btn = QPushButton("Open KDE System Settings…")
        self.kde_btn.setObjectName("SidebarFooterBtn")
        self.kde_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.kde_btn.clicked.connect(lambda: launch_detached(["systemsettings"]))
        sb_v.addWidget(self.kde_btn)

        root_h.addWidget(self.sidebar)

        # 2. RIGHT PANE (Headerbar + Scrollable Settings Stack)
        self.right_pane = QWidget(central)
        self.right_pane.setObjectName("RightPane")
        rv = QVBoxLayout(self.right_pane)
        rv.setContentsMargins(0, 0, 0, 0)
        rv.setSpacing(0)

        self.header = QFrame(self.right_pane)
        self.header.setObjectName("HeaderBar")
        self.header.setFixedHeight(48)
        hl = QHBoxLayout(self.header)
        hl.setContentsMargins(16, 0, 16, 0)
        hl.setSpacing(6)

        self.btn_back = QPushButton("‹")
        self.btn_back.setObjectName("HeaderNavBtn")
        self.btn_back.setFixedSize(28, 26)
        self.btn_back.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_back.clicked.connect(self.go_back)

        self.btn_fwd = QPushButton("›")
        self.btn_fwd.setObjectName("HeaderNavBtn")
        self.btn_fwd.setFixedSize(28, 26)
        self.btn_fwd.setCursor(Qt.CursorShape.PointingHandCursor)
        self.btn_fwd.clicked.connect(self.go_forward)

        self.page_title = QLabel("Appearance")
        self.page_title.setObjectName("PageTitle")
        self.page_title.setContentsMargins(8, 0, 0, 0)

        hl.addWidget(self.btn_back)
        hl.addWidget(self.btn_fwd)
        hl.addWidget(self.page_title)
        hl.addStretch(1)
        rv.addWidget(self.header)

        self.stack = QStackedWidget(self.right_pane)
        rv.addWidget(self.stack, 1)
        root_h.addWidget(self.right_pane, 1)

        # Register lazy page builders — each page constructs on first visit so launch is instant (~0.2s)
        self._page_builders = {
            "network": self._page_network,
            "bluetooth": self._page_bluetooth,
            "themes": self._page_themes,
            "wallpaper": self._page_wallpaper,
            "displays": self._page_displays,
            "sound": self._page_sound,
            "dock": self._page_dock,
            "notifications": self._page_notifications,
            "power": self._page_power,
            "storage": self._page_storage,
            "apps": self._page_apps,
            "input": self._page_input,
            "security": self._page_security,
            "users": self._page_users,
            "about": self._page_about,
        }
        for cid, _, _, _, _ in CATEGORIES:
            scroll = QScrollArea()
            scroll.setObjectName("ContentScroll")
            scroll.setWidgetResizable(True)
            scroll.setFrameShape(QFrame.Shape.NoFrame)
            inner = QWidget()
            inner.setObjectName("ContentInner")
            outer_v = QVBoxLayout(inner)
            outer_v.setContentsMargins(28, 22, 28, 32)
            outer_v.setSpacing(14)
            scroll.setWidget(inner)
            self._page_layouts[cid] = outer_v
            self.page_indices[cid] = self.stack.addWidget(scroll)

    def _ensure_page_built(self, cat_id: str) -> None:
        if cat_id in self._page_built:
            return
        builder = self._page_builders.get(cat_id)
        layout = self._page_layouts.get(cat_id)
        if builder is None or layout is None:
            return
        self._page_built.add(cat_id)
        builder(layout)
        layout.addStretch(1)

    def _build_global_menubar(self) -> None:
        mb = self.menuBar()
        mb.setNativeMenuBar(True)

        # File
        m_file = mb.addMenu("&File")
        act_kde = QAction("Open KDE System Settings…", self)
        act_kde.triggered.connect(lambda: launch_detached(["systemsettings"]))
        m_file.addAction(act_kde)
        m_file.addSeparator()
        act_close = QAction("Close Window", self)
        act_close.setShortcut(QKeySequence("Ctrl+W"))
        act_close.triggered.connect(self.close)
        m_file.addAction(act_close)
        act_quit = QAction("Quit System Settings", self)
        act_quit.setShortcut(QKeySequence("Ctrl+Q"))
        act_quit.triggered.connect(self.close)
        m_file.addAction(act_quit)

        # Edit
        m_edit = mb.addMenu("&Edit")
        act_find = QAction("Search Settings", self)
        act_find.setShortcut(QKeySequence("Ctrl+F"))
        act_find.triggered.connect(lambda: (self.search_input.setFocus(), self.search_input.selectAll()))
        m_edit.addAction(act_find)

        # View
        m_view = mb.addMenu("&View")
        act_back = QAction("Back", self)
        act_back.setShortcut(QKeySequence("Alt+Left"))
        act_back.triggered.connect(self.go_back)
        m_view.addAction(act_back)
        act_fwd = QAction("Forward", self)
        act_fwd.setShortcut(QKeySequence("Alt+Right"))
        act_fwd.triggered.connect(self.go_forward)
        m_view.addAction(act_fwd)
        m_view.addSeparator()
        for cid, label, _, _, _ in CATEGORIES:
            act_cat = QAction(label, self)
            act_cat.triggered.connect(lambda _c=False, c=cid: self.select_page(c))
            m_view.addAction(act_cat)

        # Window
        m_win = mb.addMenu("&Window")
        act_min = QAction("Minimize", self)
        act_min.setShortcut(QKeySequence("Ctrl+M"))
        act_min.triggered.connect(self.showMinimized)
        m_win.addAction(act_min)
        act_zoom = QAction("Zoom", self)
        act_zoom.triggered.connect(lambda: self.showNormal() if self.isMaximized() else self.showMaximized())
        m_win.addAction(act_zoom)

        # Help
        m_help = mb.addMenu("&Help")
        act_about = QAction("About This Computer", self)
        act_about.triggered.connect(lambda: self.select_page("about"))
        m_help.addAction(act_about)
        act_reset = QAction("Reset Coast Panel & Dock Layout", self)
        act_reset.triggered.connect(lambda: self._switch_theme(detect_active_theme_id(), reset=True))
        m_help.addAction(act_reset)

    # ------------------------------------------------------------------
    # Helper UI Builders
    # ------------------------------------------------------------------
    def _section_heading(self, text: str) -> QLabel:
        lbl = QLabel(text)
        lbl.setObjectName("SectionHeading")
        return lbl

    def _make_toggle(self, checked: bool, on_change: Any) -> MacToggle:
        t = MacToggle(checked)
        t.set_palette_mode(self.dark)
        t.toggled_bool.connect(on_change)
        self.toggles.append(t)
        return t

    def _make_btn(self, label: str, on_click: Any, primary: bool = False) -> QPushButton:
        b = QPushButton(label)
        b.setObjectName("PrimaryBtn" if primary else "SecondaryBtn")
        b.setCursor(Qt.CursorShape.PointingHandCursor)
        b.clicked.connect(on_click)
        return b

    # ------------------------------------------------------------------
    # Individual Settings Pages
    # ------------------------------------------------------------------
    def _page_themes(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Goshawk OS Themes"))

        grid_card = QFrame()
        grid_card.setObjectName("GroupCard")
        gl = QGridLayout(grid_card)
        gl.setContentsMargins(14, 14, 14, 14)
        gl.setSpacing(12)

        active_id = detect_active_theme_id()
        themes = [
            ("coast-dark", "Coast Dark", "Top bar + glass dock + Coast apps"),
            ("coast-light", "Coast Light", "Light frosted glass + Coast apps"),
            ("dark", "Goshawk Dark", "Classic taskbar + Dolphin & KDE Settings"),
            ("light", "Goshawk Light", "Soft dove taskbar + Dolphin & KDE Settings"),
        ]
        for idx, (tid, title, desc) in enumerate(themes):
            btn = QPushButton()
            btn.setObjectName("ThemeTile")
            btn.setProperty("selectedTile", tid == active_id)
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Fixed)
            btn.setFixedHeight(160)
            tl = QVBoxLayout(btn)
            tl.setContentsMargins(10, 10, 10, 10)
            tl.setSpacing(6)
            thumb = QLabel()
            thumb.setAlignment(Qt.AlignmentFlag.AlignCenter)
            thumb.setPixmap(draw_theme_thumbnail(tid, 176, 98))
            tl.addWidget(thumb)
            n_lbl = QLabel(title)
            n_lbl.setObjectName("RowTitle")
            n_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            d_lbl = QLabel(desc)
            d_lbl.setObjectName("RowSub")
            d_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
            tl.addWidget(n_lbl)
            tl.addWidget(d_lbl)
            btn.clicked.connect(lambda _c=False, t=tid: self._switch_theme(t))
            self.theme_cards[tid] = btn
            gl.addWidget(btn, idx // 2, idx % 2)

        layout.addWidget(grid_card)

        layout.addWidget(self._section_heading("Behavior & Motion"))
        card = SettingsGroupCard()
        single_click = kread("kdeglobals", ["KDE"], "SingleClick", "false").lower() == "true"
        card.add_row(
            "Double-click to open files & folders",
            "Recommended for macOS & Windows muscle memory",
            self._make_toggle(
                not single_click,
                lambda val: kwrite("kdeglobals", ["KDE"], "SingleClick", "false" if val else "true"),
            ),
        )
        card.add_row(
            "Reset Coast Panel & Dock Layout",
            "Rebuild top menu bar and floating bottom dock to defaults",
            self._make_btn("Reset Layout", lambda: self._switch_theme(detect_active_theme_id(), reset=True)),
        )
        card.add_row(
            "Colors, Fonts & Cursors",
            "Fine-tune system fonts, cursors, or custom color palettes",
            self._make_btn("Open Fonts & Colors…", lambda: open_kcm("kcm_fonts")),
        )
        layout.addWidget(card)

    def _switch_theme(self, tid: str, reset: bool = False) -> None:
        for k, btn in self.theme_cards.items():
            btn.setProperty("selectedTile", k == tid)
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        cmd = ["/usr/local/bin/apexos-theme-switch", tid]
        if reset:
            cmd.append("--reset-layout")
        launch_detached(cmd)
        self.dark = "light" not in tid
        self._apply_theme()

    def _page_wallpaper(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Desktop Wallpaper"))

        hero = QFrame()
        hero.setObjectName("GroupCard")
        hl = QHBoxLayout(hero)
        hl.setContentsMargins(16, 16, 16, 16)
        hl.setSpacing(16)

        self.wp_preview = QLabel()
        self.wp_preview.setFixedSize(220, 126)
        self.wp_preview.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.wp_preview.setObjectName("WallpaperHero")
        hl.addWidget(self.wp_preview)

        info_v = QVBoxLayout()
        info_v.setSpacing(6)
        self.wp_name_lbl = QLabel("Goshawk Coast Wallpaper")
        self.wp_name_lbl.setObjectName("HeroTitle")
        info_v.addWidget(self.wp_name_lbl)
        sub = QLabel("Pick any built-in 4K wallpaper below or browse for your own image.")
        sub.setObjectName("RowSub")
        sub.setWordWrap(True)
        info_v.addWidget(sub)
        info_v.addSpacing(4)
        info_v.addWidget(self._make_btn("Choose Custom Image…", self._pick_custom_wallpaper, primary=True), 0, Qt.AlignmentFlag.AlignLeft)
        info_v.addStretch(1)
        hl.addLayout(info_v, 1)
        layout.addWidget(hero)

        layout.addWidget(self._section_heading("Built-in Wallpapers"))
        wp_card = QFrame()
        wp_card.setObjectName("GroupCard")
        grid = QGridLayout(wp_card)
        grid.setContentsMargins(14, 14, 14, 14)
        grid.setSpacing(10)

        wallpapers = self._discover_wallpapers()
        if wallpapers:
            self._set_wp_preview(wallpapers[0][0], wallpapers[0][1])
            for idx, (name, path) in enumerate(wallpapers[:12]):
                tile = QPushButton()
                tile.setObjectName("ThemeTile")
                tile.setCursor(Qt.CursorShape.PointingHandCursor)
                tile.setFixedHeight(124)
                tl = QVBoxLayout(tile)
                tl.setContentsMargins(6, 6, 6, 6)
                tl.setSpacing(4)
                img = QLabel()
                img.setAlignment(Qt.AlignmentFlag.AlignCenter)
                pm = load_scaled_pixmap(path, 164, 88)
                if not pm.isNull():
                    img.setPixmap(pm)
                tl.addWidget(img)
                lbl = QLabel(name)
                lbl.setObjectName("RowSub")
                lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
                tl.addWidget(lbl)
                tile.clicked.connect(lambda _c=False, n=name, p=path: self._apply_wallpaper(n, p))
                grid.addWidget(tile, idx // 3, idx % 3)
        else:
            lbl = QLabel("No built-in wallpapers found in /usr/share/wallpapers.")
            lbl.setObjectName("RowSub")
            grid.addWidget(lbl, 0, 0)
        layout.addWidget(wp_card)

    def _discover_wallpapers(self) -> list[tuple[str, Path]]:
        results: list[tuple[str, Path]] = []
        root = Path("/usr/share/wallpapers")
        if not root.is_dir():
            return results
        priority = ["GoshawkCoastDark", "GoshawkCoastLight", "ApexOSDark", "ApexOSLight"]
        dirs = sorted(
            [d for d in root.iterdir() if d.is_dir()],
            key=lambda d: (priority.index(d.name) if d.name in priority else 99, d.name.lower()),
        )
        for d in dirs:
            img_dir = d / "contents" / "images"
            if not img_dir.is_dir():
                continue
            imgs = sorted(
                [f for f in img_dir.iterdir() if f.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp", ".svg")],
                key=lambda f: f.stat().st_size if f.exists() else 0,
                reverse=True,
            )
            if imgs:
                pretty = d.name.replace("GoshawkCoast", "Coast ").replace("ApexOS", "Goshawk ")
                results.append((pretty.strip(), imgs[0]))
        return results

    def _set_wp_preview(self, name: str, path: Path) -> None:
        self.wp_name_lbl.setText(name)
        pm = load_scaled_pixmap(path, 216, 122)
        if not pm.isNull():
            self.wp_preview.setPixmap(pm)

    def _apply_wallpaper(self, name: str, path: Path) -> None:
        self._set_wp_preview(name, path)
        if shutil.which("plasma-apply-wallpaperimage"):
            launch_detached(["plasma-apply-wallpaperimage", str(path)])

    def _pick_custom_wallpaper(self) -> None:
        fn, _ = QFileDialog.getOpenFileName(
            self,
            "Choose Wallpaper Image",
            str(Path.home() / "Pictures"),
            "Images (*.png *.jpg *.jpeg *.webp *.svg)",
        )
        if fn:
            p = Path(fn)
            self._apply_wallpaper(p.stem, p)

    def _page_network(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Wi-Fi"))
        rc, radio = run_cmd(["nmcli", "radio", "wifi"])
        wifi_on = (rc == 0 and "enabled" in radio.lower())

        rc_active, active_out = run_cmd(["nmcli", "-t", "-f", "NAME,TYPE,DEVICE", "connection", "show", "--active"])
        active_desc = active_out.splitlines()[0].replace(":", " • ") if rc_active == 0 and active_out else "Not connected"

        card = SettingsGroupCard()
        card.add_row(
            "Wi-Fi",
            active_desc,
            self._make_toggle(wifi_on, lambda v: run_cmd(["nmcli", "radio", "wifi", "on" if v else "off"])),
        )
        _, ip_out = run_cmd(["hostname", "-I"])
        ip_str = ip_out.split()[0] if ip_out else "Unavailable"
        card.add_row("Local IP Address", ip_str)
        card.add_row(
            "VPN, Ethernet & Advanced Networks",
            "Configure Wi-Fi passwords, static IPs, WireGuard, or proxies",
            self._make_btn("Network Details…", lambda: open_kcm("kcm_networkmanagement")),
        )
        layout.addWidget(card)

        layout.addWidget(self._section_heading("Available Wi-Fi Networks"))
        self.wifi_list_card = SettingsGroupCard()
        self.wifi_list_card.add_row(
            "Scanning Wi-Fi networks…",
            "Fetching nearby wireless access points in the background",
        )
        layout.addWidget(self.wifi_list_card)
        self._start_wifi_scan()

    def _start_wifi_scan(self) -> None:
        self._wifi_worker = WifiScanWorker(self)
        self._wifi_worker.finished_scan.connect(self._on_wifi_scan_done)
        self._wifi_worker.start()

    def _on_wifi_scan_done(self, rows: list[tuple[str, str, str, str]]) -> None:
        # Clear placeholder rows cleanly
        while self.wifi_list_card.vbox.count():
            item = self.wifi_list_card.vbox.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()
        self.wifi_list_card._row_count = 0

        if rows:
            for in_use, ssid, sig, sec in rows:
                status = f"Connected • {sig}%" if in_use == "*" else f"Signal {sig}% • {sec or 'Open'}"
                btn_lbl = "Connected" if in_use == "*" else "Connect"
                btn = self._make_btn(
                    btn_lbl,
                    lambda _c=False, s=ssid: launch_detached(["nmcli", "dev", "wifi", "connect", s]),
                    primary=(in_use == "*"),
                )
                self.wifi_list_card.add_row(ssid, status, btn)
        else:
            self.wifi_list_card.add_row(
                "No Wi-Fi networks detected",
                "If using Ethernet or offline, open Network Details for full configuration.",
            )

    def _page_bluetooth(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Bluetooth"))
        rc, show_out = run_cmd(["bluetoothctl", "show"])
        bt_on = rc == 0 and "Powered: yes" in show_out
        card = SettingsGroupCard()
        card.add_row(
            "Bluetooth",
            "Connect wireless headphones, controllers, keyboards, and mice",
            self._make_toggle(bt_on, lambda v: run_cmd(["bluetoothctl", "power", "on" if v else "off"])),
        )
        card.add_row(
            "Pair New Device",
            "Scan and pair nearby Bluetooth accessories",
            self._make_btn("Open Bluetooth…", lambda: open_kcm("kcm_bluetooth"), primary=True),
        )
        layout.addWidget(card)

        layout.addWidget(self._section_heading("Paired Devices"))
        dev_card = SettingsGroupCard()
        rc_d, devs = run_cmd(["bluetoothctl", "devices", "Paired"])
        lines = [l for l in devs.splitlines() if l.startswith("Device ")] if rc_d == 0 else []
        if lines:
            for line in lines[:10]:
                parts = line.split(" ", 2)
                if len(parts) == 3:
                    mac, name = parts[1], parts[2]
                    dev_card.add_row(
                        name,
                        mac,
                        self._make_btn("Connect", lambda _c=False, m=mac: launch_detached(["bluetoothctl", "connect", m])),
                    )
        else:
            dev_card.add_row("No paired devices", "Click Open Bluetooth… above to pair a new device.")
        layout.addWidget(dev_card)

    def _page_displays(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Connected Displays"))
        card = SettingsGroupCard()
        rc, out = run_cmd(["kscreen-doctor", "-o"])
        clean = re.sub(r"\x1b\[[0-9;]*m", "", out) if rc == 0 else ""
        outputs: list[tuple[str, str]] = []
        cur_name = ""
        cur_mode = ""
        for line in clean.splitlines():
            m = re.match(r"Output:\s+\d+\s+(\S+)", line.strip())
            if m:
                if cur_name:
                    outputs.append((cur_name, cur_mode or "Connected display"))
                cur_name = m.group(1)
                cur_mode = ""
            elif "*" in line and "@" in line:
                mm = re.search(r"(\d+x\d+@\d+(?:\.\d+)?)\*", line)
                if mm:
                    cur_mode = f"Active mode: {mm.group(1)} Hz"
        if cur_name:
            outputs.append((cur_name, cur_mode or "Connected display"))

        if outputs:
            for name, mode in outputs:
                card.add_row(
                    f"Display — {name}",
                    mode,
                    self._make_btn("Configure…", lambda: open_kcm("kcm_kscreen")),
                )
        else:
            card.add_row(
                "Primary Display",
                "Manage resolution, refresh rate, HDR, scaling, and monitor arrangement",
                self._make_btn("Configure…", lambda: open_kcm("kcm_kscreen"), primary=True),
            )
        layout.addWidget(card)

        layout.addWidget(self._section_heading("Color & Night Light"))
        nl_card = SettingsGroupCard()
        nl_active = kread("kwinrc", ["NightColor"], "Active", "false").lower() == "true"
        nl_card.add_row(
            "Night Light",
            "Shift display colors warmer in the evening to reduce eye strain",
            self._make_toggle(
                nl_active,
                lambda v: (
                    kwrite("kwinrc", ["NightColor"], "Active", "true" if v else "false"),
                    run_cmd(["qdbus6", "org.kde.KWin", "/KWin", "reconfigure"]),
                ),
            ),
        )
        nl_card.add_row(
            "Display Arrangement & Refresh Rate",
            "Set exact Hz, fractional scaling, Adaptive Sync (VRR), and rotation",
            self._make_btn("Open Display Settings…", lambda: open_kcm("kcm_kscreen"), primary=True),
        )
        layout.addWidget(nl_card)

    def _page_sound(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Output Volume"))
        vol_pct, muted = self._read_audio_volume()
        card = SettingsGroupCard()

        slider_box = QWidget()
        sh = QHBoxLayout(slider_box)
        sh.setContentsMargins(0, 0, 0, 0)
        sh.setSpacing(10)
        self.vol_slider = QSlider(Qt.Orientation.Horizontal)
        self.vol_slider.setRange(0, 100)
        self.vol_slider.setValue(vol_pct)
        self.vol_slider.setFixedWidth(210)
        self.vol_lbl = QLabel(f"{vol_pct}%")
        self.vol_lbl.setFixedWidth(38)
        self.vol_lbl.setObjectName("RowSub")
        self.vol_slider.valueChanged.connect(self._set_audio_volume)
        sh.addWidget(self.vol_slider)
        sh.addWidget(self.vol_lbl)

        card.add_row("Master Output Volume", "Adjust active PipeWire speaker or headphone level", slider_box)
        card.add_row(
            "Mute Output",
            "Silence all desktop audio immediately",
            self._make_toggle(muted, self._set_audio_mute),
        )
        card.add_row(
            "Output & Input Devices",
            "Switch audio sinks, microphones, and per-app volumes",
            self._make_btn("Open Sound Settings…", lambda: open_kcm("kcm_pulseaudio")),
        )
        layout.addWidget(card)

    def _read_audio_volume(self) -> tuple[int, bool]:
        if shutil.which("wpctl"):
            rc, out = run_cmd(["wpctl", "get-volume", "@DEFAULT_AUDIO_SINK@"])
            if rc == 0 and out:
                m = re.search(r"([0-9]+\.[0-9]+)", out)
                pct = int(round(float(m.group(1)) * 100)) if m else 75
                return min(100, max(0, pct)), ("MUTED" in out)
        return 75, False

    def _set_audio_volume(self, val: int) -> None:
        self.vol_lbl.setText(f"{val}%")
        if shutil.which("wpctl"):
            run_cmd(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", f"{val}%"])
        elif shutil.which("pactl"):
            run_cmd(["pactl", "set-sink-volume", "@DEFAULT_SINK@", f"{val}%"])

    def _set_audio_mute(self, muted: bool) -> None:
        if shutil.which("wpctl"):
            run_cmd(["wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "1" if muted else "0"])
        elif shutil.which("pactl"):
            run_cmd(["pactl", "set-sink-mute", "@DEFAULT_SINK@", "1" if muted else "0"])

    def _page_dock(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Coast Dock & Menu Bar"))
        card = SettingsGroupCard()

        size_box = QWidget()
        sh = QHBoxLayout(size_box)
        sh.setContentsMargins(0, 0, 0, 0)
        sh.setSpacing(6)
        for label, px in (("Compact", 48), ("Default", 58), ("Large", 68)):
            sh.addWidget(self._make_btn(label, lambda _c=False, h=px: self._set_dock_height(h)))
        card.add_row("Dock Size", "Resize the floating Coast bottom dock", size_box)

        blur_on = kread("kwinrc", ["Plugins"], "blurEnabled", "true").lower() == "true"
        card.add_row(
            "Frosted Glass Blur",
            "Enable KWin backdrop blur behind the dock, top bar, and menus",
            self._make_toggle(
                blur_on,
                lambda v: (
                    kwrite("kwinrc", ["Plugins"], "blurEnabled", "true" if v else "false"),
                    run_cmd(["qdbus6", "org.kde.KWin", "/KWin", "reconfigure"]),
                ),
            ),
        )
        card.add_row(
            "Window Behavior & Snapping",
            "Configure edge tiling, screen corners, and virtual desktops",
            self._make_btn("Window Settings…", lambda: open_kcm("kcm_kwinoptions")),
        )
        layout.addWidget(card)

    def _set_dock_height(self, height: int) -> None:
        if shutil.which("qdbus6"):
            js = (
                "var ps = panels();"
                "for (var i = 0; i < ps.length; ++i) {"
                f"  if (ps[i].location === 'bottom') {{ ps[i].height = {int(height)}; }}"
                "}"
            )
            run_cmd(["qdbus6", "org.kde.plasmashell", "/PlasmaShell", "org.kde.PlasmaShell.evaluateScript", js])

    def _page_notifications(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Notifications"))
        card = SettingsGroupCard()
        card.add_row(
            "Notification Preferences",
            "Control Do Not Disturb schedules, popup position, and per-app alerts",
            self._make_btn("Configure Notifications…", lambda: open_kcm("kcm_notifications"), primary=True),
        )
        layout.addWidget(card)

    def _page_power(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Power Mode"))
        card = SettingsGroupCard()

        # Live battery detection
        bat_status = "Desktop / AC Power"
        ps_dir = Path("/sys/class/power_supply")
        if ps_dir.is_dir():
            for entry in sorted(ps_dir.iterdir()):
                if entry.name.startswith("BAT"):
                    cap = (entry / "capacity").read_text().strip() if (entry / "capacity").is_file() else ""
                    st = (entry / "status").read_text().strip() if (entry / "status").is_file() else ""
                    if cap:
                        bat_status = f"Battery {cap}% ({st})"
                        break
        card.add_row("Power Source", bat_status)

        rc, cur_prof = run_cmd(["powerprofilesctl", "get"])
        prof_box = QWidget()
        ph = QHBoxLayout(prof_box)
        ph.setContentsMargins(0, 0, 0, 0)
        ph.setSpacing(6)
        for pid, lbl in (("power-saver", "Saver"), ("balanced", "Balanced"), ("performance", "Performance")):
            ph.addWidget(
                self._make_btn(
                    lbl,
                    lambda _c=False, p=pid: run_cmd(["powerprofilesctl", "set", p]),
                    primary=(rc == 0 and cur_prof.strip() == pid),
                )
            )
        card.add_row("Performance Profile", f"Current: {cur_prof or 'Balanced'}", prof_box)
        card.add_row(
            "Sleep, Screen Dimming & Lid Action",
            "Configure automatic screen off and suspend timers",
            self._make_btn("Energy Saving…", lambda: open_kcm("kcm_powerdevilprofilesconfig")),
        )
        layout.addWidget(card)

    def _page_storage(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Macintosh / Goshawk Storage"))
        du = shutil.disk_usage("/")
        used = du.total - du.free
        pct = int(round((used / du.total) * 100)) if du.total else 0

        card = QFrame()
        card.setObjectName("GroupCard")
        cv = QVBoxLayout(card)
        cv.setContentsMargins(16, 14, 16, 14)
        cv.setSpacing(8)
        top_h = QHBoxLayout()
        t_lbl = QLabel("Goshawk NVMe (/)")
        t_lbl.setObjectName("RowTitle")
        u_lbl = QLabel(f"{format_bytes(used)} used of {format_bytes(du.total)}  •  {format_bytes(du.free)} available")
        u_lbl.setObjectName("RowSub")
        top_h.addWidget(t_lbl)
        top_h.addStretch(1)
        top_h.addWidget(u_lbl)
        cv.addLayout(top_h)

        bar = QProgressBar()
        bar.setObjectName("StorageBar")
        bar.setRange(0, 100)
        bar.setValue(pct)
        bar.setTextVisible(False)
        bar.setFixedHeight(10)
        cv.addWidget(bar)
        layout.addWidget(card)

        actions = SettingsGroupCard()
        actions.add_row(
            "Clean System Caches & Logs",
            "Reclaim disk space safely using Vulture System Cleaner",
            self._make_btn("Open Vulture…", lambda: launch_detached(["/usr/local/bin/vulture"]), primary=True),
        )
        actions.add_row(
            "Browse Files",
            "Inspect folders and large files in Goshawk Finder",
            self._make_btn("Open Finder", lambda: launch_detached(["/usr/local/bin/goshawk-finder", str(Path.home())])),
        )
        layout.addWidget(actions)

    def _page_apps(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Apps & Software Updates"))
        rc_p, pac = run_cmd(["pacman", "-Qq"])
        pac_cnt = len(pac.splitlines()) if rc_p == 0 and pac else 0
        rc_f, flt = run_cmd(["flatpak", "list", "--app", "--columns=application"])
        flt_cnt = len(flt.splitlines()) if rc_f == 0 and flt else 0

        card = SettingsGroupCard()
        card.add_row(
            "Condor App Store",
            f"{pac_cnt} system packages  •  {flt_cnt} Flatpak apps installed",
            self._make_btn("Open Condor…", lambda: launch_detached(["/usr/local/bin/condor"]), primary=True),
        )
        card.add_row(
            "System Update",
            "Update Goshawk OS packages, kernel, and Flatpak apps",
            self._make_btn(
                "Check for Updates",
                lambda: launch_detached(["konsole", "-e", "/usr/local/bin/apexos-do-update"]),
            ),
        )
        card.add_row(
            "Login & Startup Items",
            "Manage apps that start automatically when you sign in",
            self._make_btn("Autostart…", lambda: open_kcm("kcm_autostart")),
        )
        layout.addWidget(card)

    def _page_input(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Mouse & Touchpad"))
        card = SettingsGroupCard()
        nat = kread("kcminputrc", ["Mouse"], "NaturalScroll", "false").lower() == "true"
        card.add_row(
            "Natural Scrolling",
            "Content tracks finger movement (macOS scroll direction)",
            self._make_toggle(
                nat,
                lambda v: kwrite("kcminputrc", ["Mouse"], "NaturalScroll", "true" if v else "false"),
            ),
        )
        card.add_row(
            "Mouse Pointer & Sensitivity",
            "Adjust acceleration, left-handed mode, and scroll speed",
            self._make_btn("Mouse…", lambda: open_kcm("kcm_mouse")),
        )
        card.add_row(
            "Touchpad Gestures",
            "Configure multi-finger swipe gestures and tap-to-click",
            self._make_btn("Touchpad…", lambda: open_kcm("kcm_touchpad")),
        )
        card.add_row(
            "Keyboard & Shortcuts",
            "Customize layouts, repeat rate, and global hotkeys",
            self._make_btn("Keyboard…", lambda: open_kcm("kcm_keys")),
        )
        layout.addWidget(card)

    def _page_security(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("Privacy & Firewall"))
        card = SettingsGroupCard()
        _, ufw_out = run_cmd(["systemctl", "is-active", "ufw"])
        fw_active = ufw_out.strip() == "active"
        card.add_row(
            "Firewall (UFW)",
            "Active and protecting incoming connections" if fw_active else "Check firewall service status",
            self._make_btn("Firewall Settings…", lambda: open_kcm("kcm_firewall")),
        )
        card.add_row(
            "Screen Lock & Password",
            "Configure lock timeout and wake-from-sleep authentication",
            self._make_btn("Screen Locking…", lambda: open_kcm("kcm_screenlocker")),
        )
        layout.addWidget(card)

    def _page_users(self, layout: QVBoxLayout) -> None:
        layout.addWidget(self._section_heading("User Account"))
        user = getpass.getuser()
        shell = os.environ.get("SHELL", "/bin/bash")
        card = SettingsGroupCard()
        card.add_row("Username", user)
        card.add_row("Home Directory", str(Path.home()))
        card.add_row("Default Shell", shell)
        card.add_row(
            "Password, Avatar & Auto-Login",
            "Manage local user accounts and sign-in preferences",
            self._make_btn("Manage Users…", lambda: open_kcm("kcm_users"), primary=True),
        )
        layout.addWidget(card)

    def _page_about(self, layout: QVBoxLayout) -> None:
        specs = self._collect_specs()

        hero = QFrame()
        hero.setObjectName("GroupCard")
        hv = QVBoxLayout(hero)
        hv.setContentsMargins(20, 22, 20, 20)
        hv.setSpacing(6)
        hv.setAlignment(Qt.AlignmentFlag.AlignCenter)

        emblem = QLabel()
        emblem.setAlignment(Qt.AlignmentFlag.AlignCenter)
        emb_path = Path("/usr/share/icons/Goshawk/start-button-emblem.png")
        if emb_path.is_file():
            emblem.setPixmap(QPixmap(str(emb_path)).scaled(64, 64, Qt.AspectRatioMode.KeepAspectRatio, Qt.TransformationMode.SmoothTransformation))
        else:
            emblem.setPixmap(draw_badge_icon("#0A84FF", "general", 56).pixmap(56, 56))
        hv.addWidget(emblem)

        os_lbl = QLabel(specs["os"])
        os_lbl.setObjectName("HeroTitle")
        os_lbl.setAlignment(Qt.AlignmentFlag.AlignCenter)
        hv.addWidget(os_lbl)

        sub = QLabel(f"Goshawk Coast Desktop  •  Kernel {specs['kernel']}")
        sub.setObjectName("RowSub")
        sub.setAlignment(Qt.AlignmentFlag.AlignCenter)
        hv.addWidget(sub)
        layout.addWidget(hero)

        layout.addWidget(self._section_heading("Hardware & System"))
        card = SettingsGroupCard()
        card.add_row("Device Name", specs["host"])
        card.add_row("Processor", specs["cpu"])
        card.add_row("Graphics", specs["gpu"])
        card.add_row("Memory", specs["ram"])
        card.add_row("Kernel", specs["kernel"])
        card.add_row("Session", specs["session"])
        card.add_row(
            "Copy System Specifications",
            "Copy hardware summary to clipboard for support or sharing",
            self._make_btn("Copy Specs", lambda: self._copy_specs(specs), primary=True),
        )
        layout.addWidget(card)

    def _collect_specs(self) -> dict[str, str]:
        os_name = "Goshawk OS"
        os_rel = Path("/etc/os-release")
        if os_rel.is_file():
            for line in os_rel.read_text(encoding="utf-8", errors="ignore").splitlines():
                if line.startswith("PRETTY_NAME="):
                    os_name = line.split("=", 1)[1].strip().strip('"')
                    break

        cpu = platform.processor() or "Unknown CPU"
        cpuinfo = Path("/proc/cpuinfo")
        if cpuinfo.is_file():
            for line in cpuinfo.read_text(encoding="utf-8", errors="ignore").splitlines():
                if line.lower().startswith("model name"):
                    cpu = line.split(":", 1)[1].strip()
                    break

        ram = "Unknown"
        meminfo = Path("/proc/meminfo")
        if meminfo.is_file():
            for line in meminfo.read_text(encoding="utf-8", errors="ignore").splitlines():
                if line.startswith("MemTotal:"):
                    kb = int(re.findall(r"\d+", line)[0])
                    ram = f"{kb / (1024 * 1024):.1f} GB"
                    break

        gpu = "Integrated / Discrete GPU"
        rc, lspci = run_cmd(["lspci"])
        if rc == 0:
            for line in lspci.splitlines():
                if "VGA compatible controller" in line or "3D controller" in line:
                    gpu = line.split(":", 2)[-1].strip()
                    break

        return {
            "os": os_name,
            "host": socket.gethostname(),
            "kernel": platform.release(),
            "cpu": cpu,
            "gpu": gpu,
            "ram": ram,
            "session": os.environ.get("XDG_SESSION_TYPE", "wayland").capitalize(),
        }

    def _copy_specs(self, specs: dict[str, str]) -> None:
        text = "\n".join(f"{k.upper()}: {v}" for k, v in specs.items())
        QApplication.clipboard().setText(text)
        QMessageBox.information(self, "Copied", "System specifications copied to clipboard.")

    # ------------------------------------------------------------------
    # Navigation, Search & Theme Styling
    # ------------------------------------------------------------------
    def select_page(self, cat_id: str, record_history: bool = True) -> None:
        if cat_id not in self.page_indices:
            return
        self._ensure_page_built(cat_id)
        if record_history and cat_id != self.current_page:
            self.history = self.history[: self.history_idx + 1]
            self.history.append(cat_id)
            self.history_idx = len(self.history) - 1

        self.current_page = cat_id
        self.stack.setCurrentIndex(self.page_indices[cat_id])
        for cid, btn in self.cat_buttons.items():
            btn.set_active(cid == cat_id)
        title = next((c[1] for c in CATEGORIES if c[0] == cat_id), "System Settings")
        self.page_title.setText(title)
        self.setWindowTitle(f"{title} — System Settings")
        self.btn_back.setEnabled(self.history_idx > 0)
        self.btn_fwd.setEnabled(self.history_idx < len(self.history) - 1)

    def go_back(self) -> None:
        if self.history_idx > 0:
            self.history_idx -= 1
            self.select_page(self.history[self.history_idx], record_history=False)

    def go_forward(self) -> None:
        if self.history_idx < len(self.history) - 1:
            self.history_idx += 1
            self.select_page(self.history[self.history_idx], record_history=False)

    def _filter_sidebar(self, text: str) -> None:
        q = text.strip().lower()
        first_match: str | None = None
        for cid, btn in self.cat_buttons.items():
            match = (not q) or (q in btn.keywords)
            btn.setVisible(match)
            if match and first_match is None:
                first_match = cid
        if q and first_match and not self.cat_buttons[self.current_page].isVisible():
            self.select_page(first_match, record_history=False)

    def _setup_theme_watcher(self) -> None:
        self._watcher = QFileSystemWatcher(self)
        kdeglobals = Path.home() / ".config" / "kdeglobals"
        if kdeglobals.is_file():
            self._watcher.addPath(str(kdeglobals))
        self._watcher.fileChanged.connect(lambda: QTimer.singleShot(250, self._recheck_theme))

    def _recheck_theme(self) -> None:
        kdeglobals = Path.home() / ".config" / "kdeglobals"
        if kdeglobals.is_file() and str(kdeglobals) not in self._watcher.files():
            self._watcher.addPath(str(kdeglobals))
        new_dark = detect_coast_mode() == "dark"
        if new_dark != self.dark:
            self.dark = new_dark
            self._apply_theme()

    def _apply_theme(self) -> None:
        if self.dark:
            c = {
                "sidebar": "#17181D",
                "pane": "#1E1F24",
                "header": "#25262C",
                "card": "#272830",
                "tile": "#2C2D36",
                "border": "rgba(255,255,255,0.09)",
                "divider": "rgba(255,255,255,0.08)",
                "fg": "#F5F5F7",
                "muted": "#9295A0",
                "hover": "rgba(255,255,255,0.08)",
                "input_bg": "rgba(255,255,255,0.07)",
                "input_bdr": "rgba(255,255,255,0.12)",
                "input_focus": "rgba(255,255,255,0.28)",
                "accent": "#0A84FF",
                "btn_bg": "#343640",
                "btn_hover": "#40434F",
            }
        else:
            c = {
                "sidebar": "#E9ECF1",
                "pane": "#F5F6F8",
                "header": "#F5F6F8",
                "card": "#FFFFFF",
                "tile": "#F8F9FB",
                "border": "rgba(0,0,0,0.09)",
                "divider": "rgba(0,0,0,0.07)",
                "fg": "#1D1D1F",
                "muted": "#6E6E73",
                "hover": "rgba(0,0,0,0.06)",
                "input_bg": "rgba(0,0,0,0.05)",
                "input_bdr": "rgba(0,0,0,0.11)",
                "input_focus": "rgba(0,0,0,0.28)",
                "accent": "#007AFF",
                "btn_bg": "#FFFFFF",
                "btn_hover": "#EFF1F5",
            }

        for t in self.toggles:
            t.set_palette_mode(self.dark)

        self.setStyleSheet(
            f"""
            * {{ outline: none; }}
            QMainWindow, QWidget#RightPane, QScrollArea#ContentScroll, QWidget#ContentInner {{
                background: {c['pane']};
                color: {c['fg']};
            }}
            QFrame#Sidebar, QScrollArea#SidebarScroll, QWidget#SidebarInner {{
                background: {c['sidebar']};
            }}
            QFrame#Sidebar {{ border-right: 1px solid {c['border']}; }}
            QFrame#SidebarDivider {{ background: {c['divider']}; }}
            QLineEdit#SearchInput {{
                background: {c['input_bg']};
                color: {c['fg']};
                border: 1px solid {c['input_bdr']};
                border-radius: 7px;
                padding: 2px 10px;
                font-size: 12.5px;
                selection-background-color: {c['accent']};
                selection-color: #FFFFFF;
            }}
            QLineEdit#SearchInput:focus {{
                border: 1px solid {c['input_focus']};
            }}
            QPushButton#ProfileCard {{
                background: transparent;
                border: none;
                border-radius: 8px;
                text-align: left;
            }}
            QPushButton#ProfileCard:hover {{ background: {c['hover']}; }}
            QLabel#ProfileAvatar {{
                background: {c['accent']};
                color: #FFFFFF;
                border-radius: 18px;
                font-size: 15px;
                font-weight: 700;
            }}
            QLabel#ProfileName {{ color: {c['fg']}; font-size: 13px; font-weight: 600; }}
            QLabel#ProfileSub {{ color: {c['muted']}; font-size: 11px; }}
            QPushButton[active="false"] {{
                background: transparent;
                color: {c['fg']};
                border: none;
                border-radius: 7px;
                text-align: left;
                padding: 4px 8px;
                font-size: 12.5px;
                font-weight: 500;
            }}
            QPushButton[active="false"]:hover {{ background: {c['hover']}; }}
            QPushButton[active="true"] {{
                background: {c['accent']};
                color: #FFFFFF;
                border: none;
                border-radius: 7px;
                text-align: left;
                padding: 4px 8px;
                font-size: 12.5px;
                font-weight: 600;
            }}
            QPushButton#SidebarFooterBtn {{
                background: transparent;
                color: {c['muted']};
                border: 1px solid {c['border']};
                border-radius: 7px;
                padding: 6px 10px;
                font-size: 11.5px;
                font-weight: 500;
            }}
            QPushButton#SidebarFooterBtn:hover {{
                background: {c['hover']};
                color: {c['fg']};
            }}
            QFrame#HeaderBar {{
                background: {c['header']};
                border-bottom: 1px solid {c['border']};
            }}
            QPushButton#HeaderNavBtn {{
                background: transparent;
                color: {c['fg']};
                border: none;
                border-radius: 6px;
                font-size: 18px;
                font-weight: 600;
            }}
            QPushButton#HeaderNavBtn:hover {{ background: {c['hover']}; }}
            QPushButton#HeaderNavBtn:disabled {{ color: {c['muted']}; }}
            QLabel#PageTitle {{
                color: {c['fg']};
                font-size: 15px;
                font-weight: 700;
            }}
            QLabel#SectionHeading {{
                color: {c['fg']};
                font-size: 13px;
                font-weight: 700;
                padding-top: 4px;
            }}
            QFrame#GroupCard {{
                background: {c['card']};
                border: 1px solid {c['border']};
                border-radius: 10px;
            }}
            QFrame#CardDivider {{ background: {c['divider']}; margin-left: 16px; margin-right: 16px; }}
            QLabel#RowTitle {{ color: {c['fg']}; font-size: 13px; font-weight: 600; }}
            QLabel#RowSub {{ color: {c['muted']}; font-size: 11.5px; }}
            QLabel#HeroTitle {{ color: {c['fg']}; font-size: 18px; font-weight: 700; }}
            QLabel#WallpaperHero {{
                background: #0F172A;
                border: 2px solid {c['border']};
                border-radius: 8px;
            }}
            QPushButton#ThemeTile {{
                background: {c['tile']};
                border: 2px solid {c['border']};
                border-radius: 10px;
            }}
            QPushButton#ThemeTile:hover {{ border-color: {c['input_focus']}; }}
            QPushButton#ThemeTile[selectedTile="true"] {{
                border: 2px solid {c['accent']};
            }}
            QPushButton#PrimaryBtn {{
                background: {c['accent']};
                color: #FFFFFF;
                border: none;
                border-radius: 6px;
                padding: 6px 14px;
                font-size: 12px;
                font-weight: 600;
            }}
            QPushButton#PrimaryBtn:hover {{ background: #2A96FF; }}
            QPushButton#SecondaryBtn {{
                background: {c['btn_bg']};
                color: {c['fg']};
                border: 1px solid {c['border']};
                border-radius: 6px;
                padding: 5px 12px;
                font-size: 12px;
                font-weight: 500;
            }}
            QPushButton#SecondaryBtn:hover {{ background: {c['btn_hover']}; }}
            QProgressBar#StorageBar {{
                background: {c['input_bg']};
                border: none;
                border-radius: 5px;
            }}
            QProgressBar#StorageBar::chunk {{
                background: {c['accent']};
                border-radius: 5px;
            }}
            QSlider::groove:horizontal {{
                height: 4px;
                background: {c['input_bdr']};
                border-radius: 2px;
            }}
            QSlider::sub-page:horizontal {{
                background: {c['accent']};
                border-radius: 2px;
            }}
            QSlider::handle:horizontal {{
                background: #FFFFFF;
                border: 1px solid rgba(0,0,0,0.22);
                width: 16px;
                height: 16px;
                margin: -6px 0;
                border-radius: 8px;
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


def parse_initial_page(argv: list[str]) -> str:
    for idx, arg in enumerate(argv[1:], start=1):
        if arg == "--page" and idx + 1 < len(argv):
            return argv[idx + 1].strip().lower()
        if arg.startswith("--page="):
            return arg.split("=", 1)[1].strip().lower()
    return "themes"


def main() -> int:
    qt_argv = ["goshawk-settings", *sys.argv[1:]]
    app = QApplication(qt_argv)
    app.setAttribute(Qt.ApplicationAttribute.AA_DontUseNativeMenuBar, False)
    app.setApplicationName("goshawk-settings")
    app.setApplicationDisplayName("System Settings")
    app.setDesktopFileName("goshawk-settings")
    app.setStyle("Fusion")
    win = GoshawkSettingsWindow(parse_initial_page(sys.argv))
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
