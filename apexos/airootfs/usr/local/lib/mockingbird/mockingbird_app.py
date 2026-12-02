#!/usr/bin/env python3
"""Mockingbird — Parallels-Inspired Virtualization & Windows Coherence Studio for Goshawk OS.

Native PyQt6 desktop application for running Windows 11/10 (in full desktop or seamless
Coherence RemoteApp mode) and Linux distributions side-by-side on Goshawk OS.
"""

from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
from pathlib import Path
from typing import Optional
from urllib.parse import unquote, urlparse

# Ensure sibling vm_engine.py is importable regardless of cwd
APP_DIR = Path(__file__).resolve().parent
if str(APP_DIR) not in sys.path:
    sys.path.insert(0, str(APP_DIR))

from PyQt6.QtCore import Qt, QThread, QTimer, pyqtSignal
from PyQt6.QtGui import QAction, QColor, QDragEnterEvent, QDropEvent, QIcon, QPalette
from PyQt6.QtWidgets import (
    QApplication,
    QCheckBox,
    QComboBox,
    QDialog,
    QDialogButtonBox,
    QFileDialog,
    QFormLayout,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QScrollArea,
    QSpinBox,
    QStackedWidget,
    QVBoxLayout,
    QWidget,
)

import vm_engine as engine


APP_NAME = "Mockingbird"
APP_VERSION = "1.0.0"

COHERENCE_QUICK_APPS = [
    ("File Explorer", "C:\\Windows\\explorer.exe", "", "Windows Explorer"),
    ("Notepad", "C:\\Windows\\System32\\notepad.exe", "", "Notepad"),
    ("PowerShell", "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe", "", "PowerShell"),
    ("Control Panel", "C:\\Windows\\System32\\control.exe", "", "Control Panel"),
    ("Task Manager", "C:\\Windows\\System32\\taskmgr.exe", "", "Task Manager"),
    ("Command Prompt", "C:\\Windows\\System32\\cmd.exe", "", "Command Prompt"),
]


def normalize_cli_path(raw: str) -> str:
    text = raw.strip()
    if not text:
        return ""
    if text.startswith("file://"):
        parsed = urlparse(text)
        return unquote(parsed.path)
    return text


def send_to_existing_instance(file_path: str = "") -> bool:
    """If Mockingbird is already running, forward the request over Unix IPC and return True."""
    sock_path = engine.IPC_SOCKET_PATH
    if not sock_path.exists():
        return False
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as client:
            client.settimeout(2.0)
            client.connect(str(sock_path))
            payload = (
                {"action": "open_file", "path": file_path}
                if file_path
                else {"action": "raise"}
            )
            client.sendall((json.dumps(payload) + "\n").encode("utf-8"))
            try:
                client.recv(128)
            except OSError:
                pass
            return True
    except OSError:
        # Stale socket left over from an unclean exit
        try:
            sock_path.unlink()
        except OSError:
            pass
        return False


