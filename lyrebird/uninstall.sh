#!/usr/bin/env bash
set -euo pipefail

echo "==> Removing Lyrebird..."
sudo rm -rf /usr/local/share/lyrebird
sudo rm -f /usr/local/bin/lyrebird
sudo rm -f /usr/share/applications/lyrebird.desktop
sudo rm -f /usr/share/pixmaps/lyrebird.svg /usr/share/pixmaps/lyrebird.png
sudo rm -f /usr/share/icons/hicolor/scalable/apps/lyrebird.svg /usr/share/icons/hicolor/256x256/apps/lyrebird.png

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  sudo gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

echo "==> Lyrebird removed. Your library database in ~/.local/share/lyrebird was preserved."
