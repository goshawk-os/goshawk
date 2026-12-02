#!/usr/bin/env python3
"""Local SQLite storage for Goshawk Assistant conversations and action audit logs."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
import uuid
from pathlib import Path
from typing import Any


class HistoryDB:
    def __init__(self, data_dir: Path) -> None:
        self.data_dir = data_dir
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.db_path = self.data_dir / "history.db"
        self._lock = threading.Lock()
        self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=20.0, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA foreign_keys=ON;")
        return conn

    def _init_db(self) -> None:
        with self._lock:
            conn = self._connect()
            try:
                conn.executescript(
                    """
                    CREATE TABLE IF NOT EXISTS sessions (
                        id TEXT PRIMARY KEY,
                        title TEXT NOT NULL,
                        mode TEXT NOT NULL DEFAULT 'troubleshoot',
                        model TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
                        created_at INTEGER NOT NULL,
                        updated_at INTEGER NOT NULL
                    );

                    CREATE TABLE IF NOT EXISTS messages (
                        id TEXT PRIMARY KEY,
                        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
                        role TEXT NOT NULL,
                        content TEXT NOT NULL,
                        tool_events_json TEXT NOT NULL DEFAULT '[]',
                        pending_actions_json TEXT NOT NULL DEFAULT '[]',
                        created_at INTEGER NOT NULL
                    );

                    CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at ASC);

                    CREATE TABLE IF NOT EXISTS gemini_history (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
                        turn_json TEXT NOT NULL,
                        created_at INTEGER NOT NULL
                    );

                    CREATE INDEX IF NOT EXISTS idx_gemini_history_session ON gemini_history(session_id, id ASC);

                    CREATE TABLE IF NOT EXISTS action_audit (
                        id TEXT PRIMARY KEY,
                        session_id TEXT NOT NULL,
                        action_type TEXT NOT NULL,
                        summary TEXT NOT NULL,
                        command_or_path TEXT NOT NULL,
                        requires_admin INTEGER NOT NULL DEFAULT 0,
                        snapshot_taken INTEGER NOT NULL DEFAULT 0,
                        status TEXT NOT NULL,
                        exit_code INTEGER,
                        output TEXT NOT NULL DEFAULT '',
                        created_at INTEGER NOT NULL
                    );
                    """
                )
                conn.commit()
            finally:
                conn.close()

    def create_session(self, mode: str = "troubleshoot", model: str = "gemini-4-hydrogen", title: str = "New Session") -> dict[str, Any]:
        sid = uuid.uuid4().hex[:16]
        now = int(time.time())
        clean_mode = mode if mode in ("troubleshoot", "rescue", "builder") else "troubleshoot"
        clean_title = (title or "New Session").strip()[:120] or "New Session"
        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    "INSERT INTO sessions (id, title, mode, model, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (sid, clean_title, clean_mode, model, now, now),
                )
                conn.commit()
            finally:
                conn.close()
        return {
            "id": sid,
            "title": clean_title,
            "mode": clean_mode,
            "model": model,
            "created_at": now,
            "updated_at": now,
        }

    def list_sessions(self, limit: int = 50) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                "SELECT id, title, mode, model, created_at, updated_at FROM sessions ORDER BY updated_at DESC LIMIT ?",
                (max(1, min(200, int(limit))),),
            ).fetchall()
            return [dict(r) for r in rows]
        finally:
            conn.close()

    def get_session(self, session_id: str) -> dict[str, Any] | None:
        conn = self._connect()
        try:
            row = conn.execute(
                "SELECT id, title, mode, model, created_at, updated_at FROM sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            return dict(row) if row else None
        finally:
            conn.close()

    def update_session(self, session_id: str, title: str | None = None, mode: str | None = None, model: str | None = None) -> dict[str, Any] | None:
        existing = self.get_session(session_id)
        if not existing:
            return None
        new_title = (title.strip()[:120] if title else existing["title"]) or existing["title"]
        new_mode = mode if mode in ("troubleshoot", "rescue", "builder") else existing["mode"]
        new_model = (model.strip()[:80] if model else existing["model"]) or existing["model"]
        now = int(time.time())
        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    "UPDATE sessions SET title = ?, mode = ?, model = ?, updated_at = ? WHERE id = ?",
                    (new_title, new_mode, new_model, now, session_id),
                )
                conn.commit()
            finally:
                conn.close()
        return self.get_session(session_id)

    def delete_session(self, session_id: str) -> None:
        with self._lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
                conn.commit()
            finally:
                conn.close()

    def get_messages(self, session_id: str) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                "SELECT id, session_id, role, content, tool_events_json, pending_actions_json, created_at "
                "FROM messages WHERE session_id = ? ORDER BY created_at ASC, rowid ASC",
                (session_id,),
            ).fetchall()
            out: list[dict[str, Any]] = []
            for r in rows:
                out.append(
                    {
                        "id": r["id"],
                        "session_id": r["session_id"],
                        "role": r["role"],
                        "content": r["content"],
                        "tool_events": json.loads(r["tool_events_json"] or "[]"),
                        "pending_actions": json.loads(r["pending_actions_json"] or "[]"),
                        "created_at": r["created_at"],
                    }
                )
            return out
        finally:
            conn.close()

    def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        tool_events: list[dict[str, Any]] | None = None,
        pending_actions: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        mid = uuid.uuid4().hex[:16]
        now = int(time.time())
        t_events = tool_events or []
        p_actions = pending_actions or []
        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    "INSERT INTO messages (id, session_id, role, content, tool_events_json, pending_actions_json, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        mid,
                        session_id,
                        role,
                        content,
                        json.dumps(t_events, ensure_ascii=False),
                        json.dumps(p_actions, ensure_ascii=False),
                        now,
                    ),
                )
                conn.execute("UPDATE sessions SET updated_at = ? WHERE id = ?", (now, session_id))
                conn.commit()
            finally:
                conn.close()
        return {
            "id": mid,
            "session_id": session_id,
            "role": role,
            "content": content,
            "tool_events": t_events,
            "pending_actions": p_actions,
            "created_at": now,
        }

    def update_action_in_messages(self, session_id: str, action_id: str, patch: dict[str, Any]) -> None:
        with self._lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    "SELECT id, pending_actions_json FROM messages WHERE session_id = ?",
                    (session_id,),
                ).fetchall()
                for r in rows:
                    actions = json.loads(r["pending_actions_json"] or "[]")
                    changed = False
                    for item in actions:
                        if item.get("id") == action_id:
                            item.update(patch)
                            changed = True
                    if changed:
                        conn.execute(
                            "UPDATE messages SET pending_actions_json = ? WHERE id = ?",
                            (json.dumps(actions, ensure_ascii=False), r["id"]),
                        )
                conn.commit()
            finally:
                conn.close()

    def get_gemini_history(self, session_id: str) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                "SELECT turn_json FROM gemini_history WHERE session_id = ? ORDER BY id ASC",
                (session_id,),
            ).fetchall()
            return [json.loads(r["turn_json"]) for r in rows]
        finally:
            conn.close()

    def append_gemini_turns(self, session_id: str, turns: list[dict[str, Any]]) -> None:
        if not turns:
            return
        now = int(time.time())
        with self._lock:
            conn = self._connect()
            try:
                conn.executemany(
                    "INSERT INTO gemini_history (session_id, turn_json, created_at) VALUES (?, ?, ?)",
                    [(session_id, json.dumps(t, ensure_ascii=False), now) for t in turns],
                )
                conn.commit()
            finally:
                conn.close()

    def record_audit(
        self,
        action_id: str,
        session_id: str,
        action_type: str,
        summary: str,
        command_or_path: str,
        requires_admin: bool,
        snapshot_taken: bool,
        status: str,
        exit_code: int | None = None,
        output: str = "",
    ) -> None:
        now = int(time.time())
        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    "INSERT OR REPLACE INTO action_audit "
                    "(id, session_id, action_type, summary, command_or_path, requires_admin, snapshot_taken, status, exit_code, output, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        action_id,
                        session_id,
                        action_type,
                        summary[:300],
                        command_or_path[:1000],
                        1 if requires_admin else 0,
                        1 if snapshot_taken else 0,
                        status,
                        exit_code,
                        output[:12000],
                        now,
                    ),
                )
                conn.commit()
            finally:
                conn.close()

    def get_recent_audit(self, limit: int = 30) -> list[dict[str, Any]]:
        conn = self._connect()
        try:
            rows = conn.execute(
                "SELECT id, session_id, action_type, summary, command_or_path, requires_admin, snapshot_taken, status, exit_code, output, created_at "
                "FROM action_audit ORDER BY created_at DESC LIMIT ?",
                (max(1, min(100, int(limit))),),
            ).fetchall()
            out: list[dict[str, Any]] = []
            for r in rows:
                d = dict(r)
                d["requires_admin"] = bool(d["requires_admin"])
                d["snapshot_taken"] = bool(d["snapshot_taken"])
                out.append(d)
            return out
        finally:
            conn.close()
