#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS — airootfs customization script (runs inside chroot during build)
# ==============================================================================
set -e -u

# 1. Locale, Keymap, Timezone & Wireless Regulatory Domain defaults (GB)
# Pre-configuring these prevents systemd-firstboot or wireless-regdom from
# prompting interactively for a country/keymap code on first live USB boot.
sed -i 's/^#en_GB.UTF-8 UTF-8/en_GB.UTF-8 UTF-8/' /etc/locale.gen
sed -i 's/^#en_US.UTF-8 UTF-8/en_US.UTF-8 UTF-8/' /etc/locale.gen
locale-gen
echo "LANG=en_GB.UTF-8" > /etc/locale.conf
echo "KEYMAP=uk" > /etc/vconsole.conf
ln -sf /usr/share/zoneinfo/Europe/London /etc/localtime
mkdir -p /etc/conf.d
cat > /etc/conf.d/wireless-regdom <<'EOF'
WIRELESS_REGDOM="GB"
EOF
systemctl mask systemd-firstboot.service || true

# 2. Create live user 'apex' with gaming/audio/video/sudo groups
if ! id -u apex >/dev/null 2>&1; then
  for grp in wheel video audio input storage optical network gamemode sys lp; do
    groupadd -f "$grp"
  done
  useradd -m -G wheel,video,audio,input,storage,optical,network,gamemode,sys,lp -s /bin/bash apex
  echo "apex:apex" | chpasswd
  echo "root:apex" | chpasswd
fi

# Passwordless sudo for wheel in live session
echo "%wheel ALL=(ALL:ALL) NOPASSWD: ALL" > /etc/sudoers.d/10-apexos-live
chmod 440 /etc/sudoers.d/10-apexos-live

# 3. Enable core desktop, gaming, scheduler, and NVIDIA power services
systemctl enable sddm.service || true
systemctl enable NetworkManager.service || true
systemctl enable bluetooth.service || true
systemctl enable power-profiles-daemon.service || true
systemctl enable ananicy-cpp.service || true
systemctl enable irqbalance.service || true
systemctl enable systemd-oomd.service || true
systemctl enable thermald.service || true
systemctl enable fstrim.timer || true
systemctl enable cups.socket || true
systemctl enable cups.service || true
systemctl enable cups-browsed.service || true
systemctl enable avahi-daemon.service || true
systemctl enable cronie.service || true
systemctl enable paccache.timer || true
systemctl enable ratbagd.service || true
systemctl enable ufw.service || true
systemctl enable apexos-firewall-defaults.service || true
systemctl enable goshawk-calamares-prepare.service || true
systemctl enable goshawk-pacman-init.service || true
update-desktop-database /usr/share/applications >/dev/null 2>&1 || true

# Configure nss-mdns (.local hostname resolution for Wi-Fi / network printers) & CUPS wheel admin access
if [[ -f /etc/nsswitch.conf ]] && ! grep -q 'mdns_minimal' /etc/nsswitch.conf; then
  sed -i -E 's/^(hosts:.*)(resolve|dns)/\1mdns_minimal [NOTFOUND=return] \2/' /etc/nsswitch.conf || true
fi
if [[ -f /etc/cups/cups-files.conf ]]; then
  if grep -q '^SystemGroup ' /etc/cups/cups-files.conf; then
    sed -i 's/^SystemGroup .*/SystemGroup sys root wheel/' /etc/cups/cups-files.conf || true
  else
    echo 'SystemGroup sys root wheel' >> /etc/cups/cups-files.conf
  fi
fi

# Enable sched-ext loader & automatic hybrid discrete GPU switching (Optimus/PRIME)
systemctl enable scx_loader.service || true
systemctl enable switcheroo-control.service || true
if [[ -f /usr/share/applications/steam.desktop ]]; then
  sed -i 's/^PrefersNonDefaultGPU=true/PrefersNonDefaultGPU=false/' /usr/share/applications/steam.desktop || true