class SingleInstanceServer(QThread):
    open_file_requested = pyqtSignal(str)
    raise_requested = pyqtSignal()

    def __init__(self, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self._stop = False
        self._server_sock: Optional[socket.socket] = None

    def run(self) -> None:
        sock_path = engine.IPC_SOCKET_PATH
        sock_path.parent.mkdir(parents=True, exist_ok=True)
        if sock_path.exists():
            try:
                sock_path.unlink()
            except OSError:
                pass

        try:
            srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
            srv.bind(str(sock_path))
            os.chmod(sock_path, 0o600)
            srv.listen(8)
            srv.settimeout(0.6)
            self._server_sock = srv
        except OSError:
            return

        while not self._stop:
            try:
                conn, _ = srv.accept()
            except socket.timeout:
                continue
            except OSError:
                break

            with conn:
                try:
                    conn.settimeout(2.0)
                    raw = conn.recv(65536).decode("utf-8", errors="ignore").strip()
                    if raw:
                        msg = json.loads(raw.splitlines()[0])
                        action = msg.get("action")
                        path_val = str(msg.get("path", "")).strip()
                        if action == "open_file" and path_val:
                            self.open_file_requested.emit(path_val)
                        else:
                            self.raise_requested.emit()
                    conn.sendall(b"ok\n")
                except Exception:
                    pass

        try:
            srv.close()
        except OSError:
            pass
        try:
            if sock_path.exists():
                sock_path.unlink()
        except OSError:
            pass

    def stop(self) -> None:
        self._stop = True
        if self._server_sock is not None:
            try:
                self._server_sock.close()
            except OSError:
                pass


class CoherenceLaunchWorker(QThread):
    status_changed = pyqtSignal(str)
    succeeded = pyqtSignal(str)
    failed = pyqtSignal(str)

    def __init__(
        self,
        vm: engine.VMProfile,
        file_path: Optional[Path] = None,
        program: str = "",
        args: str = "",
        title: str = "",
        parent: Optional[QWidget] = None,
    ) -> None:
        super().__init__(parent)
        self.vm = vm
        self.file_path = file_path
        self.program = program
        self.args = args
        self.title = title
        self._cancelled = False

    def cancel(self) -> None:
        self._cancelled = True

    def run(self) -> None:
        try:
            ready = engine.wait_for_windows_coherence_ready(
                self.vm,
                timeout_sec=120,
                progress_cb=lambda msg: self.status_changed.emit(msg),
                cancel_check=lambda: self._cancelled,
            )
            if self._cancelled:
                self.failed.emit("Launch cancelled.")
                return
            if not ready:
                self.failed.emit(
                    f"Timed out waiting for Windows Coherence RDP in '{self.vm.name}' (port {self.vm.rdp_port}). "
                    "Open the VM desktop to finish Windows sign-in or apply Enable-Mockingbird-Coherence.reg."
                )
                return

            if self.file_path is not None:
                self.status_changed.emit(f"Launching '{self.file_path.name}' in {self.vm.name} Coherence mode…")
                engine.launch_windows_file_in_coherence(self.vm, self.file_path)
                self.succeeded.emit(f"Launched '{self.file_path.name}' in {self.vm.name} (Coherence mode).")
            else:
                label = self.title or Path(self.program).name
                self.status_changed.emit(f"Launching {label} in {self.vm.name} Coherence mode…")
                engine.launch_windows_program_coherence(self.vm, self.program, self.args, self.title)
                self.succeeded.emit(f"Launched {label} in {self.vm.name} (Coherence mode).")
        except Exception as exc:
            self.failed.emit(str(exc))


class CreateVMWorker(QThread):
    finished_ok = pyqtSignal(object)
    failed = pyqtSignal(str)

    def __init__(self, kwargs: dict, start_after: bool = False, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.kwargs = kwargs
        self.start_after = start_after

    def run(self) -> None:
        try:
            vm = engine.create_vm(**self.kwargs)
            if self.start_after:
                engine.start_vm(vm, headless=False, attach_iso=True)
            self.finished_ok.emit(vm)
        except Exception as exc:
            self.failed.emit(str(exc))


class InstallDepsWorker(QThread):
    finished_result = pyqtSignal(bool, str)

    def __init__(self, cmd: list[str], parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.cmd = cmd

    def run(self) -> None:
        try:
            res = subprocess.run(self.cmd, capture_output=True, text=True)
            if res.returncode == 0:
                self.finished_result.emit(True, "Virtualization stack installed successfully.")
            else:
                detail = (res.stderr or res.stdout or f"Exit code {res.returncode}").strip()
                self.finished_result.emit(False, detail[-600:])
        except Exception as exc:
            self.finished_result.emit(False, str(exc))


class VMSettingsDialog(QDialog):
    def __init__(self, vm: engine.VMProfile, parent: Optional[QWidget] = None) -> None:
        super().__init__(parent)
        self.vm = vm
        self.setWindowTitle(f"VM Settings — {vm.name}")
        self.setMinimumWidth(520)

        layout = QVBoxLayout(self)
        form = QFormLayout()
        form.setSpacing(10)

        self.name_edit = QLineEdit(vm.name)
        form.addRow("VM Name:", self.name_edit)

        self.ram_spin = QSpinBox()
        self.ram_spin.setRange(1024, 131072)
        self.ram_spin.setSingleStep(1024)
        self.ram_spin.setSuffix(" MB")
        self.ram_spin.setValue(vm.ram_mb)
        form.addRow("Memory (RAM):", self.ram_spin)

        self.cpu_spin = QSpinBox()
        self.cpu_spin.setRange(1, max(2, os.cpu_count() or 16))
        self.cpu_spin.setValue(vm.cpus)
        form.addRow("CPU Cores:", self.cpu_spin)

        iso_row = QHBoxLayout()
        self.iso_edit = QLineEdit(vm.iso_path)
        self.iso_edit.setPlaceholderText("No ISO attached")
        iso_browse = QPushButton("Browse…")
        iso_browse.clicked.connect(self._browse_iso)
        iso_eject = QPushButton("Eject")
        iso_eject.clicked.connect(lambda: self.iso_edit.setText(""))
        iso_row.addWidget(self.iso_edit, 1)
        iso_row.addWidget(iso_browse)
        iso_row.addWidget(iso_eject)
        form.addRow("Installer ISO:", iso_row)

        self.uefi_cb = QCheckBox("UEFI Boot (EDK2 OVMF)")
        self.uefi_cb.setChecked(vm.uefi)
        form.addRow("Firmware:", self.uefi_cb)

        self.tpm_cb = QCheckBox("TPM 2.0 Module (Windows 11)")
        self.tpm_cb.setChecked(vm.tpm2)
        form.addRow("Security:", self.tpm_cb)

        self.shared_edit = QLineEdit(vm.shared_folder or str(Path.home()))
        shared_row = QHBoxLayout()
        shared_btn = QPushButton("Choose…")
        shared_btn.clicked.connect(self._browse_shared)
        shared_row.addWidget(self.shared_edit, 1)
        shared_row.addWidget(shared_btn)
        form.addRow("Shared Folder:", shared_row)

        self.rdp_user_edit = QLineEdit(vm.rdp_user)
        self.rdp_pass_edit = QLineEdit(vm.rdp_password)
        self.rdp_pass_edit.setEchoMode(QLineEdit.EchoMode.Password)
        self.rdp_pass_edit.setPlaceholderText("Windows account password for Coherence login")

        if vm.os_type == "windows":
            form.addRow("Windows User:", self.rdp_user_edit)
            form.addRow("Windows Password:", self.rdp_pass_edit)

        ports_label = QLabel(f"Loopback RDP: 127.0.0.1:{vm.rdp_port}   ·   SSH: 127.0.0.1:{vm.ssh_port}")
        ports_label.setStyleSheet("color: #6B7280; font-size: 12px;")
        form.addRow("Host Ports:", ports_label)

        layout.addLayout(form)

        buttons = QDialogButtonBox(
            QDialogButtonBox.StandardButton.Save | QDialogButtonBox.StandardButton.Cancel
        )
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        layout.addWidget(buttons)

    def _browse_iso(self) -> None:
        path, _ = QFileDialog.getOpenFileName(
            self, "Select OS Installer ISO", str(Path.home()), "ISO Disk Images (*.iso *.img);;All Files (*)"
        )
        if path:
            self.iso_edit.setText(path)

    def _browse_shared(self) -> None:
        folder = QFileDialog.getExistingDirectory(self, "Select Shared Linux Folder", self.shared_edit.text() or str(Path.home()))
        if folder:
            self.shared_edit.setText(folder)

    def apply_to_vm(self) -> engine.VMProfile:
        self.vm.name = self.name_edit.text().strip() or self.vm.name
        self.vm.ram_mb = self.ram_spin.value()
        self.vm.cpus = self.cpu_spin.value()
        self.vm.iso_path = self.iso_edit.text().strip()
        self.vm.uefi = self.uefi_cb.isChecked()
        self.vm.tpm2 = self.tpm_cb.isChecked()
        self.vm.shared_folder = self.shared_edit.text().strip() or str(Path.home())
        if self.vm.os_type == "windows":
            self.vm.rdp_user = self.rdp_user_edit.text().strip() or "Windows"
            self.vm.rdp_password = self.rdp_pass_edit.text()
        engine.save_vm(self.vm)
        return self.vm


class MockingbirdWindow(QMainWindow):
    def __init__(self, initial_file: str = "") -> None:
        super().__init__()
        self.settings = engine.load_settings()
        self.launch_worker: Optional[CoherenceLaunchWorker] = None
        self.create_worker: Optional[CreateVMWorker] = None
        self.deps_worker: Optional[InstallDepsWorker] = None
        self._active_launch_vm: Optional[engine.VMProfile] = None
        self._suppress_default_toggle = False
        self._is_dark = self._detect_dark_palette()

        self.setWindowTitle("Mockingbird")
        self.resize(1080, 720)
        self.setMinimumSize(860, 580)
        self.setAcceptDrops(True)
        self._load_app_icon()

        self._build_menus()
        self._build_ui()
        self._apply_theme_styles()

        # Start single-instance Unix IPC listener so future double-clicks hand off cleanly
        self.ipc_server = SingleInstanceServer(self)
        self.ipc_server.open_file_requested.connect(self._on_ipc_open_file)
        self.ipc_server.raise_requested.connect(self._bring_to_front)
        self.ipc_server.start()

        # Poll VM running states every 3 seconds
        self.poll_timer = QTimer(self)
        self.poll_timer.setInterval(3000)
        self.poll_timer.timeout.connect(self._refresh_all)
        self.poll_timer.start()

        self._refresh_all()

        # If Mockingbird was launched by double-clicking a Windows .exe / .msi / file
        if initial_file:
            QTimer.singleShot(180, lambda: self._handle_open_windows_file(initial_file))

    def _detect_dark_palette(self) -> bool:
        pal = QApplication.palette()
        bg = pal.color(QPalette.ColorRole.Window)
        return bg.lightness() < 128

    def _load_app_icon(self) -> None:
        candidates = [
            APP_DIR / "mockingbird.svg",
            Path("/usr/share/icons/Goshawk/scalable/apps/mockingbird.svg"),
            Path("/usr/share/icons/hicolor/scalable/apps/mockingbird.svg"),
            Path.home() / ".local/share/icons/hicolor/scalable/apps/mockingbird.svg",
        ]
        for p in candidates:
            if p.is_file():
                self.setWindowIcon(QIcon(str(p)))
                return
        self.setWindowIcon(QIcon.fromTheme("mockingbird"))

    # ------------------------------------------------------------------
    # Global Menu (Goshawk Coast & Desktop Menu Bar Compatibility)
    # ------------------------------------------------------------------

    def _build_menus(self) -> None:
        mb = self.menuBar()

        file_menu = mb.addMenu("&File")
        act_new = QAction("&New Virtual Machine…", self)
        act_new.setShortcut("Ctrl+N")
        act_new.triggered.connect(lambda: self._switch_page(2))
        file_menu.addAction(act_new)

        act_run_exe = QAction("&Open Windows File in Coherence…", self)
        act_run_exe.setShortcut("Ctrl+O")
        act_run_exe.triggered.connect(self._pick_and_run_windows_file)
        file_menu.addAction(act_run_exe)

        file_menu.addSeparator()
        act_quit = QAction("&Quit Mockingbird", self)
        act_quit.setShortcut("Ctrl+Q")
        act_quit.triggered.connect(self.close)
        file_menu.addAction(act_quit)

        machine_menu = mb.addMenu("&Machine")
        act_refresh = QAction("&Refresh Virtual Machines", self)
        act_refresh.setShortcut("F5")
        act_refresh.triggered.connect(self._refresh_all)
        machine_menu.addAction(act_refresh)

        win_menu = mb.addMenu("&Windows")
        act_coherence = QAction("&Coherence && Default File Handler", self)
        act_coherence.triggered.connect(lambda: self._switch_page(1))
        win_menu.addAction(act_coherence)

        act_reg = QAction("&Generate Coherence Setup (.reg)…", self)
        act_reg.triggered.connect(self._generate_coherence_reg)
        win_menu.addAction(act_reg)

        help_menu = mb.addMenu("&Help")
        act_host = QAction("&Host Virtualization Check", self)
        act_host.triggered.connect(lambda: self._switch_page(3))
        help_menu.addAction(act_host)

        act_about = QAction("&About Mockingbird", self)
        act_about.triggered.connect(self._show_about)
        help_menu.addAction(act_about)

    # ------------------------------------------------------------------
    # Main Layout & Sidebar
    # ------------------------------------------------------------------

    def _build_ui(self) -> None:
        root = QWidget()
        self.setCentralWidget(root)
        outer = QHBoxLayout(root)
        outer.setContentsMargins(0, 0, 0, 0)
        outer.setSpacing(0)

        # Left Sidebar
        sidebar = QFrame()
        sidebar.setObjectName("sidebar")
        sidebar.setFixedWidth(232)
        sb_layout = QVBoxLayout(sidebar)
        sb_layout.setContentsMargins(14, 18, 14, 14)
        sb_layout.setSpacing(10)

        brand_title = QLabel("Mockingbird")
        brand_title.setObjectName("brandTitle")
        brand_sub = QLabel("Windows Coherence & VMs")
        brand_sub.setObjectName("brandSub")
        sb_layout.addWidget(brand_title)
        sb_layout.addWidget(brand_sub)
        sb_layout.addSpacing(8)

        self.nav_list = QListWidget()
        self.nav_list.setObjectName("navList")
        self.nav_list.setSpacing(4)
        for label in [
            "Control Center",
            "Windows Coherence",
            "+ New Virtual Machine",
            "Host & Settings",
        ]:
            item = QListWidgetItem(label)
            self.nav_list.addItem(item)
        self.nav_list.setCurrentRow(0)
        self.nav_list.currentRowChanged.connect(self._switch_page)
        sb_layout.addWidget(self.nav_list, 1)

        # Sidebar bottom status badge
        self.sidebar_status = QLabel("")
        self.sidebar_status.setObjectName("sidebarStatus")
        self.sidebar_status.setWordWrap(True)
        sb_layout.addWidget(self.sidebar_status)

        outer.addWidget(sidebar)

        # Right content area (Active Launch Banner + Stacked Pages)
        right_container = QWidget()
        right_layout = QVBoxLayout(right_container)
        right_layout.setContentsMargins(24, 18, 24, 18)
        right_layout.setSpacing(14)

        # Active Coherence Launch Banner (hidden unless launching a Windows file/app)
        self.launch_banner = QFrame()
        self.launch_banner.setObjectName("launchBanner")
        self.launch_banner.setVisible(False)
        lb_layout = QVBoxLayout(self.launch_banner)
        lb_layout.setContentsMargins(16, 12, 16, 12)
        lb_layout.setSpacing(8)

        lb_top = QHBoxLayout()
        self.launch_title = QLabel("Opening Windows Application…")
        self.launch_title.setObjectName("launchTitle")
        self.launch_open_desktop_btn = QPushButton("Open VM Desktop")
        self.launch_open_desktop_btn.clicked.connect(self._open_active_launch_vm_desktop)
        self.launch_cancel_btn = QPushButton("Cancel")
        self.launch_cancel_btn.clicked.connect(self._cancel_launch)
        lb_top.addWidget(self.launch_title, 1)
        lb_top.addWidget(self.launch_open_desktop_btn)
        lb_top.addWidget(self.launch_cancel_btn)
        lb_layout.addLayout(lb_top)

        self.launch_detail = QLabel("")
        self.launch_detail.setObjectName("mutedText")
        self.launch_detail.setWordWrap(True)
        lb_layout.addWidget(self.launch_detail)

        self.launch_progress = QProgressBar()
        self.launch_progress.setRange(0, 0)
        self.launch_progress.setFixedHeight(6)
        self.launch_progress.setTextVisible(False)
        lb_layout.addWidget(self.launch_progress)

        right_layout.addWidget(self.launch_banner)

        # Stacked Pages
        self.stack = QStackedWidget()
        self.stack.addWidget(self._build_control_center_page())
        self.stack.addWidget(self._build_coherence_page())
        self.stack.addWidget(self._build_new_vm_page())
        self.stack.addWidget(self._build_host_settings_page())
        right_layout.addWidget(self.stack, 1)

        outer.addWidget(right_container, 1)

    # ------------------------------------------------------------------
    # Page 0: Control Center
    # ------------------------------------------------------------------

    def _build_control_center_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(14)

        header = QHBoxLayout()
        title_box = QVBoxLayout()
        title_box.setSpacing(2)
        h_title = QLabel("Control Center")
        h_title.setObjectName("pageTitle")
        self.cc_summary = QLabel("Manage Windows and Linux virtual machines.")
        self.cc_summary.setObjectName("mutedText")
        title_box.addWidget(h_title)
        title_box.addWidget(self.cc_summary)
        header.addLayout(title_box, 1)

        btn_run_win = QPushButton("Run .exe / .msi…")
        btn_run_win.clicked.connect(self._pick_and_run_windows_file)
        btn_new = QPushButton("+ New Virtual Machine")
        btn_new.setObjectName("primaryBtn")
        btn_new.clicked.connect(lambda: self._switch_page(2))
        header.addWidget(btn_run_win)
        header.addWidget(btn_new)
        layout.addLayout(header)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)
        self.vm_list_host = QWidget()
        self.vm_list_layout = QVBoxLayout(self.vm_list_host)
        self.vm_list_layout.setContentsMargins(0, 0, 4, 0)
        self.vm_list_layout.setSpacing(12)
        self.vm_list_layout.addStretch(1)
        scroll.setWidget(self.vm_list_host)
        layout.addWidget(scroll, 1)

        return page

    # ------------------------------------------------------------------
    # Page 1: Windows Coherence & Default Windows File Handler
    # ------------------------------------------------------------------

    def _build_coherence_page(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)

        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 6, 0)
        layout.setSpacing(16)

        h_title = QLabel("Windows Coherence & File Associations")
        h_title.setObjectName("pageTitle")
        h_sub = QLabel(
            "Run Windows .exe, .msi, and apps as seamless native windows on Goshawk OS. "
            "Double-clicking any Windows file opens Mockingbird automatically if closed, boots Windows, and launches the app."
        )
        h_sub.setObjectName("mutedText")
        h_sub.setWordWrap(True)
        layout.addWidget(h_title)
        layout.addWidget(h_sub)

        # Card 1: Default Windows File Handler
        default_card = QFrame()
        default_card.setObjectName("card")
        dc_layout = QVBoxLayout(default_card)
        dc_layout.setContentsMargins(18, 16, 18, 16)
        dc_layout.setSpacing(10)

        dc_title = QLabel("Default App for Windows Files")
        dc_title.setObjectName("cardTitle")
        dc_layout.addWidget(dc_title)

        self.default_handler_cb = QCheckBox(
            "Use Mockingbird as the default app to open Windows files (.exe, .msi, .bat, .cmd, .lnk)"
        )
        self.default_handler_cb.toggled.connect(self._on_default_handler_toggled)
        dc_layout.addWidget(self.default_handler_cb)

        self.default_handler_note = QLabel("")
        self.default_handler_note.setObjectName("mutedText")
        self.default_handler_note.setWordWrap(True)
        dc_layout.addWidget(self.default_handler_note)

        vm_select_row = QHBoxLayout()
        vm_select_row.addWidget(QLabel("Default Windows VM:"))
        self.default_win_combo = QComboBox()
        self.default_win_combo.setMinimumWidth(240)
        self.default_win_combo.currentIndexChanged.connect(self._on_default_win_vm_changed)
        vm_select_row.addWidget(self.default_win_combo)
        vm_select_row.addStretch(1)
        dc_layout.addLayout(vm_select_row)

        self.auto_boot_cb = QCheckBox(
            "Automatically open Mockingbird and boot Windows in Coherence mode when double-clicking a Windows file"
        )
        self.auto_boot_cb.setChecked(self.settings.auto_boot_vm_on_file_open)
        self.auto_boot_cb.toggled.connect(self._on_auto_boot_toggled)
        dc_layout.addWidget(self.auto_boot_cb)

        layout.addWidget(default_card)

        # Card 2: Drop / Launch a Windows File
        drop_card = QFrame()
        drop_card.setObjectName("card")
        dr_layout = QHBoxLayout(drop_card)
        dr_layout.setContentsMargins(18, 16, 18, 16)
        dr_layout.setSpacing(14)

        dr_text = QVBoxLayout()
        dr_title = QLabel("Launch a Windows Program (.exe / .msi / .bat)")
        dr_title.setObjectName("cardTitle")
        dr_sub = QLabel(
            "Drag and drop any Windows executable anywhere onto this window, or choose a file to run it seamlessly via Coherence."
        )
        dr_sub.setObjectName("mutedText")
        dr_sub.setWordWrap(True)
        dr_text.addWidget(dr_title)
        dr_text.addWidget(dr_sub)
        dr_layout.addLayout(dr_text, 1)

        choose_btn = QPushButton("Choose Windows File…")
        choose_btn.setObjectName("primaryBtn")
        choose_btn.clicked.connect(self._pick_and_run_windows_file)
        dr_layout.addWidget(choose_btn)
        layout.addWidget(drop_card)

        # Card 3: Quick Coherence Apps
        quick_card = QFrame()
        quick_card.setObjectName("card")
        q_layout = QVBoxLayout(quick_card)
        q_layout.setContentsMargins(18, 16, 18, 16)
        q_layout.setSpacing(10)

        q_title = QLabel("Quick Launch Built-in Windows Apps")
        q_title.setObjectName("cardTitle")
        q_layout.addWidget(q_title)

        grid = QGridLayout()
        grid.setSpacing(10)
        self.quick_app_buttons: list[QPushButton] = []
        for idx, (label, prog, args, title) in enumerate(COHERENCE_QUICK_APPS):
            btn = QPushButton(label)
            btn.setMinimumHeight(38)
            btn.clicked.connect(
                lambda _checked=False, p=prog, a=args, t=title: self._launch_coherence_program(p, a, t)
            )
            grid.addWidget(btn, idx // 3, idx % 3)
            self.quick_app_buttons.append(btn)
        q_layout.addLayout(grid)
        layout.addWidget(quick_card)

        # Card 4: One-Time Windows Guest Coherence Setup
        setup_card = QFrame()
        setup_card.setObjectName("card")
        s_layout = QVBoxLayout(setup_card)
        s_layout.setContentsMargins(18, 16, 18, 16)
        s_layout.setSpacing(8)

        s_title = QLabel("One-Time Windows Guest Coherence Setup")
        s_title.setObjectName("cardTitle")
        s_info = QLabel(
            "1. Install Windows in Mockingbird and set a Windows account password (enter it in VM Settings).\n"
            "2. Click below to generate Enable-Mockingbird-Coherence.reg in your Linux Home folder.\n"
            "3. Inside Windows, open \\\\tsclient\\LinuxHome\\Enable-Mockingbird-Coherence.reg (or enable Remote Desktop) once to unlock seamless RemoteApp windows."
        )
        s_info.setObjectName("mutedText")
        s_info.setWordWrap(True)
        s_layout.addWidget(s_title)
        s_layout.addWidget(s_info)

        s_btn_row = QHBoxLayout()
        gen_reg_btn = QPushButton("Generate Enable-Mockingbird-Coherence.reg")
        gen_reg_btn.clicked.connect(self._generate_coherence_reg)
        s_btn_row.addWidget(gen_reg_btn)
        s_btn_row.addStretch(1)
        s_layout.addLayout(s_btn_row)
        layout.addWidget(setup_card)

        layout.addStretch(1)
        scroll.setWidget(page)
        return scroll

    # ------------------------------------------------------------------
    # Page 2: + New Virtual Machine Wizard
    # ------------------------------------------------------------------

    def _build_new_vm_page(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)

        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 6, 0)
        layout.setSpacing(14)

        h_title = QLabel("Create a New Virtual Machine")
        h_title.setObjectName("pageTitle")
        h_sub = QLabel(
            "Install Windows 11/10 with Coherence Mode or any Linux distribution using KVM hardware acceleration."
        )
        h_sub.setObjectName("mutedText")
        layout.addWidget(h_title)
        layout.addWidget(h_sub)

        card = QFrame()
        card.setObjectName("card")
        form = QFormLayout(card)
        form.setContentsMargins(20, 18, 20, 18)
        form.setSpacing(12)

        self.new_preset_combo = QComboBox()
        for key, info in engine.OS_PRESETS.items():
            self.new_preset_combo.addItem(info["label"], key)
        self.new_preset_combo.currentIndexChanged.connect(self._on_preset_changed)
        form.addRow("Operating System:", self.new_preset_combo)

        self.new_name_edit = QLineEdit("Windows 11")
        form.addRow("VM Name:", self.new_name_edit)

        iso_row = QHBoxLayout()
        self.new_iso_edit = QLineEdit()
        self.new_iso_edit.setPlaceholderText("Select Windows or Linux installer .iso (optional — can attach later)")
        iso_btn = QPushButton("Browse ISO…")
        iso_btn.clicked.connect(self._browse_new_iso)
        iso_row.addWidget(self.new_iso_edit, 1)
        iso_row.addWidget(iso_btn)
        form.addRow("Installer ISO:", iso_row)

        hw_row = QHBoxLayout()
        self.new_ram_spin = QSpinBox()
        self.new_ram_spin.setRange(1024, 131072)
        self.new_ram_spin.setSingleStep(1024)
        self.new_ram_spin.setSuffix(" MB RAM")
        self.new_ram_spin.setValue(8192)

        self.new_cpu_spin = QSpinBox()
        self.new_cpu_spin.setRange(1, max(2, os.cpu_count() or 16))
        self.new_cpu_spin.setSuffix(" vCPUs")
        self.new_cpu_spin.setValue(4)

        self.new_disk_spin = QSpinBox()
        self.new_disk_spin.setRange(16, 2000)
        self.new_disk_spin.setSingleStep(8)
        self.new_disk_spin.setSuffix(" GB Disk")
        self.new_disk_spin.setValue(64)

        hw_row.addWidget(self.new_ram_spin)
        hw_row.addWidget(self.new_cpu_spin)
        hw_row.addWidget(self.new_disk_spin)
        form.addRow("Resources:", hw_row)

        flags_row = QHBoxLayout()
        self.new_uefi_cb = QCheckBox("UEFI Boot (OVMF)")
        self.new_uefi_cb.setChecked(True)
        self.new_tpm_cb = QCheckBox("TPM 2.0 (Windows 11)")
        self.new_tpm_cb.setChecked(True)
        self.new_coherence_cb = QCheckBox("Enable Windows Coherence")
        self.new_coherence_cb.setChecked(True)
        flags_row.addWidget(self.new_uefi_cb)
        flags_row.addWidget(self.new_tpm_cb)
        flags_row.addWidget(self.new_coherence_cb)
        flags_row.addStretch(1)
        form.addRow("Features:", flags_row)

        self.new_rdp_user_edit = QLineEdit("Windows")
        self.new_rdp_pass_edit = QLineEdit()
        self.new_rdp_pass_edit.setEchoMode(QLineEdit.EchoMode.Password)
        self.new_rdp_pass_edit.setPlaceholderText("Optional — you can also set this after installing Windows")
        self.new_rdp_user_label = QLabel("Windows User:")
        self.new_rdp_pass_label = QLabel("Windows Password:")
        form.addRow(self.new_rdp_user_label, self.new_rdp_user_edit)
        form.addRow(self.new_rdp_pass_label, self.new_rdp_pass_edit)

        self.new_set_default_cb = QCheckBox(
            "Set Mockingbird as the default app for Windows files (.exe, .msi, .bat, .cmd, .lnk) once created"
        )
        self.new_set_default_cb.setChecked(True)
        form.addRow("", self.new_set_default_cb)

        layout.addWidget(card)

        btn_row = QHBoxLayout()
        self.create_status_label = QLabel("")
        self.create_status_label.setObjectName("mutedText")
        btn_row.addWidget(self.create_status_label, 1)

        self.btn_create_only = QPushButton("Create VM")
        self.btn_create_only.clicked.connect(lambda: self._create_new_vm(start_after=False))
        self.btn_create_start = QPushButton("Create && Start VM")
        self.btn_create_start.setObjectName("primaryBtn")
        self.btn_create_start.clicked.connect(lambda: self._create_new_vm(start_after=True))
        btn_row.addWidget(self.btn_create_only)
        btn_row.addWidget(self.btn_create_start)
        layout.addLayout(btn_row)

        layout.addStretch(1)
        scroll.setWidget(page)
        self._on_preset_changed(0)
        return scroll

    # ------------------------------------------------------------------
    # Page 3: Host & Settings
    # ------------------------------------------------------------------

    def _build_host_settings_page(self) -> QWidget:
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setFrameShape(QFrame.Shape.NoFrame)

        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(0, 0, 6, 0)
        layout.setSpacing(14)

        h_title = QLabel("Host Virtualization & Settings")
        h_title.setObjectName("pageTitle")
        h_sub = QLabel(
            "Mockingbird uses native Linux KVM/QEMU, EDK2 OVMF UEFI, swtpm TPM 2.0, SPICE, and FreeRDP for near-native speed."
        )
        h_sub.setObjectName("mutedText")
        h_sub.setWordWrap(True)
        layout.addWidget(h_title)
        layout.addWidget(h_sub)

        caps_card = QFrame()
        caps_card.setObjectName("card")
        cc_layout = QVBoxLayout(caps_card)
        cc_layout.setContentsMargins(18, 16, 18, 16)
        cc_layout.setSpacing(10)

        cc_header = QHBoxLayout()
        cc_title = QLabel("Host Capability Checklist")
        cc_title.setObjectName("cardTitle")
        cc_header.addWidget(cc_title, 1)

        btn_recheck = QPushButton("Re-check")
        btn_recheck.clicked.connect(self._refresh_host_caps)
        self.btn_install_deps = QPushButton("Install Missing Virtualization Stack")
        self.btn_install_deps.setObjectName("primaryBtn")
        self.btn_install_deps.clicked.connect(self._install_missing_deps)
        cc_header.addWidget(btn_recheck)
        cc_header.addWidget(self.btn_install_deps)
        cc_layout.addLayout(cc_header)

        self.caps_grid = QGridLayout()
        self.caps_grid.setSpacing(8)
        cc_layout.addLayout(self.caps_grid)

        self.deps_status = QLabel("")
        self.deps_status.setObjectName("mutedText")
        self.deps_status.setWordWrap(True)
        cc_layout.addWidget(self.deps_status)

        layout.addWidget(caps_card)

        paths_card = QFrame()
        paths_card.setObjectName("card")
        p_layout = QFormLayout(paths_card)
        p_layout.setContentsMargins(18, 16, 18, 16)
        p_layout.setSpacing(8)
        p_layout.addRow("VM Storage Directory:", QLabel(str(engine.VMS_DIR)))
        p_layout.addRow("Settings File:", QLabel(str(engine.SETTINGS_FILE)))
        p_layout.addRow("Single-Instance Socket:", QLabel(str(engine.IPC_SOCKET_PATH)))
        layout.addWidget(paths_card)

        layout.addStretch(1)
        scroll.setWidget(page)
        return scroll

    # ------------------------------------------------------------------
    # Theme Styling (Adaptive Light / Dark Goshawk Aesthetic)
    # ------------------------------------------------------------------

    def _apply_theme_styles(self) -> None:
        if self._is_dark:
            bg_sidebar = "#151821"
            border = "#282E3D"
            card_bg = "#1B202C"
            banner_bg = "#172542"
            banner_border = "#2563EB"
            text_main = "#F3F4F6"
            text_muted = "#9CA3AF"
            nav_sel = "#2563EB"
            btn_bg = "#252B3B"
            btn_hover = "#31394E"
        else:
            bg_sidebar = "#F3F5F9"
            border = "#D8DFE9"
            card_bg = "#FFFFFF"
            banner_bg = "#EFF6FF"
            banner_border = "#2563EB"
            text_main = "#111827"
            text_muted = "#4B5563"
            nav_sel = "#2563EB"
            btn_bg = "#EDF1F7"
            btn_hover = "#E1E8F2"

        self.setStyleSheet(
            f"""
            QFrame#sidebar {{
                background-color: {bg_sidebar};
                border-right: 1px solid {border};
            }}
            QLabel#brandTitle {{
                font-size: 20px;
                font-weight: 700;
                color: {text_main};
            }}
            QLabel#brandSub {{
                font-size: 12px;
                color: {text_muted};
            }}
            QLabel#sidebarStatus {{
                font-size: 11px;
                color: {text_muted};
                padding: 8px;
                border-radius: 8px;
                background-color: {card_bg};
                border: 1px solid {border};
            }}
            QListWidget#navList {{
                background: transparent;
                border: none;
                outline: none;
                font-size: 13px;
                font-weight: 600;
            }}
            QListWidget#navList::item {{
                padding: 10px 12px;
                border-radius: 8px;
                color: {text_main};
            }}
            QListWidget#navList::item:selected {{
                background-color: {nav_sel};
                color: #FFFFFF;
            }}
            QLabel#pageTitle {{
                font-size: 22px;
                font-weight: 700;
                color: {text_main};
            }}
            QLabel#cardTitle {{
                font-size: 15px;
                font-weight: 700;
                color: {text_main};
            }}
            QLabel#mutedText {{
                font-size: 12px;
                color: {text_muted};
            }}
            QFrame#card {{
                background-color: {card_bg};
                border: 1px solid {border};
                border-radius: 12px;
            }}
            QFrame#launchBanner {{
                background-color: {banner_bg};
                border: 1px solid {banner_border};
                border-radius: 12px;
            }}
            QLabel#launchTitle {{
                font-size: 14px;
                font-weight: 700;
                color: {text_main};
            }}
            QPushButton {{
                background-color: {btn_bg};
                color: {text_main};
                border: 1px solid {border};
                border-radius: 8px;
                padding: 6px 14px;
                font-weight: 600;
            }}
            QPushButton:hover {{
                background-color: {btn_hover};
            }}
            QPushButton:disabled {{
                opacity: 0.5;
            }}
            QPushButton#primaryBtn {{
                background-color: #2563EB;
                color: #FFFFFF;
                border: 1px solid #1D4ED8;
            }}
            QPushButton#primaryBtn:hover {{
                background-color: #1D4ED8;
            }}
            QPushButton#dangerBtn {{
                background-color: #DC2626;
                color: #FFFFFF;
                border: 1px solid #B91C1C;
            }}
            QPushButton#dangerBtn:hover {{
                background-color: #B91C1C;
            }}
            """
        )

    # ------------------------------------------------------------------
    # Navigation, Drag-and-Drop & Single-Instance Signals
    # ------------------------------------------------------------------

    def _switch_page(self, idx: int) -> None:
        if 0 <= idx < self.stack.count():
            self.stack.setCurrentIndex(idx)
            if self.nav_list.currentRow() != idx:
                self.nav_list.setCurrentRow(idx)
            if idx == 3:
                self._refresh_host_caps()

    def _bring_to_front(self) -> None:
        self.showNormal()
        self.raise_()
        self.activateWindow()

    def _on_ipc_open_file(self, raw_path: str) -> None:
        self._bring_to_front()
        self._handle_open_windows_file(raw_path)

    def dragEnterEvent(self, event: QDragEnterEvent) -> None:
        if event.mimeData().hasUrls():
            event.acceptProposedAction()

    def dropEvent(self, event: QDropEvent) -> None:
        urls = event.mimeData().urls()
        if not urls:
            return
        local_path = urls[0].toLocalFile()
        if local_path:
            self._handle_open_windows_file(local_path)

    # ------------------------------------------------------------------
    # Refresh Control Center, Coherence Settings & Host Caps
    # ------------------------------------------------------------------

    def _refresh_all(self) -> None:
        self.settings = engine.load_settings()
        vms = engine.list_vms()
        win_vms = [v for v in vms if v.os_type == "windows"]
        running_count = sum(1 for v in vms if engine.is_vm_running(v))

        # Sidebar status
        is_default = engine.is_mockingbird_default_for_windows_files()
        if win_vms:
            default_line = (
                "Default .exe handler: Mockingbird"
                if is_default
                else "Default .exe handler: Goshawk Helper"
            )
        else:
            default_line = "No Windows VM installed yet"
        self.sidebar_status.setText(
            f"{len(vms)} VM{'s' if len(vms) != 1 else ''} · {running_count} running\n{default_line}"
        )

        # Rebuild Control Center VM cards
        self.cc_summary.setText(
            f"{len(vms)} virtual machine{'s' if len(vms) != 1 else ''} configured · {running_count} running"
        )
        while self.vm_list_layout.count() > 0:
            item = self.vm_list_layout.takeAt(0)
            widget = item.widget()
            if widget is not None:
                widget.deleteLater()

        if not vms:
            self.vm_list_layout.addWidget(self._build_empty_vm_card())
        else:
            for vm in vms:
                self.vm_list_layout.addWidget(self._build_vm_card(vm))
        self.vm_list_layout.addStretch(1)

        # Update Coherence page controls
        self._refresh_coherence_controls(win_vms, is_default)
        self._refresh_host_caps()

    def _build_empty_vm_card(self) -> QFrame:
        card = QFrame()
        card.setObjectName("card")
        lay = QVBoxLayout(card)
        lay.setContentsMargins(28, 32, 28, 32)
        lay.setSpacing(12)
        lay.setAlignment(Qt.AlignmentFlag.AlignCenter)

        t = QLabel("No Virtual Machines Yet")
        t.setObjectName("cardTitle")
        t.setAlignment(Qt.AlignmentFlag.AlignCenter)

        d = QLabel(
            "Create a Windows 11/10 VM to run Windows apps in Coherence Mode (and open .exe files directly), "
            "or spin up Ubuntu, Fedora, or Arch Linux alongside Goshawk OS."
        )
        d.setObjectName("mutedText")
        d.setWordWrap(True)
        d.setAlignment(Qt.AlignmentFlag.AlignCenter)

        btns = QHBoxLayout()
        btns.setAlignment(Qt.AlignmentFlag.AlignCenter)
        b_win = QPushButton("Install Windows 11 (Coherence)")
        b_win.setObjectName("primaryBtn")
        b_win.clicked.connect(lambda: self._open_new_vm_preset("windows11"))
        b_lin = QPushButton("Install Linux Distro")
        b_lin.clicked.connect(lambda: self._open_new_vm_preset("ubuntu"))
        btns.addWidget(b_win)
        btns.addWidget(b_lin)

        lay.addWidget(t)
        lay.addWidget(d)
        lay.addSpacing(4)
        lay.addLayout(btns)
        return card

    def _open_new_vm_preset(self, preset_key: str) -> None:
        idx = self.new_preset_combo.findData(preset_key)
        if idx >= 0:
            self.new_preset_combo.setCurrentIndex(idx)
        self._switch_page(2)

    def _build_vm_card(self, vm: engine.VMProfile) -> QFrame:
        running = engine.is_vm_running(vm)
        rdp_ready = running and vm.os_type == "windows" and engine.is_rdp_port_open(vm, timeout=0.25)

        card = QFrame()
        card.setObjectName("card")
        lay = QVBoxLayout(card)
        lay.setContentsMargins(18, 14, 18, 14)
        lay.setSpacing(10)

        top = QHBoxLayout()
        badge = QLabel("WINDOWS" if vm.os_type == "windows" else "LINUX")
        badge_color = "#2563EB" if vm.os_type == "windows" else "#059669"
        badge.setStyleSheet(
            f"background-color: {badge_color}; color: #FFFFFF; font-size: 10px; font-weight: 700; "
            "padding: 3px 8px; border-radius: 5px;"
        )
        top.addWidget(badge)

        name_lbl = QLabel(vm.name)
        name_lbl.setObjectName("cardTitle")
        top.addWidget(name_lbl)

        status_text = "● Running" if running else "○ Stopped"
        if rdp_ready:
            status_text = "● Running · Coherence Ready"
        status_color = "#10B981" if running else "#6B7280"
        st_lbl = QLabel(status_text)
        st_lbl.setStyleSheet(f"color: {status_color}; font-size: 12px; font-weight: 600;")
        top.addSpacing(8)
        top.addWidget(st_lbl)
        top.addStretch(1)

        if vm.os_type == "windows" and self.settings.default_windows_vm_id == vm.id:
            def_lbl = QLabel("Default Windows VM")
            def_lbl.setStyleSheet("color: #2563EB; font-size: 11px; font-weight: 600;")
            top.addWidget(def_lbl)

        lay.addLayout(top)

        ram_gb = vm.ram_mb / 1024.0
        ram_str = f"{ram_gb:.0f} GB" if ram_gb.is_integer() else f"{ram_gb:.1f} GB"
        spec_parts = [f"{ram_str} RAM", f"{vm.cpus} vCPU", f"{vm.disk_gb} GB Disk"]
        if vm.uefi:
            spec_parts.append("UEFI")
        if vm.tpm2:
            spec_parts.append("TPM 2.0")
        if vm.iso_path:
            spec_parts.append(f"ISO: {Path(vm.iso_path).name}")
        specs_lbl = QLabel(" · ".join(spec_parts))
        specs_lbl.setObjectName("mutedText")
        lay.addWidget(specs_lbl)

        actions = QHBoxLayout()
        if not running:
            b_start = QPushButton("Start Desktop")
            b_start.setObjectName("primaryBtn")
            b_start.clicked.connect(lambda _c=False, v=vm: self._start_vm_desktop(v))
            actions.addWidget(b_start)

            if vm.os_type == "windows":
                b_coh = QPushButton("Start Coherence")
                b_coh.clicked.connect(
                    lambda _c=False, v=vm: self._start_coherence_worker(
                        v, program="C:\\Windows\\explorer.exe", title="Windows Explorer"
                    )
                )
                actions.addWidget(b_coh)
        else:
            b_open = QPushButton("Open Desktop")
            b_open.setObjectName("primaryBtn")
            b_open.clicked.connect(lambda _c=False, v=vm: self._open_vm_desktop(v))
            actions.addWidget(b_open)

            if vm.os_type == "windows":
                b_exp = QPushButton("Coherence Explorer")
                b_exp.clicked.connect(
                    lambda _c=False, v=vm: self._start_coherence_worker(
                        v, program="C:\\Windows\\explorer.exe", title="Windows Explorer"
                    )
                )
                actions.addWidget(b_exp)

            b_acpi = QPushButton("Shut Down")
            b_acpi.clicked.connect(lambda _c=False, v=vm: self._shutdown_vm(v))
            actions.addWidget(b_acpi)

            b_kill = QPushButton("Force Stop")
            b_kill.setObjectName("dangerBtn")
            b_kill.clicked.connect(lambda _c=False, v=vm: self._force_stop_vm(v))
            actions.addWidget(b_kill)

        actions.addStretch(1)

        b_cfg = QPushButton("Settings")
        b_cfg.clicked.connect(lambda _c=False, v=vm: self._edit_vm_settings(v))
        actions.addWidget(b_cfg)

        b_del = QPushButton("Delete")
        b_del.clicked.connect(lambda _c=False, v=vm: self._delete_vm(v))
        actions.addWidget(b_del)

        lay.addLayout(actions)
        return card

    def _refresh_coherence_controls(self, win_vms: list[engine.VMProfile], is_default: bool) -> None:
        self._suppress_default_toggle = True
        try:
            has_win = len(win_vms) > 0
            self.default_handler_cb.setEnabled(has_win)
            self.default_handler_cb.setChecked(has_win and is_default)
            self.default_win_combo.setEnabled(has_win)
            self.auto_boot_cb.setEnabled(has_win)
            for b in self.quick_app_buttons:
                b.setEnabled(has_win)

            if has_win:
                if is_default:
                    self.default_handler_note.setText(
                        "Active: Double-clicking .exe, .msi, .bat, .cmd, or .lnk files opens Mockingbird automatically "
                        "(even if closed), boots your default Windows VM, and launches the app in Coherence mode."
                    )
                else:
                    self.default_handler_note.setText(
                        "Inactive: Windows files currently open with Goshawk OS Windows App Helper. "
                        "Check the box above to make Mockingbird the default Windows file handler."
                    )
            else:
                self.default_handler_note.setText(
                    "Install a Windows 11 or Windows 10 VM first to enable Mockingbird as the default app for Windows files."
                )

            current_id = self.settings.default_windows_vm_id
            self.default_win_combo.blockSignals(True)
            self.default_win_combo.clear()
            selected_idx = 0
            for idx, vm in enumerate(win_vms):
                self.default_win_combo.addItem(vm.name, vm.id)
                if vm.id == current_id:
                    selected_idx = idx
            if win_vms:
                self.default_win_combo.setCurrentIndex(selected_idx)
            self.default_win_combo.blockSignals(False)
        finally:
            self._suppress_default_toggle = False

    def _refresh_host_caps(self) -> None:
        caps = engine.check_host_capabilities()
        while self.caps_grid.count() > 0:
            item = self.caps_grid.takeAt(0)
            w = item.widget()
            if w is not None:
                w.deleteLater()

        missing_any = False
        for row, (_key, info) in enumerate(caps.items()):
            ok = bool(info["ok"])
            if not ok and _key != "kvm":
                missing_any = True
            icon_lbl = QLabel("✓ Ready" if ok else "✕ Missing")
            icon_lbl.setStyleSheet(
                f"color: {'#10B981' if ok else '#F59E0B'}; font-weight: 700; min-width: 78px;"
            )
            name_lbl = QLabel(info["label"])
            name_lbl.setStyleSheet("font-weight: 600;")
            det_lbl = QLabel(info["detail"])
            det_lbl.setObjectName("mutedText")
            det_lbl.setWordWrap(True)

            self.caps_grid.addWidget(icon_lbl, row, 0)
            self.caps_grid.addWidget(name_lbl, row, 1)
            self.caps_grid.addWidget(det_lbl, row, 2)
        self.caps_grid.setColumnStretch(2, 1)
        self.btn_install_deps.setEnabled(missing_any and bool(engine.get_install_deps_command()))

    # ------------------------------------------------------------------
    # VM Actions
    # ------------------------------------------------------------------

    def _start_vm_desktop(self, vm: engine.VMProfile) -> None:
        try:
            engine.start_vm(vm, headless=False, attach_iso=True)
            self._refresh_all()
        except Exception as exc:
            QMessageBox.critical(self, "Could Not Start VM", str(exc))

    def _open_vm_desktop(self, vm: engine.VMProfile) -> None:
        try:
            engine.open_desktop_window(vm)
        except Exception as exc:
            QMessageBox.critical(self, "Could Not Open VM Desktop", str(exc))

    def _shutdown_vm(self, vm: engine.VMProfile) -> None:
        if not engine.send_acpi_shutdown(vm):
            QMessageBox.information(
                self,
                "ACPI Shutdown",
                f"Could not reach QMP socket for '{vm.name}'. Use Force Stop if the guest is unresponsive.",
            )
        QTimer.singleShot(1500, self._refresh_all)

    def _force_stop_vm(self, vm: engine.VMProfile) -> None:
        reply = QMessageBox.question(
            self,
            "Force Stop Virtual Machine",
            f"Force power off '{vm.name}'? Unsaved work inside the VM may be lost.",
        )
        if reply == QMessageBox.StandardButton.Yes:
            engine.force_stop_vm(vm)
            QTimer.singleShot(500, self._refresh_all)

    def _edit_vm_settings(self, vm: engine.VMProfile) -> None:
        dlg = VMSettingsDialog(vm, self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            dlg.apply_to_vm()
            self._refresh_all()

    def _delete_vm(self, vm: engine.VMProfile) -> None:
        reply = QMessageBox.warning(
            self,
            "Delete Virtual Machine",
            f"Permanently delete '{vm.name}' and its virtual disk ({vm.disk_path})?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.Cancel,
        )
        if reply == QMessageBox.StandardButton.Yes:
            engine.delete_vm(vm)
            self._refresh_all()

    # ------------------------------------------------------------------
    # Default Handler & Coherence Launch Flow
    # ------------------------------------------------------------------

    def _on_default_handler_toggled(self, checked: bool) -> None:
        if self._suppress_default_toggle:
            return
        ok, msg = engine.set_default_windows_file_handler(checked)
        if not ok:
            QMessageBox.warning(self, "Default Windows File Handler", msg)
        self._refresh_all()

    def _on_default_win_vm_changed(self, _index: int) -> None:
        vm_id = self.default_win_combo.currentData()
        if vm_id:
            self.settings.default_windows_vm_id = str(vm_id)
            engine.save_settings(self.settings)
            self._refresh_all()

    def _on_auto_boot_toggled(self, checked: bool) -> None:
        self.settings.auto_boot_vm_on_file_open = bool(checked)
        engine.save_settings(self.settings)

    def _pick_and_run_windows_file(self) -> None:
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Select Windows File to Open in Coherence Mode",
            str(Path.home()),
            "Windows Files (*.exe *.msi *.bat *.cmd *.lnk);;All Files (*)",
        )
        if path:
            self._handle_open_windows_file(path)

    def _handle_open_windows_file(self, raw_path: str) -> None:
        norm = normalize_cli_path(raw_path)
        if not norm:
            return
        file_path = Path(norm)
        if not file_path.exists():
            QMessageBox.warning(self, "File Not Found", f"Could not find Windows file:\n{file_path}")
            return

        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            box = QMessageBox(self)
            box.setWindowTitle("No Windows VM Installed in Mockingbird")
            box.setIcon(QMessageBox.Icon.Information)
            box.setText(f"Cannot open '{file_path.name}' in Coherence mode because no Windows VM is installed yet.")
            box.setInformativeText(
                "Create a Windows 11/10 VM in Mockingbird, or open this file with Goshawk OS Windows App Helper."
            )
            btn_create = box.addButton("Install Windows VM in Mockingbird", QMessageBox.ButtonRole.AcceptRole)
            helper_bin = shutil.which("apexos-exe-helper") or (
                "/usr/local/bin/apexos-exe-helper" if Path("/usr/local/bin/apexos-exe-helper").is_file() else ""
            )
            btn_helper = (
                box.addButton("Open with Goshawk Windows App Helper", QMessageBox.ButtonRole.ActionRole)
                if helper_bin
                else None
            )
            box.addButton("Cancel", QMessageBox.ButtonRole.RejectRole)
            box.exec()

            clicked = box.clickedButton()
            if clicked == btn_create:
                self._open_new_vm_preset("windows11")
            elif btn_helper is not None and clicked == btn_helper:
                subprocess.Popen(
                    [helper_bin, str(file_path)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    start_new_session=True,
                )
            return

        if not engine.find_freerdp_bin():
            QMessageBox.warning(
                self,
                "FreeRDP Required for Coherence",
                "FreeRDP (xfreerdp3 / xfreerdp) is not installed yet. "
                "Open 'Host & Settings' and click 'Install Missing Virtualization Stack' first.",
            )
            self._switch_page(3)
            return

        if not engine.is_vm_running(vm) and not self.settings.auto_boot_vm_on_file_open:
            reply = QMessageBox.question(
                self,
                "Start Windows VM?",
                f"'{vm.name}' is currently stopped.\nStart '{vm.name}' in Coherence mode to open '{file_path.name}'?",
            )
            if reply != QMessageBox.StandardButton.Yes:
                return

        self._start_coherence_worker(vm, file_path=file_path)

    def _launch_coherence_program(self, program: str, args: str, title: str) -> None:
        vm = engine.get_default_windows_vm(self.settings)
        if vm is None:
            QMessageBox.information(self, "No Windows VM", "Install a Windows VM first.")
            self._open_new_vm_preset("windows11")
            return
        if not engine.find_freerdp_bin():
            QMessageBox.warning(
                self,
                "FreeRDP Required",
                "Install FreeRDP in Host & Settings to use Windows Coherence Mode.",
            )
            self._switch_page(3)
            return
        self._start_coherence_worker(vm, program=program, args=args, title=title)

    def _start_coherence_worker(
        self,
        vm: engine.VMProfile,
        file_path: Optional[Path] = None,
        program: str = "",
        args: str = "",
        title: str = "",
    ) -> None:
        if self.launch_worker is not None and self.launch_worker.isRunning():
            self.launch_worker.cancel()
            self.launch_worker.wait(1000)

        self._active_launch_vm = vm
        target_name = file_path.name if file_path is not None else (title or Path(program).name)
        self.launch_title.setText(f"Opening {target_name} in {vm.name} (Coherence Mode)")
        self.launch_detail.setText("Preparing Windows Coherence session…")
        self.launch_progress.setRange(0, 0)
        self.launch_cancel_btn.setVisible(True)
        self.launch_banner.setVisible(True)

        worker = CoherenceLaunchWorker(vm, file_path=file_path, program=program, args=args, title=title, parent=self)
        worker.status_changed.connect(self.launch_detail.setText)
        worker.succeeded.connect(self._on_coherence_launch_ok)
        worker.failed.connect(self._on_coherence_launch_fail)
        self.launch_worker = worker
        worker.start()

    def _on_coherence_launch_ok(self, msg: str) -> None:
        self.launch_detail.setText(msg)
        self.launch_progress.setRange(0, 100)
        self.launch_progress.setValue(100)
        self.launch_cancel_btn.setVisible(False)
        self._refresh_all()
        QTimer.singleShot(5000, lambda: self.launch_banner.setVisible(False))

    def _on_coherence_launch_fail(self, err: str) -> None:
        self.launch_detail.setText(err)
        self.launch_progress.setRange(0, 100)
        self.launch_progress.setValue(0)
        self.launch_cancel_btn.setVisible(False)
        self._refresh_all()
        if err != "Launch cancelled.":
            QMessageBox.warning(self, "Windows Coherence", err)

    def _cancel_launch(self) -> None:
        if self.launch_worker is not None and self.launch_worker.isRunning():
            self.launch_worker.cancel()
        self.launch_banner.setVisible(False)

    def _open_active_launch_vm_desktop(self) -> None:
        if self._active_launch_vm is not None:
            self._open_vm_desktop(self._active_launch_vm)

    def _generate_coherence_reg(self) -> None:
        try:
            out = engine.write_coherence_setup_reg()
            QMessageBox.information(
                self,
                "Coherence Setup File Generated",
                f"Created:\n{out}\n\n"
                "Inside your Windows VM, double-click \\\\tsclient\\LinuxHome\\Enable-Mockingbird-Coherence.reg "
                "and accept the prompt to enable seamless RemoteApp Coherence windows.",
            )
        except Exception as exc:
            QMessageBox.critical(self, "Error", str(exc))

    # ------------------------------------------------------------------
    # New VM Wizard Handlers
    # ------------------------------------------------------------------

    def _on_preset_changed(self, _index: int) -> None:
        key = self.new_preset_combo.currentData()
        info = engine.OS_PRESETS.get(str(key), engine.OS_PRESETS["linux_other"])
        is_win = info["os_type"] == "windows"

        default_names = {
            "windows11": "Windows 11",
            "windows10": "Windows 10",
            "ubuntu": "Ubuntu Linux",
            "fedora": "Fedora Workstation",
            "arch": "Arch / Goshawk OS",
            "linux_other": "Linux VM",
        }
        self.new_name_edit.setText(default_names.get(str(key), info["label"]))
        self.new_ram_spin.setValue(int(info["ram_mb"]))
        self.new_cpu_spin.setValue(int(info["cpus"]))
        self.new_disk_spin.setValue(int(info["disk_gb"]))
        self.new_uefi_cb.setChecked(bool(info["uefi"]))
        self.new_tpm_cb.setChecked(bool(info["tpm2"]))
        self.new_coherence_cb.setChecked(bool(info["coherence"]))
        self.new_coherence_cb.setVisible(is_win)
        self.new_rdp_user_label.setVisible(is_win)
        self.new_rdp_user_edit.setVisible(is_win)
        self.new_rdp_pass_label.setVisible(is_win)
        self.new_rdp_pass_edit.setVisible(is_win)
        self.new_set_default_cb.setVisible(is_win)

    def _browse_new_iso(self) -> None:
        path, _ = QFileDialog.getOpenFileName(
            self,
            "Select OS Installer ISO",
            str(Path.home()),
            "ISO Disk Images (*.iso *.img);;All Files (*)",
        )
        if path:
            self.new_iso_edit.setText(path)

    def _create_new_vm(self, start_after: bool) -> None:
        preset_key = str(self.new_preset_combo.currentData() or "linux_other")
        is_win = engine.OS_PRESETS.get(preset_key, {}).get("os_type") == "windows"
        want_default_handler = is_win and self.new_set_default_cb.isChecked()

        kwargs = {
            "name": self.new_name_edit.text().strip() or "Virtual Machine",
            "preset": preset_key,
            "iso_path": self.new_iso_edit.text().strip(),
            "disk_gb": self.new_disk_spin.value(),
            "ram_mb": self.new_ram_spin.value(),
            "cpus": self.new_cpu_spin.value(),
            "uefi": self.new_uefi_cb.isChecked(),
            "tpm2": self.new_tpm_cb.isChecked(),
            "coherence_enabled": self.new_coherence_cb.isChecked(),
            "rdp_user": self.new_rdp_user_edit.text().strip() or "Windows",
            "rdp_password": self.new_rdp_pass_edit.text(),
        }

        self.btn_create_only.setEnabled(False)
        self.btn_create_start.setEnabled(False)
        self.create_status_label.setText("Creating virtual disk & firmware…")

        worker = CreateVMWorker(kwargs, start_after=start_after, parent=self)
        worker.finished_ok.connect(lambda vm: self._on_vm_created(vm, want_default_handler))
        worker.failed.connect(self._on_vm_create_failed)
        self.create_worker = worker
        worker.start()

    def _on_vm_created(self, vm: engine.VMProfile, want_default_handler: bool) -> None:
        self.btn_create_only.setEnabled(True)
        self.btn_create_start.setEnabled(True)
        self.create_status_label.setText(f"Created '{vm.name}'.")

        if want_default_handler:
            engine.set_default_windows_file_handler(True)

        self._refresh_all()
        self._switch_page(0)

    def _on_vm_create_failed(self, err: str) -> None:
        self.btn_create_only.setEnabled(True)
        self.btn_create_start.setEnabled(True)
        self.create_status_label.setText("")
        QMessageBox.critical(self, "Could Not Create VM", err)

    # ------------------------------------------------------------------
    # Host Dependency Installer & About
    # ------------------------------------------------------------------

    def _install_missing_deps(self) -> None:
        cmd = engine.get_install_deps_command()
        if not cmd:
            QMessageBox.information(
                self,
                "Install Virtualization Packages",
                "Install qemu-desktop, edk2-ovmf, swtpm, freerdp, and virt-viewer using your system package manager.",
            )
            return
        self.btn_install_deps.setEnabled(False)
        self.deps_status.setText("Installing virtualization stack (enter your administrator password if prompted)…")
        worker = InstallDepsWorker(cmd, parent=self)
        worker.finished_result.connect(self._on_deps_installed)
        self.deps_worker = worker
        worker.start()

    def _on_deps_installed(self, ok: bool, msg: str) -> None:
        self.deps_status.setText(msg)
        self._refresh_host_caps()
        if not ok:
            QMessageBox.warning(self, "Package Installation", msg)

    def _show_about(self) -> None:
        QMessageBox.about(
            self,
            f"About {APP_NAME}",
            f"<b>{APP_NAME} {APP_VERSION}</b><br><br>"
            "Parallels-inspired KVM/QEMU Virtualization & Windows Coherence Studio for Goshawk OS.<br>"
            "Run Windows 11/10 seamlessly side-by-side with Linux distros, and open Windows .exe/.msi files "
            "directly from your Goshawk desktop.",
        )

    def closeEvent(self, event) -> None:
        self.poll_timer.stop()
        if self.launch_worker is not None and self.launch_worker.isRunning():
            self.launch_worker.cancel()
            self.launch_worker.wait(500)
        self.ipc_server.stop()
        self.ipc_server.wait(800)
        super().closeEvent(event)


def main() -> int:
    initial_file = ""
    for arg in sys.argv[1:]:
        if not arg.startswith("-"):
            initial_file = normalize_cli_path(arg)
            break

    # If Mockingbird is already open, hand the file/raise event to the running instance immediately
    if send_to_existing_instance(initial_file):
        return 0

    app = QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    app.setApplicationDisplayName(APP_NAME)
    app.setDesktopFileName("mockingbird")

    win = MockingbirdWindow(initial_file=initial_file)
    win.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
