#!/usr/bin/env python3
"""Safe OS diagnostic tools, Live-USB boot rescue helpers, Polkit admin executor,
and local App Builder workspace manager for Merlin Assistant.
"""

from __future__ import annotations

import json
import os
import platform
import re
import shutil
import stat
import subprocess
import time
from pathlib import Path
from typing import Any

# Hard-coded privacy shield: Gemini read/search tools can NEVER read secrets, keys, or browser credentials
BLOCKED_PATH_SEGMENTS = {
    ".ssh",
    ".gnupg",
    ".aws",
    ".kube",
    ".docker",
    ".password-store",
    "merlin-assistant",
    "goshawk-assistant",
    "kwalletd",
    "keyrings",
}

BLOCKED_EXACT_PATHS = {
    "/etc/shadow",
    "/etc/gshadow",
    "/etc/sudoers",
    "/etc/master.passwd",
    "/etc/crypttab",
}

BLOCKED_FILENAMES = {
    "id_rsa",
    "id_ed25519",
    "id_ecdsa",
    "id_dsa",
    "credentials",
    "credentials.json",
    "cookies",
    "login data",
    "web data",
    "key4.db",
    "logins.json",
    ".netrc",
    ".npmrc",
    ".pypirc",
    ".git-credentials",
    ".env",
    ".env.local",
    ".env.production",
}

BLOCKED_EXTENSIONS = {
    ".pem",
    ".key",
    ".p12",
    ".pfx",
    ".kdbx",
    ".jks",
}

APPS_ROOT = Path.home() / "GoshawkApps"
RESCUE_MOUNT_ROOT = Path("/mnt/goshawk-rescue")


def is_sensitive_path(raw_path: str | Path) -> tuple[bool, str]:
    """Return (blocked, reason) if path touches credentials, private keys, or browser secrets."""
    try:
        p = Path(raw_path).expanduser().resolve(strict=False)
    except Exception:
        return True, "Invalid path"

    s = str(p)
    if s in BLOCKED_EXACT_PATHS or s.startswith("/etc/sudoers.d/"):
        return True, "System credential file is protected by Goshawk Privacy Shield"

    parts_lower = [part.lower() for part in p.parts]
    for seg in BLOCKED_PATH_SEGMENTS:
        if seg in parts_lower:
            return True, f"Directory '{seg}' is blocked by Goshawk Privacy Shield"

    name_lower = p.name.lower()
    if name_lower in BLOCKED_FILENAMES or name_lower.startswith(".env."):
        return True, f"Sensitive file '{p.name}' is blocked by Goshawk Privacy Shield"

    if p.suffix.lower() in BLOCKED_EXTENSIONS:
        return True, f"Private key/certificate file '{p.name}' is blocked by Goshawk Privacy Shield"

    # Block Chromium/Brave/Firefox user profile credential files
    if any(b in parts_lower for b in ("brave-browser", "chromium", "google-chrome", "mozilla", "firefox")):
        if any(tok in name_lower for tok in ("login", "cookie", "key", "cert", "local state", "preferences")):
            return True, "Browser profile security data is blocked by Goshawk Privacy Shield"

    return False, ""


def _run_argv(argv: list[str], timeout: float = 12.0, cwd: str | None = None) -> tuple[int, str]:
    try:
        proc = subprocess.run(
            argv,
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=cwd,
            check=False,
        )
        out = (proc.stdout or "") + (("\n" + proc.stderr) if proc.stderr else "")
        return proc.returncode, out.strip()
    except FileNotFoundError:
        return 127, f"Command not found: {argv[0]}"
    except subprocess.TimeoutExpired:
        return 124, f"Command timed out after {timeout}s"
    except Exception as exc:
        return 1, f"Execution error: {exc}"


def is_live_usb_environment() -> bool:
    """Detect whether we are booted from a Goshawk / Arch Live USB environment."""
    if Path("/run/archiso").exists():
        return True
    if Path("/run/live").exists():
        return True
    try:
        rc, out = _run_argv(["findmnt", "-n", "-o", "FSTYPE,SOURCE", "/"], timeout=3.0)
        if rc == 0 and any(tok in out.lower() for tok in ("overlay", "airootfs", "tmpfs", "squashfs")):
            return True
    except Exception:
        pass
    try:
        hostname = platform.node().lower()
        if "live" in hostname or hostname == "archiso":
            return True
    except Exception:
        pass
    return False