fi

# Enable NVIDIA Dynamic Boost (laptop GPU wattage boost) & suspend/hibernate VRAM preservation
systemctl enable nvidia-powerd.service || true
systemctl enable nvidia-suspend.service || true
systemctl enable nvidia-hibernate.service || true
systemctl enable nvidia-resume.service || true

# Skip waiting for network during boot (shaves 2-5 seconds off boot time)
systemctl disable NetworkManager-wait-online.service || true
systemctl mask NetworkManager-wait-online.service || true

# 4. Generate ApexOSDark & ApexOSLight Kvantum frosted-glass themes + icon cache + bytecode
if [[ -d /usr/share/Kvantum ]] && command -v python3 >/dev/null 2>&1; then
  python3 - <<'PY' || true
import configparser, pathlib, re, shutil
import xml.etree.ElementTree as ET

root = pathlib.Path("/usr/share/Kvantum")
specs = [
    (
        "ApexOSDark",
        ["KvGnomeDark", "KvArcDark", "KvMojave", "KvFlat", "KvDefault"],
        26,
        "#18191c",
        {
            "window.color": "#18191c",
            "inactive.window.color": "#18191c",
            "base.color": "#1c1d20",
            "inactive.base.color": "#1c1d20",
            "alt.base.color": "#222428",
            "button.color": "#2b2c30",
            "highlight.color": "#0078d4",
            "inactive.highlight.color": "#2b4b6b",
            "text.color": "#ffffff",
            "window.text.color": "#ffffff",
            "button.text.color": "#ffffff",
            "highlight.text.color": "#ffffff",
        },
    ),
    (
        "ApexOSLight",
        ["KvGnome", "KvArc", "KvMojaveLight", "KvFlatLight", "KvDefault"],
        26,
        "#c6c4be",
        {
            "window.color": "#c6c4be",
            "inactive.window.color": "#bebcb6",
            "base.color": "#d2d0ca",
            "inactive.base.color": "#cccac4",
            "alt.base.color": "#cac8c2",
            "button.color": "#dad8d2",
            "highlight.color": "#2b506e",
            "inactive.highlight.color": "#aec0cf",
            "text.color": "#181a1e",
            "inactive.text.color": "#3e4249",
            "window.text.color": "#181a1e",
            "inactive.window.text.color": "#3e4249",
            "button.text.color": "#181a1e",
            "disabled.text.color": "#585c64",
            "highlight.text.color": "#f2f1ee",
        },
    ),
]

def patch_window_svg(svg_path: pathlib.Path, win_hex: str) -> None:
    try:
        raw = svg_path.read_text(encoding="utf-8")
        for prefix, uri in re.findall(r'xmlns(?::([a-zA-Z0-9_-]+))?="([^"]+)"', raw):
            ET.register_namespace(prefix, uri)
        tree = ET.parse(svg_path)
        svg_root = tree.getroot()
        target_ids = {"window-normal", "window-normal-inactive", "window-active", "window-inactive"}
        changed = False
        for el in svg_root.iter():
            if el.attrib.get("id") in target_ids:
                for node in [el] + list(el.iter()):
                    tag = node.tag.split("}")[-1]
                    if tag in ("rect", "path", "polygon"):
                        style = node.attrib.get("style", "")
                        if style:
                            style = re.sub(r"fill:[^;]+;?", "", style)
                            style = re.sub(r"fill-opacity:[^;]+;?", "", style)
                            style = re.sub(r"(?<![a-zA-Z-])opacity:[^;]+;?", "", style)
                            style = style.rstrip(";")
                            node.attrib["style"] = (style + ";" if style else "") + f"fill:{win_hex};fill-opacity:1;opacity:1"
                        else:
                            node.attrib["fill"] = win_hex
                            node.attrib["fill-opacity"] = "1"
                            node.attrib["opacity"] = "1"
                        changed = True
        if changed:
            tree.write(svg_path, encoding="utf-8", xml_declaration=True)
    except Exception:
        pass

