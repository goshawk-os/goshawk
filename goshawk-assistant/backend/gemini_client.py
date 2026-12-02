#!/usr/bin/env python3
"""Pure-stdlib Gemini REST API client for Merlin Assistant.

Reads GEMINI_API_KEY exclusively on the local server from environment,
~/.config/merlin-assistant/env (or legacy ~/.config/goshawk-assistant/env, 0600),
or KDE Wallet (kwallet-query). Never exposes credentials to the browser UI.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import socket
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

API_BASE = "https://generativelanguage.googleapis.com/v1beta"
DEFAULT_MODEL = "gemini-4-hydrogen"

CURATED_MODELS: list[dict[str, str]] = [
    {
        "id": "gemini-4-hydrogen",
        "label": "Gemini 4 Hydrogen",
        "tier": "Fast",
        "description": "Fast daily diagnostics, log inspection, and quick fixes",
    },
    {
        "id": "gemini-4-neon",
        "label": "Gemini 4 Neon",
        "tier": "Pro",
        "description": "Advanced coding, app building, and complex system repairs",
    },
    {
        "id": "gemini-4-carbon",
        "label": "Gemini 4 Carbon",
        "tier": "Deep Reasoning",
        "description": "Deep root-cause boot debugging and complex architecture",
    },
]

DEPRECATED_PREFIXES = (
    "gemini-1.0",
    "gemini-1.5",
    "gemini-2.0",
    "gemini-pro",
    "text-bison",
    "chat-bison",
    "embedding-",
    "aqa",
)

_ANSI_ESCAPE_RE = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
_GEMINI_KEY_RE = re.compile(r"AIza[0-9A-Za-z_-]{20,}")


def sanitize_api_key(raw: str) -> str:
    """Clean bracketed-paste ANSI escapes, control chars, quotes, and whitespace from pasted keys."""
    if not raw:
        return ""
    cleaned = _ANSI_ESCAPE_RE.sub("", raw)
    # Strip leftover bracketed-paste fragments if ESC byte was already consumed by terminal
    cleaned = cleaned.replace("[200~", "").replace("[201~", "").replace("200~", "").replace("201~", "")
    cleaned = cleaned.strip().strip('"').strip("'")
    m = _GEMINI_KEY_RE.search(cleaned)
    if m:
        return m.group(0)
    # Fallback: printable ASCII token characters only (valid HTTP header value)
    return re.sub(r"[^A-Za-z0-9._-]", "", cleaned)


def _read_env_file(env_path: Path) -> str:
    if not env_path.is_file():
        return ""
    try:
        for line in env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
            s = line.strip()
            if not s or s.startswith("#"):
                continue
            if s.startswith("export "):
                s = s[7:].strip()
            if s.startswith("GEMINI_API_KEY="):
                val = sanitize_api_key(s.split("=", 1)[1])
                if val:
                    return val
    except OSError:
        pass
    return ""


def _read_kwallet_key() -> str:
    if not shutil.which("kwallet-query"):
        return ""
    for folder in ("merlin-assistant", "goshawk-assistant"):
        try:
            proc = subprocess.run(
                ["kwallet-query", "-r", "gemini_api_key", "-f", folder, "kdewallet"],
                capture_output=True,
                text=True,
                timeout=2.5,
                check=False,
            )
            if proc.returncode == 0:
                val = sanitize_api_key(proc.stdout)
                if val and "Failed" not in val:
                    return val
        except Exception:
            pass
    return ""


def _read_live_usb_key_file() -> str:
    """Check read-only USB/Ventoy key drop file when booted on Live USB."""
    if not (Path("/run/archiso").exists() or Path("/run/live").exists()):
        return ""
    candidates: list[Path] = [Path("/run/archiso/bootmnt/merlin-api-key.txt")]
    media_root = Path("/run/media")
    if media_root.is_dir():
        try:
            for user_dir in media_root.iterdir():
                if not user_dir.is_dir():
                    continue
                for vol in user_dir.iterdir():
                    if vol.is_dir():
                        candidates.append(vol / "merlin-api-key.txt")
        except OSError:
            pass
    for p in candidates:
        if p.is_file():
            try:
                raw = p.read_text(encoding="utf-8", errors="ignore").strip()
                val = _read_env_file(p) or sanitize_api_key(raw)
                if val and val.startswith("AIza"):
                    return val
            except OSError:
                pass
    return ""


def resolve_gemini_api_key() -> tuple[str, str]:
    """Return (sanitized_api_key, source_label) without ever logging or returning the key to UI."""
    env_val = sanitize_api_key(os.environ.get("GEMINI_API_KEY", ""))
    if env_val:
        return env_val, "environment"
    for cfg_name in ("merlin-assistant", "goshawk-assistant"):
        cfg_env = Path.home() / ".config" / cfg_name / "env"
        file_val = _read_env_file(cfg_env)
        if file_val:
            return file_val, "local_config"
    for conf_name in ("merlin-assistant.conf", "goshawk-assistant.conf"):
        env_d = Path.home() / ".config" / "environment.d" / conf_name
        env_d_val = _read_env_file(env_d)
        if env_d_val:
            return env_d_val, "environment.d"
    wallet_val = _read_kwallet_key()
    if wallet_val:
        return wallet_val, "kwallet"
    usb_val = _read_live_usb_key_file()
    if usb_val:
        return usb_val, "live_usb_file"
    return "", "none"


def save_api_key_locally(api_key: str) -> Path:
    """Save sanitized GEMINI_API_KEY locally via CLI setup (`merlin-assistant --setup`) with 0600 permissions."""
    clean = sanitize_api_key(api_key)
    if not clean:
        raise ValueError("API key cannot be empty")
    cfg_dir = Path.home() / ".config" / "merlin-assistant"
    cfg_dir.mkdir(parents=True, exist_ok=True)
    os.chmod(cfg_dir, 0o700)
    env_file = cfg_dir / "env"
    env_file.write_text(f"GEMINI_API_KEY={clean}\n", encoding="utf-8")
    os.chmod(env_file, 0o600)
    return env_file


def _probe_key_under_root(root: Path) -> str:
    """Inspect a mounted installed-OS root or @home directory for saved Merlin/Goshawk API key."""
    search_bases = [root, root / "home", root / "@home"]
    for base in search_bases:
        if not base.is_dir():
            continue
        try:
            for entry in base.iterdir():
                if not entry.is_dir() or entry.name.startswith("."):
                    continue
                for app_dir in ("merlin-assistant", "goshawk-assistant"):
                    val = _read_env_file(entry / ".config" / app_dir / "env")
                    if val:
                        return val
        except OSError:
            continue
    return ""


def import_key_from_installed_drive() -> dict[str, Any]:
    """On Live USB, safely mount installed Linux partitions read-only to import a saved Gemini API key."""
    if not (Path("/run/archiso").exists() or Path("/run/live").exists()):
        return {"ok": False, "error": "Automatic drive key import is only available in Live USB mode."}

    # 1. Check already-mounted rescue directory or removable media first
    for existing_root in (Path("/mnt/goshawk-rescue"), Path("/mnt")):
        val = _probe_key_under_root(existing_root)
        if val:
            save_api_key_locally(val)
            return {"ok": True, "source": str(existing_root), "message": f"Imported saved Gemini API key from {existing_root}."}

    # 2. Discover local Linux partitions via lsblk
    try:
        proc = subprocess.run(
            ["lsblk", "-J", "-o", "NAME,PATH,FSTYPE,MOUNTPOINT,TYPE"],
            capture_output=True,
            text=True,
            timeout=5.0,
            check=False,
        )
        data = json.loads(proc.stdout or "{}")
    except Exception as exc:
        return {"ok": False, "error": f"Could not inspect disks: {exc}"}

    candidates: list[tuple[str, str, str]] = []

    def _walk(nodes: list[dict[str, Any]]) -> None:
        for n in nodes:
            fstype = str(n.get("fstype") or "").lower()
            dev_path = str(n.get("path") or "")
            mnt = str(n.get("mountpoint") or "")
            if fstype in ("btrfs", "ext4", "f2fs") and dev_path.startswith("/dev/"):
                candidates.append((dev_path, fstype, mnt))
            if isinstance(n.get("children"), list):
                _walk(n["children"])

    _walk(data.get("blockdevices") or [])
    if not candidates:
        return {"ok": False, "error": "No installed Linux partitions (Btrfs/ext4) were detected."}

    import tempfile

    mount_prefix = ["sudo", "-n"] if os.geteuid() != 0 and shutil.which("sudo") else []

    for dev_path, fstype, existing_mnt in candidates:
        if existing_mnt and existing_mnt != "/":
            val = _probe_key_under_root(Path(existing_mnt))
            if val:
                save_api_key_locally(val)
                return {"ok": True, "source": dev_path, "message": f"Imported saved Gemini API key from {dev_path}."}
            continue

        tmp_mnt = Path(tempfile.mkdtemp(prefix="merlin-key-probe-"))
        mount_attempts: list[list[str]] = []
        if fstype == "btrfs":
            mount_attempts.append([*mount_prefix, "mount", "-o", "ro,subvol=@home", dev_path, str(tmp_mnt)])
            mount_attempts.append([*mount_prefix, "mount", "-o", "ro,subvol=@", dev_path, str(tmp_mnt)])
        mount_attempts.append([*mount_prefix, "mount", "-o", "ro", dev_path, str(tmp_mnt)])

        try:
            for cmd in mount_attempts:
                mounted = False
                try:
                    m_proc = subprocess.run(cmd, capture_output=True, text=True, timeout=6.0, check=False)
                    if m_proc.returncode == 0:
                        mounted = True
                        val = _probe_key_under_root(tmp_mnt)
                        if val:
                            save_api_key_locally(val)
                            return {
                                "ok": True,
                                "source": dev_path,
                                "message": f"Imported your saved Gemini API key read-only from {dev_path}.",
                            }
                finally:
                    if mounted:
                        subprocess.run([*mount_prefix, "umount", str(tmp_mnt)], capture_output=True, timeout=5.0, check=False)
        finally:
            try:
                tmp_mnt.rmdir()
            except OSError:
                pass

    return {
        "ok": False,
        "error": "No saved Merlin/Goshawk Gemini API key was found on detected Linux drives. Run 'merlin-assistant --setup' to enter your key.",
    }


class GeminiAPIError(RuntimeError):
    def __init__(self, message: str, status_code: int = 500) -> None:
        super().__init__(message)
        self.status_code = status_code


def _extract_error_detail(raw_err: str) -> str:
    if not raw_err:
        return "Empty error response"
    try:
        parsed = json.loads(raw_err)
        msg = parsed.get("error", {}).get("message")
        if msg:
            return str(msg)
    except Exception:
        pass
    # Strip raw HTML tags if Google's edge load balancer returned an HTML error page
    if "<html" in raw_err.lower() or "<title>" in raw_err.lower():
        title_m = re.search(r"<title>(.*?)</title>", raw_err, re.IGNORECASE | re.DOTALL)
        if title_m:
            return f"{title_m.group(1).strip()} (malformed request or invalid characters in API key — try re-running 'merlin-assistant --setup')"
        return "HTTP 400 Bad Request from Google API edge (check your API key with 'merlin-assistant --setup')"
    return raw_err.strip()[:600]


def fetch_live_models(api_key: str | None = None) -> list[dict[str, str]]:
    """Query Google's live /v1beta/models endpoint for active generateContent Gemini models."""
    key = sanitize_api_key(api_key) if api_key else resolve_gemini_api_key()[0]
    if not key:
        return []
    req = urllib.request.Request(
        f"{API_BASE}/models?pageSize=100",
        headers={
            "x-goog-api-key": key,
            "User-Agent": "aistudio-build",
        },
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=8) as resp:
        payload = json.loads(resp.read().decode("utf-8"))

    live: list[dict[str, str]] = []
    seen: set[str] = set()
    for item in payload.get("models", []):
        methods = item.get("supportedGenerationMethods") or []
        if "generateContent" not in methods:
            continue
        raw_name = str(item.get("name") or "")
        mid = raw_name.removeprefix("models/").strip()
        if not mid.startswith("gemini-") or mid in seen:
            continue
        if any(mid.startswith(bad) for bad in DEPRECATED_PREFIXES):
            continue
        if any(skip in mid for skip in ("image", "tts", "audio", "live", "transcribe", "embedding", "robotics", "computer-use", "deep-research")):
            continue
        seen.add(mid)
        live.append(
            {
                "id": mid,
                "label": str(item.get("displayName") or mid),
                "tier": "Available",
                "description": str(item.get("description") or "Gemini model")[:120],
            }
        )
    return live


