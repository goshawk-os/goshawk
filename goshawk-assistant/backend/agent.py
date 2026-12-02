#!/usr/bin/env python3
"""Multi-step Gemini tool-calling agent engine with explicit user approval gates."""

from __future__ import annotations

import threading
import uuid
from typing import Any

from gemini_client import DEFAULT_MODEL, generate_content
from history_db import HistoryDB
from system_tools import (
    APPROVAL_TOOL_NAMES,
    READ_ONLY_TOOL_NAMES,
    dispatch_read_only_tool,
    execute_approved_command,
    execute_approved_mount_rescue,
    execute_approved_write_file,
    get_gemini_function_declarations,
    get_system_overview,
)


def build_system_instruction(mode: str, overview: dict[str, Any]) -> str:
    env_label = "LIVE USB RESCUE SESSION" if overview.get("is_live_usb") else "INSTALLED GOSHAWK OS"
    base = f"""You are Merlin Assistant, a private local system engineer and app builder running directly on Goshawk OS ({overview.get('os_name')}, kernel {overview.get('kernel')}, {env_label}).

Core rules:
1. Plain, calm, helpful language tailored for users who may not know Linux internals. Explain what you found clearly before suggesting any change.
2. You have automatic READ-ONLY diagnostic tools (get_system_overview, list_disks_and_partitions, inspect_boot_logs, list_failed_services, check_kernel_and_boot_health, list_btrfs_snapshots, check_installed_packages, read_file, list_directory, search_files, list_builder_apps). Use them proactively to verify facts before guessing.
3. You NEVER silently modify the system. Every file write, package install, service restart, mount, or admin repair MUST use propose_shell_command, propose_write_file, or propose_mount_rescue_target so the user sees the exact action and clicks Approve.
4. Goshawk OS architecture facts: Arch/CachyOS-based Linux, Btrfs root with subvolumes (@, @home, @cache, @log, timeshift-btrfs), systemd-boot or GRUB on FAT32 /boot or /boot/efi, KDE Plasma 6 desktop, pacman package manager, PipeWire audio.
5. Respect privacy: never ask for or try to read passwords, SSH keys, browser cookies, or API keys.
6. When proposing an admin fix on an installed Goshawk OS, set take_snapshot_first=true so the user gets an automatic Timeshift Btrfs rollback point before the command executes.
"""
    if mode == "rescue":
        return base + """
Active Mode: LIVE USB BOOT RESCUE
- Start by running list_disks_and_partitions and get_system_overview.
- If booted from Live USB and the installed Goshawk partition is not yet mounted at /mnt/goshawk-rescue, propose mounting the Goshawk Btrfs root partition and its EFI boot partition read-only using propose_mount_rescue_target.
- Once mounted, inspect /mnt/goshawk-rescue/@log/journal (using inspect_boot_logs with journal_dir and boot_offset=-1), check /mnt/goshawk-rescue/@/etc/fstab, and compare /mnt/goshawk-rescue/@/usr/lib/modules against the EFI /boot loader entries.
- Common Goshawk boot failure cause: kernel package updated while /boot wasn't mounted, causing a kernel-vs-modules version mismatch. Diagnose accurately and propose safe arch-chroot (arch-install-scripts is preinstalled on Goshawk Live USB), mkinitcpio/grub-install repair, or Timeshift Btrfs snapshot recovery steps.
"""
    if mode == "builder":
        return base + """
Active Mode: LOCAL APP BUILDER
- Build clean, self-contained native desktop apps inside ~/GoshawkApps/<app-slug>/ (prefer Python 3 + stdlib HTTP/HTML/CSS/JS or PyQt6/GTK/Tkinter or Node/Vite if installed, plus a runnable run.sh and optional install.sh that adds a KDE Start Menu .desktop entry).
- Propose each file with propose_write_file (requires_admin=false for ~/GoshawkApps/...) and set make_executable=true for run.sh/install.sh.
- After creating the files, propose a quick verification/launch step so the user can test their new app immediately.
- Never include telemetry, hardcoded credentials, or unnecessary dependencies.
"""
    return base + """
Active Mode: TROUBLESHOOT & REPAIR
- Inspect real logs and system state first using your read-only tools.
- Pinpoint the root cause concisely, then propose the minimal, safest fix using propose_shell_command or propose_write_file.
- After an approved command runs, verify the fix succeeded and summarize in plain English.
"""


