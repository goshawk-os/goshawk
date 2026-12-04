#!/usr/bin/env bash
# Goshawk OS — Archiso Profile Definition (Arch x86-64-v3 + NVIDIA + KDE Plasma)

iso_name="GoshawkOS"
iso_label="GOSHAWK_$(date --date="@${SOURCE_DATE_EPOCH:-$(date +%s)}" +%Y%m)"
iso_publisher="Goshawk OS / goshawk-os.com <https://goshawk-os.com>"
iso_application="Goshawk OS Gaming Live/Install Medium (NVIDIA + KDE Plasma)"
iso_version="$(date --date="@${SOURCE_DATE_EPOCH:-$(date +%s)}" +%Y.%m.%d)"
install_dir="arch"
buildmodes=('iso')
bootmodes=(
  'bios.syslinux'
  'uefi.systemd-boot'
)
arch="x86_64"
pacman_conf="pacman.conf"
airootfs_image_type="squashfs"
airootfs_image_tool_options=('-comp' 'zstd' '-Xcompression-level' '19' '-b' '1M')
bootstrap_tarball_compression=('zstd' '-c' '-T0' '--auto-threads=logical' '--long' '-19')

file_permissions=(
  ["/root"]="0:0:750"
  ["/root/customize_airootfs.sh"]="0:0:755"
  ["/usr/local/bin/apexos-game-launch"]="0:0:755"
  ["/usr/local/bin/apexos-firstboot"]="0:0:755"
  ["/usr/local/bin/apexos-do-update"]="0:0:755"
  ["/usr/local/bin/apexos-layout-switcher"]="0:0:755"
  ["/usr/local/bin/apexos-theme-switch"]="0:0:755"
  ["/usr/local/bin/apexos-align"]="0:0:755"
  ["/usr/local/bin/apexos-normalize-icons"]="0:0:755"
  ["/usr/local/bin/apexos-exe-helper"]="0:0:755"
  ["/usr/local/bin/merlin-assistant"]="0:0:755"
  ["/usr/local/bin/vulture"]="0:0:755"
  ["/usr/local/bin/vulture-helper"]="0:0:755"
  ["/usr/local/bin/lyrebird"]="0:0:755"
  ["/usr/local/bin/condor"]="0:0:755"
  ["/usr/local/bin/condor-helper"]="0:0:755"
  ["/usr/local/bin/condor-askpass"]="0:0:755"
  ["/usr/local/bin/goshawk-calamares-prepare"]="0:0:755"
  ["/usr/local/bin/goshawk-label-root"]="0:0:755"
  ["/usr/local/bin/goshawk-settings"]="0:0:755"
  ["/usr/local/bin/goshawk-build-coast-kvantum"]="0:0:755"
  ["/usr/local/bin/mockingbird"]="0:0:755"
  ["/usr/local/bin/mockingbird-windows-start"]="0:0:755"
  ["/usr/local/lib/mockingbird/winstart_helper.py"]="0:0:755"
  ["/usr/local/bin/aegis"]="0:0:755"
  ["/usr/local/bin/aegis-firewall"]="0:0:755"
  ["/usr/local/libexec/goshawk-brave-x11/brave"]="0:0:755"
)