def get_system_overview() -> dict[str, Any]:
    """Gather a safe, read-only system health summary (OS, kernel, Live USB mode, memory, failed units)."""
    os_name = "Linux"
    os_release = Path("/etc/os-release")
    if os_release.is_file():
        for line in os_release.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("PRETTY_NAME="):
                os_name = line.split("=", 1)[1].strip().strip('"')
                break

    kernel = platform.release()
    arch = platform.machine()
    live_usb = is_live_usb_environment()

    # Memory summary from /proc/meminfo
    mem_total_gb = 0.0
    mem_avail_gb = 0.0
    meminfo = Path("/proc/meminfo")
    if meminfo.is_file():
        kv: dict[str, int] = {}
        for line in meminfo.read_text(encoding="utf-8", errors="ignore").splitlines():
            parts = line.split()
            if len(parts) >= 2 and parts[1].isdigit():
                kv[parts[0].rstrip(":")] = int(parts[1])
        mem_total_gb = round(kv.get("MemTotal", 0) / (1024 * 1024), 1)
        mem_avail_gb = round(kv.get("MemAvailable", 0) / (1024 * 1024), 1)

    # Root disk usage
    disk_summary = ""
    try:
        usage = shutil.disk_usage("/")
        used_gb = round(usage.used / (1024 ** 3), 1)
        total_gb = round(usage.total / (1024 ** 3), 1)
        pct = round((usage.used / max(1, usage.total)) * 100)
        disk_summary = f"{used_gb} / {total_gb} GB ({pct}%)"
    except OSError:
        pass

    # Failed systemd units
    failed_units: list[str] = []
    if shutil.which("systemctl"):
        rc, out = _run_argv(["systemctl", "--failed", "--no-legend", "--plain"], timeout=4.0)
        if rc == 0 and out:
            for line in out.splitlines():
                tok = line.strip().split()
                if tok:
                    failed_units.append(tok[0])

    # Check running kernel vs installed modules directory
    modules_dir = Path("/usr/lib/modules")
    installed_kernels = sorted([p.name for p in modules_dir.iterdir() if p.is_dir()]) if modules_dir.is_dir() else []
    kernel_module_mismatch = bool(installed_kernels) and (kernel not in installed_kernels)

    return {
        "os_name": os_name,
        "hostname": platform.node(),
        "kernel": kernel,
        "arch": arch,
        "is_live_usb": live_usb,
        "desktop": os.environ.get("XDG_CURRENT_DESKTOP", "KDE"),
        "session_type": os.environ.get("XDG_SESSION_TYPE", "wayland"),
        "mem_total_gb": mem_total_gb,
        "mem_avail_gb": mem_avail_gb,
        "root_disk": disk_summary,
        "failed_units": failed_units,
        "installed_kernels": installed_kernels,
        "kernel_module_mismatch": kernel_module_mismatch,
        "has_pkexec": bool(shutil.which("pkexec")),
        "has_timeshift": bool(shutil.which("timeshift")),
        "has_btrfs": bool(shutil.which("btrfs")),
        "apps_dir": str(APPS_ROOT),
        "rescue_mounted": RESCUE_MOUNT_ROOT.is_dir() and any(RESCUE_MOUNT_ROOT.iterdir()) if RESCUE_MOUNT_ROOT.is_dir() else False,
    }


def list_disks_and_partitions() -> dict[str, Any]:
    """List block devices and auto-identify candidate Goshawk Btrfs & EFI boot partitions."""
    rc, raw_json = _run_argv(
        ["lsblk", "-J", "-o", "NAME,PATH,TYPE,SIZE,FSTYPE,LABEL,UUID,MOUNTPOINTS"],
        timeout=5.0,
    )
    rc_txt, text_table = _run_argv(
        ["lsblk", "-o", "NAME,SIZE,FSTYPE,LABEL,UUID,FSAVAIL,FSUSE%,MOUNTPOINTS"],
        timeout=5.0,
    )
    devices: list[dict[str, Any]] = []
    candidates: list[dict[str, Any]] = []

    if rc == 0 and raw_json:
        try:
            parsed = json.loads(raw_json)
            devices = parsed.get("blockdevices", [])
        except Exception:
            pass

    def walk(nodes: list[dict[str, Any]], parent_disk: str = "") -> None:
        for node in nodes:
            ntype = node.get("type") or ""
            dname = node.get("name") or ""
            cur_disk = dname if ntype == "disk" else parent_disk
            fstype = (node.get("fstype") or "").lower()
            mounts = [m for m in (node.get("mountpoints") or []) if m]
            if ntype == "part" and fstype in ("btrfs", "ext4", "vfat"):
                candidates.append(
                    {
                        "disk": cur_disk,
                        "name": dname,
                        "path": node.get("path") or f"/dev/{dname}",
                        "size": node.get("size") or "",
                        "fstype": fstype,
                        "label": node.get("label") or "",
                        "uuid": node.get("uuid") or "",
                        "mountpoints": mounts,
                        "role_hint": "efi_boot" if fstype == "vfat" else ("btrfs_root" if fstype == "btrfs" else "linux_root"),
                    }
                )
            if node.get("children"):
                walk(node["children"], cur_disk)

    walk(devices)
    return {
        "ok": rc_txt == 0,
        "table": text_table[:12000],
        "partitions": candidates,
    }


