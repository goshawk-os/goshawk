#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS — Live System Upgrade Script: Complete Windows-Friendly Pack (v2)
# Applies ALL Windows-switcher upgrades directly onto an already-installed
# Goshawk OS system without needing to reinstall from ISO:
#   - .exe / .msi Windows App Helper + Bottles fallback
#   - Win+V Clipboard, Win+. Emoji, NumLock ON, Windows Scroll-Wheel Mode
#   - Explorer-like Dolphin Thumbnails + Right-Click Office Templates (.txt/.docx/.xlsx)
#   - Plug-and-play .AppImage (fuse2), Windows Shares/USB Phones (kio-extras/kio-fuse/smbclient)
#   - Native PDF Reader (Okular), Wi-Fi Scanner (Skanpage + AirScan), USB Flasher (ISO Image Writer)
#   - Gaming Mice (libratbag) & Phone Sync (KDE Connect)
#   - Auto Firewall Rules for KDE Connect, LocalSend & Wi-Fi Printers + Avahi mDNS
#   - Automatic Weekly Package Cache Cleanup (paccache.timer) + Pre-Update Timeshift Checkbox
#   - 1-Click Unlock Windows NTFS Drive & Copy System Info for Support in Goshawk OS Welcome
#
# Run from the apexos/ folder:
#   bash install-windows-friendly-pack.sh
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AIROOTFS="${SCRIPT_DIR}/airootfs"

if [[ ! -d "${AIROOTFS}" ]]; then
  echo "Error: Run this script from inside the apexos/ directory." >&2
  exit 1
fi

echo "==> [1/7] Installing native Windows-friendly packages..."
sudo pacman -S --needed --noconfirm \
  ffmpegthumbs \
  kdegraphics-thumbnailers \
  kimageformats \
  icoutils \
  kdenetwork-filesharing \
  kdeconnect \
  gnome-disk-utility \
  pacman-contrib \
  libratbag \
  avahi \
  kio-extras \
  kio-fuse \
  smbclient \
  fuse2 \
  okular \
  isoimagewriter \
  sane-airscan \
  skanpage \
  cups-pk-helper \
  cups-browsed \
  nvidia-prime \
  mesa \
  lib32-mesa \
  vulkan-intel \
  lib32-vulkan-intel \
  vulkan-radeon \
  lib32-vulkan-radeon \
  intel-media-driver \
  cachyos-settings \
  scx-tools \
  switcheroo-control \
  thermald

echo "==> [2/7] Enabling automatic cache cleanup, mouse daemon, Avahi mDNS & network printing..."
if [[ -f /etc/nsswitch.conf ]] && ! grep -q 'mdns_minimal' /etc/nsswitch.conf; then
  sudo sed -i -E 's/^(hosts:.*)(resolve|dns)/\1mdns_minimal [NOTFOUND=return] \2/' /etc/nsswitch.conf || true
fi
if [[ -f /etc/cups/cups-files.conf ]]; then
  if grep -q '^SystemGroup ' /etc/cups/cups-files.conf; then
    sudo sed -i 's/^SystemGroup .*/SystemGroup sys root wheel/' /etc/cups/cups-files.conf || true
  else
    echo 'SystemGroup sys root wheel' | sudo tee -a /etc/cups/cups-files.conf >/dev/null
  fi
fi
sudo usermod -aG sys,lp "${USER}" || true
sudo systemctl enable --now paccache.timer || true
sudo systemctl enable --now fstrim.timer || true
sudo systemctl enable --now systemd-oomd.service || true
sudo systemctl enable --now thermald.service || true
sudo systemctl enable --now ratbagd.service || true
sudo systemctl enable --now avahi-daemon.service || true
sudo systemctl enable --now cups.socket || true
sudo systemctl enable --now cups.service || true
sudo systemctl enable --now cups-browsed.service || true
sudo systemctl enable --now scx_loader.service || true
sudo systemctl enable --now switcheroo-control.service || true
sudo systemctl restart avahi-daemon.service cups.service cups-browsed.service || true