for target_name, candidates, opacity_drop, win_hex, palette in specs:
    src_dir = None
    src_name = ""
    for cand in candidates:
        d = root / cand
        if (d / f"{cand}.svg").is_file() and (d / f"{cand}.kvconfig").is_file():
            src_dir = d
            src_name = cand
            break
    if src_dir is None:
        continue
    dst_dir = root / target_name
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst_svg = dst_dir / f"{target_name}.svg"
    shutil.copyfile(src_dir / f"{src_name}.svg", dst_svg)
    patch_window_svg(dst_svg, win_hex)

    cfg = configparser.ConfigParser(interpolation=None)
    cfg.optionxform = str
    cfg.read(src_dir / f"{src_name}.kvconfig", encoding="utf-8")

    if cfg.has_section("General"):
        cfg.remove_section("General")
    if not cfg.has_section("%General"):
        cfg.add_section("%General")
    cfg.set("%General", "composite", "true")
    cfg.set("%General", "translucent_windows", "true")
    cfg.set("%General", "blurring", "true")
    cfg.set("%General", "popup_blurring", "true")
    cfg.set("%General", "reduce_window_opacity", str(opacity_drop))
    cfg.set("%General", "reduce_menu_opacity", "14")
    cfg.set("%General", "opaque", "kscreenlocker,kwin,plasmashell")
    cfg.set("%General", "animate_states", "false")
    cfg.set("%General", "no_window_pattern", "true")
    cfg.set("%General", "toolbar_interior_spacing", "0")
    cfg.set("%General", "merge_menubar_with_toolbar", "true")
    cfg.set("%General", "layout_margin", "3")

    if not cfg.has_section("GeneralColors"):
        cfg.add_section("GeneralColors")
    for k, v in palette.items():
        cfg.set("GeneralColors", k, v)

    if target_name == "ApexOSLight":
        for sec in cfg.sections():
            if sec in ("%General", "GeneralColors", "Hacks", "MenuItem", "HeaderSection"):
                continue
            for opt in ("text.normal.color", "text.focus.color", "text.press.color", "text.toggle.color"):
                if cfg.has_option(sec, opt):
                    val = cfg.get(sec, opt).strip().lower()
                    if val in ("white", "#fff", "#ffffff") or val.startswith("#f") or val.startswith("#e") or val.startswith("#d"):
                        cfg.set(sec, opt, "#1c1e22")

    if not cfg.has_section("Window"):
        cfg.add_section("Window")
    cfg.set("Window", "interior", "true")
    cfg.set("Window", "frame", "false")
    for side in ("top", "bottom", "left", "right"):
        cfg.set("Window", f"frame.{side}", "0")

    for sec in ("Toolbar", "MenuBar", "Dock", "DockTitle"):
        if not cfg.has_section(sec):
            cfg.add_section(sec)
        cfg.set(sec, "frame", "false")
        cfg.set(sec, "interior", "false")
        for side in ("top", "bottom", "left", "right"):
            cfg.set(sec, f"frame.{side}", "0")
        cfg.set(sec, "frame.expansion", "0")

    if not cfg.has_section("Hacks"):
        cfg.add_section("Hacks")
    cfg.set("Hacks", "transparent_dolphin_view", "false")
    cfg.set("Hacks", "blur_translucent", "true")
    cfg.set("Hacks", "blur_only_active_window", "false")
    cfg.set("Hacks", "transparent_ktitle_label", "true")
    cfg.set("Hacks", "transparent_menutitle", "true")
    cfg.set("Hacks", "respect_darkness", "true")

    with (dst_dir / f"{target_name}.kvconfig").open("w", encoding="utf-8") as fh:
        cfg.write(fh, space_around_delimiters=False)
PY
  if [[ -x /usr/local/bin/goshawk-build-coast-kvantum ]]; then
    /usr/local/bin/goshawk-build-coast-kvantum || true
  fi