def inspect_boot_logs(
    lines: int = 80,
    priority: int = 4,
    boot_offset: int = 0,
    journal_dir: str = "",
) -> dict[str, Any]:
    """Read systemd journal logs (live system or offline mounted rescue partition)."""
    if not shutil.which("journalctl"):
        return {"ok": False, "output": "journalctl is not available on this system"}
    n = max(10, min(250, int(lines)))
    prio = max(0, min(7, int(priority)))
    boot_val = max(-10, min(0, int(boot_offset)))

    argv = ["journalctl", "--no-pager", "-n", str(n), "-p", str(prio), "-b", str(boot_val)]
    if journal_dir:
        p = Path(journal_dir).expanduser().resolve(strict=False)
        blocked, reason = is_sensitive_path(p)
        if blocked:
            return {"ok": False, "output": reason}
        if not p.is_dir():
            return {"ok": False, "output": f"Journal directory not found: {p}"}
        argv = ["journalctl", "-D", str(p), "--no-pager", "-n", str(n), "-p", str(prio), "-b", str(boot_val)]

    rc, out = _run_argv(argv, timeout=10.0)
    return {
        "ok": rc == 0,
        "command": " ".join(argv),
        "output": out[:16000] if out else "(No matching journal entries)",
    }


def list_failed_services() -> dict[str, Any]:
    if not shutil.which("systemctl"):
        return {"ok": False, "output": "systemctl not available"}
    rc, out = _run_argv(["systemctl", "--failed", "--no-pager"], timeout=6.0)
    return {"ok": rc == 0, "output": out[:8000] or "No failed systemd units."}


def check_kernel_and_boot_health(root_prefix: str = "/") -> dict[str, Any]:
    """Check installed kernel modules vs running kernel & /boot loader entries (catches boot sync failures)."""
    base = Path(root_prefix).expanduser().resolve(strict=False)
    mod_dir = base / "usr" / "lib" / "modules"
    boot_dir = base / "boot"
    fstab_file = base / "etc" / "fstab"

    modules: list[str] = []
    if mod_dir.is_dir():
        try:
            modules = sorted([p.name for p in mod_dir.iterdir() if p.is_dir()])
        except OSError:
            modules = []

    boot_access = "readable"
    boot_note = ""
    boot_entries: list[str] = []
    boot_files: list[str] = []

    loader_entries = boot_dir / "loader" / "entries"
    try:
        if loader_entries.is_dir():
            boot_entries = sorted([p.name for p in loader_entries.iterdir() if p.is_file()])
    except PermissionError:
        boot_access = "restricted_root_only"
    except OSError:
        pass

    if boot_dir.is_dir():
        try:
            boot_files = sorted([p.name for p in boot_dir.iterdir() if p.is_file()])[:30]
        except PermissionError:
            boot_access = "restricted_root_only"
            boot_note = (
                "/boot is mounted with root-only permissions (normal UEFI systemd-boot umask=0077 "
                "security hardening). Checked /boot mount status, kernel module sync, and /etc/fstab instead."
            )
        except OSError as exc:
            boot_access = "unreadable"
            boot_note = f"Could not list {boot_dir}: {exc}"
    else:
        boot_access = "missing"

    boot_mount = ""
    kernel_cmdline = ""
    if str(base) == "/":
        if shutil.which("findmnt"):
            rc, out = _run_argv(["findmnt", "-no", "SOURCE,FSTYPE,OPTIONS", "--target", "/boot"], timeout=4.0)
            if rc == 0 and out:
                boot_mount = out.strip()
        try:
            cmdline_path = Path("/proc/cmdline")
            if cmdline_path.is_file():
                kernel_cmdline = cmdline_path.read_text(encoding="utf-8", errors="ignore").strip()[:500]
        except OSError:
            pass

    fstab_preview = ""
    if fstab_file.is_file():
        try:
            fstab_preview = fstab_file.read_text(encoding="utf-8", errors="ignore")[:3000]
        except OSError:
            pass

    running_kernel = platform.release()
    return {
        "ok": True,
        "root_prefix": str(base),
        "running_kernel": running_kernel,
        "running_kernel_modules_present": running_kernel in modules,
        "installed_modules": modules,
        "boot_access": boot_access,
        "boot_note": boot_note,
        "boot_mount": boot_mount,
        "kernel_cmdline": kernel_cmdline,
        "boot_files": boot_files,
        "systemd_boot_entries": boot_entries,
        "fstab": fstab_preview,
    }


