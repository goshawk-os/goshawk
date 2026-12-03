#!/usr/bin/env python3
"""Aegis Browser Self-Updater — Keeps Firefox engine, hardening rules, theme & firewall up to date.

Zero telemetry: only queries https://goshawk-os.com/api/goshawk/aegis-version (plain GET)
and local Arch/CachyOS pacman metadata when checking for updates.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
import urllib.request
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

import aegis_core as core

CACHE_DIR = Path(os.environ.get("XDG_CACHE_HOME") or (Path.home() / ".cache")) / "aegis"
STAMP_FILE = CACHE_DIR / "last_update_check"
CHECK_INTERVAL_SEC = 24 * 3600


def _parse_semver(v: str) -> tuple[int, ...]:
    nums = []
    for part in str(v or "0").strip().lstrip("v").split("."):
        digits = "".join(ch for ch in part if ch.isdigit())
        nums.append(int(digits) if digits else 0)
    return tuple(nums or [0])


def get_installed_firefox_version() -> str:
    ff = shutil.which("firefox")
    if not ff:
        return "Not installed"
    try:
        res = subprocess.run([ff, "--version"], capture_output=True, text=True, timeout=5)
        if res.returncode == 0 and res.stdout.strip():
            return res.stdout.strip().replace("Mozilla Firefox ", "")
    except Exception:
        pass
    return "Installed"


def check_firefox_package_update() -> tuple[bool, str]:
    """Check if Arch/CachyOS repos have a newer firefox package available."""
    if not shutil.which("pacman"):
        return False, ""
    if shutil.which("checkupdates"):
        try:
            res = subprocess.run(["checkupdates"], capture_output=True, text=True, timeout=20)
            for ln in res.stdout.splitlines():
                if ln.startswith("firefox "):
                    return True, ln.strip()
        except Exception:
            pass
    try:
        res = subprocess.run(["pacman", "-Qu", "firefox"], capture_output=True, text=True, timeout=8)
        if res.returncode == 0 and res.stdout.strip():
            return True, res.stdout.strip().splitlines()[0]
    except Exception:
        pass
    return False, ""


def check_remote_aegis_version(origin: str) -> tuple[bool, str]:
    """Check https://goshawk-os.com/api/goshawk/aegis-version for newer Aegis config/UI release."""
    url = origin.rstrip("/") + "/api/goshawk/aegis-version"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": f"Aegis/{core.AEGIS_VERSION}"})
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8", errors="ignore"))
        remote_ver = str(data.get("version") or "").strip()
        if remote_ver and _parse_semver(remote_ver) > _parse_semver(core.AEGIS_VERSION):
            return True, remote_ver
        return False, remote_ver or core.AEGIS_VERSION
    except Exception:
        return False, core.AEGIS_VERSION


def check_all_updates() -> dict[str, Any]:
    cfg = core.load_config()
    origin = str(cfg.get("update_origin") or "https://goshawk-os.com")
    ff_has_upd, ff_detail = check_firefox_package_update()
    phx_has_upd, remote_ver = check_remote_aegis_version(origin)
    return {
        "aegis_current": core.AEGIS_VERSION,
        "aegis_latest": remote_ver,
        "aegis_update_available": phx_has_upd,
        "firefox_current": get_installed_firefox_version(),
        "firefox_update_available": ff_has_upd,
        "firefox_update_detail": ff_detail,
        "any_update": phx_has_upd or ff_has_upd,
    }