fi

# Install upstream WhiteSur icon pack into the ISO so Goshawk Coast themes work offline out of the box
if [[ ! -f /usr/share/icons/WhiteSur/index.theme ]] && command -v git >/dev/null 2>&1; then
  WS_TMP="$(mktemp -d /tmp/goshawk-whitesur.XXXXXX)"
  if git clone --depth=1 https://github.com/vinceliuice/WhiteSur-icon-theme.git "${WS_TMP}/WhiteSur-icon-theme" >/dev/null 2>&1; then
    (cd "${WS_TMP}/WhiteSur-icon-theme" && bash ./install.sh -d /usr/share/icons -t default >/dev/null 2>&1) || true
  fi
  rm -rf "${WS_TMP}"
fi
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
      cp -Lf "${WS_SETTINGS_SRC}" "${ws_apps}/goshawk-settings.svg"
      cp -Lf "${WS_SETTINGS_SRC}" "${ws_apps}/systemsettings.svg"
      cp -Lf "${WS_SETTINGS_SRC}" "${ws_apps}/preferences-system.svg"
    fi
    if [[ -n "${WS_FINDER_SRC}" ]]; then
      cp -Lf "${WS_FINDER_SRC}" "${ws_apps}/goshawk-finder.svg"
    fi
  fi
done

if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  for ic in Goshawk hicolor WhiteSur WhiteSur-dark GoshawkCoast-WhiteSur GoshawkCoast-WhiteSur-dark; do
    [[ -d "/usr/share/icons/${ic}" ]] && gtk-update-icon-cache -f -t "/usr/share/icons/${ic}" >/dev/null 2>&1 || true
  done
fi
if command -v python3 >/dev/null 2>&1; then
  for pydir in \
    /usr/local/lib/vulture \
    /usr/local/lib/goshawk-finder \
    /usr/local/lib/goshawk-settings \
    /usr/local/share/condor/backend \
    /usr/local/share/merlin-assistant/backend \
    /usr/local/share/lyrebird/backend; do
    [[ -d "${pydir}" ]] && python3 -m compileall -q "${pydir}" || true
  done
fi

# Create goshawk-* CLI symlinks alongside backward-compatible apexos-* and legacy app commands
for cmd in do-update theme-switch align normalize-icons layout-switcher exe-helper game-launch; do
  if [[ -x "/usr/local/bin/apexos-${cmd}" ]]; then
    ln -sf "/usr/local/bin/apexos-${cmd}" "/usr/local/bin/goshawk-${cmd}"
  fi
done
[[ -x /usr/local/bin/merlin-assistant ]] && ln -sf /usr/local/bin/merlin-assistant /usr/local/bin/goshawk-assistant
[[ -x /usr/local/bin/vulture ]] && ln -sf /usr/local/bin/vulture /usr/local/bin/goshawk-cleaner

# 5. Set Goshawk Dark as the default KDE Plasma 6 Global Theme, Plasma style, Aurorae, Kvantum, Konsole & splash
mkdir -p /etc/skel/.config /etc/skel/.config/Kvantum
rm -rf \
  /etc/skel/.config/kdedefaults \
  /etc/skel/.config/panel-colorizer \
  /etc/skel/.config/plasma-org.kde.plasma.desktop-appletsrc \
  /etc/skel/.config/plasmashellrc \
  /etc/skel/.config/kwinrc \
  /etc/skel/.config/kcminputrc

cat > /etc/skel/.config/kdeglobals <<'EOF'
[General]
ColorScheme=ApexOSDark
Name=Goshawk Dark

[Icons]
Theme=Goshawk

[KDE]
AnimationDurationFactor=0.65
LookAndFeelPackage=org.apexos.dark
SingleClick=false
widgetStyle=kvantum
EOF

cat > /etc/skel/.config/Kvantum/kvantum.kvconfig <<'EOF'
[General]
theme=ApexOSDark
EOF

