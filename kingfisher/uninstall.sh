#!/usr/bin/env bash
# ==============================================================================
# Kingfisher — Clean Uninstaller
# ==============================================================================
set -euo pipefail

echo "==> Removing Kingfisher..."

sudo rm -rf \
  /usr/local/share/kingfisher \
  /usr/local/bin/kingfisher \
  /usr/share/pixmaps/kingfisher.svg \
  /usr/share/pixmaps/kingfisher.png \
  /usr/share/icons/hicolor/scalable/apps/kingfisher.svg \
  /usr/share/icons/hicolor/256x256/apps/kingfisher.png \
  /usr/share/applications/kingfisher.desktop

if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Kingfisher has been removed."