def list_btrfs_snapshots() -> dict[str, Any]:
    out_parts: list[str] = []
    if shutil.which("timeshift"):
        rc, out = _run_argv(["timeshift", "--list"], timeout=8.0)
        if out:
            out_parts.append(f"=== Timeshift ===\n{out}")
    ts_dir = Path("/run/timeshift")
    if ts_dir.is_dir():
        out_parts.append("Timeshift runtime directory present.")
    if RESCUE_MOUNT_ROOT.is_dir():
        ts_rescue = RESCUE_MOUNT_ROOT / "timeshift-btrfs" / "snapshots"
        try:
            if ts_rescue.is_dir():
                snaps = sorted([p.name for p in ts_rescue.iterdir()])
                out_parts.append(f"=== Rescue Partition Snapshots ===\n" + ("\n".join(snaps) or "(none)"))
        except OSError:
            out_parts.append("Rescue snapshot directory requires admin access to list.")
    return {"ok": True, "output": "\n\n".join(out_parts)[:10000] or "No local Timeshift/Btrfs snapshot list readable without admin rights."}


def check_installed_packages(query: str = "") -> dict[str, Any]:
    if not shutil.which("pacman"):
        return {"ok": False, "output": "pacman is not available on this system"}
    clean_q = re.sub(r"[^a-zA-Z0-9._+-]", "", (query or "").strip())[:64]
    argv = ["pacman", "-Qs", clean_q] if clean_q else ["pacman", "-Qe"]
    rc, out = _run_argv(argv, timeout=8.0)
    lines = out.splitlines()
    if len(lines) > 120:
        out = "\n".join(lines[:120]) + f"\n... ({len(lines) - 120} more lines truncated)"
    return {"ok": rc == 0, "output": out[:12000] or "No matching packages found."}


def read_text_file(raw_path: str, start_line: int = 1, max_lines: int = 180) -> dict[str, Any]:
    blocked, reason = is_sensitive_path(raw_path)
    if blocked:
        return {"ok": False, "error": reason}
    p = Path(raw_path).expanduser().resolve(strict=False)
    if not p.is_file():
        return {"ok": False, "error": f"File not found: {p}"}
    try:
        st = p.stat()
        if st.st_size > 2 * 1024 * 1024:
            return {"ok": False, "error": f"File is too large ({st.st_size} bytes) to read directly"}
        text = p.read_text(encoding="utf-8", errors="replace")
        all_lines = text.splitlines()
        s = max(1, int(start_line))
        m = max(1, min(300, int(max_lines)))
        slice_lines = all_lines[s - 1 : s - 1 + m]
        numbered = "\n".join(f"{s + idx}: {line}" for idx, line in enumerate(slice_lines))
        return {
            "ok": True,
            "path": str(p),
            "total_lines": len(all_lines),
            "start_line": s,
            "end_line": min(len(all_lines), s - 1 + len(slice_lines)),
            "content": numbered[:18000],
        }
    except OSError as exc:
        return {"ok": False, "error": f"Unable to read file: {exc}"}


def list_directory(raw_path: str) -> dict[str, Any]:
    blocked, reason = is_sensitive_path(raw_path)
    if blocked:
        return {"ok": False, "error": reason}
    p = Path(raw_path).expanduser().resolve(strict=False)
    if not p.is_dir():
        return {"ok": False, "error": f"Directory not found: {p}"}
    entries: list[dict[str, Any]] = []
    try:
        for child in sorted(p.iterdir(), key=lambda x: (not x.is_dir(), x.name.lower()))[:150]:
            b, _ = is_sensitive_path(child)
            if b:
                continue
            try:
                is_dir = child.is_dir()
                size = 0 if is_dir else child.stat().st_size
            except OSError:
                is_dir = False
                size = 0
            entries.append({"name": child.name, "path": str(child), "is_dir": is_dir, "size": size})
        return {"ok": True, "path": str(p), "entries": entries}
    except OSError as exc:
        return {"ok": False, "error": f"Unable to list directory: {exc}"}