def _rank_preferred_model(models: list[dict[str, str]]) -> str:
    ids = [m["id"] for m in models]
    for pref in (
        "gemini-4-hydrogen",
        "gemini-2.5-flash",
        "gemini-3-flash-preview",
        "gemini-4-neon",
        "gemini-2.5-pro",
        "gemini-3.1-pro-preview",
    ):
        if pref in ids:
            return pref
    for mid in ids:
        if "flash" in mid and "lite" not in mid:
            return mid
    return ids[0] if ids else DEFAULT_MODEL


def list_available_models() -> tuple[list[dict[str, str]], str]:
    """Return (models_list, recommended_default_model). Prefers live verified models when online."""
    try:
        live = fetch_live_models()
        if live:
            # Sort live models so fast flash/hydrogen models appear at the top
            live.sort(
                key=lambda m: (
                    0 if m["id"] in ("gemini-4-hydrogen", "gemini-2.5-flash", "gemini-3-flash-preview") else (1 if m["id"] in ("gemini-4-neon", "gemini-2.5-pro") else 2),
                    0 if "flash" in m["id"] else (1 if "pro" in m["id"] else 2),
                    m["id"],
                )
            )
            return live, _rank_preferred_model(live)
    except Exception:
        pass
    return [dict(m) for m in CURATED_MODELS], DEFAULT_MODEL


