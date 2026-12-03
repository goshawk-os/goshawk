#!/usr/bin/env python3
"""Aegis Extensions Firewall, Privacy & Updater — Native PyQt6 Manager for Goshawk OS.

Automatically styled to match the user's active Goshawk theme (Dark, Light, Coast Dark, Coast Light).
Allows per-extension Internet Access control (Offline / Allowlist Only / Trusted),
Default-Deny quarantine for newly installed extensions, Goshawk theme sync,
privacy search engine selection, and 1-click Aegis + Firefox self-updating.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path
from typing import Optional

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from PyQt6.QtCore import Qt, QThread, pyqtSignal
from PyQt6.QtGui import QIcon
from PyQt6.QtWidgets import (
    QApplication,
    QCheckBox,
    QComboBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QMainWindow,
    QMessageBox,
    QPushButton,
    QScrollArea,
    QTabWidget,
    QVBoxLayout,
    QWidget,
)

import aegis_core as core
import aegis_updater as updater


class UpdateCheckWorker(QThread):
    finished_result = pyqtSignal(dict)

    def run(self) -> None:
        self.finished_result.emit(updater.check_all_updates())


class UpdateApplyWorker(QThread):
    progress = pyqtSignal(str)
    finished_result = pyqtSignal(bool, str)

    def run(self) -> None:
        ok, msg = updater.apply_updates(
            update_aegis=True,
            update_firefox=True,
            log_cb=lambda m: self.progress.emit(m),
        )
        self.finished_result.emit(ok, msg)


class ExtensionRowCard(QFrame):
    changed = pyqtSignal()

    def __init__(self, ext: core.InstalledExtension, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.ext = ext
        self.setObjectName("ExtCard")

        root = QVBoxLayout(self)
        root.setContentsMargins(14, 12, 14, 12)
        root.setSpacing(8)

        top = QHBoxLayout()
        top.setSpacing(10)

        title_col = QVBoxLayout()
        title_col.setSpacing(2)
        name_lbl = QLabel(f"{ext.name}" + (f"  v{ext.version}" if ext.version else ""))
        name_lbl.setObjectName("CardTitle")
        id_lbl = QLabel(ext.ext_id)
        id_lbl.setObjectName("MutedText")
        title_col.addWidget(name_lbl)
        title_col.addWidget(id_lbl)
        top.addLayout(title_col, 1)

        risk_text = {
            "high": "Broad Web Access",
            "medium": "Network Permissions",
            "low": "Local / Trusted",
        }.get(ext.risk_level, "Standard")
        risk_lbl = QLabel(risk_text)
        risk_lbl.setObjectName(f"Risk_{ext.risk_level}")
        top.addWidget(risk_lbl)

        self.mode_combo = QComboBox()
        self.mode_combo.addItem("No Internet (Offline)", "offline")
        self.mode_combo.addItem("Selected Sites Only", "allowlist")
        self.mode_combo.addItem("Trusted (Full Access)", "trusted")
        idx = self.mode_combo.findData(ext.mode)
        self.mode_combo.setCurrentIndex(idx if idx >= 0 else 0)
        self.mode_combo.currentIndexChanged.connect(self._on_mode_changed)
        top.addWidget(self.mode_combo)
        root.addLayout(top)

        origins_preview = ", ".join(ext.requested_origins[:4]) if ext.requested_origins else "No host origins requested"
        if len(ext.requested_origins) > 4:
            origins_preview += f" (+{len(ext.requested_origins) - 4} more)"
        perm_lbl = QLabel(f"Requested web origins: {origins_preview}")
        perm_lbl.setObjectName("MutedText")
        perm_lbl.setWordWrap(True)
        root.addWidget(perm_lbl)

        self.domains_row = QWidget()
        dr = QHBoxLayout(self.domains_row)
        dr.setContentsMargins(0, 2, 0, 0)
        dr.setSpacing(8)
        dlbl = QLabel("Allowed domains:")
        dlbl.setObjectName("MutedText")
        self.domains_edit = QLineEdit(", ".join(ext.allowed_domains))
        self.domains_edit.setPlaceholderText("e.g. github.com, wikipedia.org")
        self.domains_edit.textChanged.connect(lambda _: self.changed.emit())
        dr.addWidget(dlbl)
        dr.addWidget(self.domains_edit, 1)
        root.addWidget(self.domains_row)

        self._sync_domains_visibility()

    def _on_mode_changed(self) -> None:
        self._sync_domains_visibility()
        self.changed.emit()

    def _sync_domains_visibility(self) -> None:
        self.domains_row.setVisible(self.mode_combo.currentData() == "allowlist")

    def get_rule(self) -> dict:
        domains = [
            d.strip().lower()
            for d in self.domains_edit.text().split(",")
            if d.strip()
        ]
        return {
            "mode": str(self.mode_combo.currentData() or "offline"),
            "allowed_domains": domains,
            "note": "Built-in content & tracker blocker" if self.ext.is_builtin else "",
        }


class AegisManagerWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle("Aegis — Extensions Firewall & Privacy")
        self.resize(840, 620)
        self.setWindowIcon(QIcon.fromTheme("aegis", QIcon("/usr/share/icons/Goshawk/scalable/apps/aegis.svg")))

        self.cfg = core.load_config()
        self.fw = core.load_firewall()
        self.ext_cards: list[ExtensionRowCard] = []
        self.check_worker: Optional[UpdateCheckWorker] = None
        self.apply_worker: Optional[UpdateApplyWorker] = None

        self._build_ui()
        self._apply_goshawk_stylesheet()
        self._populate_extensions()

    def _build_ui(self) -> None:
        central = QWidget()
        self.setCentralWidget(central)
        main = QVBoxLayout(central)
        main.setContentsMargins(18, 16, 18, 16)
        main.setSpacing(14)

        # Header
        hdr = QHBoxLayout()
        hdr.setSpacing(12)
        title_box = QVBoxLayout()
        title_box.setSpacing(2)
        t = QLabel("Aegis Browser Control")
        t.setObjectName("PageTitle")
        sub = QLabel("Zero-telemetry Firefox engine • Extensions Firewall • Goshawk Theme Sync • Self-Updater")
        sub.setObjectName("MutedText")
        title_box.addWidget(t)
        title_box.addWidget(sub)
        hdr.addLayout(title_box, 1)

        launch_btn = QPushButton("Launch Aegis")
        launch_btn.setObjectName("PrimaryBtn")
        launch_btn.clicked.connect(self._launch_aegis)
        hdr.addWidget(launch_btn)
        main.addLayout(hdr)

        self.tabs = QTabWidget()
        main.addWidget(self.tabs, 1)

        self._build_firewall_tab()
        self._build_privacy_theme_tab()
        self._build_updates_tab()

    def _build_firewall_tab(self) -> None:
        tab = QWidget()
        lay = QVBoxLayout(tab)
        lay.setContentsMargins(12, 12, 12, 12)
        lay.setSpacing(12)

        top_card = QFrame()
        top_card.setObjectName("ExtCard")
        tc = QHBoxLayout(top_card)
        tc.setContentsMargins(14, 12, 14, 12)

        self.default_deny_cb = QCheckBox("Quarantine newly installed extensions (No Internet until approved)")
        self.default_deny_cb.setChecked(bool(self.fw.get("default_deny_new", True)))
        tc.addWidget(self.default_deny_cb, 1)

        refresh_btn = QPushButton("Rescan Extensions")
        refresh_btn.clicked.connect(self._populate_extensions)
        tc.addWidget(refresh_btn)

        apply_btn = QPushButton("Apply Firewall Rules")
        apply_btn.setObjectName("PrimaryBtn")
        apply_btn.clicked.connect(self._save_and_apply_firewall)
        tc.addWidget(apply_btn)
        lay.addWidget(top_card)

        self.fw_status_lbl = QLabel(
            "Restrict any Firefox extension to Offline (No Internet), Selected Sites Only, or Trusted. "
            "uBlock Origin is built-in and pre-trusted."
        )
        self.fw_status_lbl.setObjectName("MutedText")
        self.fw_status_lbl.setWordWrap(True)
        lay.addWidget(self.fw_status_lbl)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        self.ext_list_host = QWidget()
        self.ext_list_layout = QVBoxLayout(self.ext_list_host)
        self.ext_list_layout.setContentsMargins(0, 0, 4, 0)
        self.ext_list_layout.setSpacing(10)
        self.ext_list_layout.addStretch(1)
        scroll.setWidget(self.ext_list_host)
        lay.addWidget(scroll, 1)

        self.tabs.addTab(tab, "Extensions Firewall")

    def _build_privacy_theme_tab(self) -> None:
        tab = QWidget()
        lay = QVBoxLayout(tab)
        lay.setContentsMargins(14, 14, 14, 14)
        lay.setSpacing(14)

        card = QFrame()
        card.setObjectName("ExtCard")
        cl = QVBoxLayout(card)
        cl.setContentsMargins(16, 14, 16, 14)
        cl.setSpacing(12)

        row_theme = QHBoxLayout()
        row_theme.addWidget(QLabel("Theme Sync (matches Goshawk OS):"), 1)
        self.theme_combo = QComboBox()
        self.theme_combo.addItem("Auto-Match Active Goshawk Theme", "auto")
        for key, pal in core.THEME_PALETTES.items():
            self.theme_combo.addItem(pal["label"], key)
        idx = self.theme_combo.findData(self.cfg.get("theme_mode", "auto"))
        self.theme_combo.setCurrentIndex(idx if idx >= 0 else 0)
        row_theme.addWidget(self.theme_combo)
        cl.addLayout(row_theme)

        row_search = QHBoxLayout()
        row_search.addWidget(QLabel("Default Privacy Search Engine:"), 1)
        self.search_combo = QComboBox()
        for eng in core.PRIVACY_SEARCH_ENGINES:
            self.search_combo.addItem(f"{eng['Name']} ({eng['Alias']})", eng["Name"])
        sidx = self.search_combo.findData(self.cfg.get("default_search", "DuckDuckGo"))
        self.search_combo.setCurrentIndex(sidx if sidx >= 0 else 0)
        row_search.addWidget(self.search_combo)
        cl.addLayout(row_search)

        self.minimal_tabs_cb = QCheckBox("Ultra-compact minimal tab & toolbar chrome")
        self.minimal_tabs_cb.setChecked(bool(self.cfg.get("minimal_tabs", True)))
        cl.addWidget(self.minimal_tabs_cb)

        self.https_only_cb = QCheckBox("HTTPS-Only Mode (upgrade all connections automatically)")
        self.https_only_cb.setChecked(bool(self.cfg.get("https_only", True)))
        cl.addWidget(self.https_only_cb)

        self.webrtc_cb = QCheckBox("WebRTC IP Leak Shield (hide local network IPs)")
        self.webrtc_cb.setChecked(bool(self.cfg.get("webrtc_protect", True)))
        cl.addWidget(self.webrtc_cb)

        self.ram_cache_cb = QCheckBox("RAM-first fast browsing cache (reduces SSD writes & speeds up page loads)")
        self.ram_cache_cb.setChecked(bool(self.cfg.get("ram_cache", True)))
        cl.addWidget(self.ram_cache_cb)

        save_row = QHBoxLayout()
        save_row.addStretch(1)
        save_btn = QPushButton("Save & Sync Aegis Config")
        save_btn.setObjectName("PrimaryBtn")
        save_btn.clicked.connect(self._save_privacy_theme)
        save_row.addWidget(save_btn)
        cl.addLayout(save_row)

        lay.addWidget(card)

        shields_note = QLabel(
            "Always-on protections: Mozilla telemetry & Crash Reporter disabled • Studies/Normandy & Pocket removed • "
            "Enhanced Tracking Protection Strict • Total Cookie Protection • Query parameter stripping • "
            "Google/Bing/Amazon search engines stripped • uBlock Origin force-installed."
        )
        shields_note.setObjectName("MutedText")
        shields_note.setWordWrap(True)
        lay.addWidget(shields_note)
        lay.addStretch(1)

        self.tabs.addTab(tab, "Privacy & Theme")

    def _build_updates_tab(self) -> None:
        tab = QWidget()
        lay = QVBoxLayout(tab)
        lay.setContentsMargins(14, 14, 14, 14)
        lay.setSpacing(14)

        card = QFrame()
        card.setObjectName("ExtCard")
        cl = QVBoxLayout(card)
        cl.setContentsMargins(16, 14, 16, 14)
        cl.setSpacing(10)

        self.ver_lbl = QLabel(
            f"Aegis Config & Firewall: v{core.AEGIS_VERSION}\n"
            f"Firefox Engine: {updater.get_installed_firefox_version()}"
        )
        self.ver_lbl.setObjectName("CardTitle")
        cl.addWidget(self.ver_lbl)

        self.auto_upd_cb = QCheckBox("Automatically check for Aegis & Firefox security updates on launch (once every 24h)")
        self.auto_upd_cb.setChecked(bool(self.cfg.get("auto_update_check", True)))
        self.auto_upd_cb.toggled.connect(self._toggle_auto_update)
        cl.addWidget(self.auto_upd_cb)

        self.upd_status_lbl = QLabel("Click Check for Updates to check both Firefox engine and Aegis hardening updates.")
        self.upd_status_lbl.setObjectName("MutedText")
        self.upd_status_lbl.setWordWrap(True)
        cl.addWidget(self.upd_status_lbl)

        btn_row = QHBoxLayout()
        self.check_btn = QPushButton("Check for Updates")
        self.check_btn.clicked.connect(self._check_updates)
        self.update_btn = QPushButton("Update Now")
        self.update_btn.setObjectName("PrimaryBtn")
        self.update_btn.clicked.connect(self._apply_updates)
        btn_row.addWidget(self.check_btn)
        btn_row.addWidget(self.update_btn)
        btn_row.addStretch(1)
        cl.addLayout(btn_row)

        lay.addWidget(card)
        lay.addStretch(1)

        self.tabs.addTab(tab, "Updates")

    def _apply_goshawk_stylesheet(self) -> None:
        theme_id = core.detect_goshawk_theme(self.cfg)
        p = core.THEME_PALETTES[theme_id]
        self.setStyleSheet(
            f"""
            QMainWindow, QWidget {{
                background: {p['bg']};
                color: {p['text']};
                font-family: "Inter", "Noto Sans", sans-serif;
                font-size: 13px;
            }}
            QLabel#PageTitle {{
                font-size: 19px;
                font-weight: 700;
            }}
            QLabel#CardTitle {{
                font-size: 13.5px;
                font-weight: 600;
            }}
            QLabel#MutedText {{
                color: {p['text_muted']};
                font-size: 12px;
            }}
            QFrame#ExtCard {{
                background: {p['surface']};
                border: 1px solid {p['border_strong']};
                border-radius: 10px;
            }}
            QTabWidget::pane {{
                border: 1px solid {p['border']};
                border-radius: 10px;
                background: {p['bg_alt']};
            }}
            QTabBar::tab {{
                background: {p['surface']};
                color: {p['text_muted']};
                padding: 8px 16px;
                margin-right: 4px;
                border-top-left-radius: 8px;
                border-top-right-radius: 8px;
            }}
            QTabBar::tab:selected {{
                background: {p['surface_active']};
                color: {p['text']};
                font-weight: 600;
            }}
            QPushButton {{
                background: {p['surface_hover']};
                color: {p['text']};
                border: 1px solid {p['border_strong']};
                border-radius: 8px;
                padding: 7px 14px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                border-color: {p['accent']};
            }}
            QPushButton#PrimaryBtn {{
                background: {p['accent']};
                color: #FFFFFF;
                border: none;
            }}
            QComboBox, QLineEdit {{
                background: {p['bg_alt']};
                color: {p['text']};
                border: 1px solid {p['border_strong']};
                border-radius: 7px;
                padding: 5px 10px;
            }}
            QLabel#Risk_high {{
                color: #F87171;
                font-weight: 600;
                font-size: 11.5px;
            }}
            QLabel#Risk_medium {{
                color: #FBBF24;
                font-weight: 600;
                font-size: 11.5px;
            }}
            QLabel#Risk_low {{
                color: #34D399;
                font-weight: 600;
                font-size: 11.5px;
            }}
            """
        )

    def _populate_extensions(self) -> None:
        self.ext_cards.clear()
        while self.ext_list_layout.count() > 1:
            item = self.ext_list_layout.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()

        exts = core.list_installed_extensions()
        for ext in exts:
            card = ExtensionRowCard(ext)
            self.ext_cards.append(card)
            self.ext_list_layout.insertWidget(self.ext_list_layout.count() - 1, card)

    def _save_and_apply_firewall(self) -> None:
        rules = dict(self.fw.get("rules", {}))
        for card in self.ext_cards:
            rules[card.ext.ext_id] = card.get_rule()
        self.fw["default_deny_new"] = self.default_deny_cb.isChecked()
        self.fw["rules"] = rules
        core.save_firewall(self.fw)
        counts = core.enforce_extensions_firewall(self.fw)
        core.write_policies(install_system=False)
        self.fw_status_lbl.setText(
            f"Firewall rules applied — {counts['offline']} Offline, {counts['allowlist']} Allowlist Only, "
            f"{counts['trusted']} Trusted. Restart Aegis if open for host permission changes to take effect."
        )

    def _save_privacy_theme(self) -> None:
        self.cfg["theme_mode"] = str(self.theme_combo.currentData() or "auto")
        self.cfg["default_search"] = str(self.search_combo.currentData() or "DuckDuckGo")
        self.cfg["minimal_tabs"] = self.minimal_tabs_cb.isChecked()
        self.cfg["https_only"] = self.https_only_cb.isChecked()
        self.cfg["webrtc_protect"] = self.webrtc_cb.isChecked()
        self.cfg["ram_cache"] = self.ram_cache_cb.isChecked()
        core.save_config(self.cfg)
        theme_id = core.sync_theme_css(self.cfg)
        core.write_user_js(self.cfg)
        core.write_policies(install_system=False)
        self._apply_goshawk_stylesheet()
        QMessageBox.information(
            self,
            "Aegis Settings Saved",
            f"Theme synced to {core.THEME_PALETTES[theme_id]['label']} and privacy settings saved.\n"
            "Restart Aegis if open to apply changes.",
        )

    def _toggle_auto_update(self, checked: bool) -> None:
        self.cfg["auto_update_check"] = checked
        core.save_config(self.cfg)

    def _check_updates(self) -> None:
        self.check_btn.setEnabled(False)
        self.upd_status_lbl.setText("Checking Firefox engine and Aegis updates…")
        self.check_worker = UpdateCheckWorker(self)
        self.check_worker.finished_result.connect(self._on_check_done)
        self.check_worker.start()

    def _on_check_done(self, info: dict) -> None:
        self.check_btn.setEnabled(True)
        self.ver_lbl.setText(
            f"Aegis Config & Firewall: v{info['aegis_current']} (latest: v{info['aegis_latest']})\n"
            f"Firefox Engine: {info['firefox_current']}"
        )
        if info.get("any_update"):
            msgs = []
            if info.get("aegis_update_available"):
                msgs.append(f"Aegis v{info['aegis_latest']} available")
            if info.get("firefox_update_available"):
                msgs.append(f"Firefox update available ({info.get('firefox_update_detail')})")
            self.upd_status_lbl.setText("Updates ready: " + " • ".join(msgs))
        else:
            self.upd_status_lbl.setText("Aegis and Firefox are completely up to date.")

    def _apply_updates(self) -> None:
        self.check_btn.setEnabled(False)
        self.update_btn.setEnabled(False)
        self.upd_status_lbl.setText("Starting update…")
        self.apply_worker = UpdateApplyWorker(self)
        self.apply_worker.progress.connect(self.upd_status_lbl.setText)
        self.apply_worker.finished_result.connect(self._on_apply_done)
        self.apply_worker.start()

    def _on_apply_done(self, ok: bool, msg: str) -> None:
        self.check_btn.setEnabled(True)
        self.update_btn.setEnabled(True)
        self.upd_status_lbl.setText(msg)
        if ok:
            QMessageBox.information(self, "Aegis Update", msg)
        else:
            QMessageBox.warning(self, "Aegis Update", msg)

    def _launch_aegis(self) -> None:
        aegis_bin = "/usr/local/bin/aegis" if Path("/usr/local/bin/aegis").is_file() else "aegis"
        subprocess.Popen([aegis_bin], start_new_session=True)


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName("Aegis Firewall")
    app.setDesktopFileName("aegis-firewall")
    win = AegisManagerWindow()
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
