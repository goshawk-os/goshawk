"""Vulture — Main PyQt6 Desktop Application."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Optional

from PyQt6.QtCore import Qt, QThread, pyqtSignal
from PyQt6.QtGui import QIcon
from PyQt6.QtWidgets import (
    QApplication,
    QButtonGroup,
    QCheckBox,
    QComboBox,
    QFrame,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QMainWindow,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QRadioButton,
    QScrollArea,
    QSizePolicy,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

from . import __app_name__, __version__
from .scanner import (
    BrowserProfile,
    CleanCategory,
    CleanReport,
    DEFAULT_KEEP_COOKIE_DOMAINS,
    InstalledApp,
    StartupItem,
    execute_clean,
    format_bytes,
    get_disk_and_memory_health,
    list_startup_apps,
    list_uninstallable_apps,
    load_settings,
    normalize_domain,
    run_optimise_task,
    save_settings,
    scan_all_categories,
    set_startup_app_enabled,
    uninstall_app,
)
from .theme import build_palette, build_stylesheet, is_light_theme


# ---------------------------------------------------------------------------
# Background Worker Threads (keeps the UI silky-smooth during scans/cleans)
# ---------------------------------------------------------------------------

class ScanWorker(QThread):
    finished_scan = pyqtSignal(list, list, dict)

    def __init__(self, settings: dict):
        super().__init__()
        self.settings = settings

    def run(self) -> None:
        try:
            categories, browsers = scan_all_categories(self.settings)
            health = get_disk_and_memory_health()
            self.finished_scan.emit(categories, browsers, health)
        except Exception:
            self.finished_scan.emit([], [], get_disk_and_memory_health())


class CleanWorker(QThread):
    progress = pyqtSignal(int, str)
    finished_clean = pyqtSignal(object)

    def __init__(self, selected_keys: list[str], settings: dict, browsers: list[BrowserProfile]):
        super().__init__()
        self.selected_keys = selected_keys
        self.settings = settings
        self.browsers = browsers

    def run(self) -> None:
        try:
            report = execute_clean(
                self.selected_keys,
                self.settings,
                self.browsers,
                progress_cb=lambda pct, msg: self.progress.emit(pct, msg),
            )
            self.finished_clean.emit(report)
        except Exception as exc:
            report = CleanReport(warnings=[f"Unexpected cleanup error: {exc}"])
            self.finished_clean.emit(report)


class AppsLoadWorker(QThread):
    finished_apps = pyqtSignal(list)

    def run(self) -> None:
        try:
            self.finished_apps.emit(list_uninstallable_apps())
        except Exception:
            self.finished_apps.emit([])


class UninstallWorker(QThread):
    finished_uninstall = pyqtSignal(bool, str, str)

    def __init__(self, app: InstalledApp):
        super().__init__()
        self.app = app

    def run(self) -> None:
        try:
            ok, msg = uninstall_app(self.app)
            self.finished_uninstall.emit(ok, msg, self.app.pkg_id)
        except Exception as exc:
            self.finished_uninstall.emit(False, f"Uninstall error: {exc}", self.app.pkg_id)


class OptimiseWorker(QThread):
    finished_task = pyqtSignal(str, bool, str)

    def __init__(self, task_key: str):
        super().__init__()
        self.task_key = task_key

    def run(self) -> None:
        try:
            ok, msg = run_optimise_task(self.task_key)
            self.finished_task.emit(self.task_key, ok, msg)
        except Exception as exc:
            self.finished_task.emit(self.task_key, False, f"Tune-up error: {exc}")


# ---------------------------------------------------------------------------
# Main Application Window
# ---------------------------------------------------------------------------

class GoshawkCleanerWindow(QMainWindow):
    def __init__(self) -> None:
        super().__init__()
        self.setWindowTitle(f"{__app_name__}")
        self.resize(1120, 740)
        self.setMinimumSize(920, 620)

        self._load_app_icon()

        self.light_mode = is_light_theme()
        self.settings = load_settings()
        self.categories: list[CleanCategory] = []
        self.browsers: list[BrowserProfile] = []
        self.category_checks: dict[str, QCheckBox] = {}
        self.installed_apps: list[InstalledApp] = []
        self.startup_items: list[StartupItem] = []

        self._scan_worker: Optional[ScanWorker] = None
        self._clean_worker: Optional[CleanWorker] = None
        self._apps_worker: Optional[AppsLoadWorker] = None
        self._uninstall_worker: Optional[UninstallWorker] = None
        self._opt_worker: Optional[OptimiseWorker] = None
        self.opt_buttons: dict[str, tuple[QPushButton, str, str]] = {}

        self._build_ui()
        self._apply_theme()

        # Kick off initial read-only scan immediately so the user sees live numbers right away
        self.start_scan()
        self.load_apps_list()
        self.reload_startup_items()

    def _load_app_icon(self) -> None:
        candidates = [
            Path("/usr/share/pixmaps/vulture.svg"),
            Path("/usr/share/pixmaps/vulture.png"),
            Path("/usr/share/pixmaps/goshawk-cleaner.svg"),
            Path(__file__).resolve().parent.parent / "assets" / "vulture.svg",
            Path(__file__).resolve().parent.parent / "assets" / "goshawk-cleaner.svg",
        ]
        for p in candidates:
            if p.exists():
                self.setWindowIcon(QIcon(str(p)))
                return

    def _apply_theme(self) -> None:
        app = QApplication.instance()
        if app:
            app.setPalette(build_palette(self.light_mode))
            app.setStyleSheet(build_stylesheet(self.light_mode))
        self.theme_btn.setText("Switch to Dark Look" if self.light_mode else "Switch to Light Look")

    def _toggle_theme(self) -> None:
        self.light_mode = not self.light_mode
        self._apply_theme()

    # -----------------------------------------------------------------------
    # UI Construction
    # -----------------------------------------------------------------------

    def _build_ui(self) -> None:
        root = QWidget()
        self.setCentralWidget(root)
        outer = QHBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # Left Sidebar
        sidebar = QFrame()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(240)
        sb_layout = QVBoxLayout(sidebar)
        sb_layout.setContentsMargins(16, 20, 16, 16)
        sb_layout.setSpacing(6)

        brand_title = QLabel(__app_name__)
        brand_title.setObjectName("AppTitle")
        brand_sub = QLabel(f"Keep Goshawk OS fast & tidy · v{__version__}")
        brand_sub.setObjectName("AppSubtitle")
        sb_layout.addWidget(brand_title)
        sb_layout.addWidget(brand_sub)
        sb_layout.addSpacing(18)

        self.nav_buttons: list[QPushButton] = []
        nav_defs = [
            ("Smart Clean", 0),
            ("Browser & Cookies", 1),
            ("Quick Uninstall", 2),
            ("Startup & Optimise", 3),
        ]
        for label, idx in nav_defs:
            btn = QPushButton(label)
            btn.setObjectName("NavButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _checked=False, i=idx: self._switch_page(i))
            sb_layout.addWidget(btn)
            self.nav_buttons.append(btn)

        sb_layout.addStretch(1)

        # Compact Drive Health Summary in Sidebar
        health_card = QFrame()
        health_card.setObjectName("Card")
        hc_lay = QVBoxLayout(health_card)
        hc_lay.setContentsMargins(14, 12, 14, 12)
        hc_lay.setSpacing(6)
        hc_title = QLabel("Storage Space")
        hc_title.setObjectName("SectionTitle")
        self.sb_disk_label = QLabel("Checking drive...")
        self.sb_disk_label.setObjectName("Subtle")
        self.sb_disk_bar = QProgressBar()
        self.sb_disk_bar.setTextVisible(False)
        self.sb_disk_bar.setRange(0, 100)
        self.sb_mem_label = QLabel("Memory: checking...")
        self.sb_mem_label.setObjectName("Subtle")
        hc_lay.addWidget(hc_title)
        hc_lay.addWidget(self.sb_disk_label)
        hc_lay.addWidget(self.sb_disk_bar)
        hc_lay.addWidget(self.sb_mem_label)
        sb_layout.addWidget(health_card)

        sb_layout.addSpacing(8)
        self.theme_btn = QPushButton("Switch to Light Look")
        self.theme_btn.setObjectName("SecondaryButton")
        self.theme_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.theme_btn.clicked.connect(self._toggle_theme)
        sb_layout.addWidget(self.theme_btn)

        outer.addWidget(sidebar)

        # Right Stacked Pages
        self.stack = QStackedWidget()
        self.stack.addWidget(self._build_clean_page())
        self.stack.addWidget(self._build_browser_page())
        self.stack.addWidget(self._build_uninstall_page())
        self.stack.addWidget(self._build_optimise_page())
        outer.addWidget(self.stack, 1)

        self._switch_page(0)

    def _switch_page(self, index: int) -> None:
        self.stack.setCurrentIndex(index)
        for i, btn in enumerate(self.nav_buttons):
            btn.setProperty("active", i == index)
            btn.style().unpolish(btn)
            btn.style().polish(btn)

    # -----------------------------------------------------------------------
    # Page 0: Smart Clean
    # -----------------------------------------------------------------------

    def _build_clean_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(16)

        # Header
        hdr = QHBoxLayout()
        hdr_left = QVBoxLayout()
        hdr_left.setSpacing(4)
        t = QLabel("Smart PC Clean")
        t.setObjectName("PageTitle")
        sub = QLabel(
            "Safely clear out junk files, old installers, leftover code, browser clutter, and your Recycle Bin."
        )
        sub.setObjectName("PageSubtitle")
        sub.setWordWrap(True)
        hdr_left.addWidget(t)
        hdr_left.addWidget(sub)
        hdr.addLayout(hdr_left, 1)

        self.rescan_btn = QPushButton("Scan My PC")
        self.rescan_btn.setObjectName("SecondaryButton")
        self.rescan_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.rescan_btn.clicked.connect(self.start_scan)
        hdr.addWidget(self.rescan_btn)

        self.clean_btn = QPushButton("Clean Selected")
        self.clean_btn.setObjectName("PrimaryButton")
        self.clean_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.clean_btn.clicked.connect(self.start_clean)
        hdr.addWidget(self.clean_btn)
        layout.addLayout(hdr)

        # Hero Summary Card
        summary_card = QFrame()
        summary_card.setObjectName("Card")
        sc_lay = QHBoxLayout(summary_card)
        sc_lay.setContentsMargins(20, 16, 20, 16)
        sc_lay.setSpacing(20)

        left_sum = QVBoxLayout()
        left_sum.setSpacing(4)
        self.reclaim_headline = QLabel("Scanning your PC...")
        self.reclaim_headline.setObjectName("MetricValue")
        self.reclaim_sub = QLabel("Checking temporary files, browsers, Recycle Bin, and leftover system packages.")
        self.reclaim_sub.setObjectName("Muted")
        self.reclaim_sub.setWordWrap(True)
        left_sum.addWidget(self.reclaim_headline)
        left_sum.addWidget(self.reclaim_sub)
        sc_lay.addLayout(left_sum, 1)

        right_sum = QVBoxLayout()
        right_sum.setSpacing(6)
        right_sum.setAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)
        self.cookie_status_pill = QLabel("Cookies: Keeping useful sign-ins")
        self.cookie_status_pill.setObjectName("Subtle")
        self.cookie_cfg_btn = QPushButton("Change Cookie Choice")
        self.cookie_cfg_btn.setObjectName("SecondaryButton")
        self.cookie_cfg_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        self.cookie_cfg_btn.clicked.connect(lambda: self._switch_page(1))
        right_sum.addWidget(self.cookie_status_pill)
        right_sum.addWidget(self.cookie_cfg_btn)
        sc_lay.addLayout(right_sum)
        layout.addWidget(summary_card)

        # Progress bar & status line (visible during scan/clean)
        self.clean_progress_bar = QProgressBar()
        self.clean_progress_bar.setRange(0, 100)
        self.clean_progress_bar.setTextVisible(False)
        self.clean_progress_bar.hide()
        self.clean_status_label = QLabel("")
        self.clean_status_label.setObjectName("Subtle")
        self.clean_status_label.hide()
        layout.addWidget(self.clean_progress_bar)
        layout.addWidget(self.clean_status_label)

        # Scrollable Categories List
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        self.cat_container = QWidget()
        self.cat_layout = QVBoxLayout(self.cat_container)
        self.cat_layout.setContentsMargins(0, 0, 6, 0)
        self.cat_layout.setSpacing(10)
        self.cat_layout.addStretch(1)
        scroll.setWidget(self.cat_container)
        layout.addWidget(scroll, 1)

        return page

    def _populate_categories(self) -> None:
        # Clear existing cards
        while self.cat_layout.count():
            item = self.cat_layout.takeAt(0)
            w = item.widget()
            if w:
                w.deleteLater()
        self.category_checks.clear()

        for cat in self.categories:
            card = QFrame()
            card.setObjectName("Card")
            row = QHBoxLayout(card)
            row.setContentsMargins(16, 13, 16, 13)
            row.setSpacing(14)

            cb = QCheckBox(cat.title)
            cb.setChecked(cat.default_checked)
            cb.stateChanged.connect(self._update_selected_total)
            self.category_checks[cat.key] = cb

            text_col = QVBoxLayout()
            text_col.setSpacing(3)
            text_col.addWidget(cb)

            sub_lbl = QLabel(cat.subtitle)
            sub_lbl.setObjectName("Muted")
            sub_lbl.setWordWrap(True)
            sub_lbl.setContentsMargins(26, 0, 0, 0)
            text_col.addWidget(sub_lbl)

            if cat.details:
                preview = " · ".join(cat.details[:3])
                if len(cat.details) > 3:
                    preview += f" (+{len(cat.details) - 3} more)"
                det_lbl = QLabel(preview)
                det_lbl.setObjectName("Subtle")
                det_lbl.setWordWrap(True)
                det_lbl.setContentsMargins(26, 0, 0, 0)
                text_col.addWidget(det_lbl)

            row.addLayout(text_col, 1)

            right_col = QVBoxLayout()
            right_col.setAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)
            size_lbl = QLabel(format_bytes(cat.estimated_bytes) if cat.estimated_bytes > 0 else "Clean")
            size_lbl.setObjectName("SectionTitle")
            size_lbl.setAlignment(Qt.AlignmentFlag.AlignRight)
            right_col.addWidget(size_lbl)

            meta_bits = []
            if cat.item_count > 0:
                meta_bits.append(f"{cat.item_count:,} item{'s' if cat.item_count != 1 else ''}")
            if cat.requires_admin:
                meta_bits.append("Admin password")
            meta_lbl = QLabel(" · ".join(meta_bits) if meta_bits else "Nothing to remove")
            meta_lbl.setObjectName("Subtle")
            meta_lbl.setAlignment(Qt.AlignmentFlag.AlignRight)
            right_col.addWidget(meta_lbl)

            row.addLayout(right_col)
            self.cat_layout.addWidget(card)

        self.cat_layout.addStretch(1)
        self._update_selected_total()

    def _update_selected_total(self) -> None:
        selected_bytes = 0
        selected_count = 0
        for cat in self.categories:
            cb = self.category_checks.get(cat.key)
            if cb and cb.isChecked():
                selected_bytes += cat.estimated_bytes
                selected_count += 1

        if selected_bytes > 0:
            self.reclaim_headline.setText(f"{format_bytes(selected_bytes)} ready to free up")
        else:
            self.reclaim_headline.setText("Your PC looks clean!")
        self.reclaim_sub.setText(
            f"{selected_count} of {len(self.categories)} cleanup categories selected. Your personal documents, photos, and passwords are never touched."
        )
        self.clean_btn.setEnabled(selected_count > 0)

        mode = self.settings.get("cookie_mode", "keep_useful")
        mode_text = {
            "keep_useful": f"Cookies: Keeping {len(self.settings.get('keep_cookie_domains', []))} trusted sites",
            "keep_all": "Cookies: Keeping all website logins",
            "clear_all": "Cookies: Clearing all cookies",
        }.get(mode, "")
        self.cookie_status_pill.setText(mode_text)

    # -----------------------------------------------------------------------
    # Page 1: Browser & Smart Cookie Keeper
    # -----------------------------------------------------------------------

    def _build_browser_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(16)

        t = QLabel("Browser Privacy & Smart Cookies")
        t.setObjectName("PageTitle")
        sub = QLabel(
            "Clean browser cache and history while choosing whether to keep your helpful sign-in cookies."
        )
        sub.setObjectName("PageSubtitle")
        sub.setWordWrap(True)
        layout.addWidget(t)
        layout.addWidget(sub)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        inner = QWidget()
        ilay = QVBoxLayout(inner)
        ilay.setContentsMargins(0, 0, 6, 0)
        ilay.setSpacing(14)

        # Detected Browsers Card
        b_card = QFrame()
        b_card.setObjectName("Card")
        bc_lay = QVBoxLayout(b_card)
        bc_lay.setContentsMargins(18, 16, 18, 16)
        bc_lay.setSpacing(8)
        b_title = QLabel("Detected Web Browsers")
        b_title.setObjectName("SectionTitle")
        bc_lay.addWidget(b_title)
        self.browsers_summary_label = QLabel("Scanning installed browsers...")
        self.browsers_summary_label.setObjectName("Muted")
        self.browsers_summary_label.setWordWrap(True)
        bc_lay.addWidget(self.browsers_summary_label)

        self.cb_browser_cache = QCheckBox("Clear temporary web files & image cache (speeds up browsing)")
        self.cb_browser_cache.setChecked(bool(self.settings.get("browser_clean_cache", True)))
        self.cb_browser_cache.stateChanged.connect(self._on_browser_setting_changed)

        self.cb_browser_history = QCheckBox("Clear browsing history & download list (keeps all your bookmarks)")
        self.cb_browser_history.setChecked(bool(self.settings.get("browser_clean_history", True)))
        self.cb_browser_history.stateChanged.connect(self._on_browser_setting_changed)

        bc_lay.addSpacing(4)
        bc_lay.addWidget(self.cb_browser_cache)
        bc_lay.addWidget(self.cb_browser_history)
        ilay.addWidget(b_card)

        # Smart Cookie Choice Card
        c_card = QFrame()
        c_card.setObjectName("Card")
        cc_lay = QVBoxLayout(c_card)
        cc_lay.setContentsMargins(18, 16, 18, 16)
        cc_lay.setSpacing(10)

        c_title = QLabel("What should Vulture do with Website Cookies?")
        c_title.setObjectName("SectionTitle")
        cc_lay.addWidget(c_title)

        self.cookie_group = QButtonGroup(self)
        self.rb_keep_useful = QRadioButton("Keep useful sign-in cookies, clear tracking cookies (Recommended)")
        self.rb_keep_all = QRadioButton("Keep all cookies (stay signed into every website)")
        self.rb_clear_all = QRadioButton("Clear all cookies (signs you out of every website)")

        self.cookie_group.addButton(self.rb_keep_useful)
        self.cookie_group.addButton(self.rb_keep_all)
        self.cookie_group.addButton(self.rb_clear_all)

        mode = self.settings.get("cookie_mode", "keep_useful")
        if mode == "keep_all":
            self.rb_keep_all.setChecked(True)
        elif mode == "clear_all":
            self.rb_clear_all.setChecked(True)
        else:
            self.rb_keep_useful.setChecked(True)

        for rb in (self.rb_keep_useful, self.rb_keep_all, self.rb_clear_all):
            rb.toggled.connect(self._on_browser_setting_changed)
            cc_lay.addWidget(rb)

        ilay.addWidget(c_card)

        # Trusted Sites List Card
        s_card = QFrame()
        s_card.setObjectName("Card")
        sc_lay = QVBoxLayout(s_card)
        sc_lay.setContentsMargins(18, 16, 18, 16)
        sc_lay.setSpacing(10)

        s_title = QLabel("Trusted Websites to Keep Signed In")
        s_title.setObjectName("SectionTitle")
        s_sub = QLabel(
            "When 'Keep useful sign-in cookies' is chosen, cookies for any website listed below are protected."
        )
        s_sub.setObjectName("Muted")
        s_sub.setWordWrap(True)
        sc_lay.addWidget(s_title)
        sc_lay.addWidget(s_sub)

        add_row = QHBoxLayout()
        self.domain_input = QLineEdit()
        self.domain_input.setPlaceholderText("Add a website, e.g. netflix.com or mybank.co.uk")
        self.domain_input.returnPressed.connect(self._add_cookie_domain)
        add_btn = QPushButton("Add Website")
        add_btn.setObjectName("PrimaryButton")
        add_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        add_btn.clicked.connect(self._add_cookie_domain)
        add_row.addWidget(self.domain_input, 1)
        add_row.addWidget(add_btn)
        sc_lay.addLayout(add_row)

        self.domains_list = QListWidget()
        self.domains_list.setMinimumHeight(180)
        sc_lay.addWidget(self.domains_list)
        self._refresh_domains_list()

        btn_row = QHBoxLayout()
        rm_btn = QPushButton("Remove Selected")
        rm_btn.setObjectName("DangerButton")
        rm_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        rm_btn.clicked.connect(self._remove_selected_domain)

        reset_btn = QPushButton("Restore Default List")
        reset_btn.setObjectName("SecondaryButton")
        reset_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        reset_btn.clicked.connect(self._reset_default_domains)

        btn_row.addWidget(rm_btn)
        btn_row.addWidget(reset_btn)
        btn_row.addStretch(1)
        sc_lay.addLayout(btn_row)

        ilay.addWidget(s_card)
        ilay.addStretch(1)

        scroll.setWidget(inner)
        layout.addWidget(scroll, 1)
        return page

    def _refresh_domains_list(self) -> None:
        self.domains_list.clear()
        for d in sorted(self.settings.get("keep_cookie_domains", [])):
            self.domains_list.addItem(d)

    def _on_browser_setting_changed(self) -> None:
        if self.rb_keep_all.isChecked():
            self.settings["cookie_mode"] = "keep_all"
        elif self.rb_clear_all.isChecked():
            self.settings["cookie_mode"] = "clear_all"
        else:
            self.settings["cookie_mode"] = "keep_useful"
        self.settings["browser_clean_cache"] = self.cb_browser_cache.isChecked()
        self.settings["browser_clean_history"] = self.cb_browser_history.isChecked()
        save_settings(self.settings)
        self._update_selected_total()

    def _add_cookie_domain(self) -> None:
        norm = normalize_domain(self.domain_input.text())
        if not norm:
            QMessageBox.information(
                self,
                "Check Website Name",
                "Please enter a website name like youtube.com or bbc.co.uk.",
            )
            return
        domains = list(self.settings.get("keep_cookie_domains", []))
        if norm not in domains:
            domains.append(norm)
            self.settings["keep_cookie_domains"] = domains
            save_settings(self.settings)
            self._refresh_domains_list()
            self.start_scan()
        self.domain_input.clear()

    def _remove_selected_domain(self) -> None:
        item = self.domains_list.currentItem()
        if not item:
            return
        target = item.text()
        domains = [d for d in self.settings.get("keep_cookie_domains", []) if d != target]
        self.settings["keep_cookie_domains"] = domains
        save_settings(self.settings)
        self._refresh_domains_list()
        self.start_scan()

    def _reset_default_domains(self) -> None:
        self.settings["keep_cookie_domains"] = list(DEFAULT_KEEP_COOKIE_DOMAINS)
        save_settings(self.settings)
        self._refresh_domains_list()
        self.start_scan()

    def _update_browser_summary(self) -> None:
        if not self.browsers:
            self.browsers_summary_label.setText(
                "No supported browser profiles were detected yet (Brave, Firefox, Chrome, Chromium, Vivaldi, Edge, LibreWolf)."
            )
            return
        lines = []
        for bp in self.browsers:
            status = " · Currently open (close before cleaning history/cookies)" if bp.is_running else ""
            lines.append(
                f"• {bp.browser_name} ({bp.profile_name}): {format_bytes(bp.cache_bytes)} cache, "
                f"{bp.total_cookies} cookies ({bp.kept_cookies} kept, {bp.removable_cookies} removable){status}"
            )
        self.browsers_summary_label.setText("\n".join(lines))

    # -----------------------------------------------------------------------
    # Page 2: Quick Uninstall Apps
    # -----------------------------------------------------------------------

    def _build_uninstall_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(14)

        hdr = QHBoxLayout()
        hdr_l = QVBoxLayout()
        hdr_l.setSpacing(4)
        t = QLabel("Quick Uninstall Apps")
        t.setObjectName("PageTitle")
        sub = QLabel(
            "Remove programs you no longer use in one click. Essential Goshawk OS system parts are safely protected."
        )
        sub.setObjectName("PageSubtitle")
        sub.setWordWrap(True)
        hdr_l.addWidget(t)
        hdr_l.addWidget(sub)
        hdr.addLayout(hdr_l, 1)

        refresh_apps_btn = QPushButton("Refresh List")
        refresh_apps_btn.setObjectName("SecondaryButton")
        refresh_apps_btn.setCursor(Qt.CursorShape.PointingHandCursor)
        refresh_apps_btn.clicked.connect(self.load_apps_list)
        hdr.addWidget(refresh_apps_btn)
        layout.addLayout(hdr)

        # Search & Sort Row
        filter_row = QHBoxLayout()
        filter_row.setSpacing(10)
        self.app_search = QLineEdit()
        self.app_search.setPlaceholderText("Search installed programs (e.g. VLC, GIMP, Steam)...")
        self.app_search.textChanged.connect(self._render_apps_list)
        filter_row.addWidget(self.app_search, 1)

        self.app_sort = QComboBox()
        self.app_sort.addItems(["Largest First", "Name (A–Z)"])
        self.app_sort.currentIndexChanged.connect(self._render_apps_list)
        filter_row.addWidget(self.app_sort)
        layout.addLayout(filter_row)

        self.apps_status_lbl = QLabel("Loading installed programs...")
        self.apps_status_lbl.setObjectName("Subtle")
        layout.addWidget(self.apps_status_lbl)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        self.apps_container = QWidget()
        self.apps_layout = QVBoxLayout(self.apps_container)
        self.apps_layout.setContentsMargins(0, 0, 6, 0)
        self.apps_layout.setSpacing(8)
        self.apps_layout.addStretch(1)
        scroll.setWidget(self.apps_container)
        layout.addWidget(scroll, 1)

        return page

    def load_apps_list(self) -> None:
        if self._apps_worker and self._apps_worker.isRunning():
            return
        self.apps_status_lbl.setText("Loading installed programs...")
        self._apps_worker = AppsLoadWorker()
        self._apps_worker.finished_apps.connect(self._on_apps_loaded)
        self._apps_worker.start()

    def _on_apps_loaded(self, apps: list[InstalledApp]) -> None:
        self.installed_apps = apps
        self._render_apps_list()

    def _render_apps_list(self) -> None:
        while self.apps_layout.count():
            item = self.apps_layout.takeAt(0)
            w = item.widget()
            if w:
                w.deleteLater()

        query = self.app_search.text().strip().lower()
        filtered = [
            a
            for a in self.installed_apps
            if not query
            or query in a.display_name.lower()
            or query in a.pkg_id.lower()
            or query in a.description.lower()
        ]
        if self.app_sort.currentIndex() == 1:
            filtered.sort(key=lambda a: a.display_name.lower())
        else:
            filtered.sort(key=lambda a: (-a.size_bytes, a.display_name.lower()))

        self.apps_status_lbl.setText(
            f"Showing {len(filtered)} removable program{'s' if len(filtered) != 1 else ''}"
            + (f" matching '{query}'" if query else "")
        )

        if not filtered:
            empty = QLabel("No matching user programs found.")
            empty.setObjectName("Muted")
            self.apps_layout.addWidget(empty)
            self.apps_layout.addStretch(1)
            return

        # Render up to 150 rows smoothly so huge package lists stay instant
        for app in filtered[:150]:
            card = QFrame()
            card.setObjectName("Card")
            row = QHBoxLayout(card)
            row.setContentsMargins(16, 12, 16, 12)
            row.setSpacing(14)

            info = QVBoxLayout()
            info.setSpacing(2)
            name_lbl = QLabel(app.display_name)
            name_lbl.setObjectName("SectionTitle")
            desc_lbl = QLabel(app.description)
            desc_lbl.setObjectName("Muted")
            desc_lbl.setWordWrap(True)
            source_label = "Flatpak App" if app.source == "flatpak" else "System App"
            meta_lbl = QLabel(f"{source_label} · {app.pkg_id}" + (f" · v{app.version}" if app.version else ""))
            meta_lbl.setObjectName("Subtle")
            info.addWidget(name_lbl)
            info.addWidget(desc_lbl)
            info.addWidget(meta_lbl)
            row.addLayout(info, 1)

            size_lbl = QLabel(format_bytes(app.size_bytes) if app.size_bytes > 0 else "")
            size_lbl.setObjectName("Muted")
            row.addWidget(size_lbl)

            btn = QPushButton("Uninstall")
            btn.setObjectName("DangerButton")
            btn.setCursor(Qt.CursorShape.PointingHandCursor)
            btn.clicked.connect(lambda _checked=False, target=app: self._confirm_uninstall(target))
            row.addWidget(btn)

            self.apps_layout.addWidget(card)

        self.apps_layout.addStretch(1)

    def _confirm_uninstall(self, app: InstalledApp) -> None:
        if self._uninstall_worker and self._uninstall_worker.isRunning():
            return
        reply = QMessageBox.question(
            self,
            f"Uninstall {app.display_name}?",
            f"Remove '{app.display_name}' ({format_bytes(app.size_bytes)}) and its unused support files from your PC?\n\n"
            "Your personal documents and files will not be deleted.",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
            QMessageBox.StandardButton.No,
        )
        if reply != QMessageBox.StandardButton.Yes:
            return

        self.apps_status_lbl.setText(f"Uninstalling {app.display_name}...")
        self._uninstall_worker = UninstallWorker(app)
        self._uninstall_worker.finished_uninstall.connect(self._on_uninstall_finished)
        self._uninstall_worker.start()

    def _on_uninstall_finished(self, ok: bool, msg: str, pkg_id: str) -> None:
        if ok:
            self.installed_apps = [a for a in self.installed_apps if a.pkg_id != pkg_id]
            self._render_apps_list()
            QMessageBox.information(self, "App Removed", msg)
            self.start_scan()
        else:
            self._render_apps_list()
            QMessageBox.warning(self, "Could Not Uninstall", msg)

    # -----------------------------------------------------------------------
    # Page 3: Startup Apps & One-Click Optimise
    # -----------------------------------------------------------------------

    def _build_optimise_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(16)

        t = QLabel("Startup & PC Optimise")
        t.setObjectName("PageTitle")
        sub = QLabel(
            "Simple one-click tune-ups and startup controls to keep Goshawk OS starting fast and feeling crisp."
        )
        sub.setObjectName("PageSubtitle")
        sub.setWordWrap(True)
        layout.addWidget(t)
        layout.addWidget(sub)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        inner = QWidget()
        ilay = QVBoxLayout(inner)
        ilay.setContentsMargins(0, 0, 6, 0)
        ilay.setSpacing(14)

        # Quick Optimisations Card
        opt_card = QFrame()
        opt_card.setObjectName("Card")
        olay = QVBoxLayout(opt_card)
        olay.setContentsMargins(18, 16, 18, 16)
        olay.setSpacing(12)

        otitle = QLabel("One-Click Tune-Ups")
        otitle.setObjectName("SectionTitle")
        olay.addWidget(otitle)

        tasks = [
            (
                "ssd_trim",
                "Optimise SSD Drive Speed",
                "Helps your solid-state drive stay fast and last longer (requires admin password).",
                "Run SSD Trim",
            ),
            (
                "refresh_menu",
                "Refresh Start Menu, Icons & Fonts",
                "Fixes missing app icons or outdated entries in your Start menu.",
                "Refresh Now",
            ),
            (
                "clean_orphans",
                "Remove Leftover Unused Program Code",
                "Clears out old software libraries that no installed app needs anymore.",
                "Clean Leftovers",
            ),
            (
                "clean_paccache",
                "Clear Old Downloaded Software Installers",
                "Frees disk space from old update installers while keeping the latest copy.",
                "Clear Old Installers",
            ),
        ]
        self.opt_buttons.clear()
        for key, title, desc, btn_text in tasks:
            sub_card = QFrame()
            sub_card.setObjectName("SubCard")
            r = QHBoxLayout(sub_card)
            r.setContentsMargins(14, 12, 14, 12)
            r.setSpacing(12)

            txt = QVBoxLayout()
            txt.setSpacing(2)
            l1 = QLabel(title)
            l1.setObjectName("SectionTitle")
            l2 = QLabel(desc)
            l2.setObjectName("Muted")
            l2.setWordWrap(True)
            txt.addWidget(l1)
            txt.addWidget(l2)
            r.addLayout(txt, 1)

            b = QPushButton(btn_text)
            b.setObjectName("SecondaryButton")
            b.setCursor(Qt.CursorShape.PointingHandCursor)
            b.clicked.connect(lambda _checked=False, k=key: self._run_optimise(k))
            self.opt_buttons[key] = (b, btn_text, title)
            r.addWidget(b)
            olay.addWidget(sub_card)

        self.opt_progress_bar = QProgressBar()
        self.opt_progress_bar.setRange(0, 0)
        self.opt_progress_bar.setTextVisible(False)
        self.opt_progress_bar.hide()
        olay.addWidget(self.opt_progress_bar)

        self.opt_feedback_lbl = QLabel("")
        self.opt_feedback_lbl.setObjectName("Muted")
        self.opt_feedback_lbl.setWordWrap(True)
        olay.addWidget(self.opt_feedback_lbl)
        ilay.addWidget(opt_card)

        # Startup Apps Card
        st_card = QFrame()
        st_card.setObjectName("Card")
        st_lay = QVBoxLayout(st_card)
        st_lay.setContentsMargins(18, 16, 18, 16)
        st_lay.setSpacing(10)

        st_hdr = QHBoxLayout()
        st_title = QLabel("Programs That Start Automatically at Login")
        st_title.setObjectName("SectionTitle")
        st_hdr.addWidget(st_title, 1)
        st_refresh = QPushButton("Refresh")
        st_refresh.setObjectName("SecondaryButton")
        st_refresh.setCursor(Qt.CursorShape.PointingHandCursor)
        st_refresh.clicked.connect(self.reload_startup_items)
        st_hdr.addWidget(st_refresh)
        st_lay.addLayout(st_hdr)

        st_sub = QLabel(
            "Uncheck apps you don't need right away so Goshawk OS boots faster. You can always open them normally from the Start menu."
        )
        st_sub.setObjectName("Muted")
        st_sub.setWordWrap(True)
        st_lay.addWidget(st_sub)

        self.startup_list_layout = QVBoxLayout()
        self.startup_list_layout.setSpacing(8)
        st_lay.addLayout(self.startup_list_layout)
        ilay.addWidget(st_card)
        ilay.addStretch(1)

        scroll.setWidget(inner)
        layout.addWidget(scroll, 1)
        return page

    def _set_optimise_busy(self, active_key: Optional[str]) -> None:
        busy = active_key is not None
        for key, (btn, default_label, _title) in self.opt_buttons.items():
            btn.setEnabled(not busy)
            btn.setText("Working..." if key == active_key else default_label)
        if busy:
            self.opt_progress_bar.show()
        else:
            self.opt_progress_bar.hide()

    def _run_optimise(self, task_key: str) -> None:
        if self._opt_worker and self._opt_worker.isRunning():
            return
        task_title = self.opt_buttons.get(task_key, (None, "", "Tune-Up"))[2]
        self._set_optimise_busy(task_key)
        self.opt_feedback_lbl.setText(
            f"Running '{task_title}' — please wait (enter your password if a prompt appears)..."
        )
        QApplication.processEvents()
        self._opt_worker = OptimiseWorker(task_key)
        self._opt_worker.finished_task.connect(self._on_optimise_finished)
        self._opt_worker.start()

    def _on_optimise_finished(self, task_key: str, ok: bool, msg: str) -> None:
        self._set_optimise_busy(None)
        task_title = self.opt_buttons.get(task_key, (None, "", "Tune-Up"))[2]
        prefix = "Done" if ok else "Notice"
        self.opt_feedback_lbl.setText(f"{prefix} ({task_title}): {msg}")
        if ok:
            QMessageBox.information(self, f"{task_title} — Complete", msg)
            self.start_scan()
        else:
            QMessageBox.warning(self, f"{task_title} — Notice", msg)

    def reload_startup_items(self) -> None:
        while self.startup_list_layout.count():
            item = self.startup_list_layout.takeAt(0)
            w = item.widget()
            if w:
                w.deleteLater()

        self.startup_items = list_startup_apps()
        if not self.startup_items:
            empty = QLabel("No extra startup programs found — your login is already clean and fast.")
            empty.setObjectName("Muted")
            self.startup_list_layout.addWidget(empty)
            return

        for s_item in self.startup_items:
            row_card = QFrame()
            row_card.setObjectName("SubCard")
            rl = QHBoxLayout(row_card)
            rl.setContentsMargins(14, 10, 14, 10)
            cb = QCheckBox(s_item.name)
            cb.setChecked(s_item.enabled)
            cb.toggled.connect(lambda checked, target=s_item: self._toggle_startup_item(target, checked))
            rl.addWidget(cb)

            desc = QLabel(s_item.comment)
            desc.setObjectName("Subtle")
            desc.setSizePolicy(QSizePolicy.Policy.Expanding, QSizePolicy.Policy.Preferred)
            rl.addWidget(desc, 1)
            self.startup_list_layout.addWidget(row_card)

    def _toggle_startup_item(self, item: StartupItem, enabled: bool) -> None:
        ok, msg = set_startup_app_enabled(item, enabled)
        self.opt_feedback_lbl.setText(msg)
        if not ok:
            QMessageBox.warning(self, "Startup Setting", msg)

    # -----------------------------------------------------------------------
    # Scan & Clean Lifecycle
    # -----------------------------------------------------------------------

    def start_scan(self) -> None:
        if self._scan_worker and self._scan_worker.isRunning():
            return
        self.rescan_btn.setEnabled(False)
        self.clean_btn.setEnabled(False)
        self.reclaim_headline.setText("Scanning your PC...")
        self._scan_worker = ScanWorker(self.settings)
        self._scan_worker.finished_scan.connect(self._on_scan_finished)
        self._scan_worker.start()

    def _on_scan_finished(
        self,
        categories: list[CleanCategory],
        browsers: list[BrowserProfile],
        health: dict,
    ) -> None:
        self.categories = categories
        self.browsers = browsers
        self.rescan_btn.setEnabled(True)

        self.sb_disk_label.setText(
            f"{format_bytes(health['disk_free'])} free of {format_bytes(health['disk_total'])}"
        )
        self.sb_disk_bar.setValue(int(health["disk_pct"]))
        self.sb_mem_label.setText(
            f"Memory: {format_bytes(health['mem_used'])} / {format_bytes(health['mem_total'])} ({health['mem_pct']}%)"
        )

        self._populate_categories()
        self._update_browser_summary()

    def start_clean(self) -> None:
        if self._clean_worker and self._clean_worker.isRunning():
            return
        selected = [key for key, cb in self.category_checks.items() if cb.isChecked()]
        if not selected:
            return

        # Friendly confirmation if clearing Recycle Bin or all cookies
        notes = []
        if "trash" in selected:
            notes.append("• Permanently empty your Recycle Bin")
        if "browsers" in selected and self.settings.get("cookie_mode") == "clear_all":
            notes.append("• Clear all website cookies (you will need to sign back into websites)")
        if notes:
            res = QMessageBox.question(
                self,
                "Ready to Clean?",
                "Vulture is about to clean the selected items:\n\n"
                + "\n".join(notes)
                + "\n\nContinue?",
                QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No,
                QMessageBox.StandardButton.Yes,
            )
            if res != QMessageBox.StandardButton.Yes:
                return

        self.rescan_btn.setEnabled(False)
        self.clean_btn.setEnabled(False)
        self.clean_progress_bar.setValue(5)
        self.clean_progress_bar.show()
        self.clean_status_label.setText("Starting cleanup...")
        self.clean_status_label.show()

        self._clean_worker = CleanWorker(selected, self.settings, self.browsers)
        self._clean_worker.progress.connect(self._on_clean_progress)
        self._clean_worker.finished_clean.connect(self._on_clean_finished)
        self._clean_worker.start()

    def _on_clean_progress(self, pct: int, message: str) -> None:
        self.clean_progress_bar.setValue(pct)
        self.clean_status_label.setText(message)

    def _on_clean_finished(self, report: CleanReport) -> None:
        self.clean_progress_bar.hide()
        self.clean_status_label.hide()
        self.rescan_btn.setEnabled(True)

        lines = [f"Freed approximately {format_bytes(report.freed_bytes)}!"]
        if report.summary_lines:
            lines.append("")
            lines.extend(f"• {ln}" for ln in report.summary_lines)
        if report.warnings:
            lines.append("\nNotes:")
            lines.extend(f"• {w}" for w in report.warnings)

        QMessageBox.information(self, "Vulture Cleanup Complete", "\n".join(lines))
        self.start_scan()


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName(__app_name__)
    app.setDesktopFileName("vulture")
    win = GoshawkCleanerWindow()
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
