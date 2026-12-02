#!/usr/bin/env bash
# ==============================================================================
# Kingfisher — Standalone Installer for Goshawk OS (and Arch/KDE PCs)
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Installing Kingfisher Photo & Digital Art Studio..."

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to run Kingfisher." >&2
  exit 1
fi

if [[ ! -f "${SCRIPT_DIR}/web/index.html" ]]; then
  echo "Kingfisher web bundle missing in ${SCRIPT_DIR}/web/." >&2
  exit 1
fi

sudo rm -rf /usr/local/share/kingfisher
sudo install -d -m 755 /usr/local/share/kingfisher/web
sudo cp -r "${SCRIPT_DIR}/web/." /usr/local/share/kingfisher/web/

sudo install -Dm755 "${SCRIPT_DIR}/bin/kingfisher" /usr/local/bin/kingfisher
sudo install -Dm644 "${SCRIPT_DIR}/assets/kingfisher.svg" /usr/share/pixmaps/kingfisher.svg
sudo install -Dm644 "${SCRIPT_DIR}/assets/kingfisher.svg" /usr/share/icons/hicolor/scalable/apps/kingfisher.svg
if [[ -f "${SCRIPT_DIR}/assets/kingfisher.png" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/kingfisher.png" /usr/share/pixmaps/kingfisher.png
  sudo install -Dm644 "${SCRIPT_DIR}/assets/kingfisher.png" /usr/share/icons/hicolor/256x256/apps/kingfisher.png
fi
sudo install -Dm644 "${SCRIPT_DIR}/desktop/kingfisher.desktop" /usr/share/applications/kingfisher.desktop

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Kingfisher is installed! Open it from your Start menu (Graphics -> Kingfisher) or run: kingfisher"
