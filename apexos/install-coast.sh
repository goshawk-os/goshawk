#!/usr/bin/env bash
# ==============================================================================
# Goshawk Coast (Dark & Light) — Standalone Live OS Test Installer
# Installs ONLY Goshawk Coast Dark/Light themes, Aurorae left circular window
# controls, Kvantum frosted Dolphin/Settings styles, 4K Coast wallpapers,
# Goshawk System Menu (org.goshawk.coastmenu), Goshawk App Grid (org.goshawk.launchpad),
# and the updated theme switcher — without touching your installed apps or GameMode.
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AIROOTFS="${SCRIPT_DIR}/airootfs"
if [[ ! -d "${AIROOTFS}" && -d "${SCRIPT_DIR}/usr" ]]; then
  AIROOTFS="${SCRIPT_DIR}"
fi

if [[ ! -d "${AIROOTFS}/usr" ]]; then
  echo "Error: Could not locate Goshawk Coast files next to install-coast.sh." >&2
  exit 1
fi

VARIANT="${1:-coast-dark}"
case "${VARIANT}" in
  coast-dark|dark|macos|macos-dark)   VARIANT="coast-dark" ;;
  coast-light|light|macos-light)      VARIANT="coast-light" ;;
  *)                                  VARIANT="coast-dark" ;;
esac

echo "==> Installing Goshawk Coast Dark & Light, Goshawk System Menu & App Grid..."

sudo install -d \
  /usr/share/plasma/plasmoids \
  /usr/share/plasma/desktoptheme \
  /usr/share/plasma/look-and-feel \
  /usr/share/color-schemes \
  /usr/share/aurorae/themes \
  /usr/share/Kvantum \
  /usr/share/wallpapers \
  /usr/share/icons/Goshawk

# 1. Plasmoids: Goshawk System Menu (top-left), Active Window Title, & Goshawk App Grid (dock Launchpad)
for pid in org.goshawk.coastmenu org.goshawk.launchpad org.goshawk.windowtitle; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/plasmoids/${pid}" ]]; then
    sudo rm -rf "/usr/share/plasma/plasmoids/${pid}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/plasmoids/${pid}" "/usr/share/plasma/plasmoids/${pid}"
  fi
done

# 2. Color Schemes
for cs in GoshawkCoastDark.colors GoshawkCoastLight.colors; do
  if [[ -f "${AIROOTFS}/usr/share/color-schemes/${cs}" ]]; then
    sudo install -m 644 "${AIROOTFS}/usr/share/color-schemes/${cs}" "/usr/share/color-schemes/${cs}"
  fi
done

# 3. Plasma Desktop Themes
for dt in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/desktoptheme/${dt}" ]]; then
    sudo rm -rf "/usr/share/plasma/desktoptheme/${dt}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/desktoptheme/${dt}" "/usr/share/plasma/desktoptheme/${dt}"
  fi
done

# 4. Global Themes (Look-and-Feel) & remove deprecated Goshawk Alt themes
sudo rm -rf \
  /usr/share/plasma/look-and-feel/org.apexos.alt-dark \
  /usr/share/plasma/look-and-feel/org.apexos.alt-light \
  /usr/share/wallpapers/ApexOSAltDark \
  /usr/share/wallpapers/ApexOSAltLight 2>/dev/null || true
for laf in org.apexos.coast-dark org.apexos.coast-light; do
  if [[ -d "${AIROOTFS}/usr/share/plasma/look-and-feel/${laf}" ]]; then
    sudo rm -rf "/usr/share/plasma/look-and-feel/${laf}"
    sudo cp -a "${AIROOTFS}/usr/share/plasma/look-and-feel/${laf}" "/usr/share/plasma/look-and-feel/${laf}"
  fi
done

# 5. Aurorae Window Decorations (left coral/amber/emerald buttons + centered title)
for au in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/aurorae/themes/${au}" ]]; then
    sudo rm -rf "/usr/share/aurorae/themes/${au}"
    sudo cp -a "${AIROOTFS}/usr/share/aurorae/themes/${au}" "/usr/share/aurorae/themes/${au}"
  fi
done

# 6. Kvantum Qt6 App Skinning (full macOS Mojave-based frosted glass for Dolphin & Qt6 apps)
for kv in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/Kvantum/${kv}" ]]; then
    sudo rm -rf "/usr/share/Kvantum/${kv}"
    sudo cp -a "${AIROOTFS}/usr/share/Kvantum/${kv}" "/usr/share/Kvantum/${kv}"
  fi
done
if ! command -v kvantummanager >/dev/null 2>&1 && command -v pacman >/dev/null 2>&1; then
  echo "==> Installing Kvantum Qt6 theme engine..."
  sudo pacman -S --needed --noconfirm kvantum || true