def _post_generate_content(api_key: str, model_id: str, body: dict[str, Any]) -> dict[str, Any]:
    url = f"{API_BASE}/models/{urllib.parse.quote(model_id, safe='')}:generateContent"
    data = json.dumps(body, ensure_ascii=False).encode("utf-8")

    last_err: GeminiAPIError | None = None
    for attempt in range(3):
        req = urllib.request.Request(
            url,
            data=data,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
                "User-Agent": "aistudio-build",
            },
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=180) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            raw_err = ""
            try:
                raw_err = exc.read().decode("utf-8", errors="ignore")
            except Exception:
                pass
            detail = _extract_error_detail(raw_err)

            if exc.code in (429, 500, 503) and attempt < 2:
                time.sleep(1.2 * (2 ** attempt))
                last_err = GeminiAPIError(f"Gemini API temporary error ({exc.code}): {detail}", status_code=exc.code)
                continue

            if exc.code in (400, 401, 403):
                raise GeminiAPIError(
                    f"Gemini API authentication/request error ({exc.code}): {detail}",
                    status_code=exc.code,
                ) from exc
            if exc.code == 404:
                raise GeminiAPIError(
                    f"Model '{model_id}' was not found on your Gemini API key (404): {detail}",
                    status_code=404,
                ) from exc
            if exc.code == 429:
                raise GeminiAPIError(
                    f"Gemini API rate limit or quota exceeded (429). Switch to a lighter model or check your billing quota. Details: {detail}",
                    status_code=429,
                ) from exc
            raise GeminiAPIError(f"Gemini API error ({exc.code}): {detail}", status_code=exc.code) from exc
        except (TimeoutError, socket.timeout) as exc:
            if attempt < 1:
                time.sleep(1.5)
                last_err = GeminiAPIError(
                    "Gemini took too long to respond (read timeout). Try switching to a faster Flash model in the top bar.",
                    status_code=504,
                )
                continue
            raise GeminiAPIError(
                "Gemini API request timed out waiting for a response. Try switching to a faster Flash model in the top bar or re-sending your prompt.",
                status_code=504,
            ) from exc
        except urllib.error.URLError as exc:
            if attempt < 2:
                time.sleep(1.0)
                last_err = GeminiAPIError(f"Network error contacting Gemini API: {exc.reason}", status_code=503)
                continue
            raise GeminiAPIError(
                f"Cannot reach Gemini API (check your internet/Wi-Fi connection): {exc.reason}",
                status_code=503,
            ) from exc

    if last_err:
        raise last_err
    raise GeminiAPIError("Gemini API call failed unexpectedly", status_code=500)