def search_files(directory: str, pattern: str) -> dict[str, Any]:
    blocked, reason = is_sensitive_path(directory)
    if blocked:
        return {"ok": False, "error": reason}
    root = Path(directory).expanduser().resolve(strict=False)
    if not root.is_dir():
        return {"ok": False, "error": f"Directory not found: {root}"}
    pat = (pattern or "").strip()[:120]
    if not pat:
        return {"ok": False, "error": "Search pattern cannot be empty"}
    try:
        rx = re.compile(pat, re.IGNORECASE)
    except re.error:
        rx = re.compile(re.escape(pat), re.IGNORECASE)

    matches: list[dict[str, Any]] = []
    skip_dirs = {".git", "node_modules", "__pycache__", ".venv", "dist", "build", ".cache"}
    scanned = 0
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in skip_dirs and not is_sensitive_path(Path(dirpath) / d)[0]]
        for fname in filenames:
            if scanned >= 400 or len(matches) >= 50:
                break
            fpath = Path(dirpath) / fname
            if is_sensitive_path(fpath)[0]:
                continue
            try:
                if fpath.stat().st_size > 512 * 1024:
                    continue
                scanned += 1
                text = fpath.read_text(encoding="utf-8", errors="ignore")
                for idx, line in enumerate(text.splitlines(), 1):
                    if rx.search(line):
                        matches.append({"path": str(fpath), "line": idx, "text": line.strip()[:180]})
                        if len(matches) >= 50:
                            break
            except OSError:
                continue
    return {"ok": True, "directory": str(root), "matches": matches}


def list_builder_apps() -> list[dict[str, Any]]:
    """List user-built local Goshawk apps inside ~/GoshawkApps."""
    APPS_ROOT.mkdir(parents=True, exist_ok=True)
    apps: list[dict[str, Any]] = []
    for child in sorted(APPS_ROOT.iterdir(), key=lambda p: p.stat().st_mtime if p.exists() else 0, reverse=True):
        if not child.is_dir() or child.name.startswith("."):
            continue
        files: list[str] = []
        for sub in sorted(child.rglob("*")):
            if any(part in {"node_modules", "__pycache__", ".git", "dist"} for part in sub.parts):
                continue
            if sub.is_file():
                files.append(str(sub.relative_to(child)))
            if len(files) >= 40:
                break
        launcher = None
        for cand in (child / "run.sh", child / "start.sh", child / "install.sh", child / f"{child.name}.py"):
            if cand.is_file():
                launcher = str(cand)
                break
        apps.append(
            {
                "name": child.name,
                "path": str(child),
                "file_count": len(files),
                "files": files[:25],
                "launcher": launcher,
                "updated_at": int(child.stat().st_mtime),
            }
        )
    return apps


def launch_builder_app(app_name: str) -> dict[str, Any]:
    """Safely launch a built app strictly confined to ~/GoshawkApps/<app_name>."""
    clean = re.sub(r"[^a-zA-Z0-9._-]", "", (app_name or "").strip())
    if not clean or clean in (".", ".."):
        return {"ok": False, "error": "Invalid app name"}
    base = APPS_ROOT.resolve()
    target = (base / clean).resolve()
    if not str(target).startswith(str(base) + os.sep) or not target.is_dir():
        return {"ok": False, "error": "App project not found in ~/GoshawkApps"}

    for script_name in ("run.sh", "start.sh"):
        script = target / script_name
        if script.is_file():
            os.chmod(script, script.stat().st_mode | stat.S_IXUSR)
            subprocess.Popen(["bash", str(script)], cwd=str(target), start_new_session=True)
            return {"ok": True, "message": f"Launched {clean} via {script_name}"}

    py_entry = target / f"{clean}.py"
    if py_entry.is_file():
        subprocess.Popen(["python3", str(py_entry)], cwd=str(target), start_new_session=True)
        return {"ok": True, "message": f"Launched {clean} via {py_entry.name}"}

    # Fallback: check if installed in ~/.local/bin or /usr/local/bin
    installed_bin = shutil.which(clean)
    if installed_bin:
        subprocess.Popen([installed_bin], start_new_session=True)
        return {"ok": True, "message": f"Launched {clean} ({installed_bin})"}

    return {"ok": False, "error": f"No run.sh, start.sh, or installed binary found for {clean}"}


# ---------------------------------------------------------------------------
# Approved Execution Helpers (ONLY called after explicit user clicks Approve)
# ---------------------------------------------------------------------------

def take_pre_change_snapshot(label: str) -> tuple[bool, str]:
    """Attempt a quick Timeshift Btrfs snapshot before running an approved admin command."""
    if is_live_usb_environment():
        return False, "Skipped automatic snapshot (running in Live USB session)."
    if not shutil.which("timeshift"):
        return False, "Timeshift not installed; proceeding without pre-change snapshot."
    safe_comment = re.sub(r"[^a-zA-Z0-9 _.:-]", "", label)[:60] or "Merlin Assistant pre-change"
    argv = ["timeshift", "--create", "--comments", f"Merlin Assistant: {safe_comment}", "--tags", "O"]
    if os.geteuid() != 0:
        if not shutil.which("pkexec"):
            return False, "pkexec unavailable for snapshot."
        argv = ["pkexec", *argv]
    rc, out = _run_argv(argv, timeout=45.0)
    return rc == 0, out[:1500]