def _extract_model_parts(response: dict[str, Any]) -> tuple[dict[str, Any] | None, str, list[dict[str, Any]]]:
    candidates = response.get("candidates") or []
    if not candidates:
        return None, "", []
    content = candidates[0].get("content") or {}
    parts = content.get("parts") or []
    texts: list[str] = []
    calls: list[dict[str, Any]] = []
    for p in parts:
        if isinstance(p, dict):
            if p.get("text") and not p.get("thought"):
                texts.append(str(p["text"]))
            if p.get("functionCall"):
                fc = p["functionCall"]
                calls.append(
                    {
                        "id": fc.get("id") or uuid.uuid4().hex[:12],
                        "name": str(fc.get("name") or ""),
                        "args": fc.get("args") if isinstance(fc.get("args"), dict) else {},
                    }
                )
    return content, "\n".join(texts).strip(), calls


def _summarize_tool_output(name: str, result: dict[str, Any]) -> str:
    if name == "get_system_overview":
        return f"{result.get('os_name', 'Linux')} · Kernel {result.get('kernel', '')} · {'Live USB' if result.get('is_live_usb') else 'Installed'}"
    if name == "list_disks_and_partitions":
        parts = result.get("partitions") or []
        return f"Detected {len(parts)} partition(s)"
    if name == "inspect_boot_logs":
        lines = len((result.get("output") or "").splitlines())
        return f"Read {lines} journal line(s)"
    if name == "list_failed_services":
        return "Checked failed systemd services"
    if name == "check_kernel_and_boot_health":
        mods = result.get("installed_modules") or []
        return f"Checked boot & {len(mods)} kernel module set(s)"
    if name == "read_file":
        return f"Read {result.get('path', 'file')}" if result.get("ok") else str(result.get("error", "Blocked"))
    if name == "list_directory":
        entries = result.get("entries") or []
        return f"Listed {len(entries)} item(s) in {result.get('path', '')}"
    if name == "search_files":
        matches = result.get("matches") or []
        return f"Found {len(matches)} match(es)"
    if name == "check_installed_packages":
        return "Queried pacman packages"
    if name == "list_btrfs_snapshots":
        return "Checked Timeshift / Btrfs snapshots"
    if name == "list_builder_apps":
        return f"Listed {len(result.get('apps') or [])} local app(s)"
    return f"Ran {name}"