fi
if [[ -f "${AIROOTFS}/usr/local/bin/goshawk-build-coast-kvantum" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/goshawk-build-coast-kvantum" /usr/local/bin/goshawk-build-coast-kvantum
  sudo /usr/local/bin/goshawk-build-coast-kvantum || true
fi

# 7. 4K Coastal Wallpapers & App Grid Icon
for wp in GoshawkCoastDark GoshawkCoastLight; do
  if [[ -d "${AIROOTFS}/usr/share/wallpapers/${wp}" ]]; then
    sudo rm -rf "/usr/share/wallpapers/${wp}"
    sudo cp -a "${AIROOTFS}/usr/share/wallpapers/${wp}" "/usr/share/wallpapers/${wp}"
  fi
done
if [[ -f "${AIROOTFS}/usr/share/icons/Goshawk/launchpad-grid.svg" ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/icons/Goshawk/launchpad-grid.svg" /usr/share/icons/Goshawk/launchpad-grid.svg
fi
if [[ -f "${AIROOTFS}/usr/share/icons/Goshawk/start-button-emblem.png" && ! -f /usr/share/icons/Goshawk/start-button-emblem.png ]]; then
  sudo install -Dm644 "${AIROOTFS}/usr/share/icons/Goshawk/start-button-emblem.png" /usr/share/icons/Goshawk/start-button-emblem.png
fi
if [[ -d "${AIROOTFS}/usr/share/icons/Goshawk/scalable/apps" ]]; then
  sudo install -d /usr/share/icons/Goshawk/scalable/apps
  sudo cp -af "${AIROOTFS}/usr/share/icons/Goshawk/scalable/apps/." /usr/share/icons/Goshawk/scalable/apps/
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    sudo gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
  fi
fi

# 7b. WhiteSur macOS Icon Pack (default icon theme for Coast Dark & Coast Light)
if [[ ! -f /usr/share/icons/WhiteSur/index.theme || ! -f /usr/share/icons/WhiteSur-dark/index.theme ]]; then
  echo "==> Installing WhiteSur icon pack..."
  if command -v pacman >/dev/null 2>&1; then
    sudo pacman -S --needed --noconfirm whitesur-icon-theme >/dev/null 2>&1 || true
  fi
  if [[ ! -f /usr/share/icons/WhiteSur/index.theme ]]; then
    WS_TMP="$(mktemp -d /tmp/goshawk-whitesur.XXXXXX)"
    if command -v git >/dev/null 2>&1 && git clone --depth=1 https://github.com/vinceliuice/WhiteSur-icon-theme.git "${WS_TMP}/WhiteSur-icon-theme" >/dev/null 2>&1; then
      (cd "${WS_TMP}/WhiteSur-icon-theme" && sudo bash ./install.sh -d /usr/share/icons -t default >/dev/null 2>&1) || true
    elif command -v curl >/dev/null 2>&1; then
      if curl -fsSL https://github.com/vinceliuice/WhiteSur-icon-theme/archive/refs/heads/master.tar.gz -o "${WS_TMP}/ws.tar.gz" 2>/dev/null; then
        tar -xzf "${WS_TMP}/ws.tar.gz" -C "${WS_TMP}" 2>/dev/null || true
        WS_SRC="$(find "${WS_TMP}" -maxdepth 1 -type d -name 'WhiteSur-icon-theme*' | head -n1 || true)"
        if [[ -n "${WS_SRC}" && -f "${WS_SRC}/install.sh" ]]; then
          (cd "${WS_SRC}" && sudo bash ./install.sh -d /usr/share/icons -t default >/dev/null 2>&1) || true
        fi
      fi
    fi
    rm -rf "${WS_TMP}"
  fi
fi

for ws_theme in GoshawkCoast-WhiteSur GoshawkCoast-WhiteSur-dark; do
  if [[ -d "${AIROOTFS}/usr/share/icons/${ws_theme}" ]]; then
    sudo rm -rf "/usr/share/icons/${ws_theme}"
    sudo cp -a "${AIROOTFS}/usr/share/icons/${ws_theme}" "/usr/share/icons/${ws_theme}"
  fi
done

# Use upstream WhiteSur's native System Settings & Finder icons for goshawk-settings & goshawk-finder when present
WS_SETTINGS_SRC=""
for cand in \
  /usr/share/icons/WhiteSur/apps/scalable/preferences-system.svg \
  /usr/share/icons/WhiteSur/apps/scalable/systemsettings.svg \
  /usr/share/icons/WhiteSur/apps/scalable/org.kde.systemsettings.svg; do
  if [[ -f "${cand}" ]]; then
    WS_SETTINGS_SRC="${cand}"
    break
  fi
done
WS_FINDER_SRC=""
for cand in \
  /usr/share/icons/WhiteSur/apps/scalable/system-file-manager.svg \
  /usr/share/icons/WhiteSur/apps/scalable/org.kde.dolphin.svg; do
  if [[ -f "${cand}" ]]; then
    WS_FINDER_SRC="${cand}"
    break
  fi
done
for ws_theme in GoshawkCoast-WhiteSur GoshawkCoast-WhiteSur-dark; do
  ws_apps="/usr/share/icons/${ws_theme}/scalable/apps"
  if [[ -d "${ws_apps}" ]]; then
    if [[ -n "${WS_SETTINGS_SRC}" ]]; then
      sudo cp -Lf "${WS_SETTINGS_SRC}" "${ws_apps}/goshawk-settings.svg"
      sudo cp -Lf "${WS_SETTINGS_SRC}" "${ws_apps}/systemsettings.svg"
      sudo cp -Lf "${WS_SETTINGS_SRC}" "${ws_apps}/preferences-system.svg"
    fi
    if [[ -n "${WS_FINDER_SRC}" ]]; then
      sudo cp -Lf "${WS_FINDER_SRC}" "${ws_apps}/goshawk-finder.svg"
    fi
  fi
done

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  for ic in WhiteSur WhiteSur-dark GoshawkCoast-WhiteSur GoshawkCoast-WhiteSur-dark; do
    if [[ -d "/usr/share/icons/${ic}" ]]; then
      sudo gtk-update-icon-cache -f -t "/usr/share/icons/${ic}" >/dev/null 2>&1 || true
    fi
  done
fi

# Ensure Goshawk built-in app .desktop entries use theme icon names (not hardcoded pixmaps) so WhiteSur icons apply cleanly
for pair in "lyrebird.desktop:lyrebird" "condor.desktop:condor" "merlin-assistant.desktop:merlin-assistant" "vulture.desktop:vulture"; do
  d_name="${pair%%:*}"
  i_name="${pair##*:}"
  if [[ -f "/usr/share/applications/${d_name}" ]]; then
    sudo sed -i "0,/^Icon=.*/s|^Icon=.*|Icon=${i_name}|" "/usr/share/applications/${d_name}" || true
  fi
  if [[ -f "${HOME}/.local/share/applications/${d_name}" ]]; then
    sed -i "0,/^Icon=.*/s|^Icon=.*|Icon=${i_name}|" "${HOME}/.local/share/applications/${d_name}" || true
  fi
done

# 8. Native Coast Apps: Goshawk Finder & Goshawk Settings (Default theme keeps Dolphin & KDE Settings)
sudo install -d /usr/local/lib/goshawk-finder /usr/local/lib/goshawk-settings /usr/share/applications
if [[ -d "${AIROOTFS}/usr/local/lib/goshawk-finder" ]]; then
  sudo cp -af "${AIROOTFS}/usr/local/lib/goshawk-finder/." /usr/local/lib/goshawk-finder/
fi
if [[ -d "${AIROOTFS}/usr/local/lib/goshawk-settings" ]]; then
  sudo cp -af "${AIROOTFS}/usr/local/lib/goshawk-settings/." /usr/local/lib/goshawk-settings/
fi
for bin_name in goshawk-finder goshawk-settings goshawk-filemanager1; do
  if [[ -f "${AIROOTFS}/usr/local/bin/${bin_name}" ]]; then
    sudo install -Dm755 "${AIROOTFS}/usr/local/bin/${bin_name}" "/usr/local/bin/${bin_name}"
  fi
done
for desk_name in goshawk-finder.desktop goshawk-settings.desktop; do
  if [[ -f "${AIROOTFS}/usr/share/applications/${desk_name}" ]]; then
    sudo install -Dm644 "${AIROOTFS}/usr/share/applications/${desk_name}" "/usr/share/applications/${desk_name}"
  fi
done
if command -v update-desktop-database >/dev/null 2>&1; then
  sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
fi

# 9. Updated Theme & Layout Switchers
if [[ -f "${AIROOTFS}/usr/local/bin/apexos-theme-switch" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-theme-switch" /usr/local/bin/apexos-theme-switch
  sudo ln -sf /usr/local/bin/apexos-theme-switch /usr/local/bin/goshawk-theme-switch
fi
if [[ -f "${AIROOTFS}/usr/local/bin/apexos-layout-switcher" ]]; then
  sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-layout-switcher" /usr/local/bin/apexos-layout-switcher
  sudo ln -sf /usr/local/bin/apexos-layout-switcher /usr/local/bin/goshawk-layout-switcher
fi

# 9. Refresh Plasma SVG & QML bytecode caches and apply Coast layout
rm -rf "${HOME}/.cache/plasmashell/qmlcache" "${HOME}/.cache/qmlcache" 2>/dev/null || true
rm -f "${HOME}/.cache/plasma_theme_"*.kcache "${HOME}/.cache/plasma-svgelements-"* 2>/dev/null || true
if command -v kbuildsycoca6 >/dev/null 2>&1; then
  kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
fi

if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
  echo "==> Applying ${VARIANT}..."
  /usr/local/bin/apexos-theme-switch "${VARIANT}" --reset-layout
fi

echo ""
echo "✓ Goshawk Coast installed and applied!"
echo "  Switch anytime:"
echo "    goshawk-theme-switch coast-dark   # Goshawk Coast Dark"
echo "    goshawk-theme-switch coast-light  # Goshawk Coast Light"
echo "    goshawk-theme-switch dark         # Back to Goshawk Dark"
echo "    goshawk-theme-switch light        # Back to Goshawk Light"
