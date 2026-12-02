#!/usr/bin/env bash
# ==============================================================================
# Vulture — Standalone PC Cleaner & Quick Uninstaller Installer for Goshawk OS
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Installing Vulture..."

if ! python3 -c "import PyQt6" >/dev/null 2>&1; then
  if command -v pacman >/dev/null 2>&1; then
    echo "==> Installing required PyQt6 library..."
    sudo pacman -S --needed --noconfirm python python-pyqt6 pacman-contrib
  else
    echo "Please install python3 and python-pyqt6 first, then re-run install.sh." >&2
    exit 1
  fi
fi

sudo rm -rf /usr/local/lib/vulture /usr/local/lib/goshawk-cleaner /usr/share/applications/goshawk-cleaner.desktop /usr/share/polkit-1/actions/org.goshawkos.cleaner.policy
sudo install -d -m 755 /usr/local/lib/vulture/goshawk_cleaner
sudo install -m 644 "${SCRIPT_DIR}/goshawk_cleaner/"*.py /usr/local/lib/vulture/goshawk_cleaner/
sudo python3 -m compileall -q /usr/local/lib/vulture || true

sudo install -Dm755 "${SCRIPT_DIR}/bin/goshawk-cleaner" /usr/local/bin/vulture
sudo ln -sf /usr/local/bin/vulture /usr/local/bin/goshawk-cleaner
sudo install -Dm755 "${SCRIPT_DIR}/bin/goshawk-cleaner-helper" /usr/local/bin/vulture-helper
sudo install -Dm644 "${SCRIPT_DIR}/assets/goshawk-cleaner.svg" /usr/share/pixmaps/vulture.svg
sudo install -Dm644 "${SCRIPT_DIR}/assets/goshawk-cleaner.svg" /usr/share/icons/hicolor/scalable/apps/vulture.svg
if [[ -f "${SCRIPT_DIR}/assets/vulture.png" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/vulture.png" /usr/share/pixmaps/vulture.png
  sudo install -Dm644 "${SCRIPT_DIR}/assets/vulture.png" /usr/share/icons/hicolor/256x256/apps/vulture.png
fi
sudo install -Dm644 "${SCRIPT_DIR}/desktop/goshawk-cleaner.desktop" /usr/share/applications/vulture.desktop
sudo install -Dm644 "${SCRIPT_DIR}/polkit/org.goshawkos.cleaner.policy" /usr/share/polkit-1/actions/org.goshawkos.vulture.policy

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
rm -f "${HOME}/.cache/icon-cache.kcache" >/dev/null 2>&1 || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Vulture is installed! Open it from your Start menu or run: vulture"