class GoshawkAgent:
    def __init__(self, db: HistoryDB) -> None:
        self.db = db
        self._lock = threading.Lock()
        # In-memory registry of pending approval actions keyed by action_id
        self._pending: dict[str, dict[str, Any]] = {}

    def _run_loop(
        self,
        session_id: str,
        mode: str,
        model: str,
        history: list[dict[str, Any]],
        new_turns: list[dict[str, Any]],
    ) -> dict[str, Any]:
        overview = get_system_overview()
        sys_instruction = build_system_instruction(mode, overview)
        declarations = get_gemini_function_declarations()

        tool_events: list[dict[str, Any]] = []
        pending_actions: list[dict[str, Any]] = []
        assistant_texts: list[str] = []

        for _hop in range(8):
            resp = generate_content(
                model=model,
                contents=history + new_turns,
                system_instruction=sys_instruction,
                function_declarations=declarations,
            )
            model_content, text, calls = _extract_model_parts(resp)
            if model_content:
                new_turns.append(model_content)
            if text:
                assistant_texts.append(text)

            if not calls:
                break

            read_only_calls = [c for c in calls if c["name"] in READ_ONLY_TOOL_NAMES]
            approval_calls = [c for c in calls if c["name"] in APPROVAL_TOOL_NAMES]
            unknown_calls = [c for c in calls if c["name"] not in READ_ONLY_TOOL_NAMES and c["name"] not in APPROVAL_TOOL_NAMES]

            # Execute read-only calls immediately
            immediate_responses: list[dict[str, Any]] = []
            for call in read_only_calls:
                res = dispatch_read_only_tool(call["name"], call["args"])
                tool_events.append(
                    {
                        "id": call["id"],
                        "name": call["name"],
                        "args": call["args"],
                        "summary": _summarize_tool_output(call["name"], res),
                        "ok": bool(res.get("ok", True)),
                        "output": res,
                    }
                )
                immediate_responses.append(
                    {
                        "functionResponse": {
                            "id": call["id"],
                            "name": call["name"],
                            "response": {"result": res},
                        }
                    }
                )

            for call in unknown_calls:
                immediate_responses.append(
                    {
                        "functionResponse": {
                            "id": call["id"],
                            "name": call["name"],
                            "response": {"error": f"Unknown tool: {call['name']}"},
                        }
                    }
                )

            if approval_calls:
                # Pause loop for user approval! Store any immediate read-only responses alongside pending approval calls
                for call in approval_calls:
                    aid = uuid.uuid4().hex[:14]
                    args = call["args"]
                    action_record: dict[str, Any] = {
                        "id": aid,
                        "session_id": session_id,
                        "call_id": call["id"],
                        "tool_name": call["name"],
                        "description": str(args.get("description") or "Review proposed system action"),
                        "command": str(args.get("command") or ""),
                        "path": str(args.get("path") or ""),
                        "content": str(args.get("content") or ""),
                        "root_device": str(args.get("root_device") or ""),
                        "boot_device": str(args.get("boot_device") or ""),
                        "cwd": str(args.get("cwd") or ""),
                        "requires_admin": bool(args.get("requires_admin", call["name"] == "propose_mount_rescue_target")),
                        "take_snapshot_first": bool(
                            args.get("take_snapshot_first", bool(args.get("requires_admin", False)) and not overview.get("is_live_usb"))
                        ),
                        "make_executable": bool(args.get("make_executable", False)),
                        "status": "pending",
                        "exit_code": None,
                        "output": "",
                        "snapshot_taken": False,
                        "immediate_responses": immediate_responses,
                    }
                    # Only attach immediate_responses once (on the first pending action in this turn)
                    immediate_responses = []
                    with self._lock:
                        self._pending[aid] = action_record
                    # Public version for UI (strip internal immediate_responses)
                    ui_action = {k: v for k, v in action_record.items() if k != "immediate_responses"}
                    pending_actions.append(ui_action)
                break

            if immediate_responses:
                new_turns.append({"role": "user", "parts": immediate_responses})
            else:
                break

        self.db.append_gemini_turns(session_id, new_turns)

        final_text = "\n\n".join(t for t in assistant_texts if t).strip()
        if not final_text and pending_actions:
            final_text = "I have prepared the following action for your review. Click Approve to run it, or Decline to cancel."
        elif not final_text:
            final_text = "Done."

        msg = self.db.add_message(
            session_id=session_id,
            role="assistant",
            content=final_text,
            tool_events=tool_events,
            pending_actions=pending_actions,
        )
        return msg

    def send_user_message(self, session_id: str, text: str, mode: str | None = None, model: str | None = None) -> dict[str, Any]:
        sess = self.db.get_session(session_id)
        if not sess:
            raise ValueError("Session not found")

        clean_text = (text or "").strip()
        if not clean_text:
            raise ValueError("Message cannot be empty")

        active_mode = mode if mode in ("troubleshoot", "rescue", "builder") else sess["mode"]
        active_model = (model or sess["model"] or DEFAULT_MODEL).strip()

        # Auto-title first message
        existing_msgs = self.db.get_messages(session_id)
        new_title = sess["title"]
        if not existing_msgs and sess["title"] == "New Session":
            new_title = clean_text[:68] + ("…" if len(clean_text) > 68 else "")
        self.db.update_session(session_id, title=new_title, mode=active_mode, model=active_model)

        user_msg = self.db.add_message(session_id=session_id, role="user", content=clean_text)
        history = self.db.get_gemini_history(session_id)
        new_turns = [{"role": "user", "parts": [{"text": clean_text}]}]

        assistant_msg = self._run_loop(session_id, active_mode, active_model, history, new_turns)
        return {
            "session": self.db.get_session(session_id),
            "user_message": user_msg,
            "assistant_message": assistant_msg,
        }

    def resolve_pending_action(
        self,
        action_id: str,
        approved: bool,
        take_snapshot: bool | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            action = self._pending.get(action_id)
        if not action:
            raise ValueError("Action is no longer pending (start a new prompt if you restarted Merlin Assistant).")
        if action.get("status") != "pending":
            raise ValueError("Action has already been resolved.")

        session_id = action["session_id"]
        sess = self.db.get_session(session_id)
        if not sess:
            raise ValueError("Session not found")

        tool_name = action["tool_name"]
        use_snapshot = action["take_snapshot_first"] if take_snapshot is None else bool(take_snapshot)

        if not approved:
            patch = {
                "status": "declined",
                "exit_code": None,
                "output": "Declined by user.",
                "snapshot_taken": False,
            }
            action.update(patch)
            self.db.update_action_in_messages(session_id, action_id, patch)
            self.db.record_audit(
                action_id=action_id,
                session_id=session_id,
                action_type=tool_name,
                summary=action["description"],
                command_or_path=action["command"] or action["path"] or action["root_device"],
                requires_admin=action["requires_admin"],
                snapshot_taken=False,
                status="declined",
                exit_code=None,
                output="Declined by user.",
            )
            func_resp_payload: dict[str, Any] = {"approved": False, "message": "The user declined this action."}
        else:
            if tool_name == "propose_shell_command":
                exec_res = execute_approved_command(
                    command=action["command"],
                    requires_admin=action["requires_admin"],
                    take_snapshot=use_snapshot,
                    snapshot_label=action["description"],
                    cwd=action.get("cwd") or None,
                )
            elif tool_name == "propose_write_file":
                exec_res = execute_approved_write_file(
                    raw_path=action["path"],
                    content=action["content"],
                    requires_admin=action["requires_admin"],
                    make_executable=action["make_executable"],
                )
            elif tool_name == "propose_mount_rescue_target":
                exec_res = execute_approved_mount_rescue(
                    root_device=action["root_device"],
                    boot_device=action.get("boot_device") or "",
                )
            else:
                exec_res = {"ok": False, "exit_code": 1, "output": f"Unsupported action: {tool_name}"}

            status_str = "succeeded" if exec_res.get("ok") else "failed"
            patch = {
                "status": status_str,
                "exit_code": exec_res.get("exit_code"),
                "output": exec_res.get("output", ""),
                "snapshot_taken": bool(exec_res.get("snapshot_taken", False)),
            }
            action.update(patch)
            self.db.update_action_in_messages(session_id, action_id, patch)
            self.db.record_audit(
                action_id=action_id,
                session_id=session_id,
                action_type=tool_name,
                summary=action["description"],
                command_or_path=action["command"] or action["path"] or action["root_device"],
                requires_admin=action["requires_admin"],
                snapshot_taken=bool(exec_res.get("snapshot_taken", False)),
                status=status_str,
                exit_code=exec_res.get("exit_code"),
                output=exec_res.get("output", ""),
            )
            func_resp_payload = {
                "approved": True,
                "ok": bool(exec_res.get("ok")),
                "exit_code": exec_res.get("exit_code"),
                "snapshot_taken": bool(exec_res.get("snapshot_taken", False)),
                "output": exec_res.get("output", ""),
            }

        # Check if any sibling pending actions from the same model turn are still unresolved
        with self._lock:
            siblings_still_pending = [
                a for a in self._pending.values()
                if a["session_id"] == session_id and a["status"] == "pending"
            ]

        if siblings_still_pending:
            return {
                "action": {k: v for k, v in action.items() if k != "immediate_responses"},
                "waiting_for_other_actions": True,
                "assistant_message": None,
            }

        # Gather all resolved responses for this turn and continue the Gemini conversation
        with self._lock:
            turn_actions = [
                a for a in list(self._pending.values())
                if a["session_id"] == session_id and a["status"] != "pending"
            ]
            for a in turn_actions:
                self._pending.pop(a["id"], None)

        parts: list[dict[str, Any]] = []
        for a in turn_actions:
            for imm in a.get("immediate_responses") or []:
                parts.append(imm)
            parts.append(
                {
                    "functionResponse": {
                        "id": a["call_id"],
                        "name": a["tool_name"],
                        "response": {
                            "approved": a["status"] != "declined",
                            "ok": a["status"] == "succeeded",
                            "exit_code": a.get("exit_code"),
                            "snapshot_taken": a.get("snapshot_taken", False),
                            "output": a.get("output", ""),
                        },
                    }
                }
            )

        history = self.db.get_gemini_history(session_id)
        assistant_msg = self._run_loop(
            session_id=session_id,
            mode=sess["mode"],
            model=sess["model"],
            history=history,
            new_turns=[{"role": "user", "parts": parts}],
        )
        return {
            "action": {k: v for k, v in action.items() if k != "immediate_responses"},
            "waiting_for_other_actions": False,
            "assistant_message": assistant_msg,
        }