cat > /etc/skel/.config/plasmarc <<'EOF'
[Theme]
name=ApexOSDark
EOF

cat > /etc/skel/.config/konsolerc <<'EOF'
[Desktop Entry]
DefaultProfile=ApexOSDark.profile
EOF

cat > /etc/skel/.config/ksplashrc <<'EOF'
[KSplash]
Engine=KSplashQML
Theme=org.apexos.dark
EOF

AURORAE_LIB="org.kde.breeze"
AURORAE_THEME="Breeze"
if [[ -d /usr/share/aurorae/themes/ApexOSDark ]]; then
  if [[ -f /usr/lib/qt6/plugins/org.kde.kdecoration3/org.kde.kwin.aurorae.so ]]; then
    AURORAE_LIB="org.kde.kwin.aurorae"
    AURORAE_THEME="__aurorae__svg__ApexOSDark"
  elif [[ -f /usr/lib/qt6/plugins/org.kde.kdecoration3/org.kde.kwin.aurorae.v2.so ]]; then
    AURORAE_LIB="org.kde.kwin.aurorae.v2"
    AURORAE_THEME="__aurorae__svg__ApexOSDark"
  elif [[ -f /usr/lib/qt6/plugins/org.kde.kdecoration2/org.kde.kwin.aurorae.so ]]; then
    AURORAE_LIB="org.kde.kwin.aurorae"
    AURORAE_THEME="__aurorae__svg__ApexOSDark"
  fi
fi

cat > /etc/skel/.config/kwinrc <<EOF
[Effect-blur]
BlurStrength=10
NoiseStrength=0

[ModifierOnlyShortcuts]
Meta=org.kde.plasmashell,/PlasmaShell,org.kde.PlasmaShell,activateLauncherMenu

[Plugins]
blurEnabled=true
contrastEnabled=true

[TabBox]
LayoutName=thumbnail_grid

[Wayland]
EnablePrimarySelection=false

[Windows]
ElectricBorderCornerRatio=0.25
ElectricBorderMaximize=true
ElectricBorderTiling=true
Placement=Centered

[org.kde.kdecoration2]
BorderSize=Normal
BorderSizeAuto=false
ButtonsOnLeft=
ButtonsOnRight=IAX
ShowToolTips=true
library=${AURORAE_LIB}
theme=${AURORAE_THEME}
EOF

cat > /etc/skel/.config/breezerc <<'EOF'
[Common]
OutlineIntensity=OutlineHigh
EOF

cat > /etc/skel/.config/kcminputrc <<'EOF'
[Keyboard]
NumLock=0

[Mouse]
cursorSize=24
cursorTheme=breeze_cursors
EOF

cat > /etc/skel/.config/kxkbrc <<'EOF'
[Layout]
LayoutList=gb
Use=true
VariantList=
EOF

cat > /etc/skel/.config/plasma-welcomerc <<'EOF'
[General]
LastSeenVersion=99.0
LiveEnvironment=false
EOF

# Sync skel updates cleanly to live user
rm -rf /home/apex/.config/kdedefaults /home/apex/.config/panel-colorizer /home/apex/.config/plasma-org.kde.plasma.desktop-appletsrc
cp -af /etc/skel/. /home/apex/ || true
chown -R apex:apex /home/apex

# Remove stray package caches, sync DBs, man/info/doc manuals & temp files to minimize ISO squashfs size
rm -rf \
  /var/cache/pacman/pkg/* \
  /var/lib/pacman/sync/* \
  /usr/share/doc/* \
  /usr/share/gtk-doc/* \
  /usr/share/man/* \
  /usr/share/info/* \
  /usr/share/help/* \
  /var/log/* \
  /tmp/* \
  /var/tmp/* \
  /root/.cache/* || true

# Remove one-shot build hook so it never re-runs after ISO creation
rm -f /etc/pacman.d/hooks/99-apexos-customize.hook