def generate_content(
    model: str,
    contents: list[dict[str, Any]],
    system_instruction: str,
    function_declarations: list[dict[str, Any]],
) -> dict[str, Any]:
    """Call Gemini REST generateContent with automatic fallback if a preview model alias returns 404."""
    api_key, _ = resolve_gemini_api_key()
    if not api_key:
        raise GeminiAPIError(
            "GEMINI_API_KEY is not configured on this machine yet. Run 'goshawk-assistant --setup' in Konsole (or export GEMINI_API_KEY) and try again.",
            status_code=401,
        )

    clean_model = (model or DEFAULT_MODEL).strip().removeprefix("models/")
    if any(clean_model.startswith(bad) for bad in DEPRECATED_PREFIXES):
        clean_model = DEFAULT_MODEL

    body: dict[str, Any] = {
        "contents": contents,
        "systemInstruction": {
            "parts": [{"text": system_instruction}],
        },
        "tools": [
            {
                "functionDeclarations": function_declarations,
            }
        ],
    }

    try:
        return _post_generate_content(api_key, clean_model, body)
    except GeminiAPIError as exc:
        if exc.status_code == 404:
            # Automatically resolve a live verified model on the user's API key and retry once
            try:
                live_models = fetch_live_models(api_key)
                fallback_model = _rank_preferred_model(live_models)
                if fallback_model and fallback_model != clean_model:
                    return _post_generate_content(api_key, fallback_model, body)
            except Exception:
                pass
        raise
