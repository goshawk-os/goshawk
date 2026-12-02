#!/usr/bin/env bash
# ==============================================================================
# Merlin Assistant — Private OS Troubleshooter, Rescue & App Builder Installer
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "==> Installing Merlin Assistant..."

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to run Merlin Assistant." >&2
  exit 1
fi

if [[ ! -f "${SCRIPT_DIR}/web/index.html" ]]; then
  echo "Merlin Assistant web bundle missing in ${SCRIPT_DIR}/web/." >&2
  exit 1
fi

# Cleanly stop any previously running Merlin/Goshawk Assistant server before upgrading
pkill -f '/usr/local/bin/merlin-assistant' >/dev/null 2>&1 || true
pkill -f '/usr/local/bin/goshawk-assistant' >/dev/null 2>&1 || true
rm -f "${HOME}/.local/share/merlin-assistant/server.json" "${HOME}/.local/share/goshawk-assistant/server.json" >/dev/null 2>&1 || true

sudo rm -rf /usr/local/share/merlin-assistant /usr/local/share/goshawk-assistant /usr/share/applications/goshawk-assistant.desktop
sudo install -d -m 755 /usr/local/share/merlin-assistant/web /usr/local/share/merlin-assistant/backend
sudo cp -r "${SCRIPT_DIR}/web/." /usr/local/share/merlin-assistant/web/
sudo cp -r "${SCRIPT_DIR}/backend/." /usr/local/share/merlin-assistant/backend/

sudo install -Dm755 "${SCRIPT_DIR}/bin/goshawk-assistant" /usr/local/bin/merlin-assistant
sudo ln -sf /usr/local/bin/merlin-assistant /usr/local/bin/goshawk-assistant
sudo install -Dm644 "${SCRIPT_DIR}/assets/goshawk-assistant.svg" /usr/share/pixmaps/merlin-assistant.svg
sudo install -Dm644 "${SCRIPT_DIR}/assets/goshawk-assistant.svg" /usr/share/icons/hicolor/scalable/apps/merlin-assistant.svg
if [[ -f "${SCRIPT_DIR}/assets/goshawk-assistant.png" ]]; then
  sudo install -Dm644 "${SCRIPT_DIR}/assets/goshawk-assistant.png" /usr/share/pixmaps/merlin-assistant.png
  sudo install -Dm644 "${SCRIPT_DIR}/assets/goshawk-assistant.png" /usr/share/icons/hicolor/256x256/apps/merlin-assistant.png
fi
sudo install -Dm644 "${SCRIPT_DIR}/desktop/goshawk-assistant.desktop" /usr/share/applications/merlin-assistant.desktop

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

echo ""
echo "==> Merlin Assistant is installed!"
echo "    1. Connect your Gemini API key once (stored locally with 0600 permissions):"
echo "       merlin-assistant --setup"
echo "    2. Launch from your Start menu (System -> Merlin Assistant) or run:"
echo "       merlin-assistant"
