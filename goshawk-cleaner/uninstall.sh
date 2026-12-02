#!/usr/bin/env bash
# ==============================================================================
# Vulture — Clean Uninstaller
# ==============================================================================
set -euo pipefail

echo "==> Removing Vulture..."
sudo rm -rf /usr/local/lib/vulture /usr/local/lib/goshawk-cleaner
sudo rm -f \
  /usr/local/bin/vulture \
  /usr/local/bin/vulture-helper \
  /usr/local/bin/goshawk-cleaner \
  /usr/local/bin/goshawk-cleaner-helper \
  /usr/share/pixmaps/vulture.svg \
  /usr/share/pixmaps/vulture.png \
  /usr/share/icons/hicolor/scalable/apps/vulture.svg \
  /usr/share/icons/hicolor/256x256/apps/vulture.png \
  /usr/share/applications/vulture.desktop \
  /usr/share/applications/goshawk-cleaner.desktop \
  /usr/share/polkit-1/actions/org.goshawkos.vulture.policy \
  /usr/share/polkit-1/actions/org.goshawkos.cleaner.policy

if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Vulture has been removed."
