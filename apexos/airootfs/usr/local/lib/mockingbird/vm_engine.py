"""Mockingbird — Parallels-Inspired KVM/QEMU + Windows Coherence Engine for Goshawk OS.

Pure Python 3 standard library backend (zero pip dependencies).
Handles:
  - Host virtualization capability detection (KVM, QEMU, OVMF UEFI, swtpm TPM 2.0, FreeRDP, SPICE)
  - Creating & managing Windows 11/10 and Linux VMs (qcow2 disks, OVMF NVRAM, TPM 2.0)
  - Launching VMs with KVM acceleration, SPICE desktop display, shared folders, QMP ACPI shutdown,
    and automatic loopback RDP/SSH port forwarding
  - Windows Coherence (FreeRDP RemoteApp) to run individual Windows .exe/.msi/.bat/files seamlessly
    as native-feeling windows on the Goshawk OS desktop with Linux Home/Root drive mapping
  - XDG default MIME association for Windows files (only active when a Windows VM is installed)
"""

from __future__ import annotations

import json
import os
import re
import shutil
import socket
import subprocess
import threading
import time
import uuid
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Callable, Optional


DATA_DIR = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "mockingbird"
VMS_DIR = DATA_DIR / "vms"
CONFIG_DIR = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "mockingbird"
SETTINGS_FILE = CONFIG_DIR / "settings.json"
IPC_SOCKET_PATH = Path(os.environ.get("XDG_RUNTIME_DIR") or "/tmp") / f"mockingbird-{os.getuid()}.sock"

WINDOWS_MIME_TYPES = [
    "application/x-ms-dos-executable",
    "application/x-dosexec",
    "application/x-ms-ne-executable",
    "application/x-msdownload",
    "application/vnd.microsoft.portable-executable",
    "application/x-msi",
    "application/x-bat",
    "application/x-ms-shortcut",
]

WINDOWS_FILE_EXTENSIONS = {
    ".exe",
    ".msi",
    ".bat",
    ".cmd",
    ".lnk",
    ".ps1",
    ".msc",
    ".scr",
}