echo "==> [3/7] Installing updated Goshawk OS Welcome, Updater, Safe Helper, .exe/.msi Helper & Performance Configs..."
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-exe-helper" /usr/local/bin/apexos-exe-helper
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-welcome" /usr/local/bin/apexos-welcome
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-updater" /usr/local/bin/apexos-updater
sudo install -Dm755 "${AIROOTFS}/usr/local/bin/apexos-do-update" /usr/local/bin/apexos-do-update
sudo install -Dm644 "${AIROOTFS}/usr/share/applications/apexos-exe-helper.desktop" /usr/share/applications/apexos-exe-helper.desktop
sudo install -Dm644 "${AIROOTFS}/etc/systemd/system/apexos-firewall-defaults.service" /etc/systemd/system/apexos-firewall-defaults.service
sudo install -Dm644 "${AIROOTFS}/etc/environment" /etc/environment
sudo install -Dm644 "${AIROOTFS}/etc/gamemode.ini" /etc/gamemode.ini
sudo install -Dm644 "${AIROOTFS}/etc/modprobe.d/nvidia-apexos.conf" /etc/modprobe.d/nvidia-apexos.conf
sudo install -Dm644 "${AIROOTFS}/etc/sysctl.d/99-apexos-gaming.conf" /etc/sysctl.d/99-apexos-gaming.conf
sudo install -Dm644 "${AIROOTFS}/etc/udev/rules.d/60-apexos-gaming.rules" /etc/udev/rules.d/60-apexos-gaming.rules
sudo install -Dm644 "${AIROOTFS}/etc/udisks2/mount_options.conf" /etc/udisks2/mount_options.conf
sudo install -Dm644 "${AIROOTFS}/etc/systemd/system.conf.d/99-apexos-fast-shutdown.conf" /etc/systemd/system.conf.d/99-apexos-fast-shutdown.conf
sudo install -Dm644 "${AIROOTFS}/etc/systemd/user.conf.d/99-apexos-limits.conf" /etc/systemd/user.conf.d/99-apexos-limits.conf
sudo install -Dm644 "${AIROOTFS}/etc/fonts/conf.d/60-apexos-win-metrics.conf" /etc/fonts/conf.d/60-apexos-win-metrics.conf
sudo install -Dm644 "${AIROOTFS}/etc/pacman.d/hooks/95-apexos-steam-hybrid.hook" /etc/pacman.d/hooks/95-apexos-steam-hybrid.hook
mkdir -p "${HOME}/.config"
install -Dm644 "${AIROOTFS}/etc/skel/.config/brave-flags.conf" "${HOME}/.config/brave-flags.conf"
if [[ -f /usr/share/applications/steam.desktop ]]; then
  sudo sed -i 's/^PrefersNonDefaultGPU=true/PrefersNonDefaultGPU=false/' /usr/share/applications/steam.desktop || true
fi
sudo sysctl --system >/dev/null 2>&1 || true
sudo udevadm control --reload-rules >/dev/null 2>&1 || true
sudo fc-cache -f >/dev/null 2>&1 || true
sudo update-desktop-database /usr/share/applications >/dev/null 2>&1 || true

echo "==> [4/7] Allowing KDE Connect Phone Sync, LocalSend & Wi-Fi Printers (mDNS) in Firewall..."
sudo /usr/local/bin/apexos-do-update fix-firewall || true
sudo touch /var/lib/apexos-firewall-defaults.done || true

echo "==> [5/7] Installing Right-Click 'Create New' Windows Document Templates (.txt, .docx, .xlsx)..."
mkdir -p "${HOME}/Templates"
cp -an "${AIROOTFS}/etc/skel/Templates/." "${HOME}/Templates/" || true
sudo mkdir -p /usr/share/templates/.source
sudo cp -a "${AIROOTFS}/usr/share/templates/." /usr/share/templates/

