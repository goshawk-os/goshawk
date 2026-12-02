"""Goshawk Cleaner — Native Dark & Light Fluent Theme matching Goshawk OS."""

from __future__ import annotations

from pathlib import Path
from PyQt6.QtGui import QColor, QPalette


def is_light_theme() -> bool:
    """Detect whether Goshawk OS is currently using a light desktop theme."""
    home = Path.home()
    kdeglobals = home / ".config" / "kdeglobals"
    if kdeglobals.exists():
        try:
            section = ""
            scheme_val = ""
            name_val = ""
            win_bg_val = ""
            for raw in kdeglobals.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = raw.strip()
                if not line or line.startswith("#") or line.startswith(";"):
                    continue
                if line.startswith("[") and line.endswith("]"):
                    section = line.lower()
                elif "=" in line:
                    k, v = [x.strip() for x in line.split("=", 1)]
                    kl = k.lower()
                    if section == "[general]" and kl == "colorscheme":
                        scheme_val = v.lower()
                    elif section == "[general]" and kl == "name":
                        name_val = v.lower()
                    elif section == "[colors:window]" and kl == "backgroundnormal":
                        win_bg_val = v
            if win_bg_val:
                rgb = [int(c.strip()) for c in win_bg_val.split(",")[:3]]
                if len(rgb) == 3:
                    luma = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]
                    return luma > 140.0
            if "light" in scheme_val or "light" in name_val:
                return True
            if "dark" in scheme_val or "dark" in name_val:
                return False
        except (OSError, ValueError):
            pass
    return False


def build_palette(light: bool = False) -> QPalette:
    pal = QPalette()
    if light:
        pal.setColor(QPalette.ColorRole.Window, QColor("#F4F6FA"))
        pal.setColor(QPalette.ColorRole.WindowText, QColor("#0F172A"))
        pal.setColor(QPalette.ColorRole.Base, QColor("#FFFFFF"))
        pal.setColor(QPalette.ColorRole.AlternateBase, QColor("#EEF2F7"))
        pal.setColor(QPalette.ColorRole.Text, QColor("#0F172A"))
        pal.setColor(QPalette.ColorRole.Button, QColor("#E2E8F0"))
        pal.setColor(QPalette.ColorRole.ButtonText, QColor("#0F172A"))
        pal.setColor(QPalette.ColorRole.Highlight, QColor("#0A84FF"))
        pal.setColor(QPalette.ColorRole.HighlightedText, QColor("#FFFFFF"))
    else:
        pal.setColor(QPalette.ColorRole.Window, QColor("#0B0F17"))
        pal.setColor(QPalette.ColorRole.WindowText, QColor("#F1F5F9"))
        pal.setColor(QPalette.ColorRole.Base, QColor("#111622"))
        pal.setColor(QPalette.ColorRole.AlternateBase, QColor("#151C2B"))
        pal.setColor(QPalette.ColorRole.Text, QColor("#F1F5F9"))
        pal.setColor(QPalette.ColorRole.Button, QColor("#1A2233"))
        pal.setColor(QPalette.ColorRole.ButtonText, QColor("#F1F5F9"))
        pal.setColor(QPalette.ColorRole.Highlight, QColor("#0A84FF"))
        pal.setColor(QPalette.ColorRole.HighlightedText, QColor("#FFFFFF"))
    return pal