def apply_updates(
    update_aegis: bool = True,
    update_firefox: bool = True,
    log_cb=None,
) -> tuple[bool, str]:
    """Download and apply Aegis bundle and/or Firefox engine updates safely."""
    def log(msg: str) -> None:
        if log_cb:
            log_cb(msg)
        else:
            print(msg, flush=True)

    cfg = core.load_config()
    origin = str(cfg.get("update_origin") or "https://goshawk-os.com").rstrip("/")
    updated_parts: list[str] = []

    if update_aegis:
        tar_url = f"{origin}/download/aegis.tar.gz"
        log(f"Downloading latest Aegis package from {tar_url}…")
        tmp_dir = Path(tempfile.mkdtemp(prefix="aegis-update-"))
        try:
            tar_file = tmp_dir / "aegis.tar.gz"
            req = urllib.request.Request(tar_url, headers={"User-Agent": f"Aegis/{core.AEGIS_VERSION}"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                tar_file.write_bytes(resp.read())

            with tarfile.open(tar_file, "r:gz") as tf:
                # Safe extraction check (prevent path traversal)
                for member in tf.getmembers():
                    dest = (tmp_dir / member.name).resolve()
                    if not str(dest).startswith(str(tmp_dir.resolve())):
                        raise RuntimeError("Unsafe path in update archive.")
                tf.extractall(tmp_dir)

            installer = tmp_dir / "aegis" / "install-aegis.sh"
            if not installer.is_file():
                raise RuntimeError("install-aegis.sh missing in downloaded package.")

            is_system = Path("/usr/local/lib/aegis/aegis_core.py").is_file()
            if is_system and os.geteuid() != 0:
                if shutil.which("pkexec"):
                    cmd = ["pkexec", "bash", str(installer), "--system", "--upgrade"]
                elif shutil.which("sudo"):
                    cmd = ["sudo", "bash", str(installer), "--system", "--upgrade"]
                else:
                    cmd = ["bash", str(installer), "--upgrade"]
            else:
                cmd = ["bash", str(installer), "--upgrade"]
                if is_system:
                    cmd.append("--system")

            log("Installing updated Aegis hardening, themes & Extensions Firewall…")
            res = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
            if res.returncode != 0:
                return False, f"Aegis update failed: {res.stderr.strip() or res.stdout.strip()}"
            updated_parts.append("Aegis Browser")
        except Exception as exc:
            return False, f"Could not update Aegis package: {exc}"
        finally:
            shutil.rmtree(tmp_dir, ignore_errors=True)

    if update_firefox and shutil.which("pacman"):
        ff_has_upd, ff_detail = check_firefox_package_update()
        if ff_has_upd or not shutil.which("firefox"):
            log(f"Updating Firefox engine ({ff_detail or 'firefox'})…")
            if os.geteuid() == 0:
                cmd = ["pacman", "-S", "--noconfirm", "--needed", "firefox"]
            elif shutil.which("pkexec"):
                cmd = ["pkexec", "pacman", "-S", "--noconfirm", "firefox"]
            elif shutil.which("sudo"):
                cmd = ["sudo", "pacman", "-S", "--noconfirm", "firefox"]
            else:
                cmd = []
            if cmd:
                res = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
                if res.returncode != 0:
                    return False, f"Firefox engine update failed: {res.stderr.strip() or res.stdout.strip()}"
                updated_parts.append("Firefox Engine")

    # Re-sync user profile theme, user.js & firewall rules
    core.prepare_profile()

    if not updated_parts:
        return True, "Aegis and Firefox are already up to date."
    return True, f"Updated successfully: {', '.join(updated_parts)}. Restart Aegis if open."


def background_check() -> int:
    """Throttled (once per 24h) silent check on browser startup; notifies user only if an update exists."""
    cfg = core.load_config()
    if not cfg.get("auto_update_check", True):
        return 0

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    now = time.time()
    if STAMP_FILE.is_file():
        try:
            last = float(STAMP_FILE.read_text(encoding="utf-8").strip())
            if now - last < CHECK_INTERVAL_SEC:
                return 0
        except Exception:
            pass

    STAMP_FILE.write_text(str(int(now)), encoding="utf-8")
    status = check_all_updates()
    if not status.get("any_update"):
        return 0

    # Auto-update user-space Aegis silently when only user install needs updating, else notify
    is_system = Path("/usr/local/lib/aegis/aegis_core.py").is_file()
    if status.get("aegis_update_available") and not is_system and not status.get("firefox_update_available"):
        apply_updates(update_aegis=True, update_firefox=False)
        return 0

    parts = []
    if status.get("firefox_update_available"):
        parts.append("Firefox security engine")
    if status.get("aegis_update_available"):
        parts.append(f"Aegis v{status['aegis_latest']}")
    summary = " & ".join(parts)

    if shutil.which("notify-send"):
        subprocess.run(
            [
                "notify-send",
                "-i",
                "aegis",
                "Aegis Update Available",
                f"Update ready for {summary}. Run 'aegis --update' or open Aegis Firewall → Updates.",
            ],
            check=False,
        )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Aegis Browser Self-Updater")
    parser.add_argument("--background", action="store_true", help="Throttled 24h background update check")
    parser.add_argument("--check", action="store_true", help="Check for updates and print JSON")
    parser.add_argument("--apply", action="store_true", help="Download and apply available updates now")
    args = parser.parse_args()

    if args.background:
        return background_check()

    if args.check:
        print(json.dumps(check_all_updates(), indent=2))
        return 0

    ok, msg = apply_updates(update_aegis=True, update_firefox=True)
    print(msg)
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