def execute_approved_command(
    command: str,
    requires_admin: bool = False,
    take_snapshot: bool = False,
    snapshot_label: str = "Admin repair",
    cwd: str | None = None,
) -> dict[str, Any]:
    """Execute a command that the user explicitly reviewed and approved in the UI."""
    cmd = (command or "").strip()
    if not cmd:
        return {"ok": False, "exit_code": 1, "output": "Empty command", "snapshot_taken": False}

    snapshot_taken = False
    snapshot_note = ""
    if requires_admin and take_snapshot:
        snapshot_taken, snap_out = take_pre_change_snapshot(snapshot_label)
        snapshot_note = f"[Pre-change snapshot: {'created' if snapshot_taken else 'skipped'}]\n"
        if snap_out and not snapshot_taken:
            snapshot_note += f"{snap_out}\n"

    run_cwd = str(Path(cwd).expanduser()) if cwd and Path(cwd).expanduser().is_dir() else str(Path.home())

    if requires_admin and os.geteuid() != 0:
        if shutil.which("pkexec"):
            argv = ["pkexec", "bash", "-lc", cmd]
        else:
            return {
                "ok": False,
                "exit_code": 127,
                "output": "pkexec (Polkit) is not available to elevate privileges.",
                "snapshot_taken": snapshot_taken,
            }
    else:
        argv = ["bash", "-lc", cmd]

    rc, out = _run_argv(argv, timeout=180.0, cwd=run_cwd)
    combined = (snapshot_note + out).strip()
    return {
        "ok": rc == 0,
        "exit_code": rc,
        "output": combined[:24000] or "(Command completed with no output)",
        "snapshot_taken": snapshot_taken,
    }