echo "==> [6/7] Configuring SDDM NumLock ON + default .exe/.msi & PDF associations..."
if [[ -f /etc/sddm.conf.d/10-apexos-wayland.conf ]]; then
  if ! grep -q '^Numlock=' /etc/sddm.conf.d/10-apexos-wayland.conf; then
    sudo sed -i '/^\[General\]/a Numlock=on' /etc/sddm.conf.d/10-apexos-wayland.conf
  fi
fi
xdg-mime default apexos-exe-helper.desktop \
  application/x-ms-dos-executable \
  application/x-msdownload \
  application/x-msi \
  application/vnd.microsoft.portable-executable || true
xdg-mime default org.kde.okular.desktop application/pdf || true

echo "==> [7/7] Applying Windows 11 shortcuts (Win+I/L/R/Tab/E/D/V/./Shift+S, PrintScreen), centered windows, thumbnail Alt+Tab & snappy animations..."
KWC="$(command -v kwriteconfig6 || command -v kwriteconfig5 || true)"
if [[ -n "${KWC}" ]]; then
  "${KWC}" --file kdeglobals --group KDE --key SingleClick false || true
  "${KWC}" --file kdeglobals --group KDE --key AnimationDurationFactor 0.65 || true
  "${KWC}" --file kcminputrc --group Keyboard --key NumLock 0 || true
  "${KWC}" --file kwinrc --group Wayland --key EnablePrimarySelection false || true
  "${KWC}" --file kwinrc --group Windows --key Placement Centered || true
  "${KWC}" --file kwinrc --group Windows --key ElectricBorderTiling true || true
  "${KWC}" --file kwinrc --group TabBox --key LayoutName thumbnail_grid || true
  "${KWC}" --file kglobalshortcutsrc --group klipper --key "show-on-mouse-pos" "Meta+V,Meta+V,Open Klipper at Mouse Position" || true
  "${KWC}" --file kglobalshortcutsrc --group ksmserver --key "Lock Session" $'Meta+L\tScreensaver,Meta+L\tScreensaver,Lock Session' || true
  "${KWC}" --file kglobalshortcutsrc --group kwin --key "Overview" $'Meta+Tab\tMeta+W,Meta+W,Toggle Overview' || true
  "${KWC}" --file kglobalshortcutsrc --group kwin --key "Show Desktop" "Meta+D,Meta+D,Peek at Desktop" || true
  "${KWC}" --file kglobalshortcutsrc --group "services" --group "apexos-welcome.desktop" --key "_launch" "Meta+I" || true
  "${KWC}" --file kglobalshortcutsrc --group "services" --group "org.kde.dolphin.desktop" --key "_launch" "Meta+E" || true
  "${KWC}" --file kglobalshortcutsrc --group "services" --group "org.kde.krunner.desktop" --key "_launch" $'Alt+Space\tMeta+R\tSearch' || true
  "${KWC}" --file kglobalshortcutsrc --group "services" --group "org.kde.plasma-systemmonitor.desktop" --key "_launch" "Ctrl+Shift+Esc" || true
  "${KWC}" --file kglobalshortcutsrc --group "services" --group "org.kde.plasma.emojier.desktop" --key "_launch" "Meta+." || true
  "${KWC}" --file kglobalshortcutsrc --group "services" --group "org.kde.spectacle.desktop" --key "RectangularRegionScreenShot" $'Meta+Shift+S\tPrint' || true
  dbus-send --session --type=signal /KWin org.kde.KWin.reloadConfig >/dev/null 2>&1 || true
fi

echo ""
echo "All Windows 11 integration & performance upgrades have been installed on your live Goshawk OS system!"
echo "Log out and back in (or reboot) once so the new shortcuts, fast ntfs3 mounting, and systemd limits take full effect."