def build_stylesheet(light: bool = False) -> str:
    if light:
        bg = "#F4F6FA"
        sidebar = "#EAEFF7"
        card = "#FFFFFF"
        card_alt = "#F8FAFC"
        border = "rgba(15, 23, 42, 0.10)"
        text = "#0F172A"
        muted = "#475569"
        subtle = "#64748B"
        btn_bg = "#E8EEF6"
        btn_hover = "#DCE5F2"
        input_bg = "#FFFFFF"
        accent = "#0A84FF"
        accent_hover = "#0070E0"
        danger = "#DC2626"
        danger_bg = "rgba(220, 38, 38, 0.10)"
        nav_hover = "rgba(10, 132, 255, 0.10)"
        nav_active = "rgba(10, 132, 255, 0.16)"
    else:
        bg = "#0B0F17"
        sidebar = "#0E131E"
        card = "#121826"
        card_alt = "#161E2E"
        border = "rgba(255, 255, 255, 0.09)"
        text = "#F1F5F9"
        muted = "#94A3B8"
        subtle = "#64748B"
        btn_bg = "#1B2436"
        btn_hover = "#243047"
        input_bg = "#0D121D"
        accent = "#0A84FF"
        accent_hover = "#2B96FF"
        danger = "#F87171"
        danger_bg = "rgba(239, 68, 68, 0.14)"
        nav_hover = "rgba(255, 255, 255, 0.06)"
        nav_active = "rgba(10, 132, 255, 0.18)"

    return f"""
QMainWindow, QWidget {{
    background-color: {bg};
    color: {text};
    font-family: "Noto Sans", "Segoe UI", "Cantarell", sans-serif;
    font-size: 13px;
}}

QFrame#Sidebar {{
    background-color: {sidebar};
    border-right: 1px solid {border};
}}

QFrame#Card {{
    background-color: {card};
    border: 1px solid {border};
    border-radius: 14px;
}}

QFrame#SubCard {{
    background-color: {card_alt};
    border: 1px solid {border};
    border-radius: 10px;
}}

QLabel#AppTitle {{
    font-size: 17px;
    font-weight: 700;
    color: {text};
    background: transparent;
}}

QLabel#AppSubtitle {{
    font-size: 11px;
    color: {muted};
    background: transparent;
}}

QLabel#PageTitle {{
    font-size: 24px;
    font-weight: 700;
    color: {text};
    background: transparent;
}}

QLabel#PageSubtitle {{
    font-size: 13px;
    color: {muted};
    background: transparent;
}}

QLabel#SectionTitle {{
    font-size: 15px;
    font-weight: 700;
    color: {text};
    background: transparent;
}}

QLabel#Muted {{
    color: {muted};
    background: transparent;
}}

QLabel#Subtle {{
    color: {subtle};
    font-size: 12px;
    background: transparent;
}}

QLabel#MetricValue {{
    font-size: 26px;
    font-weight: 800;
    color: {accent};
    background: transparent;
}}

QPushButton#NavButton {{
    text-align: left;
    padding: 11px 14px;
    border-radius: 10px;
    border: none;
    background-color: transparent;
    color: {muted};
    font-size: 13px;
    font-weight: 600;
}}

QPushButton#NavButton:hover {{
    background-color: {nav_hover};
    color: {text};
}}

QPushButton#NavButton[active="true"] {{
    background-color: {nav_active};
    color: {accent};
}}

QPushButton#PrimaryButton {{
    background-color: {accent};
    color: #FFFFFF;
    border: none;
    border-radius: 10px;
    padding: 10px 20px;
    font-weight: 700;
    font-size: 13px;
}}

QPushButton#PrimaryButton:hover {{
    background-color: {accent_hover};
}}

QPushButton#PrimaryButton:disabled {{
    background-color: {btn_bg};
    color: {subtle};
}}

QPushButton#SecondaryButton {{
    background-color: {btn_bg};
    color: {text};
    border: 1px solid {border};
    border-radius: 10px;
    padding: 9px 16px;
    font-weight: 600;
    font-size: 13px;
}}

QPushButton#SecondaryButton:hover {{
    background-color: {btn_hover};
}}

QPushButton#SecondaryButton:disabled {{
    color: {subtle};
}}

QPushButton#DangerButton {{
    background-color: {danger_bg};
    color: {danger};
    border: 1px solid rgba(239, 68, 68, 0.30);
    border-radius: 8px;
    padding: 7px 14px;
    font-weight: 600;
    font-size: 12px;
}}

QPushButton#DangerButton:hover {{
    background-color: rgba(239, 68, 68, 0.24);
}}

QLineEdit, QPlainTextEdit {{
    background-color: {input_bg};
    color: {text};
    border: 1px solid {border};
    border-radius: 9px;
    padding: 8px 12px;
    selection-background-color: {accent};
}}

QLineEdit:focus {{
    border: 1px solid {accent};
}}

QCheckBox, QRadioButton {{
    spacing: 8px;
    background: transparent;
    color: {text};
    font-weight: 600;
}}

QCheckBox::indicator, QRadioButton::indicator {{
    width: 18px;
    height: 18px;
}}

QProgressBar {{
    background-color: {card_alt};
    border: 1px solid {border};
    border-radius: 6px;
    height: 10px;
    text-align: center;
}}

QProgressBar::chunk {{
    background-color: {accent};
    border-radius: 5px;
}}

QScrollArea {{
    border: none;
    background: transparent;
}}

QScrollBar:vertical {{
    background: transparent;
    width: 8px;
    margin: 2px;
}}

QScrollBar::handle:vertical {{
    background: {btn_hover};
    border-radius: 4px;
    min-height: 30px;
}}

QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {{
    height: 0px;
}}

QListWidget {{
    background-color: {input_bg};
    border: 1px solid {border};
    border-radius: 10px;
    padding: 4px;
}}

QListWidget::item {{
    padding: 7px 10px;
    border-radius: 6px;
}}

QListWidget::item:selected {{
    background-color: {nav_active};
    color: {accent};
}}
"""