def execute_approved_write_file(
    raw_path: str,
    content: str,
    requires_admin: bool = False,
    make_executable: bool = False,
) -> dict[str, Any]:
    """Write a file that the user explicitly reviewed and approved in the UI."""
    blocked, reason = is_sensitive_path(raw_path)
    if blocked:
        return {"ok": False, "exit_code": 1, "output": reason}

    target = Path(raw_path).expanduser().resolve(strict=False)
    home_resolved = Path.home().resolve()
    inside_home = str(target).startswith(str(home_resolved) + os.sep)

    if inside_home and not requires_admin:
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(content, encoding="utf-8")
            if make_executable:
                os.chmod(target, target.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
            return {"ok": True, "exit_code": 0, "output": f"Wrote {len(content.encode('utf-8'))} bytes to {target}"}
        except OSError as exc:
            return {"ok": False, "exit_code": 1, "output": f"Write failed: {exc}"}

    # System path write via pkexec python helper (avoids shell quoting bugs)
    if os.geteuid() != 0 and not shutil.which("pkexec"):
        return {"ok": False, "exit_code": 127, "output": "pkexec is required to write to system paths"}

    helper_code = (
        "import os, sys, stat\n"
        "from pathlib import Path\n"
        "target = Path(sys.argv[1])\n"
        "make_exec = sys.argv[2] == '1'\n"
        "data = sys.stdin.buffer.read()\n"
        "target.parent.mkdir(parents=True, exist_ok=True)\n"
        "target.write_bytes(data)\n"
        "if make_exec:\n"
        "    os.chmod(target, target.stat().st_mode | 0o755)\n"
        "print(f'Wrote {len(data)} bytes to {target}')\n"
    )
    argv = (
        ["pkexec", "python3", "-c", helper_code, str(target), "1" if make_executable else "0"]
        if os.geteuid() != 0
        else ["python3", "-c", helper_code, str(target), "1" if make_executable else "0"]
    )
    try:
        proc = subprocess.run(
            argv,
            input=content.encode("utf-8"),
            capture_output=True,
            timeout=60.0,
            check=False,
        )
        out = (proc.stdout.decode("utf-8", errors="replace") + "\n" + proc.stderr.decode("utf-8", errors="replace")).strip()
        return {"ok": proc.returncode == 0, "exit_code": proc.returncode, "output": out[:8000]}
    except Exception as exc:
        return {"ok": False, "exit_code": 1, "output": f"Elevated write failed: {exc}"}


def execute_approved_mount_rescue(root_device: str, boot_device: str = "") -> dict[str, Any]:
    """Mount an installed Goshawk Btrfs/ext4 root partition (read-only) for Live-USB diagnostics."""
    if not re.match(r"^/dev/[a-zA-Z0-9._-]+$", root_device or ""):
        return {"ok": False, "exit_code": 1, "output": f"Invalid root device path: {root_device}"}
    if boot_device and not re.match(r"^/dev/[a-zA-Z0-9._-]+$", boot_device):
        return {"ok": False, "exit_code": 1, "output": f"Invalid boot device path: {boot_device}"}

    lines = [
        f"mkdir -p {RESCUE_MOUNT_ROOT} {RESCUE_MOUNT_ROOT}-boot",
        f"mountpoint -q {RESCUE_MOUNT_ROOT} || mount -o ro {root_device} {RESCUE_MOUNT_ROOT}",
        f"ls -la {RESCUE_MOUNT_ROOT}",
    ]
    if boot_device:
        lines.append(f"mountpoint -q {RESCUE_MOUNT_ROOT}-boot || mount -o ro {boot_device} {RESCUE_MOUNT_ROOT}-boot")
        lines.append(f"ls -la {RESCUE_MOUNT_ROOT}-boot")
    cmd = " && ".join(lines)
    return execute_approved_command(cmd, requires_admin=True, take_snapshot=False, snapshot_label="Mount rescue target")


# ---------------------------------------------------------------------------
# Gemini Function Declarations & Read-Only Dispatcher
# ---------------------------------------------------------------------------

READ_ONLY_TOOL_NAMES = {
    "get_system_overview",
    "list_disks_and_partitions",
    "inspect_boot_logs",
    "list_failed_services",
    "check_kernel_and_boot_health",
    "list_btrfs_snapshots",
    "check_installed_packages",
    "read_file",
    "list_directory",
    "search_files",
    "list_builder_apps",
}

APPROVAL_TOOL_NAMES = {
    "propose_shell_command",
    "propose_write_file",
    "propose_mount_rescue_target",
}


def get_gemini_function_declarations() -> list[dict[str, Any]]:
    return [
        {
            "name": "get_system_overview",
            "description": "Read-only summary of Goshawk OS: OS name, kernel version, whether booted from Live USB, memory, root disk usage, failed systemd units, and kernel-vs-modules sync status.",
        },
        {
            "name": "list_disks_and_partitions",
            "description": "Read-only lsblk listing of all drives, partitions, filesystems (btrfs/vfat/ext4), UUIDs, and mount points. Essential for Live USB boot rescue.",
        },
        {
            "name": "inspect_boot_logs",
            "description": "Read-only systemd journal inspection (journalctl). Supports reading the current boot, previous failed boot (boot_offset=-1), or an offline mounted Goshawk rescue journal directory (e.g. /mnt/goshawk-rescue/@log/journal).",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "lines": {"type": "INTEGER", "description": "Number of recent log lines (10-250, default 80)."},
                    "priority": {"type": "INTEGER", "description": "Max journal priority 0-7 (3=err, 4=warning, 6=info). Default 4."},
                    "boot_offset": {"type": "INTEGER", "description": "Boot offset: 0 for current boot, -1 for previous boot."},
                    "journal_dir": {"type": "STRING", "description": "Optional offline journal directory path on a mounted rescue partition."},
                },
            },
        },
        {
            "name": "list_failed_services",
            "description": "Read-only list of failed systemd services (systemctl --failed).",
        },
        {
            "name": "check_kernel_and_boot_health",
            "description": "Read-only check comparing running kernel against /usr/lib/modules, /boot files, systemd-boot loader entries, and /etc/fstab. Pass root_prefix='/mnt/goshawk-rescue/@' when inspecting an offline mounted Goshawk OS.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "root_prefix": {"type": "STRING", "description": "Root filesystem prefix (default '/')."},
                },
            },
        },
        {
            "name": "list_btrfs_snapshots",
            "description": "Read-only list of available Timeshift / Btrfs snapshots.",
        },
        {
            "name": "check_installed_packages",
            "description": "Read-only pacman package query (pacman -Qs <query>).",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "query": {"type": "STRING", "description": "Package keyword to search (e.g. 'linux-cachyos', 'nvidia', 'pipewire')."},
                },
            },
        },
        {
            "name": "read_file",
            "description": "Read a text file (config, log, source code). Private keys, passwords, and browser credentials are automatically blocked.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "path": {"type": "STRING", "description": "Absolute or ~/ file path."},
                    "start_line": {"type": "INTEGER", "description": "1-based start line (default 1)."},
                    "max_lines": {"type": "INTEGER", "description": "Max lines to read (default 180)."},
                },
                "required": ["path"],
            },
        },
        {
            "name": "list_directory",
            "description": "List files and folders inside a directory (skips protected credential folders).",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "path": {"type": "STRING", "description": "Directory path."},
                },
                "required": ["path"],
            },
        },
        {
            "name": "search_files",
            "description": "Search for a text or regex pattern across files in a directory.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "directory": {"type": "STRING", "description": "Directory to search inside."},
                    "pattern": {"type": "STRING", "description": "Text or regex pattern."},
                },
                "required": ["directory", "pattern"],
            },
        },
        {
            "name": "list_builder_apps",
            "description": "List local apps built inside ~/GoshawkApps.",
        },
        {
            "name": "propose_shell_command",
            "description": "Propose a shell command for the user to review and explicitly approve before running. Use requires_admin=true for root/system fixes (runs via KDE Polkit pkexec with optional automatic Btrfs snapshot). NEVER run destructive disk-wiping commands unless explicitly requested.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "command": {"type": "STRING", "description": "Exact bash command to run upon approval."},
                    "description": {"type": "STRING", "description": "Clear plain-English explanation of what this command does and why."},
                    "requires_admin": {"type": "BOOLEAN", "description": "True if root/admin privileges (pkexec) are needed."},
                    "take_snapshot_first": {"type": "BOOLEAN", "description": "True to offer a pre-change Timeshift/Btrfs snapshot before running."},
                    "cwd": {"type": "STRING", "description": "Optional working directory."},
                },
                "required": ["command", "description", "requires_admin"],
            },
        },
        {
            "name": "propose_write_file",
            "description": "Propose creating or updating a file (source code in ~/GoshawkApps, desktop launcher, or system config). User reviews and clicks Approve before anything is written.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "path": {"type": "STRING", "description": "Target file path (use ~/GoshawkApps/<app-name>/... when building new apps)."},
                    "content": {"type": "STRING", "description": "Complete file contents."},
                    "description": {"type": "STRING", "description": "Plain-English summary of what this file does."},
                    "requires_admin": {"type": "BOOLEAN", "description": "True if writing outside the user's home folder."},
                    "make_executable": {"type": "BOOLEAN", "description": "True for scripts/launchers (chmod +x)."},
                },
                "required": ["path", "content", "description"],
            },
        },
        {
            "name": "propose_mount_rescue_target",
            "description": "Live USB Rescue tool: propose mounting an installed Goshawk OS Btrfs/ext4 root partition and optional EFI /boot partition read-only under /mnt/goshawk-rescue so you can inspect its boot logs and fstab.",
            "parameters": {
                "type": "OBJECT",
                "properties": {
                    "root_device": {"type": "STRING", "description": "Block device path, e.g. /dev/nvme1n1p2."},
                    "boot_device": {"type": "STRING", "description": "Optional EFI/boot partition path, e.g. /dev/nvme1n1p1."},
                    "description": {"type": "STRING", "description": "Plain-English explanation for the user."},
                },
                "required": ["root_device", "description"],
            },
        },
    ]


