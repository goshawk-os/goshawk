#!/usr/bin/env bash
# ==============================================================================
# Condor — Goshawk OS Universal App Installer Updater
# Updates Condor backend/web files and repairs existing AppImage launcher icons
# ==============================================================================
set -eu

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

echo "==> Updating Condor..."

sudo install -d -m 755 /usr/local/share/condor/backend
sudo install -Dm644 "${SCRIPT_DIR}/backend/manager.py" /usr/local/share/condor/backend/manager.py

if [ -d "${SCRIPT_DIR}/web" ] && [ -f "${SCRIPT_DIR}/web/index.html" ]; then
  sudo install -d -m 755 /usr/local/share/condor/web
  sudo cp -r "${SCRIPT_DIR}/web/." /usr/local/share/condor/web/
fi

if [ -f "${SCRIPT_DIR}/bin/condor" ]; then
  sudo install -Dm755 "${SCRIPT_DIR}/bin/condor" /usr/local/bin/condor
fi
if [ -f "${SCRIPT_DIR}/bin/condor-helper" ]; then
  sudo install -Dm755 "${SCRIPT_DIR}/bin/condor-helper" /usr/local/bin/condor-helper
fi
if [ -f "${SCRIPT_DIR}/bin/condor-askpass" ]; then
  sudo install -Dm755 "${SCRIPT_DIR}/bin/condor-askpass" /usr/local/bin/condor-askpass
fi

echo "==> Repairing existing AppImage launcher icons..."
python3 - <<'PY'
import sys
from pathlib import Path

sys.path.insert(0, "/usr/local/share/condor")
from backend.manager import CondorManager

mgr = CondorManager(
    Path.home() / ".local/share/condor",
    Path.home() / ".cache/condor",
    auto_repair=False,
)
fixed = mgr.repair_appimage_icons()
print(f"==> Repaired {fixed} AppImage launcher icon(s).")
PY

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${HOME}/.local/share/applications" >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Condor updated! Your AppImage launcher icons are now refreshed."
