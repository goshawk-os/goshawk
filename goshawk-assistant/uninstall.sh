#!/usr/bin/env bash
set -euo pipefail

echo "==> Removing Goshawk Assistant..."
pkill -f '/usr/local/bin/goshawk-assistant' >/dev/null 2>&1 || true
sudo rm -rf /usr/local/share/goshawk-assistant
sudo rm -f /usr/local/bin/goshawk-assistant
sudo rm -f /usr/share/pixmaps/goshawk-assistant.svg
sudo rm -f /usr/share/pixmaps/goshawk-assistant.png
sudo rm -f /usr/share/icons/hicolor/scalable/apps/goshawk-assistant.svg
sudo rm -f /usr/share/icons/hicolor/256x256/apps/goshawk-assistant.png
sudo rm -f /usr/share/applications/goshawk-assistant.desktop

if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Goshawk Assistant removed. Local history (~/.local/share/goshawk-assistant) and ~/GoshawkApps were kept."