def dispatch_read_only_tool(name: str, args: dict[str, Any]) -> dict[str, Any]:
    try:
        if name == "get_system_overview":
            return get_system_overview()
        if name == "list_disks_and_partitions":
            return list_disks_and_partitions()
        if name == "inspect_boot_logs":
            return inspect_boot_logs(
                lines=int(args.get("lines") or 80),
                priority=int(args.get("priority") if args.get("priority") is not None else 4),
                boot_offset=int(args.get("boot_offset") or 0),
                journal_dir=str(args.get("journal_dir") or ""),
            )
        if name == "list_failed_services":
            return list_failed_services()
        if name == "check_kernel_and_boot_health":
            return check_kernel_and_boot_health(str(args.get("root_prefix") or "/"))
        if name == "list_btrfs_snapshots":
            return list_btrfs_snapshots()
        if name == "check_installed_packages":
            return check_installed_packages(str(args.get("query") or ""))
        if name == "read_file":
            return read_text_file(
                str(args.get("path") or ""),
                start_line=int(args.get("start_line") or 1),
                max_lines=int(args.get("max_lines") or 180),
            )
        if name == "list_directory":
            return list_directory(str(args.get("path") or ""))
        if name == "search_files":
            return search_files(str(args.get("directory") or ""), str(args.get("pattern") or ""))
        if name == "list_builder_apps":
            return {"apps": list_builder_apps()}
        return {"ok": False, "error": f"Unknown read-only tool: {name}"}
    except OSError as exc:
        return {"ok": False, "error": f"Read-only tool {name} hit a filesystem/permission limit: {exc}"}