OS_PRESETS: dict[str, dict] = {
    "windows11": {
        "label": "Windows 11 (Coherence Ready)",
        "os_type": "windows",
        "ram_mb": 8192,
        "cpus": 4,
        "disk_gb": 64,
        "uefi": True,
        "tpm2": True,
        "coherence": True,
    },
    "windows10": {
        "label": "Windows 10 (Coherence Ready)",
        "os_type": "windows",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 60,
        "uefi": True,
        "tpm2": False,
        "coherence": True,
    },
    "ubuntu": {
        "label": "Ubuntu Linux",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
    "fedora": {
        "label": "Fedora Workstation",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
    "arch": {
        "label": "Arch / Goshawk OS",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 4,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
    "linux_other": {
        "label": "Other Linux Distro",
        "os_type": "linux",
        "ram_mb": 4096,
        "cpus": 2,
        "disk_gb": 32,
        "uefi": True,
        "tpm2": False,
        "coherence": False,
    },
}


@dataclass
class MockingbirdSettings:
    default_windows_vm_id: str = ""
    default_for_windows_files: bool = False
    auto_boot_vm_on_file_open: bool = True
    prefer_coherence_mode: bool = True
    hide_to_tray_note_shown: bool = False
    minimize_to_tray: bool = True
    show_windows_start_on_dock: bool = True
    pin_windows_start_permanently: bool = False


@dataclass
class VMProfile:
    id: str
    name: str
    preset: str = "windows11"
    os_type: str = "windows"  # "windows" | "linux"
    iso_path: str = ""
    disk_gb: int = 64
    ram_mb: int = 8192
    cpus: int = 4
    uefi: bool = True
    tpm2: bool = True
    coherence_enabled: bool = True
    rdp_port: int = 13389
    ssh_port: int = 12222
    spice_port: int = 15900
    rdp_user: str = "Windows"
    rdp_password: str = ""
    shared_folder: str = field(default_factory=lambda: str(Path.home()))
    created_at: str = ""

    @property
    def vm_dir(self) -> Path:
        return VMS_DIR / self.id

    @property
    def disk_path(self) -> Path:
        return self.vm_dir / "disk.qcow2"

    @property
    def ovmf_vars_path(self) -> Path:
        return self.vm_dir / "OVMF_VARS.fd"

    @property
    def pid_file(self) -> Path:
        return self.vm_dir / "qemu.pid"

    @property
    def qmp_socket(self) -> Path:
        return self.vm_dir / "qmp.sock"

    @property
    def spice_socket(self) -> Path:
        return self.vm_dir / "spice.sock"

    @property
    def tpm_dir(self) -> Path:
        return self.vm_dir / "tpm"

    @property
    def tpm_socket(self) -> Path:
        return self.tpm_dir / "swtpm-sock"

    @property
    def tpm_pid_file(self) -> Path:
        return self.tpm_dir / "swtpm.pid"


class VMError(RuntimeError):
    pass


# ---------------------------------------------------------------------------
# Settings & VM Persistence
# ---------------------------------------------------------------------------

def load_settings() -> MockingbirdSettings:
    if SETTINGS_FILE.is_file():
        try:
            raw = json.loads(SETTINGS_FILE.read_text(encoding="utf-8"))
            return MockingbirdSettings(
                default_windows_vm_id=str(raw.get("default_windows_vm_id", "")),
                default_for_windows_files=bool(raw.get("default_for_windows_files", False)),
                auto_boot_vm_on_file_open=bool(raw.get("auto_boot_vm_on_file_open", True)),
                prefer_coherence_mode=bool(raw.get("prefer_coherence_mode", True)),
                hide_to_tray_note_shown=bool(raw.get("hide_to_tray_note_shown", False)),
                minimize_to_tray=bool(raw.get("minimize_to_tray", True)),
                show_windows_start_on_dock=bool(raw.get("show_windows_start_on_dock", True)),
                pin_windows_start_permanently=bool(raw.get("pin_windows_start_permanently", False)),
            )
        except Exception:
            pass
    return MockingbirdSettings()


def save_settings(settings: MockingbirdSettings) -> None:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    SETTINGS_FILE.write_text(json.dumps(asdict(settings), indent=2) + "\n", encoding="utf-8")


def list_vms() -> list[VMProfile]:
    VMS_DIR.mkdir(parents=True, exist_ok=True)
    vms: list[VMProfile] = []
    for entry in sorted(VMS_DIR.iterdir()):
        meta = entry / "vm.json"
        if entry.is_dir() and meta.is_file():
            try:
                data = json.loads(meta.read_text(encoding="utf-8"))
                vms.append(VMProfile(**data))
            except Exception:
                continue
    return vms


def save_vm(vm: VMProfile) -> None:
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    meta = vm.vm_dir / "vm.json"
    meta.write_text(json.dumps(asdict(vm), indent=2) + "\n", encoding="utf-8")
    os.chmod(meta, 0o600)


def find_vm(vm_id: str) -> Optional[VMProfile]:
    for vm in list_vms():
        if vm.id == vm_id:
            return vm
    return None


def get_windows_vms() -> list[VMProfile]:
    return [v for v in list_vms() if v.os_type == "windows"]


def get_default_windows_vm(settings: Optional[MockingbirdSettings] = None) -> Optional[VMProfile]:
    s = settings or load_settings()
    win_vms = get_windows_vms()
    if not win_vms:
        return None
    if s.default_windows_vm_id:
        for vm in win_vms:
            if vm.id == s.default_windows_vm_id:
                return vm
    return win_vms[0]


def _next_free_ports(existing: list[VMProfile]) -> tuple[int, int, int]:
    used_rdp = {v.rdp_port for v in existing}
    used_ssh = {v.ssh_port for v in existing}
    used_spice = {v.spice_port for v in existing}
    rdp = 13389
    while rdp in used_rdp:
        rdp += 1
    ssh = 12222
    while ssh in used_ssh:
        ssh += 1
    spice = 15900
    while spice in used_spice:
        spice += 1
    return rdp, ssh, spice


# ---------------------------------------------------------------------------
# Host Capabilities & OVMF / FreeRDP Detection
# ---------------------------------------------------------------------------

def find_ovmf_files(prefer_secboot: bool = False) -> tuple[Optional[Path], Optional[Path]]:
    secboot_pairs = [
        # Arch Linux / CachyOS / Goshawk OS (edk2-ovmf)
        (Path("/usr/share/edk2/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.ms.4m.fd")),
        (Path("/usr/share/edk2/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.4m.fd")),
        (Path("/usr/share/edk2-ovmf/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2-ovmf/x64/OVMF_VARS.ms.4m.fd")),
        (Path("/usr/share/edk2-ovmf/x64/OVMF_CODE.secboot.4m.fd"), Path("/usr/share/edk2-ovmf/x64/OVMF_VARS.4m.fd")),
        # Fedora
        (Path("/usr/share/edk2/ovmf/OVMF_CODE.secboot.fd"), Path("/usr/share/edk2/ovmf/OVMF_VARS.secboot.fd")),
        # Debian / Ubuntu
        (Path("/usr/share/OVMF/OVMF_CODE_4M.ms.fd"), Path("/usr/share/OVMF/OVMF_VARS_4M.ms.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE_4M.secboot.fd"), Path("/usr/share/OVMF/OVMF_VARS_4M.ms.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE.secboot.fd"), Path("/usr/share/OVMF/OVMF_VARS.ms.fd")),
    ]
    standard_pairs = [
        (Path("/usr/share/edk2/x64/OVMF_CODE.4m.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.4m.fd")),
        (Path("/usr/share/edk2-ovmf/x64/OVMF_CODE.4m.fd"), Path("/usr/share/edk2-ovmf/x64/OVMF_VARS.4m.fd")),
        (Path("/usr/share/edk2/x64/OVMF_CODE.fd"), Path("/usr/share/edk2/x64/OVMF_VARS.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE_4M.fd"), Path("/usr/share/OVMF/OVMF_VARS_4M.fd")),
        (Path("/usr/share/OVMF/OVMF_CODE.fd"), Path("/usr/share/OVMF/OVMF_VARS.fd")),
    ]
    pairs = (secboot_pairs + standard_pairs) if prefer_secboot else (standard_pairs + secboot_pairs)
    for code, vars_f in pairs:
        if code.is_file() and vars_f.is_file():
            return code, vars_f
    return None, None


def find_freerdp_bin() -> Optional[str]:
    for name in ("xfreerdp3", "xfreerdp", "wlfreerdp"):
        found = shutil.which(name)
        if found:
            return found
    return None


def find_spice_viewer_bin() -> Optional[str]:
    for name in ("remote-viewer", "spicy"):
        found = shutil.which(name)
        if found:
            return found
    return None


def check_host_capabilities() -> dict[str, dict]:
    kvm_ok = Path("/dev/kvm").exists() and os.access("/dev/kvm", os.R_OK | os.W_OK)
    qemu_bin = shutil.which("qemu-system-x86_64")
    qemu_img = shutil.which("qemu-img")
    ovmf_code, _ = find_ovmf_files()
    swtpm_bin = shutil.which("swtpm")
    freerdp_bin = find_freerdp_bin()
    viewer_bin = find_spice_viewer_bin()

    return {
        "kvm": {
            "ok": kvm_ok,
            "label": "Hardware Acceleration (KVM)",
            "detail": "/dev/kvm ready" if kvm_ok else "Enable Intel VT-x / AMD-V in BIOS or add user to kvm group",
        },
        "qemu": {
            "ok": bool(qemu_bin and qemu_img),
            "label": "QEMU Virtualization Engine",
            "detail": qemu_bin or "Missing qemu-desktop / qemu-system-x86_64",
        },
        "ovmf": {
            "ok": bool(ovmf_code),
            "label": "UEFI Firmware (EDK2 OVMF)",
            "detail": str(ovmf_code) if ovmf_code else "Missing edk2-ovmf package",
        },
        "swtpm": {
            "ok": bool(swtpm_bin),
            "label": "TPM 2.0 Emulator (Windows 11)",
            "detail": swtpm_bin or "Missing swtpm package (needed for Windows 11)",
        },
        "freerdp": {
            "ok": bool(freerdp_bin),
            "label": "Coherence Engine (FreeRDP)",
            "detail": freerdp_bin or "Missing freerdp (xfreerdp3 / xfreerdp) for seamless Windows windows",
        },
        "viewer": {
            "ok": bool(viewer_bin),
            "label": "High-Speed SPICE Display",
            "detail": viewer_bin or "Optional: install virt-viewer for dynamic resize & clipboard",
        },
    }


def get_install_deps_command() -> list[str]:
    if shutil.which("pacman"):
        # Self-healing Arch/CachyOS installer: syncs databases first, and if a
        # stale keyring or corrupted cached package causes an invalid PGP
        # signature error (e.g. CachyOS <admin@cachyos.org> on libvirt),
        # refreshes archlinux/cachyos keyrings, clears broken cache entries,
        # and retries automatically under the same single pkexec prompt.
        script = (
            'set -e\n'
            'PKGS="qemu-desktop edk2-ovmf swtpm freerdp virt-viewer"\n'
            'pacman -Sy --noconfirm\n'
            'if pacman -S --needed --noconfirm $PKGS; then\n'
            '  exit 0\n'
            'fi\n'
            'echo "[Mockingbird] Initial install failed — refreshing keyrings and clearing corrupted cache..."\n'
            'command -v timedatectl >/dev/null 2>&1 && timedatectl set-ntp true >/dev/null 2>&1 || true\n'
            'rm -f /var/cache/pacman/pkg/*libvirt*.pkg.tar* '
            '/var/cache/pacman/pkg/*qemu*.pkg.tar* '
            '/var/cache/pacman/pkg/*virt-viewer*.pkg.tar* '
            '/var/cache/pacman/pkg/*freerdp*.pkg.tar* '
            '/var/cache/pacman/pkg/*swtpm*.pkg.tar* '
            '/var/cache/pacman/pkg/*ovmf*.pkg.tar*\n'
            'pacman-key --init >/dev/null 2>&1 || true\n'
            'pacman-key --populate archlinux >/dev/null 2>&1 || true\n'
            'if [ -f /usr/share/pacman/keyrings/cachyos.gpg ]; then\n'
            '  pacman-key --populate cachyos >/dev/null 2>&1 || true\n'
            'fi\n'
            'KEYRINGS="archlinux-keyring"\n'
            'pacman -Si cachyos-keyring >/dev/null 2>&1 && KEYRINGS="$KEYRINGS cachyos-keyring"\n'
            'pacman -Sy --needed --noconfirm $KEYRINGS || true\n'
            'pacman-key --populate archlinux >/dev/null 2>&1 || true\n'
            '[ -f /usr/share/pacman/keyrings/cachyos.gpg ] && pacman-key --populate cachyos >/dev/null 2>&1 || true\n'
            'pacman -S --needed --noconfirm $PKGS\n'
        )
        return ["pkexec", "bash", "-c", script]
    if shutil.which("dnf"):
        return [
            "pkexec",
            "dnf",
            "install",
            "-y",
            "qemu-kvm",
            "edk2-ovmf",
            "swtpm",
            "freerdp",
            "virt-viewer",
        ]
    if shutil.which("apt-get"):
        return [
            "pkexec",
            "apt-get",
            "install",
            "-y",
            "qemu-system-x86",
            "qemu-utils",
            "ovmf",
            "swtpm",
            "freerdp3-x11",
            "virt-viewer",
        ]
    return []


# ---------------------------------------------------------------------------
# VM Creation & Lifecycle
# ---------------------------------------------------------------------------

def create_vm(
    name: str,
    preset: str,
    iso_path: str,
    disk_gb: int,
    ram_mb: int,
    cpus: int,
    uefi: bool,
    tpm2: bool,
    coherence_enabled: bool,
    rdp_user: str = "Windows",
    rdp_password: str = "",
    shared_folder: str = "",
) -> VMProfile:
    qemu_img = shutil.which("qemu-img")
    if not qemu_img:
        raise VMError("qemu-img is not installed. Click 'Install Virtualization Stack' in Host & Settings first.")

    preset_info = OS_PRESETS.get(preset, OS_PRESETS["linux_other"])
    os_type = preset_info["os_type"]
    existing = list_vms()
    rdp_port, ssh_port, spice_port = _next_free_ports(existing)

    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "vm"
    vm_id = f"{slug}-{uuid.uuid4().hex[:6]}"
    vm = VMProfile(
        id=vm_id,
        name=name.strip() or preset_info["label"],
        preset=preset,
        os_type=os_type,
        iso_path=iso_path.strip(),
        disk_gb=max(10, int(disk_gb)),
        ram_mb=max(1024, int(ram_mb)),
        cpus=max(1, int(cpus)),
        uefi=bool(uefi),
        tpm2=bool(tpm2),
        coherence_enabled=bool(coherence_enabled and os_type == "windows"),
        rdp_port=rdp_port,
        ssh_port=ssh_port,
        spice_port=spice_port,
        rdp_user=rdp_user.strip() or "Windows",
        rdp_password=rdp_password,
        shared_folder=shared_folder.strip() or str(Path.home()),
        created_at=time.strftime("%Y-%m-%d %H:%M"),
    )
    vm.vm_dir.mkdir(parents=True, exist_ok=True)

    # Create thin-provisioned qcow2 disk image
    res = subprocess.run(
        [qemu_img, "create", "-f", "qcow2", str(vm.disk_path), f"{vm.disk_gb}G"],
        capture_output=True,
        text=True,
    )
    if res.returncode != 0:
        shutil.rmtree(vm.vm_dir, ignore_errors=True)
        raise VMError(f"Failed to create virtual disk: {res.stderr.strip() or res.stdout.strip()}")

    # Copy per-VM UEFI NVRAM
    if vm.uefi:
        _, ovmf_vars = find_ovmf_files()
        if ovmf_vars and ovmf_vars.is_file():
            shutil.copyfile(ovmf_vars, vm.ovmf_vars_path)

    save_vm(vm)

    # If this is the first Windows VM, record it as the default Windows VM
    if vm.os_type == "windows":
        settings = load_settings()
        if not settings.default_windows_vm_id:
            settings.default_windows_vm_id = vm.id
            save_settings(settings)

    return vm


def delete_vm(vm: VMProfile) -> None:
    if is_vm_running(vm):
        force_stop_vm(vm)
        time.sleep(0.6)
    shutil.rmtree(vm.vm_dir, ignore_errors=True)

    # If no Windows VMs remain, restore default Linux .exe handler automatically
    if not get_windows_vms():
        settings = load_settings()
        settings.default_windows_vm_id = ""
        if settings.default_for_windows_files:
            settings.default_for_windows_files = False
            set_default_windows_file_handler(False)
        save_settings(settings)


def _read_pid(pid_file: Path) -> Optional[int]:
    if not pid_file.is_file():
        return None
    try:
        pid = int(pid_file.read_text(encoding="utf-8").strip())
        os.kill(pid, 0)
        return pid
    except Exception:
        return None


def is_vm_running(vm: VMProfile) -> bool:
    return _read_pid(vm.pid_file) is not None


def is_rdp_port_open(vm: VMProfile, timeout: float = 0.8) -> bool:
    try:
        with socket.create_connection(("127.0.0.1", vm.rdp_port), timeout=timeout):
            return True
    except OSError:
        return False


def _start_swtpm(vm: VMProfile) -> None:
    swtpm_bin = shutil.which("swtpm")
    if not swtpm_bin:
        return
    if _read_pid(vm.tpm_pid_file) is not None:
        return
    vm.tpm_dir.mkdir(parents=True, exist_ok=True)
    if vm.tpm_socket.exists():
        try:
            vm.tpm_socket.unlink()
        except OSError:
            pass
    subprocess.Popen(
        [
            swtpm_bin,
            "socket",
            "--tpmstate",
            f"dir={vm.tpm_dir}",
            "--ctrl",
            f"type=unixio,path={vm.tpm_socket}",
            "--tpm2",
            "--pid",
            f"file={vm.tpm_pid_file}",
            "--daemon",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(25):
        if vm.tpm_socket.exists():
            break
        time.sleep(0.1)


def _stop_swtpm(vm: VMProfile) -> None:
    pid = _read_pid(vm.tpm_pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
        except OSError:
            pass


def start_vm(vm: VMProfile, headless: bool = False, attach_iso: bool = True) -> None:
    if is_vm_running(vm):
        return

    qemu_bin = shutil.which("qemu-system-x86_64")
    if not qemu_bin:
        raise VMError("qemu-system-x86_64 not found. Install the virtualization stack in Host & Settings.")

    if not vm.disk_path.is_file():
        raise VMError(f"Virtual disk missing: {vm.disk_path}")

    for sock in (vm.qmp_socket, vm.spice_socket):
        if sock.exists():
            try:
                sock.unlink()
            except OSError:
                pass

    kvm_ok = Path("/dev/kvm").exists() and os.access("/dev/kvm", os.R_OK | os.W_OK)
    ovmf_code: Optional[Path] = None
    ovmf_vars: Optional[Path] = None
    using_secboot = False
    if vm.uefi:
        ovmf_code, ovmf_vars = find_ovmf_files(prefer_secboot=(vm.os_type == "windows"))
        if ovmf_code:
            fname = ovmf_code.name.lower()
            using_secboot = "secboot" in fname or ".ms." in fname or "_ms." in fname

    machine_arg = f"type=q35,{'smm=on,' if using_secboot else ''}accel={'kvm' if kvm_ok else 'tcg'}"

    cmd: list[str] = [
        qemu_bin,
        "-name",
        f"Mockingbird - {vm.name}",
        "-machine",
        machine_arg,
        "-cpu",
        "host,hv_relaxed,hv_spinlocks=0x1fff,hv_vapic,hv_time" if (kvm_ok and vm.os_type == "windows") else ("host" if kvm_ok else "max"),
        "-smp",
        f"cpus={vm.cpus},cores={vm.cpus},threads=1",
        "-m",
        f"{vm.ram_mb}M",
        "-pidfile",
        str(vm.pid_file),
        "-qmp",
        f"unix:{vm.qmp_socket},server=on,wait=off",
        "-device",
        "qemu-xhci,id=xhci",
        "-device",
        "usb-tablet",
        "-audiodev",
        "pa,id=snd0",
        "-device",
        "ich9-intel-hda",
        "-device",
        "hda-duplex,audiodev=snd0",
        "-drive",
        f"file={vm.disk_path},format=qcow2,if=ide,index=0,media=disk" if vm.os_type == "windows" else f"file={vm.disk_path},format=qcow2,if=virtio",
        "-netdev",
        f"user,id=net0,hostfwd=tcp:127.0.0.1:{vm.rdp_port}-:3389,hostfwd=tcp:127.0.0.1:{vm.ssh_port}-:22",
        "-device",
        "e1000,netdev=net0,romfile=" if vm.os_type == "windows" else "virtio-net-pci,netdev=net0,romfile=",
    ]

    # UEFI OVMF firmware (with Secure Boot + SMM for Windows 11 when available)
    if vm.uefi and ovmf_code:
        need_vars_copy = (
            ovmf_vars is not None
            and ovmf_vars.is_file()
            and (
                not vm.ovmf_vars_path.is_file()
                or vm.ovmf_vars_path.stat().st_size != ovmf_vars.stat().st_size
            )
        )
        if need_vars_copy and ovmf_vars is not None:
            shutil.copyfile(ovmf_vars, vm.ovmf_vars_path)
        if using_secboot:
            cmd.extend(["-global", "driver=cfi.pflash01,property=secure,value=on"])
        cmd.extend(
            [
                "-drive",
                f"if=pflash,format=raw,readonly=on,file={ovmf_code}",
                "-drive",
                f"if=pflash,format=raw,file={vm.ovmf_vars_path}",
            ]
        )

    # TPM 2.0 for Windows 11
    if vm.tpm2:
        _start_swtpm(vm)
        if vm.tpm_socket.exists():
            cmd.extend(
                [
                    "-chardev",
                    f"socket,id=chrtpm,path={vm.tpm_socket}",
                    "-tpmdev",
                    "emulator,id=tpm0,chardev=chrtpm",
                    "-device",
                    "tpm-tis,tpmdev=tpm0",
                ]
            )

    # Attach installer ISO if configured & present
    if attach_iso and vm.iso_path and Path(vm.iso_path).is_file():
        cmd.extend(["-cdrom", vm.iso_path])

    # Display: SPICE socket + optional GTK desktop window when not running headless for Coherence
    cmd.extend(
        [
            "-vga",
            "qxl" if vm.os_type == "windows" else "virtio",
            "-spice",
            f"unix=on,addr={vm.spice_socket},disable-ticketing=on",
            "-device",
            "virtio-serial-pci",
            "-chardev",
            "spicevmc,id=vdagent,name=vdagent",
            "-device",
            "virtserialport,chardev=vdagent,name=com.redhat.spice.0",
        ]
    )

    if headless:
        cmd.extend(["-display", "none"])
    else:
        # Use SPICE viewer if installed, otherwise QEMU native GTK window
        if find_spice_viewer_bin():
            cmd.extend(["-display", "none"])
        else:
            cmd.extend(["-display", "gtk,gl=off,show-cursor=on"])

    log_file = vm.vm_dir / "qemu.log"
    with open(log_file, "ab") as lf:
        subprocess.Popen(
            cmd,
            stdout=lf,
            stderr=lf,
            start_new_session=True,
        )

    # Wait briefly to confirm QEMU stayed up
    for _ in range(25):
        if is_vm_running(vm):
            break
        time.sleep(0.12)

    if not is_vm_running(vm):
        err_tail = ""
        try:
            err_tail = log_file.read_text(encoding="utf-8", errors="ignore")[-400:].strip()
        except Exception:
            pass
        raise VMError(f"VM '{vm.name}' exited immediately.\n{err_tail}")

    if not headless and find_spice_viewer_bin():
        open_desktop_window(vm)

    # Fresh Windows ISOs display "Press any key to boot from CD or DVD..." for only ~4s
    # before OVMF times out to an empty disk. Auto-send Space via QMP on fresh disks (<100 MB)
    # so Windows Setup boots automatically without requiring frantic clicking in the viewer.
    if (
        attach_iso
        and vm.os_type == "windows"
        and vm.iso_path
        and Path(vm.iso_path).is_file()
        and vm.disk_path.is_file()
        and vm.disk_path.stat().st_size < 100 * 1024 * 1024
    ):
        threading.Thread(
            target=_auto_press_windows_iso_key,
            args=(vm,),
            daemon=True,
        ).start()


def _auto_press_windows_iso_key(vm: VMProfile) -> None:
    """Send Space keystrokes via QMP during early UEFI boot to catch Windows ISO prompt."""
    deadline = time.time() + 10.0
    while time.time() < deadline and not vm.qmp_socket.exists():
        time.sleep(0.15)
    if not vm.qmp_socket.exists():
        return
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(2.0)
            s.connect(str(vm.qmp_socket))
            s.recv(4096)
            s.sendall(b'{"execute":"qmp_capabilities"}\n')
            s.recv(4096)
            for delay in (1.2, 0.8, 0.8, 0.8, 0.9, 1.0):
                time.sleep(delay)
                if not is_vm_running(vm):
                    break
                s.sendall(
                    b'{"execute":"send-key","arguments":{"keys":[{"type":"qcode","data":"spc"}]}}\n'
                )
                try:
                    s.recv(4096)
                except socket.timeout:
                    pass
    except Exception:
        pass


def disconnect_vm_display_clients(
    vm: VMProfile,
    *,
    spice: bool = True,
    rdp: bool = False,
    rdp_full_only: bool = False,
) -> int:
    """Gracefully close local SPICE / FreeRDP client windows attached to this VM.

    Closing a FreeRDP client disconnects (does NOT sign out) the Windows session so
    switching between Full Desktop and Coherence Mode hands over the exact same
    Windows user session without triggering 'Another user is already logged in'.
    """
    spice_marker = f"spice+unix://{vm.spice_socket}"
    rdp_marker = f"/v:127.0.0.1:{vm.rdp_port}"
    my_pid = os.getpid()
    matched_pids: list[int] = []

    try:
        for entry in os.listdir("/proc"):
            if not entry.isdigit():
                continue
            pid = int(entry)
            if pid == my_pid:
                continue
            try:
                raw = Path(f"/proc/{pid}/cmdline").read_bytes()
            except OSError:
                continue
            if not raw:
                continue
            argv = [part.decode("utf-8", errors="ignore") for part in raw.split(b"\x00") if part]
            if not argv:
                continue
            exe = Path(argv[0]).name.lower()
            joined = " ".join(argv)

            if spice and ("remote-viewer" in exe or "spicy" in exe) and spice_marker in joined:
                matched_pids.append(pid)
                continue

            if (rdp or rdp_full_only) and "freerdp" in exe and rdp_marker in joined:
                is_remote_app = any(arg.startswith("/app:") for arg in argv)
                if rdp or (rdp_full_only and not is_remote_app):
                    matched_pids.append(pid)
    except OSError:
        pass

    for pid in matched_pids:
        try:
            os.kill(pid, 15)
        except OSError:
            pass

    if matched_pids:
        deadline = time.monotonic() + 0.85
        while time.monotonic() < deadline:
            alive = False
            for pid in matched_pids:
                if Path(f"/proc/{pid}").exists():
                    alive = True
                    break
            if not alive:
                break
            time.sleep(0.08)
        # Brief pause so Windows Terminal Services marks the RDP session disconnected cleanly
        time.sleep(0.25)

    return len(matched_pids)


def _launch_freerdp_full_desktop(vm: VMProfile, freerdp: str, fullscreen: bool = False) -> None:
    log_path = vm.vm_dir / "desktop_rdp.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    extra = [f"/t:Mockingbird — {vm.name}"]
    if fullscreen:
        extra.append("/f")

    for attempt_idx, force_tls in enumerate((True, False)):
        cmd = _base_freerdp_cmd(vm, freerdp, remote_app=False, force_tls=force_tls) + extra
        log_handle = open(log_path, "wb")
        try:
            proc = subprocess.Popen(
                cmd,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        rc = None
        for _ in range(15):
            rc = proc.poll()
            if rc is not None:
                break
            time.sleep(0.2)

        if rc is None or rc == 0:
            return

        log_text = ""
        try:
            log_text = log_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            pass
        lower = log_text.lower()
        if attempt_idx == 0 and (
            "hybrid_required" in lower
            or "credssp" in lower
            or "security_nego" in lower
            or "nla" in lower
        ):
            continue
        raise VMError(_format_freerdp_error(log_text, rc))


def open_desktop_window(vm: VMProfile, fullscreen: bool = False, force_spice: bool = False) -> None:
    if not is_vm_running(vm):
        start_vm(vm, headless=False)
        return

    # For Coherence-ready Windows VMs, prefer FreeRDP Full Desktop so switching between
    # Full Screen / Full Desktop and Coherence Mode reuses the exact same RDP session
    # with zero 'Another user is already logged in' warning and zero Lock Screen.
    freerdp = find_freerdp_bin()
    if (
        not force_spice
        and vm.os_type == "windows"
        and vm.coherence_enabled
        and freerdp
        and is_rdp_port_open(vm, timeout=0.35)
    ):
        disconnect_vm_display_clients(vm, spice=True, rdp=True)
        _launch_freerdp_full_desktop(vm, freerdp, fullscreen=fullscreen)
        return

    viewer = find_spice_viewer_bin()
    if viewer and vm.spice_socket.exists():
        if Path(viewer).name == "remote-viewer":
            args = [viewer, "--title", f"Mockingbird — {vm.name}"]
            if fullscreen:
                args.append("--full-screen")
            args.append(f"spice+unix://{vm.spice_socket}")
            subprocess.Popen(
                args,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            return
        if Path(viewer).name == "spicy":
            subprocess.Popen(
                [viewer, f"--uri=spice+unix://{vm.spice_socket}"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
            return

    # Fallback: open full-desktop RDP window for Windows VMs if FreeRDP is installed
    if vm.os_type == "windows" and freerdp and is_rdp_port_open(vm):
        disconnect_vm_display_clients(vm, spice=True, rdp=True)
        _launch_freerdp_full_desktop(vm, freerdp, fullscreen=fullscreen)


def send_acpi_shutdown(vm: VMProfile) -> bool:
    if not vm.qmp_socket.exists():
        return False
    try:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as s:
            s.settimeout(3.0)
            s.connect(str(vm.qmp_socket))
            s.recv(4096)
            s.sendall(b'{"execute":"qmp_capabilities"}\n')
            s.recv(4096)
            s.sendall(b'{"execute":"system_powerdown"}\n')
            s.recv(4096)
        return True
    except Exception:
        return False


def shutdown_vm(vm: VMProfile) -> bool:
    """Gracefully shut down a running VM.

    Windows 10/11 ignores virtual ACPI power buttons at the Lock Screen or while an RDP /
    Coherence session is active, so for Windows VMs with RDP reachable we also trigger a
    real guest OS shutdown (`shutdown.exe /s /t 0 /f`) via Coherence RemoteApp.
    """
    if not is_vm_running(vm):
        return True

    acpi_ok = send_acpi_shutdown(vm)

    if vm.os_type == "windows" and is_rdp_port_open(vm, timeout=0.35):
        freerdp = find_freerdp_bin()
        if freerdp:
            # Give ACPI 1.5s first in case an unlocked console handles it immediately
            for _ in range(5):
                if not is_vm_running(vm):
                    return True
                time.sleep(0.3)
            try:
                disconnect_vm_display_clients(vm, spice=True, rdp=True)
                launch_windows_program_coherence(
                    vm,
                    program="C:\\Windows\\System32\\shutdown.exe",
                    args="/s /t 0 /f",
                    title="Shutting Down Windows",
                )
                return True
            except Exception:
                pass

    return acpi_ok


def force_stop_vm(vm: VMProfile) -> None:
    disconnect_vm_display_clients(vm, spice=True, rdp=True)
    pid = _read_pid(vm.pid_file)
    if pid is not None:
        try:
            os.kill(pid, 15)
            time.sleep(0.5)
            os.kill(pid, 9)
        except OSError:
            pass
    _stop_swtpm(vm)


# ---------------------------------------------------------------------------
# Windows Coherence (FreeRDP RemoteApp) & Linux-to-Windows Path Translation
# ---------------------------------------------------------------------------

def linux_path_to_tsclient(path: Path) -> str:
    """Translate a Linux file path into a FreeRDP redirected drive path visible inside Windows."""
    resolved = path.expanduser().resolve()
    home = Path.home().resolve()
    try:
        rel = resolved.relative_to(home)
        win_rel = str(rel).replace("/", "\\")
        return f"\\\\tsclient\\LinuxHome\\{win_rel}"
    except ValueError:
        win_abs = str(resolved).lstrip("/").replace("/", "\\")
        return f"\\\\tsclient\\LinuxRoot\\{win_abs}"


def _base_freerdp_cmd(
    vm: VMProfile,
    freerdp_bin: str,
    remote_app: bool = False,
    force_tls: bool = True,
) -> list[str]:
    home_dir = vm.shared_folder if vm.shared_folder and Path(vm.shared_folder).is_dir() else str(Path.home())
    cmd = [
        freerdp_bin,
        f"/v:127.0.0.1:{vm.rdp_port}",
        f"/u:{vm.rdp_user}",
        "/cert:ignore",
        "+clipboard",
        "/sound",
        f"/drive:LinuxHome,{home_dir}",
        "/drive:LinuxRoot,/",
        "/wm-class:mockingbird-windows-app",
    ]
    if "\\" not in vm.rdp_user:
        cmd.append("/d:.")
    if force_tls:
        cmd.append("/sec:tls")
    if not remote_app:
        cmd.extend([
            "/dynamic-resolution",
            "/floatbar:sticky:off,default:hidden,show:fullscreen",
        ])
    if vm.rdp_password:
        cmd.append(f"/p:{vm.rdp_password}")
    return cmd


def wait_for_windows_coherence_ready(
    vm: VMProfile,
    timeout_sec: int = 120,
    progress_cb: Optional[Callable[[str], None]] = None,
    cancel_check: Optional[Callable[[], bool]] = None,
) -> bool:
    """Ensure the Windows VM is running and its RDP/Coherence port is accepting connections."""
    if not is_vm_running(vm):
        if progress_cb:
            progress_cb(f"Starting '{vm.name}' in Coherence mode…")
        start_vm(vm, headless=True, attach_iso=False)

    deadline = time.monotonic() + timeout_sec
    attempt = 0
    while time.monotonic() < deadline:
        if cancel_check and cancel_check():
            return False
        if not is_vm_running(vm):
            raise VMError(f"Windows VM '{vm.name}' stopped while booting.")
        if is_rdp_port_open(vm, timeout=0.9):
            # Give Windows session service 1.5s once port opens on fresh boot
            if attempt > 1:
                time.sleep(1.5)
            return True
        attempt += 1
        if progress_cb:
            elapsed = int(timeout_sec - max(0.0, deadline - time.monotonic()))
            progress_cb(f"Waiting for Windows Coherence session in '{vm.name}'… ({elapsed}s)")
        time.sleep(1.2)
    return False


def _format_freerdp_error(log_text: str, exit_code: int) -> str:
    lower = log_text.lower()
    if "logon_failure" in lower or "authentication_failed" in lower or "status_logon_failure" in lower or "errconnect_logon_failure" in lower:
        return (
            "Windows rejected the Coherence sign-in credentials.\n\n"
            "Open VM Settings in Mockingbird and verify your exact Windows Username "
            "(run 'whoami' inside Windows) and Windows Account Password (not PIN), "
            "or uncheck Network Level Authentication under Windows Settings → System → Remote Desktop."
        )
    if "password_must_change" in lower or "account_restriction" in lower:
        return (
            "Windows requires a password set on your account for Remote Desktop / Coherence.\n"
            "Set a Windows password in Settings → Accounts → Sign-in options → Password, then save it in VM Settings."
        )
    if "errconnect_connect_failed" in lower or "connection refused" in lower:
        return (
            "Could not connect to Windows Remote Desktop.\n"
            "Make sure Remote Desktop is turned ON inside Windows (Settings → System → Remote Desktop) "
            "and Windows has finished booting."
        )
    tail = "\n".join(ln for ln in log_text.strip().splitlines()[-8:] if ln.strip())
    return f"FreeRDP exited (code {exit_code}).\n\n{tail}" if tail else f"FreeRDP exited immediately (code {exit_code})."


def launch_windows_program_coherence(vm: VMProfile, program: str, args: str = "", title: str = "") -> None:
    freerdp = find_freerdp_bin()
    if not freerdp:
        raise VMError("FreeRDP (xfreerdp3 / xfreerdp) is required for Windows Coherence Mode. Install it in Host & Settings.")

    # Cleanly disconnect any open Full-Desktop RDP or SPICE viewer before entering Coherence
    # so Windows hands over the exact same session without 'Another user is already logged in'.
    disconnect_vm_display_clients(vm, spice=True, rdp_full_only=True)

    # Do not wrap program in literal quotes in argv (FreeRDP 3 parses argv directly)
    parts = [f"program:{program}"]
    if args:
        parts.append(f"cmd:{args}")
    if title:
        clean_title = title.replace(",", " ").replace('"', "").strip()
        if clean_title:
            parts.append(f"name:{clean_title}")
    app_spec = "/app:" + ",".join(parts)

    log_path = vm.vm_dir / "coherence.log"
    vm.vm_dir.mkdir(parents=True, exist_ok=True)

    # Try /sec:tls first (works reliably with Windows 11 when NLA is disabled via Coherence setup),
    # and automatically retry with default NLA negotiation if the server enforces NLA/CredSSP.
    for attempt_idx, force_tls in enumerate((True, False)):
        cmd = _base_freerdp_cmd(vm, freerdp, remote_app=True, force_tls=force_tls) + [app_spec]
        log_handle = open(log_path, "wb")
        try:
            proc = subprocess.Popen(
                cmd,
                stdout=log_handle,
                stderr=subprocess.STDOUT,
                start_new_session=True,
            )
        finally:
            log_handle.close()

        rc = None
        for _ in range(18):
            rc = proc.poll()
            if rc is not None:
                break
            time.sleep(0.2)

        if rc is None or rc == 0:
            return

        log_text = ""
        try:
            log_text = log_path.read_text(encoding="utf-8", errors="ignore")
        except Exception:
            pass
        lower = log_text.lower()
        if attempt_idx == 0 and (
            "hybrid_required" in lower
            or "credssp" in lower
            or "security_nego" in lower
            or "nla" in lower
        ):
            continue
        raise VMError(_format_freerdp_error(log_text, rc))


def launch_windows_file_in_coherence(vm: VMProfile, local_file: Path) -> None:
    """Launch any Windows .exe, .msi, .bat, .cmd, .lnk, or document seamlessly via Coherence."""
    import base64

    win_path = linux_path_to_tsclient(local_file)
    ps_path = win_path.replace("'", "''")
    ext = local_file.suffix.lower()

    # Check if this is a standalone installer (.msi, or an .exe with no sibling .dll files
    # in the same Linux directory, e.g. ~/Downloads/MusicBeeSetup.exe). Staging standalone
    # installers into Windows %TEMP%\Mockingbird avoids UAC / msiexec failures on \\tsclient UNC shares.
    stage_locally = ext == ".msi"
    if ext == ".exe":
        try:
            has_sibling_dll = any(
                sibling.suffix.lower() == ".dll"
                for sibling in local_file.parent.iterdir()
                if sibling.is_file()
            )
            stage_locally = not has_sibling_dll
        except Exception:
            stage_locally = True

    wait_loop = (
        f"$src = '{ps_path}'; "
        "for ($i = 0; $i -lt 40 -and -not (Test-Path -LiteralPath $src); $i++) { Start-Sleep -Milliseconds 300 }; "
        "if (-not (Test-Path -LiteralPath $src)) { exit 2 }; "
    )

    if stage_locally:
        safe_name = local_file.name.replace("'", "''")
        prep = (
            "$dir = Join-Path $env:TEMP ('Mockingbird\\' + [guid]::NewGuid().ToString('N').Substring(0,8)); "
            "New-Item -ItemType Directory -Path $dir -Force | Out-Null; "
            f"$p = Join-Path $dir '{safe_name}'; "
            "Copy-Item -LiteralPath $src -Destination $p -Force; "
            "Unblock-File -LiteralPath $p -ErrorAction SilentlyContinue; "
        )
    else:
        prep = "$p = $src; "

    # Always use -Wait so Windows RemoteApp (RAIL) keeps the session open until the app/installer exits.
    if ext == ".msi":
        run_stmt = "Start-Process msiexec.exe -ArgumentList ('/i \"' + $p + '\"') -Wait"
    elif ext in (".bat", ".cmd"):
        run_stmt = "Start-Process cmd.exe -ArgumentList ('/k \"' + $p + '\"') -Wait"
    else:
        run_stmt = "Start-Process -FilePath $p -Wait"

    ps_script = (
        "$ErrorActionPreference = 'Stop'; "
        "try { "
        + wait_loop
        + prep
        + run_stmt
        + " } catch { "
        "$ws = New-Object -ComObject WScript.Shell; "
        "$ws.Popup(('Mockingbird could not launch this file:`n`n' + $_.Exception.Message), 0, 'Mockingbird Coherence', 16) | Out-Null; "
        "exit 1 }"
    )

    encoded = base64.b64encode(ps_script.encode("utf-16-le")).decode("ascii")
    launch_windows_program_coherence(
        vm,
        program="C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        args=f"-NoProfile -WindowStyle Hidden -EncodedCommand {encoded}",
        title=local_file.name,
    )


def write_coherence_setup_reg(dest_dir: Optional[Path] = None) -> Path:
    """Generate a 1-click Windows .reg file enabling RemoteApp Coherence inside the Windows guest."""
    target_dir = dest_dir or Path.home()
    out_file = target_dir / "Enable-Mockingbird-Coherence.reg"
    content = (
        "Windows Registry Editor Version 5.00\r\n"
        "\r\n"
        "; Mockingbird Coherence Mode — Enables seamless RemoteApp windows on Goshawk OS\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion\\Terminal Server\\TSAppAllowList]\r\n"
        '"fDisabledAllowList"=dword:00000001\r\n'
        "\r\n"
        "[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server]\r\n"
        '"fDenyTSConnections"=dword:00000000\r\n'
        "\r\n"
        "[HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Terminal Server\\WinStations\\RDP-Tcp]\r\n"
        '"UserAuthentication"=dword:00000000\r\n'
        "\r\n"
        "; Allow UAC installer prompts to render visibly inside RemoteApp windows & share redirected drives\r\n"
        "[HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System]\r\n"
        '"PromptOnSecureDesktop"=dword:00000000\r\n'
        '"EnableLinkedConnections"=dword:00000001\r\n'
    )
    out_file.write_text(content, encoding="utf-8")
    return out_file


# ---------------------------------------------------------------------------
# Default XDG File Handler Registration (for Windows .exe / .msi / .bat / .lnk)
# ---------------------------------------------------------------------------

def is_mockingbird_default_for_windows_files() -> bool:
    xdg_mime = shutil.which("xdg-mime")
    if xdg_mime:
        try:
            res = subprocess.run(
                [xdg_mime, "query", "default", "application/x-ms-dos-executable"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            if res.returncode == 0 and res.stdout.strip() == "mockingbird.desktop":
                return True
        except Exception:
            pass
    mimeapps = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "mimeapps.list"
    if mimeapps.is_file():
        text = mimeapps.read_text(encoding="utf-8", errors="ignore")
        return "application/x-ms-dos-executable=mockingbird.desktop" in text
    return False


def set_default_windows_file_handler(enable: bool) -> tuple[bool, str]:
    """Register or unregister mockingbird.desktop as default handler for Windows files."""
    if enable and not get_windows_vms():
        return False, "Install or add at least one Windows VM in Mockingbird before setting it as the default Windows file handler."

    target_desktop = "mockingbird.desktop" if enable else "apexos-exe-helper.desktop"
    xdg_mime = shutil.which("xdg-mime")

    if xdg_mime:
        for mime in WINDOWS_MIME_TYPES:
            subprocess.run([xdg_mime, "default", target_desktop, mime], capture_output=True)

    # Ensure both [Default Applications] and [Added Associations] list target_desktop first
    # (KDE Plasma 6 / Dolphin checks ~/.config/mimeapps.list and legacy ~/.local/share/applications/mimeapps.list)
    other_desktop = "apexos-exe-helper.desktop" if enable else "mockingbird.desktop"
    cfg_dir = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))
    cfg_dir.mkdir(parents=True, exist_ok=True)
    mimeapps_targets = [cfg_dir / "mimeapps.list"]
    legacy_mimeapps = (
        Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share"))
        / "applications"
        / "mimeapps.list"
    )
    if legacy_mimeapps.is_file():
        mimeapps_targets.append(legacy_mimeapps)

    for mimeapps in mimeapps_targets:
        lines = mimeapps.read_text(encoding="utf-8", errors="ignore").splitlines() if mimeapps.is_file() else []
        out_lines: list[str] = []
        section = ""
        seen_defaults: set[str] = set()
        seen_added: set[str] = set()
        for ln in lines:
            stripped = ln.strip()
            if stripped.startswith("[") and stripped.endswith("]"):
                if section == "[Default Applications]":
                    for m in WINDOWS_MIME_TYPES:
                        if m not in seen_defaults:
                            out_lines.append(f"{m}={target_desktop}")
                elif section == "[Added Associations]":
                    for m in WINDOWS_MIME_TYPES:
                        if m not in seen_added:
                            out_lines.append(f"{m}={target_desktop};{other_desktop};")
                section = stripped
                out_lines.append(ln)
                continue
            matched = next((m for m in WINDOWS_MIME_TYPES if stripped.startswith(f"{m}=")), None)
            if matched and section == "[Default Applications]":
                if matched not in seen_defaults:
                    out_lines.append(f"{matched}={target_desktop}")
                    seen_defaults.add(matched)
                continue
            if matched and section == "[Added Associations]":
                if matched not in seen_added:
                    out_lines.append(f"{matched}={target_desktop};{other_desktop};")
                    seen_added.add(matched)
                continue
            out_lines.append(ln)
        if section == "[Default Applications]":
            for m in WINDOWS_MIME_TYPES:
                if m not in seen_defaults:
                    out_lines.append(f"{m}={target_desktop}")
        elif section == "[Added Associations]":
            for m in WINDOWS_MIME_TYPES:
                if m not in seen_added:
                    out_lines.append(f"{m}={target_desktop};{other_desktop};")
        if not seen_defaults and "[Default Applications]" not in [l.strip() for l in out_lines]:
            out_lines.append("")
            out_lines.append("[Default Applications]")
            for m in WINDOWS_MIME_TYPES:
                out_lines.append(f"{m}={target_desktop}")
        mimeapps.write_text("\n".join(out_lines).rstrip() + "\n", encoding="utf-8")

    # Refresh KDE Plasma 6 service cache immediately
    for tool in ("kbuildsycoca6", "update-desktop-database"):
        tbin = shutil.which(tool)
        if tbin:
            if tool == "update-desktop-database":
                app_dir = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "applications"
                if app_dir.is_dir():
                    subprocess.run([tbin, str(app_dir)], capture_output=True)
            else:
                subprocess.run([tbin, "--noincremental"], capture_output=True)

    settings = load_settings()
    settings.default_for_windows_files = enable
    save_settings(settings)

    if enable:
        return True, "Mockingbird is now the default app for Windows files (.exe, .msi, .bat, .cmd, .lnk)."
    return True, "Restored Goshawk OS Windows App Helper as the default handler for Windows files."


# ---------------------------------------------------------------------------
# Monotone Symbolic Tray Icon & Coherence Windows Start Menu Dock Integration
# ---------------------------------------------------------------------------

WINDOWS_START_DESKTOP_ID = "mockingbird-windows-start.desktop"
WINDOWS_START_LAUNCHER_URL = f"applications:{WINDOWS_START_DESKTOP_ID}"

MOCKINGBIRD_SYMBOLIC_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
  <defs>
    <style id="current-color-scheme" type="text/css">
      .ColorScheme-Text { color:#eff0f1; }
    </style>
  </defs>
  <!-- Twin Parallels-inspired Coherence bars (monotone) -->
  <rect x="2.5" y="4" width="2.4" height="14" rx="1.2" fill="currentColor" class="ColorScheme-Text"/>
  <rect x="6.4" y="4" width="2.4" height="14" rx="1.2" fill="currentColor" class="ColorScheme-Text" fill-opacity="0.72"/>
  <!-- Stylized soaring Mockingbird silhouette (monotone) -->
  <path d="M 5.4 14.9 C 8.4 9.0 13.0 5.6 19.6 6.4 C 17.3 8.8 16.4 10.6 16.0 12.9 C 13.5 14.0 10.0 15.0 5.4 14.9 Z" fill="currentColor" class="ColorScheme-Text"/>
  <path d="M 9.6 17.0 C 12.7 15.1 15.8 14.8 19.3 15.9 C 16.7 17.9 12.8 18.5 9.6 17.0 Z" fill="currentColor" class="ColorScheme-Text" fill-opacity="0.82"/>
</svg>
"""

WINDOWS_START_ICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="winBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F172A"/>
      <stop offset="100%" stop-color="#1E293B"/>
    </linearGradient>
    <linearGradient id="winPaneA" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#60A5FA"/>
      <stop offset="100%" stop-color="#38BDF8"/>
    </linearGradient>
    <linearGradient id="winPaneB" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#0EA5E9"/>
    </linearGradient>
    <linearGradient id="winPaneC" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2563EB"/>
      <stop offset="100%" stop-color="#0284C7"/>
    </linearGradient>
    <linearGradient id="winRim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.25"/>
    </linearGradient>
  </defs>
  <rect x="4" y="5.5" width="56" height="56" rx="13" ry="13" fill="#000000" fill-opacity="0.24"/>
  <rect x="4" y="4" width="56" height="56" rx="13" ry="13" fill="url(#winBg)"/>
  <rect x="15" y="15" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneA)"/>
  <rect x="33.5" y="15" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneB)"/>
  <rect x="15" y="33.5" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneB)"/>
  <rect x="33.5" y="33.5" width="15.5" height="15.5" rx="2.6" fill="url(#winPaneC)"/>
  <rect x="4.5" y="4.5" width="55" height="55" rx="12.5" ry="12.5" fill="none" stroke="url(#winRim)" stroke-width="1"/>
</svg>
"""


def _mockingbird_exec_path() -> str:
    for candidate in (
        "/usr/local/bin/mockingbird",
        str(Path.home() / ".local/bin/mockingbird"),
    ):
        if Path(candidate).is_file():
            return candidate
    return shutil.which("mockingbird") or "/usr/local/bin/mockingbird"


def _windows_start_exec_path() -> str:
    for candidate in (
        "/usr/local/bin/mockingbird-windows-start",
        str(Path.home() / ".local/bin/mockingbird-windows-start"),
    ):
        if Path(candidate).is_file():
            return candidate
    # Create user wrapper if only main mockingbird exists
    local_bin = Path.home() / ".local/bin"
    local_bin.mkdir(parents=True, exist_ok=True)
    wrapper = local_bin / "mockingbird-windows-start"
    mb_exec = _mockingbird_exec_path()
    wrapper.write_text(
        f"#!/usr/bin/env bash\nexec \"{mb_exec}\" --windows-start \"$@\"\n",
        encoding="utf-8",
    )
    os.chmod(wrapper, 0o755)
    return str(wrapper)


def ensure_windows_start_desktop_entry() -> Path:
    """Ensure the Windows Start Menu .desktop launcher and icons exist in XDG user paths."""
    data_home = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share"))
    apps_dir = data_home / "applications"
    apps_dir.mkdir(parents=True, exist_ok=True)

    # Ensure both icons exist in user hicolor theme so existing installs work immediately
    win_icon_path = data_home / "icons/hicolor/scalable/apps/mockingbird-windows-start.svg"
    sym_icon_path = data_home / "icons/hicolor/scalable/status/mockingbird-symbolic.svg"
    changed = False
    for target_path, svg_data in (
        (win_icon_path, WINDOWS_START_ICON_SVG),
        (sym_icon_path, MOCKINGBIRD_SYMBOLIC_SVG),
    ):
        if not target_path.is_file():
            target_path.parent.mkdir(parents=True, exist_ok=True)
            target_path.write_text(svg_data, encoding="utf-8")
            changed = True

    exec_bin = _windows_start_exec_path()
    desktop_path = apps_dir / WINDOWS_START_DESKTOP_ID
    desktop_content = (
        "[Desktop Entry]\n"
        "Type=Application\n"
        "Name=Windows Start Menu\n"
        "GenericName=Windows Apps (Mockingbird Coherence)\n"
        "Comment=Browse and launch Windows Start Menu apps seamlessly from the Goshawk dock\n"
        f"Exec={exec_bin}\n"
        "Icon=mockingbird-windows-start\n"
        "Terminal=false\n"
        "NoDisplay=false\n"
        "Categories=System;Utility;\n"
        "Keywords=windows;start;menu;mockingbird;coherence;apps;\n"
        "StartupNotify=false\n"
        "StartupWMClass=mockingbird-windows-start\n"
    )
    if not desktop_path.is_file() or desktop_path.read_text(encoding="utf-8", errors="ignore") != desktop_content:
        desktop_path.write_text(desktop_content, encoding="utf-8")
        changed = True

    if changed:
        kbuild = shutil.which("kbuildsycoca6") or shutil.which("kbuildsycoca5")
        if kbuild:
            try:
                subprocess.run(
                    [kbuild],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    timeout=6,
                )
            except Exception:
                pass
    return desktop_path


WINDOWS_START_PLASMOID_ID = "org.goshawk.windowsstart"


def set_dock_windows_start_pinned(pinned: bool) -> bool:
    """Safely add or remove the native org.goshawk.windowsstart Plasma widget on Goshawk's dock.

    Never touches org.goshawk.docktasks or its pinned launchers list.
    """
    ensure_windows_start_desktop_entry()
    qdbus = shutil.which("qdbus6") or shutil.which("qdbus")
    if not qdbus:
        return False

    want_pin = "true" if pinned else "false"
    js_script = (
        f"var PLASMOID = {json.dumps(WINDOWS_START_PLASMOID_ID)};\n"
        f"var WANT_PIN = {want_pin};\n"
        "var allPanels = panels();\n"
        "var dockPanel = null;\n"
        "var existing = [];\n"
        "for (var i = 0; i < allPanels.length; ++i) {\n"
        "  var p = allPanels[i];\n"
        "  var ids = p.widgetIds;\n"
        "  for (var j = 0; j < ids.length; ++j) {\n"
        "    var w = p.widgetById(ids[j]);\n"
        "    if (!w) continue;\n"
        "    if (w.type === PLASMOID) {\n"
        "      existing.push(w);\n"
        "    }\n"
        "    if (!dockPanel && (w.type === 'org.goshawk.docktasks' || w.type === 'org.kde.plasma.icontasks' || w.type === 'org.kde.plasma.taskmanager')) {\n"
        "      dockPanel = p;\n"
        "    }\n"
        "  }\n"
        "}\n"
        "if (WANT_PIN) {\n"
        "  if (existing.length === 0) {\n"
        "    var target = dockPanel || (allPanels.length > 0 ? allPanels[0] : null);\n"
        "    if (target) {\n"
        "      target.addWidget(PLASMOID);\n"
        "    }\n"
        "  }\n"
        "} else {\n"
        "  for (var k = 0; k < existing.length; ++k) {\n"
        "    existing[k].remove();\n"
        "  }\n"
        "}\n"
    )
    try:
        res = subprocess.run(
            [
                qdbus,
                "org.kde.plasmashell",
                "/PlasmaShell",
                "org.kde.PlasmaShell.evaluateScript",
                js_script,
            ],
            capture_output=True,
            text=True,
            timeout=5,
        )
        return res.returncode == 0
    except Exception:
        return False


def vm_windows_apps_path(vm: VMProfile) -> Path:
    return vm.vm_dir / "windows_apps.json"


def load_cached_windows_apps(vm: VMProfile) -> list[dict]:
    path = vm_windows_apps_path(vm)
    if not path.is_file():
        return []
    try:
        data = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
        if isinstance(data, list):
            return [item for item in data if isinstance(item, dict) and item.get("name")]
    except Exception:
        pass
    return []


def sync_windows_start_menu_apps(vm: VMProfile, timeout_sec: int = 35) -> list[dict]:
    """Query the Windows VM's Start Menu shortcuts over Coherence and cache them locally."""
    import base64

    freerdp = find_freerdp_bin()
    if not freerdp:
        raise VMError("FreeRDP is required to sync Windows Start Menu apps.")

    vm.vm_dir.mkdir(parents=True, exist_ok=True)
    out_path = vm_windows_apps_path(vm)
    prev_mtime = out_path.stat().st_mtime if out_path.is_file() else 0.0

    # Write to the VM's folder via \\tsclient\LinuxRoot or \\tsclient\LinuxHome
    win_out_path = linux_path_to_tsclient(out_path).replace("'", "''")
    ps_script = (
        "$ErrorActionPreference = 'SilentlyContinue'; "
        f"$outFile = '{win_out_path}'; "
        "$outDir = Split-Path -Parent $outFile; "
        "for ($i = 0; $i -lt 35 -and -not (Test-Path -LiteralPath $outDir); $i++) { Start-Sleep -Milliseconds 300 }; "
        "$ws = New-Object -ComObject WScript.Shell; "
        "$roots = @("
        "  (Join-Path $env:ProgramData 'Microsoft\\Windows\\Start Menu\\Programs'), "
        "  (Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'), "
        "  (Join-Path $env:USERPROFILE 'Desktop')"
        "); "
        "$skipRe = '(?i)(uninstall|remove |readme|release notes|help$|manual|documentation|license|website|visit |repair|modify|updater|changelog)'; "
        "$seen = @{}; "
        "$items = New-Object System.Collections.ArrayList; "
        "foreach ($r in $roots) { "
        "  if (-not (Test-Path -LiteralPath $r)) { continue }; "
        "  Get-ChildItem -LiteralPath $r -Filter '*.lnk' -Recurse -File | ForEach-Object { "
        "    $name = [System.IO.Path]::GetFileNameWithoutExtension($_.Name).Trim(); "
        "    if (-not $name -or $name -match $skipRe) { return }; "
        "    $key = $name.ToLowerInvariant(); "
        "    if ($seen.ContainsKey($key)) { return }; "
        "    $sc = $ws.CreateShortcut($_.FullName); "
        "    $target = [string]$sc.TargetPath; "
        "    $args = [string]$sc.Arguments; "
        "    $workdir = [string]$sc.WorkingDirectory; "
        "    $cat = 'Apps'; "
        "    if ($_.DirectoryName.Length -gt $r.Length) { "
        "      $rel = $_.DirectoryName.Substring($r.Length).TrimStart('\\'); "
        "      if ($rel) { $cat = ($rel -split '\\\\')[0] } "
        "    }; "
        "    $seen[$key] = $true; "
        "    [void]$items.Add([PSCustomObject]@{ "
        "      name = $name; "
        "      target = $target; "
        "      args = $args; "
        "      workdir = $workdir; "
        "      lnk = $_.FullName; "
        "      category = $cat "
        "    }); "
        "  } "
        "}; "
        "$sorted = @($items | Sort-Object -Property name); "
        "$json = ConvertTo-Json -InputObject $sorted -Depth 4; "
        "[System.IO.File]::WriteAllText($outFile, $json, [System.Text.UTF8Encoding]::new($false)); "
    )

    encoded = base64.b64encode(ps_script.encode("utf-16-le")).decode("ascii")
    launch_windows_program_coherence(
        vm,
        program="C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        args=f"-NoProfile -WindowStyle Hidden -EncodedCommand {encoded}",
        title="Syncing Windows Start Menu",
    )

    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        if out_path.is_file():
            try:
                st = out_path.stat()
                if st.st_mtime > prev_mtime and st.st_size >= 2:
                    apps = load_cached_windows_apps(vm)
                    if apps or st.st_size <= 8:
                        return apps
            except OSError:
                pass
        time.sleep(0.4)

    return load_cached_windows_apps(vm)


def launch_windows_start_app(vm: VMProfile, app: dict) -> None:
    """Launch a synced Windows Start Menu app entry seamlessly via Coherence."""
    import base64

    name = str(app.get("name") or "Windows App")
    target = str(app.get("target") or "").strip()
    args = str(app.get("args") or "").strip()
    workdir = str(app.get("workdir") or "").strip()
    lnk = str(app.get("lnk") or "").strip()

    # Fast path: clean direct .exe without custom working directory or complex quoting
    if target.lower().endswith(".exe") and not workdir and '"' not in args and "," not in target and "," not in args:
        launch_windows_program_coherence(vm, program=target, args=args, title=name)
        return

    # Universal path: invoke via PowerShell Start-Process (supports .lnk, UWP, args, workdir)
    if lnk:
        ps_lnk = lnk.replace("'", "''")
        ps_script = f"Start-Process -FilePath '{ps_lnk}' -Wait"
    elif target:
        ps_target = target.replace("'", "''")
        extra = ""
        if args:
            extra += f" -ArgumentList '{args.replace(chr(39), chr(39)*2)}'"
        if workdir:
            extra += f" -WorkingDirectory '{workdir.replace(chr(39), chr(39)*2)}'"
        ps_script = f"Start-Process -FilePath '{ps_target}'{extra} -Wait"
    else:
        raise VMError(f"Windows app '{name}' does not have a launch target.")

    encoded = base64.b64encode(ps_script.encode("utf-16-le")).decode("ascii")
    launch_windows_program_coherence(
        vm,
        program="C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
        args=f"-NoProfile -WindowStyle Hidden -EncodedCommand {encoded}",
        title=name,
    )

