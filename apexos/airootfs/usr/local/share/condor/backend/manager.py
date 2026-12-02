"""Condor Backend — Universal Package, AppImage, Flatpak, AUR & Uninstaller Engine for Goshawk OS."""

from __future__ import annotations

import configparser
import json
import os
import re
import shlex
import shutil
import stat
import struct
import subprocess
import tarfile
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

PKG_NAME_RE = re.compile(r"^[a-zA-Z0-9@._+-]{1,128}$")
FLATPAK_ID_RE = re.compile(r"^[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+){1,8}$")

PROTECTED_PKGS = {
    "base", "base-devel", "glibc", "gcc-libs", "bash", "coreutils", "filesystem",
    "systemd", "systemd-sysvcompat", "pacman", "pacman-contrib", "archlinux-keyring",
    "cachyos-keyring", "sudo", "polkit", "polkit-kde-agent", "dbus", "dbus-broker",
    "linux", "linux-lts", "linux-cachyos", "linux-cachyos-headers",
    "linux-cachyos-nvidia-open", "linux-firmware", "mkinitcpio", "grub", "efibootmgr",
    "networkmanager", "pipewire", "pipewire-pulse", "wireplumber", "plasma-desktop",
    "plasma-workspace", "kwin", "sddm", "qt6-base", "qt6-wayland", "python",
    "python-pyqt6", "flatpak", "breeze", "konsole", "dolphin", "systemsettings",
    "condor", "vulture", "goshawk-cleaner",
}

PROTECTED_PREFIXES = (
    "linux-", "plasma-", "kf6-", "kde-", "qt6-", "xorg-", "mesa", "vulkan-",
    "nvidia-", "kwin", "systemd", "polkit",
)

PROTECTED_DESKTOP_IDS = {
    "condor.desktop",
    "org.kde.dolphin.desktop",
    "org.kde.konsole.desktop",
    "systemsettings.desktop",
    "kdesystemsettings.desktop",
    "org.kde.systemsettings.desktop",
}

ALLOWED_ICON_DIRS = [
    Path("/usr/share/icons"),
    Path("/usr/share/pixmaps"),
    Path("/var/lib/flatpak/exports/share/icons"),
    Path.home() / ".local" / "share" / "icons",
    Path.home() / ".local" / "share" / "flatpak" / "exports" / "share" / "icons",
    Path.home() / ".local" / "share" / "condor" / "icons",
    Path.home() / ".cache" / "condor" / "icons",
]

ALLOWED_REMOTE_HOSTS = {"flathub.org", "dl.flathub.org", "www.flathub.org"}

# Curated Discover Catalog — 32 flagship desktop apps across every category
CURATED_CATALOG: list[dict[str, Any]] = [
    {
        "id": "com.discordapp.Discord",
        "name": "Discord",
        "summary": "Voice, video, and community chat for gamers and teams",
        "description": "All-in-one voice, screen-share, and text chat built for gaming communities, friends, and study groups with native Linux hardware acceleration.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "com.discordapp.Discord",
        "alt_pacman": "discord",
        "icon_name": "discord",
        "accent": "#5865F2",
        "thumb_motif": "chat",
        "size_hint": "148 MB",
        "developer": "Discord Inc.",
        "featured": True,
    },
    {
        "id": "com.obsproject.Studio",
        "name": "OBS Studio",
        "summary": "Live streaming and studio-grade screen recording",
        "description": "Industry-standard video recording and live streaming suite with NVIDIA NVENC hardware encoding, Wayland PipeWire capture, and multi-track audio mixing.",
        "category": "Media",
        "source": "flatpak",
        "package_id": "com.obsproject.Studio",
        "alt_pacman": "obs-studio",
        "icon_name": "com.obsproject.Studio",
        "accent": "#302E31",
        "thumb_motif": "media",
        "size_hint": "215 MB",
        "developer": "OBS Project",
        "featured": True,
    },
    {
        "id": "com.heroicgameslauncher.hgl",
        "name": "Heroic Games Launcher",
        "summary": "Epic Games, GOG, and Amazon Gaming with Proton",
        "description": "Sleek open-source launcher for Epic Games Store, GOG, and Amazon Prime Gaming with automatic Wine/Proton management, cloud saves, and Steam shortcuts.",
        "category": "Gaming",
        "source": "flatpak",
        "package_id": "com.heroicgameslauncher.hgl",
        "icon_name": "com.heroicgameslauncher.hgl",
        "accent": "#0EA5E9",
        "thumb_motif": "gaming",
        "size_hint": "164 MB",
        "developer": "Heroic Team",
        "featured": True,
    },
    {
        "id": "org.blender.Blender",
        "name": "Blender",
        "summary": "3D modeling, sculpting, animation, and Cycles rendering",
        "description": "Complete open-source 3D creation suite featuring OptiX/CUDA GPU ray tracing, geometry nodes, sculpting, video editing, and Grease Pencil animation.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.blender.Blender",
        "alt_pacman": "blender",
        "icon_name": "blender",
        "accent": "#EA7600",
        "thumb_motif": "creative",
        "size_hint": "410 MB",
        "developer": "Blender Foundation",
        "featured": True,
    },
    {
        "id": "com.visualstudio.code",
        "name": "Visual Studio Code",
        "summary": "Fast code editor with debugging, Git, and extensions",
        "description": "Lightweight, extensible code editor with IntelliSense, integrated terminal, Git workflow tools, and thousands of language extensions.",
        "category": "Developer",
        "source": "flatpak",
        "package_id": "com.visualstudio.code",
        "icon_name": "visual-studio-code",
        "accent": "#007ACC",
        "thumb_motif": "code",
        "size_hint": "320 MB",
        "developer": "Microsoft",
        "featured": True,
    },
    {
        "id": "com.spotify.Client",
        "name": "Spotify",
        "summary": "Stream millions of songs, albums, and podcasts",
        "description": "Official Spotify desktop client with playlists, collaborative queues, lossless podcasts, and KDE media-key integration.",
        "category": "Media",
        "source": "flatpak",
        "package_id": "com.spotify.Client",
        "icon_name": "spotify",
        "accent": "#1DB954",
        "thumb_motif": "media",
        "size_hint": "175 MB",
        "developer": "Spotify AB",
        "featured": True,
    },
    {
        "id": "org.kde.kdenlive",
        "name": "Kdenlive",
        "summary": "Multi-track nonlinear video editor for KDE Plasma",
        "description": "Professional video editing with multi-track timelines, keyframes, color grading, proxy clips, and GPU-accelerated rendering.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.kde.kdenlive",
        "alt_pacman": "kdenlive",
        "icon_name": "kdenlive",
        "accent": "#527EB2",
        "thumb_motif": "creative",
        "size_hint": "285 MB",
        "developer": "KDE Community",
    },
    {
        "id": "org.gimp.GIMP",
        "name": "GIMP",
        "summary": "GNU Image Manipulation Program for photo retouching",
        "description": "Deeply extensible photo editing, retouching, compositing, and batch image conversion with PSD, RAW, and plugin support.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.gimp.GIMP",
        "alt_pacman": "gimp",
        "icon_name": "gimp",
        "accent": "#5C5543",
        "thumb_motif": "creative",
        "size_hint": "240 MB",
        "developer": "GIMP Team",
    },
    {
        "id": "org.kde.krita",
        "name": "Krita",
        "summary": "Digital painting, concept art, and 2D animation studio",
        "description": "Artist-built illustration and painting workspace with brush stabilizers, wrap-around textures, CMYK support, and pressure-sensitive tablet engines.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.kde.krita",
        "alt_pacman": "krita",
        "icon_name": "krita",
        "accent": "#D946EF",
        "thumb_motif": "creative",
        "size_hint": "260 MB",
        "developer": "Krita Foundation",
    },
    {
        "id": "org.inkscape.Inkscape",
        "name": "Inkscape",
        "summary": "Precision vector graphics, icons, and SVG illustration",
        "description": "Professional vector design suite for logos, UI icons, diagrams, and print layouts with native SVG, PDF, and EPS support.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.inkscape.Inkscape",
        "alt_pacman": "inkscape",
        "icon_name": "inkscape",
        "accent": "#1F2937",
        "thumb_motif": "creative",
        "size_hint": "195 MB",
        "developer": "Inkscape Project",
    },
    {
        "id": "org.darktable.Darktable",
        "name": "Darktable",
        "summary": "RAW photography lighttable and non-destructive darkroom",
        "description": "Manage large camera libraries and develop RAW photos with filmic color pipelines, lens correction, and tethered shooting.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.darktable.Darktable",
        "alt_pacman": "darktable",
        "icon_name": "darktable",
        "accent": "#D97706",
        "thumb_motif": "creative",
        "size_hint": "180 MB",
        "developer": "Darktable Project",
    },
    {
        "id": "org.prismlauncher.PrismLauncher",
        "name": "Prism Launcher",
        "summary": "Custom Minecraft launcher with 1-click Modrinth & CurseForge",
        "description": "Organize isolated Minecraft instances, install Fabric/Forge/NeoForge modpacks automatically, and manage Java runtimes effortlessly.",
        "category": "Gaming",
        "source": "flatpak",
        "package_id": "org.prismlauncher.PrismLauncher",
        "icon_name": "org.prismlauncher.PrismLauncher",
        "accent": "#10B981",
        "thumb_motif": "gaming",
        "size_hint": "92 MB",
        "developer": "Prism Launcher",
    },
    {
        "id": "com.usebottles.bottles",
        "name": "Bottles",
        "summary": "Run Windows .exe software and games in isolated prefixes",
        "description": "Graphical Wine & DXVK runner manager that lets you install Windows apps and games in clean, versioned sandboxes.",
        "category": "Gaming",
        "source": "flatpak",
        "package_id": "com.usebottles.bottles",
        "icon_name": "com.usebottles.bottles",
        "accent": "#E11D48",
        "thumb_motif": "gaming",
        "size_hint": "220 MB",
        "developer": "Bottles Developers",
    },
    {
        "id": "org.libretro.RetroArch",
        "name": "RetroArch",
        "summary": "All-in-one classic console emulator with shaders & netplay",
        "description": "Unified frontend for classic console cores featuring run-ahead low-latency input, CRT shaders, RetroAchievements, and gamepad plug-and-play.",
        "category": "Gaming",
        "source": "flatpak",
        "package_id": "org.libretro.RetroArch",
        "alt_pacman": "retroarch",
        "icon_name": "retroarch",
        "accent": "#334155",
        "thumb_motif": "gaming",
        "size_hint": "155 MB",
        "developer": "Libretro",
    },
    {
        "id": "com.moonlight_stream.Moonlight",
        "name": "Moonlight",
        "summary": "Ultra-low-latency 4K game and desktop streaming client",
        "description": "Stream PC games from Sunshine or GeForce Experience at up to 4K 120 FPS with HDR and hardware video decoding.",
        "category": "Gaming",
        "source": "flatpak",
        "package_id": "com.moonlight_stream.Moonlight",
        "icon_name": "com.moonlight_stream.Moonlight",
        "accent": "#2563EB",
        "thumb_motif": "gaming",
        "size_hint": "68 MB",
        "developer": "Moonlight Project",
    },
    {
        "id": "org.mozilla.firefox",
        "name": "Mozilla Firefox",
        "summary": "Fast, independent web browser with Enhanced Tracking Protection",
        "description": "Open-source browser built for privacy, speed, vertical tabs, container isolation, and full hardware video decoding.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "org.mozilla.firefox",
        "alt_pacman": "firefox",
        "icon_name": "firefox",
        "accent": "#F97316",
        "thumb_motif": "browser",
        "size_hint": "245 MB",
        "developer": "Mozilla",
    },
    {
        "id": "com.google.Chrome",
        "name": "Google Chrome",
        "summary": "Fast web browser with Google account sync and WebGPU",
        "description": "Official Google Chrome browser with profile sync, extensions store, Widevine DRM playback, and developer tools.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "com.google.Chrome",
        "icon_name": "google-chrome",
        "accent": "#2563EB",
        "thumb_motif": "browser",
        "size_hint": "290 MB",
        "developer": "Google",
    },
    {
        "id": "org.mozilla.Thunderbird",
        "name": "Thunderbird",
        "summary": "Unified email, calendar, contacts, and RSS client",
        "description": "Manage multiple IMAP, Gmail, and Outlook mailboxes offline with integrated calendar, OpenPGP encryption, and unified inbox.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "org.mozilla.Thunderbird",
        "alt_pacman": "thunderbird",
        "icon_name": "thunderbird",
        "accent": "#0284C7",
        "thumb_motif": "chat",
        "size_hint": "210 MB",
        "developer": "MZLA Technologies",
    },
    {
        "id": "org.telegram.desktop",
        "name": "Telegram Desktop",
        "summary": "Fast cloud messaging, channels, and large file sharing",
        "description": "Native desktop Telegram client with instant sync, voice chats, folders, and support for sharing files up to 2 GB.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "org.telegram.desktop",
        "alt_pacman": "telegram-desktop",
        "icon_name": "telegram",
        "accent": "#0EA5E9",
        "thumb_motif": "chat",
        "size_hint": "112 MB",
        "developer": "Telegram FZ-LLC",
    },
    {
        "id": "org.signal.Signal",
        "name": "Signal Desktop",
        "summary": "End-to-end encrypted private messaging and voice calls",
        "description": "Open-source private messenger linked securely to your phone with disappearing messages and zero ad tracking.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "org.signal.Signal",
        "icon_name": "signal-desktop",
        "accent": "#3B82F6",
        "thumb_motif": "chat",
        "size_hint": "185 MB",
        "developer": "Signal Foundation",
    },
    {
        "id": "org.qbittorrent.qBittorrent",
        "name": "qBittorrent",
        "summary": "Clean, ad-free BitTorrent client with search and RSS",
        "description": "Lightweight Qt6 BitTorrent client featuring sequential downloading, bandwidth scheduling, IP filtering, and zero ads.",
        "category": "Internet",
        "source": "flatpak",
        "package_id": "org.qbittorrent.qBittorrent",
        "alt_pacman": "qbittorrent",
        "icon_name": "qbittorrent",
        "accent": "#0369A1",
        "thumb_motif": "utility",
        "size_hint": "62 MB",
        "developer": "qBittorrent Team",
    },
    {
        "id": "md.obsidian.Obsidian",
        "name": "Obsidian",
        "summary": "Private local-first Markdown notes and knowledge graph",
        "description": "Build an interconnected personal wiki stored as plain Markdown files on your drive with Canvas, Graph View, and community plugins.",
        "category": "Productivity",
        "source": "flatpak",
        "package_id": "md.obsidian.Obsidian",
        "alt_pacman": "obsidian",
        "icon_name": "obsidian",
        "accent": "#7C3AED",
        "thumb_motif": "office",
        "size_hint": "165 MB",
        "developer": "Obsidian",
    },
    {
        "id": "org.libreoffice.LibreOffice",
        "name": "LibreOffice",
        "summary": "Full office suite with Writer, Calc, Impress, and Draw",
        "description": "Comprehensive open-source office suite for complex documents, presentations, databases, and math formulas.",
        "category": "Productivity",
        "source": "flatpak",
        "package_id": "org.libreoffice.LibreOffice",
        "alt_pacman": "libreoffice-fresh",
        "icon_name": "libreoffice-startcenter",
        "accent": "#16A34A",
        "thumb_motif": "office",
        "size_hint": "720 MB",
        "developer": "The Document Foundation",
    },
    {
        "id": "org.onlyoffice.desktopeditors",
        "name": "ONLYOFFICE Desktop",
        "summary": "Documents, spreadsheets, and slide decks with OOXML fidelity",
        "description": "Tabbed office suite designed for high layout fidelity with Microsoft Word, Excel, and PowerPoint files.",
        "category": "Productivity",
        "source": "flatpak",
        "package_id": "org.onlyoffice.desktopeditors",
        "icon_name": "onlyoffice-desktopeditors",
        "accent": "#EA580C",
        "thumb_motif": "office",
        "size_hint": "590 MB",
        "developer": "Ascensio System",
    },
    {
        "id": "com.bitwarden.desktop",
        "name": "Bitwarden",
        "summary": "Open-source encrypted password vault and passkey manager",
        "description": "Keep logins, TOTP codes, secure notes, and payment cards encrypted end-to-end across all your devices.",
        "category": "Utilities",
        "source": "flatpak",
        "package_id": "com.bitwarden.desktop",
        "alt_pacman": "bitwarden",
        "icon_name": "bitwarden",
        "accent": "#175DDC",
        "thumb_motif": "utility",
        "size_hint": "138 MB",
        "developer": "Bitwarden Inc.",
    },
    {
        "id": "org.keepassxc.KeePassXC",
        "name": "KeePassXC",
        "summary": "Offline local password vault using .kdbx encrypted databases",
        "description": "Store your passwords completely offline in AES-256 encrypted databases with browser auto-fill and YubiKey support.",
        "category": "Utilities",
        "source": "flatpak",
        "package_id": "org.keepassxc.KeePassXC",
        "alt_pacman": "keepassxc",
        "icon_name": "keepassxc",
        "accent": "#15803D",
        "thumb_motif": "utility",
        "size_hint": "74 MB",
        "developer": "KeePassXC Team",
    },
    {
        "id": "io.missioncenter.MissionCenter",
        "name": "Mission Center",
        "summary": "Real-time CPU, NVIDIA/AMD GPU, RAM, disk, and network monitor",
        "description": "Modern Windows 11-style hardware monitor displaying per-core CPU graphs, GPU VRAM/utilization, fans, and running apps.",
        "category": "Utilities",
        "source": "flatpak",
        "package_id": "io.missioncenter.MissionCenter",
        "icon_name": "io.missioncenter.MissionCenter",
        "accent": "#0284C7",
        "thumb_motif": "system",
        "size_hint": "54 MB",
        "developer": "Mission Center Team",
    },
    {
        "id": "org.openrgb.OpenRGB",
        "name": "OpenRGB",
        "summary": "Unified RGB lighting control across motherboards, RAM, and mice",
        "description": "Control lighting across ASUS, MSI, Corsair, Razer, Logitech, and Gigabyte hardware without bloated vendor background services.",
        "category": "Utilities",
        "source": "flatpak",
        "package_id": "org.openrgb.OpenRGB",
        "alt_pacman": "openrgb",
        "icon_name": "OpenRGB",
        "accent": "#EC4899",
        "thumb_motif": "system",
        "size_hint": "48 MB",
        "developer": "OpenRGB Project",
    },
    {
        "id": "com.rustdesk.RustDesk",
        "name": "RustDesk",
        "summary": "Fast open-source remote desktop and screen assistance",
        "description": "Connect securely to Windows, macOS, and Linux desktops with low-latency codecs and optional self-hosted relay servers.",
        "category": "Utilities",
        "source": "flatpak",
        "package_id": "com.rustdesk.RustDesk",
        "icon_name": "rustdesk",
        "accent": "#2563EB",
        "thumb_motif": "utility",
        "size_hint": "96 MB",
        "developer": "RustDesk",
    },
    {
        "id": "org.audacityteam.Audacity",
        "name": "Audacity",
        "summary": "Multi-track audio recorder, editor, and noise reduction tool",
        "description": "Record microphones, edit podcasts, apply EQ/compression/noise-reduction effects, and export WAV, FLAC, or MP3.",
        "category": "Media",
        "source": "flatpak",
        "package_id": "org.audacityteam.Audacity",
        "alt_pacman": "audacity",
        "icon_name": "audacity",
        "accent": "#1D4ED8",
        "thumb_motif": "media",
        "size_hint": "124 MB",
        "developer": "Muse Group / Audacity",
    },
    {
        "id": "fr.handbrake.ghb",
        "name": "HandBrake",
        "summary": "Hardware-accelerated video transcoder and compressor",
        "description": "Convert MKV, MP4, and Blu-ray/DVD video files cleanly with NVENC/VAAPI presets, subtitles, and batch queues.",
        "category": "Media",
        "source": "flatpak",
        "package_id": "fr.handbrake.ghb",
        "alt_pacman": "handbrake",
        "icon_name": "fr.handbrake.ghb",
        "accent": "#0D9488",
        "thumb_motif": "media",
        "size_hint": "88 MB",
        "developer": "HandBrake Team",
    },
    {
        "id": "io.gitlab.adhami3310.Impression",
        "name": "Impression",
        "summary": "Write bootable Linux ISOs and disk images to USB drives",
        "description": "Clean, distraction-free USB image writer for flashing Goshawk OS and other bootable ISO/IMG files safely.",
        "category": "Utilities",
        "source": "flatpak",
        "package_id": "io.gitlab.adhami3310.Impression",
        "icon_name": "io.gitlab.adhami3310.Impression",
        "accent": "#4F46E5",
        "thumb_motif": "utility",
        "size_hint": "32 MB",
        "developer": "Khaleel Al-Adhami",
    },
    {
        "id": "dev.zed.Zed",
        "name": "Zed",
        "summary": "GPU-accelerated next-generation code editor written in Rust",
        "description": "Blazing-fast multiplayer code editor with tree-sitter syntax highlighting, LSP intelligence, and instant project search.",
        "category": "Developer",
        "source": "flatpak",
        "package_id": "dev.zed.Zed",
        "alt_pacman": "zed",
        "icon_name": "zed",
        "accent": "#0F172A",
        "thumb_motif": "code",
        "size_hint": "142 MB",
        "developer": "Zed Industries",
    },
    {
        "id": "org.freecad.FreeCAD",
        "name": "FreeCAD",
        "summary": "Parametric 3D CAD modeler for engineering & 3D printing",
        "description": "Design real-world mechanical parts, assemblies, architectural drawings, and STL/STEP exports for 3D printers.",
        "category": "Creative",
        "source": "flatpak",
        "package_id": "org.freecad.FreeCAD",
        "alt_pacman": "freecad",
        "icon_name": "org.freecad.FreeCAD",
        "accent": "#DC2626",
        "thumb_motif": "creative",
        "size_hint": "460 MB",
        "developer": "FreeCAD Team",
    },
]

# Windows installer filename patterns -> Native Linux 1-click recommendation
WINDOWS_NATIVE_MATCHES: list[tuple[tuple[str, ...], str, str, str]] = [
    (("discord",), "Discord", "com.discordapp.Discord", "Official native Linux Discord client available in 1 click."),
    (("spotify",), "Spotify", "com.spotify.Client", "Official native Linux Spotify client available in 1 click."),
    (("chrome",), "Google Chrome", "com.google.Chrome", "Official native Linux Google Chrome available in 1 click."),
    (("firefox",), "Mozilla Firefox", "org.mozilla.firefox", "Official native Linux Firefox available in 1 click."),
    (("obs", "obs-studio"), "OBS Studio", "com.obsproject.Studio", "Native Linux OBS Studio with NVENC & PipeWire capture."),
    (("vscode", "vsuser", "code_setup", "codesetup"), "Visual Studio Code", "com.visualstudio.code", "Official native Linux Visual Studio Code."),
    (("blender",), "Blender", "org.blender.Blender", "Native Linux Blender with GPU acceleration."),
    (("gimp", "photoshop"), "GIMP", "org.gimp.GIMP", "Native Linux image editor available in 1 click."),
    (("krita",), "Krita", "org.kde.krita", "Native Linux digital painting studio."),
    (("inkscape", "illustrator"), "Inkscape", "org.inkscape.Inkscape", "Native Linux vector graphics editor."),
    (("epic", "gog", "heroic"), "Heroic Games Launcher", "com.heroicgameslauncher.hgl", "Native Linux launcher for Epic Games, GOG, and Amazon Gaming."),
    (("minecraft", "prism"), "Prism Launcher", "org.prismlauncher.PrismLauncher", "Native Linux Minecraft launcher with modpacks."),
    (("telegram",), "Telegram Desktop", "org.telegram.desktop", "Official native Linux Telegram client."),
    (("signal",), "Signal Desktop", "org.signal.Signal", "Official native Linux Signal client."),
    (("bitwarden",), "Bitwarden", "com.bitwarden.desktop", "Official native Linux Bitwarden vault."),
    (("keepass",), "KeePassXC", "org.keepassxc.KeePassXC", "Native Linux .kdbx password manager."),
    (("obsidian",), "Obsidian", "md.obsidian.Obsidian", "Official native Linux Obsidian app."),
    (("qbittorrent", "utorrent"), "qBittorrent", "org.qbittorrent.qBittorrent", "Fast ad-free native Linux torrent client."),
    (("audacity",), "Audacity", "org.audacityteam.Audacity", "Native Linux audio editor."),
    (("handbrake",), "HandBrake", "fr.handbrake.ghb", "Native Linux video transcoder."),
    (("thunderbird", "outlook"), "Thunderbird", "org.mozilla.Thunderbird", "Native Linux email and calendar client."),
    (("libreoffice",), "LibreOffice", "org.libreoffice.LibreOffice", "Native Linux office suite."),
    (("onlyoffice",), "ONLYOFFICE Desktop", "org.onlyoffice.desktopeditors", "Native Linux OOXML office suite."),
    (("rustdesk", "teamviewer", "anydesk"), "RustDesk", "com.rustdesk.RustDesk", "Native Linux remote desktop client."),
    (("openrgb", "icue", "razer"), "OpenRGB", "org.openrgb.OpenRGB", "Native Linux RGB lighting control."),
    (("hwinfo", "afterburner"), "Mission Center", "io.missioncenter.MissionCenter", "Native Linux GPU/CPU hardware monitor."),
    (("rufus", "etcher", "balena"), "Impression", "io.gitlab.adhami3310.Impression", "Native Linux USB image writer."),
    (("kdenlive", "premiere", "capcut"), "Kdenlive", "org.kde.kdenlive", "Native Linux multi-track video editor."),
    (("darktable", "lightroom"), "Darktable", "org.darktable.Darktable", "Native Linux RAW photo darkroom."),
    (("freecad", "autocad"), "FreeCAD", "org.freecad.FreeCAD", "Native Linux parametric 3D CAD."),
]


def is_protected_pkg(pkg_name: str) -> bool:
    low = pkg_name.strip().lower()
    if low in PROTECTED_PKGS:
        return True
    return any(low.startswith(pref) for pref in PROTECTED_PREFIXES)


def format_bytes(num_bytes: int) -> str:
    if num_bytes <= 0:
        return "—"
    units = ("B", "KB", "MB", "GB", "TB")
    val = float(num_bytes)
    idx = 0
    while val >= 1024.0 and idx < len(units) - 1:
        val /= 1024.0
        idx += 1
    return f"{val:.1f} {units[idx]}" if idx >= 2 else f"{int(round(val))} {units[idx]}"


def parse_size_to_bytes(raw: str) -> int:
    s = raw.strip().replace("\u00a0", " ")
    m = re.match(r"^([\d.,]+)\s*([KMGTP]?i?B)?$", s, re.IGNORECASE)
    if not m:
        return 0
    val = float(m.group(1).replace(",", "."))
    unit = (m.group(2) or "B").upper()
    mult = {
        "B": 1,
        "KB": 1000, "KIB": 1024,
        "MB": 1000**2, "MIB": 1024**2,
        "GB": 1000**3, "GIB": 1024**3,
        "TB": 1000**4, "TIB": 1024**4,
    }.get(unit, 1)
    return int(val * mult)


def slugify(name: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return (s or "app")[:48]


def _desktop_category_to_condor(raw_cats: str) -> str:
    cats = {c.strip().lower() for c in raw_cats.split(";") if c.strip()}
    if cats & {"game"}:
        return "Gaming"
    if cats & {"graphics", "photography", "3dgraphics", "2dgraphics", "vectorgraphics", "rastergraphics"}:
        return "Creative"
    if cats & {"development", "ide", "building", "debugger"}:
        return "Developer"
    if cats & {"audiovideo", "audio", "video", "music", "player"}:
        return "Media"
    if cats & {"network", "webbrowser", "email", "chat", "instantmessaging", "p2p"}:
        return "Internet"
    if cats & {"office", "wordprocessor", "spreadsheet", "calendar", "finance"}:
        return "Productivity"
    return "Utilities"


def _motif_for_category(category: str) -> str:
    return {
        "Gaming": "gaming",
        "Creative": "creative",
        "Developer": "code",
        "Media": "media",
        "Internet": "browser",
        "Productivity": "office",
        "Utilities": "utility",
    }.get(category, "utility")


def _accent_for_name(name: str, category: str) -> str:
    palette_by_cat = {
        "Gaming": ["#2563EB", "#0EA5E9", "#10B981", "#E11D48"],
        "Creative": ["#EA580C", "#D946EF", "#0284C7", "#D97706"],
        "Developer": ["#007ACC", "#4F46E5", "#0F766E", "#334155"],
        "Media": ["#1DB954", "#0D9488", "#F97316", "#2563EB"],
        "Internet": ["#0EA5E9", "#5865F2", "#2563EB", "#F97316"],
        "Productivity": ["#185ABD", "#107C41", "#7C3AED", "#0284C7"],
        "Utilities": ["#3B82F6", "#15803D", "#475569", "#0284C7"],
    }
    arr = palette_by_cat.get(category, ["#2563EB", "#0EA5E9", "#475569"])
    h = sum(ord(ch) for ch in name) % len(arr)
    return arr[h]


class CondorManager:
    def __init__(self, data_dir: Path, cache_dir: Path, auto_repair: bool = True) -> None:
        self.data_dir = data_dir
        self.cache_dir = cache_dir
        self.appimages_dir = data_dir / "appimages"
        self.portable_dir = data_dir / "portable"
        self.icons_dir = data_dir / "icons"
        self.uploads_dir = cache_dir / "uploads"
        self.icon_cache_dir = cache_dir / "icons"
        self.thumb_cache_dir = cache_dir / "thumbs"
        self.managed_file = data_dir / "managed.json"

        for d in (
            self.data_dir,
            self.cache_dir,
            self.appimages_dir,
            self.portable_dir,
            self.icons_dir,
            self.uploads_dir,
            self.icon_cache_dir,
            self.thumb_cache_dir,
        ):
            d.mkdir(parents=True, exist_ok=True)

        self._lock = threading.Lock()
        self._repair_lock = threading.Lock()
        self._jobs: dict[str, dict[str, Any]] = {}
        self._icon_path_cache: dict[str, Path | None] = {}
        self._flathub_meta_cache: dict[str, dict[str, Any]] = {}
        self._aur_helper = shutil.which("paru") or shutil.which("yay")
        if auto_repair:
            threading.Thread(target=self.repair_appimage_icons, daemon=True).start()

    # ------------------------------------------------------------------
    # Managed local apps registry (AppImages, Portables, custom .desktop)
    # ------------------------------------------------------------------
    def _load_managed(self) -> list[dict[str, Any]]:
        if not self.managed_file.is_file():
            return []
        try:
            data = json.loads(self.managed_file.read_text(encoding="utf-8"))
            return data if isinstance(data, list) else []
        except Exception:
            return []

    def _save_managed(self, items: list[dict[str, Any]]) -> None:
        self.managed_file.write_text(
            json.dumps(items, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

    def _upsert_managed(self, entry: dict[str, Any]) -> None:
        with self._lock:
            items = [x for x in self._load_managed() if x.get("id") != entry.get("id")]
            items.insert(0, entry)
            self._save_managed(items)

    def _remove_managed(self, entry_id: str) -> dict[str, Any] | None:
        with self._lock:
            items = self._load_managed()
            removed = None
            kept: list[dict[str, Any]] = []
            for x in items:
                if x.get("id") == entry_id:
                    removed = x
                else:
                    kept.append(x)
            self._save_managed(kept)
            return removed

    # ------------------------------------------------------------------
    # System probes (Flatpak / Pacman / AUR)
    # ------------------------------------------------------------------
    def _get_installed_flatpaks(self) -> dict[str, dict[str, Any]]:
        result: dict[str, dict[str, Any]] = {}
        if not shutil.which("flatpak"):
            return result
        try:
            out = subprocess.check_output(
                ["flatpak", "list", "--app", "--columns=application,name,version,size,origin,installation"],
                text=True,
                stderr=subprocess.DEVNULL,
                timeout=8,
            )
            for line in out.splitlines():
                parts = line.split("\t")
                if not parts or not parts[0].strip():
                    continue
                app_id = parts[0].strip()
                size_str = parts[3].strip() if len(parts) > 3 else ""
                result[app_id] = {
                    "app_id": app_id,
                    "name": parts[1].strip() if len(parts) > 1 and parts[1].strip() else app_id,
                    "version": parts[2].strip() if len(parts) > 2 else "",
                    "size_bytes": parse_size_to_bytes(size_str),
                    "size_label": size_str or "—",
                    "origin": parts[4].strip() if len(parts) > 4 else "flathub",
                    "installation": parts[5].strip() if len(parts) > 5 else "user",
                }
        except Exception:
            pass
        return result

    def _get_pacman_installed_map(self) -> dict[str, dict[str, Any]]:
        pkgs: dict[str, dict[str, Any]] = {}
        if not shutil.which("pacman"):
            return pkgs
        foreign: set[str] = set()
        try:
            f_out = subprocess.check_output(["pacman", "-Qmq"], text=True, stderr=subprocess.DEVNULL, timeout=5)
            foreign = {line.strip() for line in f_out.splitlines() if line.strip()}
        except Exception:
            pass
        try:
            out = subprocess.check_output(
                ["pacman", "-Qi"],
                text=True,
                stderr=subprocess.DEVNULL,
                env={**os.environ, "LC_ALL": "C"},
                timeout=10,
            )
            cur: dict[str, str] = {}
            for line in out.splitlines():
                if not line.strip():
                    if "Name" in cur:
                        name = cur["Name"]
                        sz = parse_size_to_bytes(cur.get("Installed Size", ""))
                        pkgs[name] = {
                            "name": name,
                            "version": cur.get("Version", ""),
                            "description": cur.get("Description", ""),
                            "size_bytes": sz,
                            "size_label": format_bytes(sz),
                            "is_aur": name in foreign,
                            "explicit": "Explicitly installed" in cur.get("Install Reason", ""),
                        }
                    cur = {}
                    continue
                if ":" in line and not line.startswith(" "):
                    k, v = line.split(":", 1)
                    cur[k.strip()] = v.strip()
            if "Name" in cur:
                name = cur["Name"]
                sz = parse_size_to_bytes(cur.get("Installed Size", ""))
                pkgs[name] = {
                    "name": name,
                    "version": cur.get("Version", ""),
                    "description": cur.get("Description", ""),
                    "size_bytes": sz,
                    "size_label": format_bytes(sz),
                    "is_aur": name in foreign,
                    "explicit": "Explicitly installed" in cur.get("Install Reason", ""),
                }
        except Exception:
            pass
        return pkgs

    def _map_desktop_files_to_pacman(self, paths: list[Path]) -> dict[str, str]:
        mapping: dict[str, str] = {}
        if not paths or not shutil.which("pacman"):
            return mapping
        str_paths = [str(p) for p in paths if str(p).startswith("/usr/")]
        if not str_paths:
            return mapping
        try:
            proc = subprocess.run(
                ["pacman", "-Qo", "--", *str_paths],
                capture_output=True,
                text=True,
                env={**os.environ, "LC_ALL": "C"},
                timeout=10,
                check=False,
            )
            for line in proc.stdout.splitlines():
                m = re.match(r"^(.+?)\s+is owned by\s+([^\s]+)\s+", line)
                if m:
                    mapping[m.group(1).strip()] = m.group(2).strip()
        except Exception:
            pass
        return mapping

    # ------------------------------------------------------------------
    # Safe icon resolver (strictly confined to allowlisted icon dirs)
    # ------------------------------------------------------------------
    def _is_in_allowed_icon_dir(self, candidate: Path) -> bool:
        try:
            resolved = candidate.resolve(strict=True)
        except OSError:
            return False
        if not resolved.is_file():
            return False
        for base in ALLOWED_ICON_DIRS:
            try:
                base_res = base.resolve()
                if resolved.is_relative_to(base_res):
                    return True
            except OSError:
                continue
        return False

    def resolve_icon_path(self, icon_name: str) -> Path | None:
        raw = (icon_name or "").strip()
        if not raw or len(raw) > 256:
            return None
        if raw in self._icon_path_cache:
            cached = self._icon_path_cache[raw]
            if cached is None or cached.is_file():
                return cached

        found: Path | None = None

        # 1. Explicit path ONLY inside allowlisted icon directories
        if "/" in raw:
            p = Path(raw)
            if self._is_in_allowed_icon_dir(p):
                found = p.resolve()
            self._icon_path_cache[raw] = found
            return found

        # Sanitize icon theme token
        if not re.match(r"^[a-zA-Z0-9._+-]+$", raw):
            self._icon_path_cache[raw] = None
            return None

        exts = (".svg", ".png", ".webp", ".xpm")
        stem = raw
        for ext in exts:
            if stem.lower().endswith(ext):
                stem = stem[: -len(ext)]
                break

        search_roots = [
            self.icons_dir,
            self.icon_cache_dir,
            Path("/usr/share/pixmaps"),
            Path("/usr/share/icons/goshawk/scalable/apps"),
            Path("/usr/share/icons/goshawk/256x256/apps"),
            Path("/usr/share/icons/goshawk/128x128/apps"),
            Path("/usr/share/icons/goshawk/64x64/apps"),
            Path("/usr/share/icons/Goshawk/scalable/apps"),
            Path("/usr/share/icons/Goshawk/256x256/apps"),
            Path("/usr/share/icons/Goshawk/128x128/apps"),
            Path("/usr/share/icons/Goshawk/64x64/apps"),
            Path("/usr/share/icons/hicolor/scalable/apps"),
            Path("/usr/share/icons/hicolor/256x256/apps"),
            Path("/usr/share/icons/hicolor/128x128/apps"),
            Path("/usr/share/icons/hicolor/96x96/apps"),
            Path("/usr/share/icons/hicolor/64x64/apps"),
            Path("/usr/share/icons/hicolor/48x48/apps"),
            Path.home() / ".local/share/flatpak/exports/share/icons/hicolor/scalable/apps",
            Path.home() / ".local/share/flatpak/exports/share/icons/hicolor/128x128/apps",
            Path("/var/lib/flatpak/exports/share/icons/hicolor/scalable/apps"),
            Path("/var/lib/flatpak/exports/share/icons/hicolor/128x128/apps"),
            Path("/usr/share/icons/breeze-dark/apps/48"),
            Path("/usr/share/icons/breeze-dark/apps/64"),
            Path("/usr/share/icons/breeze/apps/48"),
            Path("/usr/share/icons/breeze/apps/64"),
            Path.home() / ".local/share/icons/hicolor/scalable/apps",
            Path.home() / ".local/share/icons/hicolor/256x256/apps",
            Path.home() / ".local/share/icons/hicolor/128x128/apps",
        ]

        for root in search_roots:
            if not root.is_dir():
                continue
            for ext in exts:
                cand = root / f"{stem}{ext}"
                if cand.is_file() and self._is_in_allowed_icon_dir(cand):
                    found = cand.resolve()
                    break
            if found:
                break

        self._icon_path_cache[raw] = found
        return found

    def resolve_remote_thumbnail(self, app_id: str) -> Path | None:
        """Fetch & cache official Flathub icon/screenshot strictly from allowlisted HTTPS hosts."""
        if not FLATPAK_ID_RE.match(app_id):
            return None
        for ext in (".png", ".jpg", ".webp", ".svg"):
            cached = self.thumb_cache_dir / f"{app_id}{ext}"
            if cached.is_file() and cached.stat().st_size > 200:
                return cached
        # Marker to avoid repeated failed lookups during one session
        miss_marker = self.thumb_cache_dir / f"{app_id}.miss"
        if miss_marker.is_file() and (time.time() - miss_marker.stat().st_mtime) < 3600:
            return None
        try:
            api_url = f"https://flathub.org/api/v2/appstream/{urllib.parse.quote(app_id, safe='')}"
            req = urllib.request.Request(api_url, headers={"User-Agent": "CondorAppManager/1.0"})
            with urllib.request.urlopen(req, timeout=3.5) as resp:
                data = json.loads(resp.read(512 * 1024).decode("utf-8", errors="ignore"))
            target_url = ""
            screenshots = data.get("screenshots") or []
            if isinstance(screenshots, list) and screenshots:
                first = screenshots[0]
                if isinstance(first, dict):
                    sizes = first.get("sizes") or []
                    if isinstance(sizes, list) and sizes:
                        # Prefer medium 624/752px thumbnail for crisp fast cards
                        sizes_sorted = sorted(
                            (s for s in sizes if isinstance(s, dict) and s.get("src")),
                            key=lambda s: abs(int(s.get("width") or 752) - 752),
                        )
                        if sizes_sorted:
                            target_url = str(sizes_sorted[0].get("src") or "")
            if not target_url and isinstance(data.get("icon"), str):
                target_url = data["icon"]
            parsed = urllib.parse.urlparse(target_url)
            if parsed.scheme != "https" or parsed.hostname not in ALLOWED_REMOTE_HOSTS:
                miss_marker.touch()
                return None
            img_req = urllib.request.Request(target_url, headers={"User-Agent": "CondorAppManager/1.0"})
            with urllib.request.urlopen(img_req, timeout=4.0) as img_resp:
                raw_bytes = img_resp.read(4 * 1024 * 1024)
                ctype = (img_resp.headers.get("Content-Type") or "").lower()
            ext = ".webp" if "webp" in ctype else ".jpg" if "jpeg" in ctype or "jpg" in ctype else ".svg" if "svg" in ctype else ".png"
            out_path = self.thumb_cache_dir / f"{app_id}{ext}"
            out_path.write_bytes(raw_bytes)
            return out_path
        except Exception:
            try:
                miss_marker.touch()
            except OSError:
                pass
            return None

    # ------------------------------------------------------------------
    # Catalog & Live Multi-Source Search
    # ------------------------------------------------------------------
    def get_catalog(self) -> list[dict[str, Any]]:
        flatpaks = self._get_installed_flatpaks()
        pacman_pkgs = self._get_pacman_installed_map()
        items: list[dict[str, Any]] = []
        for entry in CURATED_CATALOG:
            fp_id = entry["package_id"]
            alt_pac = entry.get("alt_pacman") or ""
            installed_source = None
            installed_version = ""
            if fp_id in flatpaks:
                installed_source = "flatpak"
                installed_version = flatpaks[fp_id].get("version", "")
            elif alt_pac and alt_pac in pacman_pkgs:
                installed_source = "aur" if pacman_pkgs[alt_pac]["is_aur"] else "pacman"
                installed_version = pacman_pkgs[alt_pac].get("version", "")
            elif entry["source"] == "pacman" and fp_id in pacman_pkgs:
                installed_source = "pacman"
                installed_version = pacman_pkgs[fp_id].get("version", "")

            icon_name = entry.get("icon_name") or entry["id"]
            has_local_icon = self.resolve_icon_path(icon_name) is not None
            items.append({
                **entry,
                "installed": installed_source is not None,
                "installed_source": installed_source,
                "installed_package": fp_id if installed_source == "flatpak" else (alt_pac or fp_id),
                "version": installed_version or "Latest",
                "icon_url": f"/api/icon?name={urllib.parse.quote(icon_name)}" if has_local_icon else None,
                "thumb_url": f"/api/thumb/{urllib.parse.quote(fp_id)}" if entry["source"] == "flatpak" else None,
            })
        return items

    def _search_pacman(self, query: str, installed_map: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
        if not shutil.which("pacman"):
            return []
        results: list[dict[str, Any]] = []
        try:
            proc = subprocess.run(
                ["pacman", "-Ss", "--", query],
                capture_output=True,
                text=True,
                env={**os.environ, "LC_ALL": "C"},
                timeout=5,
                check=False,
            )
            lines = proc.stdout.splitlines()
            i = 0
            while i < len(lines) and len(results) < 24:
                header = lines[i]
                desc = lines[i + 1].strip() if i + 1 < len(lines) and lines[i + 1].startswith(" ") else ""
                i += 2 if desc else 1
                m = re.match(r"^([^/\s]+)/([^\s]+)\s+([^\s]+)", header)
                if not m:
                    continue
                repo, pkg, ver = m.group(1), m.group(2), m.group(3)
                is_inst = pkg in installed_map
                icon_found = self.resolve_icon_path(pkg) is not None
                cat = "Utilities"
                low_desc = desc.lower()
                if any(k in low_desc for k in ("game", "emulator", "steam", "wine")):
                    cat = "Gaming"
                elif any(k in low_desc for k in ("video", "audio", "music", "media", "player")):
                    cat = "Media"
                elif any(k in low_desc for k in ("image", "photo", "paint", "vector", "3d", "cad")):
                    cat = "Creative"
                elif any(k in low_desc for k in ("browser", "mail", "chat", "torrent", "network")):
                    cat = "Internet"
                elif any(k in low_desc for k in ("editor", "compiler", "ide", "git", "code", "sdk")):
                    cat = "Developer"
                elif any(k in low_desc for k in ("office", "document", "spreadsheet", "pdf", "note")):
                    cat = "Productivity"
                results.append({
                    "id": f"pacman:{pkg}",
                    "name": pkg,
                    "summary": desc or f"{repo} repository package",
                    "description": desc or f"Official {repo} package for Goshawk OS.",
                    "category": cat,
                    "source": "pacman",
                    "repo": repo,
                    "package_id": pkg,
                    "version": ver,
                    "size_hint": installed_map[pkg]["size_label"] if is_inst else "Repo",
                    "developer": repo,
                    "accent": _accent_for_name(pkg, cat),
                    "thumb_motif": _motif_for_category(cat),
                    "installed": is_inst,
                    "installed_source": "pacman" if is_inst else None,
                    "installed_package": pkg if is_inst else None,
                    "icon_url": f"/api/icon?name={urllib.parse.quote(pkg)}" if icon_found else None,
                    "thumb_url": None,
                })
        except Exception:
            pass
        return results

    def _search_flatpak(self, query: str, flatpaks: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
        if not shutil.which("flatpak"):
            return []
        results: list[dict[str, Any]] = []
        try:
            proc = subprocess.run(
                ["flatpak", "search", "--columns=name,description,application,version,remotes", query],
                capture_output=True,
                text=True,
                timeout=6,
                check=False,
            )
            for line in proc.stdout.splitlines():
                if len(results) >= 24:
                    break
                parts = line.split("\t")
                if len(parts) < 3:
                    continue
                name = parts[0].strip()
                desc = parts[1].strip()
                app_id = parts[2].strip()
                ver = parts[3].strip() if len(parts) > 3 else "Latest"
                if not FLATPAK_ID_RE.match(app_id):
                    continue
                is_inst = app_id in flatpaks
                icon_found = self.resolve_icon_path(app_id) is not None
                cat = "Utilities"
                low = f"{name} {desc}".lower()
                if any(k in low for k in ("game", "steam", "emulator", "minecraft")):
                    cat = "Gaming"
                elif any(k in low for k in ("video", "audio", "music", "stream", "player")):
                    cat = "Media"
                elif any(k in low for k in ("photo", "paint", "draw", "3d", "vector", "design")):
                    cat = "Creative"
                elif any(k in low for k in ("browser", "mail", "chat", "messenger", "torrent")):
                    cat = "Internet"
                elif any(k in low for k in ("code", "ide", "git", "developer", "terminal")):
                    cat = "Developer"
                elif any(k in low for k in ("office", "notes", "markdown", "calendar", "pdf")):
                    cat = "Productivity"
                results.append({
                    "id": app_id,
                    "name": name or app_id,
                    "summary": desc or "Flathub desktop application",
                    "description": desc or "Sandboxed desktop application distributed via Flathub.",
                    "category": cat,
                    "source": "flatpak",
                    "repo": "flathub",
                    "package_id": app_id,
                    "version": ver or "Latest",
                    "size_hint": flatpaks[app_id]["size_label"] if is_inst else "Flathub",
                    "developer": "Flathub",
                    "accent": _accent_for_name(name or app_id, cat),
                    "thumb_motif": _motif_for_category(cat),
                    "installed": is_inst,
                    "installed_source": "flatpak" if is_inst else None,
                    "installed_package": app_id if is_inst else None,
                    "icon_url": f"/api/icon?name={urllib.parse.quote(app_id)}" if icon_found else None,
                    "thumb_url": f"/api/thumb/{urllib.parse.quote(app_id)}",
                })
        except Exception:
            pass
        return results

    def _search_aur(self, query: str, installed_map: dict[str, dict[str, Any]]) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        try:
            url = f"https://aur.archlinux.org/rpc/v5/search/{urllib.parse.quote(query, safe='')}"
            req = urllib.request.Request(url, headers={"User-Agent": "CondorAppManager/1.0"})
            with urllib.request.urlopen(req, timeout=4.0) as resp:
                data = json.loads(resp.read(512 * 1024).decode("utf-8", errors="ignore"))
            raw_list = data.get("results") or []
            raw_list.sort(key=lambda x: float(x.get("Popularity") or 0), reverse=True)
            for item in raw_list[:20]:
                pkg = str(item.get("Name") or "")
                if not PKG_NAME_RE.match(pkg):
                    continue
                desc = str(item.get("Description") or "Arch User Repository package")
                ver = str(item.get("Version") or "")
                is_inst = pkg in installed_map
                results.append({
                    "id": f"aur:{pkg}",
                    "name": pkg,
                    "summary": desc,
                    "description": f"{desc} (AUR votes: {item.get('NumVotes', 0)}).",
                    "category": "Utilities",
                    "source": "aur",
                    "repo": "AUR",
                    "package_id": pkg,
                    "version": ver,
                    "size_hint": installed_map[pkg]["size_label"] if is_inst else "AUR",
                    "developer": str(item.get("Maintainer") or "AUR Community"),
                    "accent": _accent_for_name(pkg, "Developer"),
                    "thumb_motif": "code",
                    "installed": is_inst,
                    "installed_source": "aur" if is_inst else None,
                    "installed_package": pkg if is_inst else None,
                    "icon_url": None,
                    "thumb_url": None,
                })
        except Exception:
            pass
        return results

    def search_apps(self, query: str, source: str = "all") -> list[dict[str, Any]]:
        q = query.strip()
        if not q:
            return self.get_catalog()
        ql = q.lower()
        catalog = self.get_catalog()
        matched_catalog = [
            c for c in catalog
            if (ql in c["name"].lower() or ql in c["summary"].lower() or ql in c["package_id"].lower() or ql in c["category"].lower())
            and (source == "all" or c["source"] == source)
        ]

        flatpaks = self._get_installed_flatpaks()
        installed_map = self._get_pacman_installed_map()

        extra: list[dict[str, Any]] = []
        with ThreadPoolExecutor(max_workers=3) as pool:
            futs = []
            if source in ("all", "flatpak"):
                futs.append(pool.submit(self._search_flatpak, q, flatpaks))
            if source in ("all", "pacman"):
                futs.append(pool.submit(self._search_pacman, q, installed_map))
            if source in ("all", "aur"):
                futs.append(pool.submit(self._search_aur, q, installed_map))
            for f in futs:
                try:
                    extra.extend(f.result(timeout=7))
                except Exception:
                    pass

        seen: set[str] = {c["package_id"].lower() for c in matched_catalog}
        merged = list(matched_catalog)
        for item in extra:
            key = item["package_id"].lower()
            if key in seen:
                continue
            seen.add(key)
            merged.append(item)
        return merged[:64]

    # ------------------------------------------------------------------
    # Universal Installed Apps Scanner (Desktop + Flatpak + Pacman + AppImage/Portable)
    # ------------------------------------------------------------------
    def _parse_desktop_file(self, path: Path) -> dict[str, Any] | None:
        try:
            text = path.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            return None
        cp = configparser.ConfigParser(interpolation=None, strict=False)
        cp.optionxform = str  # preserve case
        try:
            cp.read_string(text)
        except Exception:
            return None
        if not cp.has_section("Desktop Entry"):
            return None
        sec = cp["Desktop Entry"]
        if sec.get("Type", "").strip() != "Application":
            return None
        if sec.get("NoDisplay", "").strip().lower() == "true" or sec.get("Hidden", "").strip().lower() == "true":
            return None
        name = sec.get("Name", "").strip()
        exec_cmd = sec.get("Exec", "").strip()
        if not name or not exec_cmd:
            return None
        return {
            "desktop_id": path.name,
            "desktop_path": str(path),
            "name": name,
            "generic_name": sec.get("GenericName", "").strip(),
            "comment": sec.get("Comment", "").strip(),
            "exec": exec_cmd,
            "icon": sec.get("Icon", "").strip(),
            "categories": sec.get("Categories", "").strip(),
            "flatpak_id": sec.get("X-Flatpak", "").strip(),
        }

    def list_installed_apps(self, include_cli: bool = False) -> list[dict[str, Any]]:
        flatpaks = self._get_installed_flatpaks()
        pacman_map = self._get_pacman_installed_map()
        managed_items = self._load_managed()
        managed_by_desktop = {
            Path(str(m.get("desktop_path") or "")).name: m
            for m in managed_items
            if m.get("desktop_path")
        }

        desktop_dirs = [
            Path.home() / ".local/share/applications",
            Path.home() / ".local/share/flatpak/exports/share/applications",
            Path("/var/lib/flatpak/exports/share/applications"),
            Path("/usr/local/share/applications"),
            Path("/usr/share/applications"),
        ]

        parsed_entries: dict[str, dict[str, Any]] = {}
        usr_desktop_paths: list[Path] = []
        for d in desktop_dirs:
            if not d.is_dir():
                continue
            for p in sorted(d.glob("*.desktop")):
                if p.name in parsed_entries:
                    continue
                info = self._parse_desktop_file(p)
                if info:
                    parsed_entries[p.name] = info
                    if str(p).startswith("/usr/"):
                        usr_desktop_paths.append(p)

        owner_map = self._map_desktop_files_to_pacman(usr_desktop_paths)

        apps: list[dict[str, Any]] = []
        seen_pkgs: set[str] = set()
        seen_flatpaks: set[str] = set()
        seen_managed: set[str] = set()

        for desktop_id, info in parsed_entries.items():
            icon_name = info["icon"] or desktop_id.replace(".desktop", "")
            icon_path = self.resolve_icon_path(icon_name)
            cat = _desktop_category_to_condor(info["categories"])

            source = "system"
            pkg_id = ""
            version = ""
            size_bytes = 0
            size_label = "—"
            removable = False
            protected = desktop_id in PROTECTED_DESKTOP_IDS
            managed_id = None

            # 1. Condor-managed AppImage / Portable / Desktop drop
            if desktop_id in managed_by_desktop:
                m = managed_by_desktop[desktop_id]
                source = str(m.get("source") or "appimage")
                pkg_id = str(m.get("id") or desktop_id)
                managed_id = pkg_id
                version = str(m.get("version") or "Local")
                size_bytes = int(m.get("size_bytes") or 0)
                size_label = format_bytes(size_bytes)
                removable = True
                protected = False
                seen_managed.add(pkg_id)

            # 2. Flatpak app
            elif info["flatpak_id"] and info["flatpak_id"] in flatpaks:
                fp = flatpaks[info["flatpak_id"]]
                source = "flatpak"
                pkg_id = fp["app_id"]
                version = fp["version"] or "Flathub"
                size_bytes = fp["size_bytes"]
                size_label = fp["size_label"]
                removable = True
                seen_flatpaks.add(pkg_id)
            elif desktop_id.replace(".desktop", "") in flatpaks:
                fp_id = desktop_id.replace(".desktop", "")
                fp = flatpaks[fp_id]
                source = "flatpak"
                pkg_id = fp["app_id"]
                version = fp["version"] or "Flathub"
                size_bytes = fp["size_bytes"]
                size_label = fp["size_label"]
                removable = True
                seen_flatpaks.add(pkg_id)

            # 3. Pacman / AUR owned .desktop file
            elif info["desktop_path"] in owner_map:
                owner = owner_map[info["desktop_path"]]
                pm = pacman_map.get(owner)
                pkg_id = owner
                seen_pkgs.add(owner)
                if pm:
                    source = "aur" if pm["is_aur"] else "pacman"
                    version = pm["version"]
                    size_bytes = pm["size_bytes"]
                    size_label = pm["size_label"]
                else:
                    source = "pacman"
                protected = protected or is_protected_pkg(owner)
                removable = not protected

            # 4. Built-in Goshawk OS /usr/local suite apps (Condor, Merlin, Vulture, Lyrebird)
            elif info["exec"].startswith("/usr/local/bin/") or "/usr/local/bin/" in info["exec"]:
                source = "goshawk"
                pkg_id = desktop_id.replace(".desktop", "")
                version = "Goshawk OS"
                protected = desktop_id in ("condor.desktop", "vulture.desktop")
                removable = not protected

            # 5. User-local .desktop entry (untracked)
            elif info["desktop_path"].startswith(str(Path.home())):
                source = "desktop"
                pkg_id = desktop_id
                version = "User"
                removable = True

            apps.append({
                "id": managed_id or pkg_id or desktop_id,
                "name": info["name"],
                "summary": info["comment"] or info["generic_name"] or f"{cat} application",
                "category": cat,
                "source": source,
                "package_id": pkg_id or desktop_id,
                "desktop_id": desktop_id,
                "desktop_path": info["desktop_path"],
                "exec": info["exec"],
                "version": version or "Installed",
                "size_bytes": size_bytes,
                "size_label": size_label,
                "removable": removable,
                "protected": protected,
                "accent": _accent_for_name(info["name"], cat),
                "thumb_motif": _motif_for_category(cat),
                "icon_url": f"/api/icon?name={urllib.parse.quote(icon_name)}" if icon_path else None,
                "thumb_url": f"/api/thumb/{urllib.parse.quote(pkg_id)}" if source == "flatpak" else None,
            })

        # Add any installed Flatpaks that didn't expose a visible .desktop
        for fp_id, fp in flatpaks.items():
            if fp_id in seen_flatpaks:
                continue
            icon_path = self.resolve_icon_path(fp_id)
            apps.append({
                "id": fp_id,
                "name": fp["name"],
                "summary": f"Flathub application ({fp_id})",
                "category": "Utilities",
                "source": "flatpak",
                "package_id": fp_id,
                "desktop_id": f"{fp_id}.desktop",
                "desktop_path": "",
                "exec": f"flatpak run {fp_id}",
                "version": fp["version"] or "Flathub",
                "size_bytes": fp["size_bytes"],
                "size_label": fp["size_label"],
                "removable": True,
                "protected": False,
                "accent": _accent_for_name(fp["name"], "Utilities"),
                "thumb_motif": "utility",
                "icon_url": f"/api/icon?name={urllib.parse.quote(fp_id)}" if icon_path else None,
                "thumb_url": f"/api/thumb/{urllib.parse.quote(fp_id)}",
            })

        # Add any Condor-managed AppImage/Portable entries whose .desktop was moved
        for m in managed_items:
            mid = str(m.get("id") or "")
            if not mid or mid in seen_managed:
                continue
            sz = int(m.get("size_bytes") or 0)
            apps.append({
                "id": mid,
                "name": str(m.get("name") or mid),
                "summary": f"Installed via Condor ({m.get('source', 'appimage')})",
                "category": "Utilities",
                "source": str(m.get("source") or "appimage"),
                "package_id": mid,
                "desktop_id": Path(str(m.get("desktop_path") or "")).name,
                "desktop_path": str(m.get("desktop_path") or ""),
                "exec": str(m.get("exec") or ""),
                "version": str(m.get("version") or "Local"),
                "size_bytes": sz,
                "size_label": format_bytes(sz),
                "removable": True,
                "protected": False,
                "accent": _accent_for_name(str(m.get("name") or mid), "Utilities"),
                "thumb_motif": "utility",
                "icon_url": f"/api/icon?name={urllib.parse.quote(str(m.get('icon') or ''))}" if m.get("icon") else None,
                "thumb_url": None,
            })

        # Optional: include explicitly installed CLI/AUR packages without .desktop launchers
        if include_cli:
            for pkg_name, pm in pacman_map.items():
                if pkg_name in seen_pkgs or not pm.get("explicit"):
                    continue
                prot = is_protected_pkg(pkg_name)
                apps.append({
                    "id": f"pkg:{pkg_name}",
                    "name": pkg_name,
                    "summary": pm.get("description") or "Command-line / system package",
                    "category": "Developer",
                    "source": "aur" if pm["is_aur"] else "pacman",
                    "package_id": pkg_name,
                    "desktop_id": "",
                    "desktop_path": "",
                    "exec": "",
                    "version": pm["version"],
                    "size_bytes": pm["size_bytes"],
                    "size_label": pm["size_label"],
                    "removable": not prot,
                    "protected": prot,
                    "accent": _accent_for_name(pkg_name, "Developer"),
                    "thumb_motif": "code",
                    "icon_url": None,
                    "thumb_url": None,
                })

        apps.sort(key=lambda a: a["name"].lower())
        return apps

    # ------------------------------------------------------------------
    # Drag & Drop Universal File Inspector
    # ------------------------------------------------------------------
    def inspect_dropped_file(self, raw_path: str) -> dict[str, Any]:
        p = Path(raw_path).expanduser().resolve()
        if not p.is_file():
            raise ValueError("Dropped file not found on disk.")
        fname = p.name
        low = fname.lower()
        size_bytes = p.stat().st_size

        suggested_name = re.sub(
            r"(\.appimage|\.pkg\.tar(\.(zst|xz|gz))?|\.flatpakref|\.flatpak|\.tar\.(gz|xz|zst)|\.tgz|\.zip|\.exe|\.msi|\.desktop)$",
            "",
            fname,
            flags=re.IGNORECASE,
        )
        suggested_name = re.sub(r"[-_]+", " ", suggested_name).strip().title() or "Application"

        if low.endswith(".appimage"):
            return {
                "path": str(p),
                "filename": fname,
                "size_bytes": size_bytes,
                "size_label": format_bytes(size_bytes),
                "kind": "appimage",
                "format_label": "AppImage Portable App",
                "suggested_name": suggested_name,
                "action_label": "Install AppImage & Add to Launcher",
                "description": "Condor will store this AppImage cleanly, extract its icon, create an App Launcher shortcut, and track it for 1-click uninstall.",
                "native_match": None,
            }

        if any(low.endswith(ext) for ext in (".pkg.tar.zst", ".pkg.tar.xz", ".pkg.tar.gz", ".pkg.tar")):
            return {
                "path": str(p),
                "filename": fname,
                "size_bytes": size_bytes,
                "size_label": format_bytes(size_bytes),
                "kind": "arch-pkg",
                "format_label": "Arch / Goshawk Package Archive",
                "suggested_name": suggested_name,
                "action_label": "Install System Package",
                "description": "Installs this signed/local Arch Linux package directly via pacman and tracks it in Installed Apps.",
                "native_match": None,
            }

        if low.endswith(".flatpak") or low.endswith(".flatpakref"):
            return {
                "path": str(p),
                "filename": fname,
                "size_bytes": size_bytes,
                "size_label": format_bytes(size_bytes),
                "kind": "flatpak-file",
                "format_label": "Flatpak Application Bundle",
                "suggested_name": suggested_name,
                "action_label": "Install Flatpak App",
                "description": "Installs this sandboxed Flatpak bundle for your user account and adds it to your App Launcher.",
                "native_match": None,
            }

        if low.endswith(".exe") or low.endswith(".msi"):
            native_match = None
            for patterns, app_name, fp_id, note in WINDOWS_NATIVE_MATCHES:
                if any(pat in low for pat in patterns):
                    native_match = {
                        "name": app_name,
                        "package_id": fp_id,
                        "source": "flatpak",
                        "note": note,
                    }
                    break
            return {
                "path": str(p),
                "filename": fname,
                "size_bytes": size_bytes,
                "size_label": format_bytes(size_bytes),
                "kind": "windows-installer",
                "format_label": "Windows Installer (.exe / .msi)",
                "suggested_name": suggested_name,
                "action_label": f"Install Native {native_match['name']}" if native_match else "Run with Bottles (Windows Layer)",
                "description": (
                    native_match["note"]
                    if native_match
                    else "Run this Windows installer safely inside Bottles (automatically installed from Flathub if needed)."
                ),
                "native_match": native_match,
            }

        if any(low.endswith(ext) for ext in (".tar.gz", ".tgz", ".tar.xz", ".tar.zst", ".zip")):
            return {
                "path": str(p),
                "filename": fname,
                "size_bytes": size_bytes,
                "size_label": format_bytes(size_bytes),
                "kind": "portable-archive",
                "format_label": "Portable Linux Archive",
                "suggested_name": suggested_name,
                "action_label": "Extract & Install Portable App",
                "description": "Condor will safely unpack this archive, detect the main executable and icon, create a launcher shortcut, and track it for clean removal.",
                "native_match": None,
            }

        if low.endswith(".desktop"):
            return {
                "path": str(p),
                "filename": fname,
                "size_bytes": size_bytes,
                "size_label": format_bytes(size_bytes),
                "kind": "desktop-file",
                "format_label": "Desktop Launcher (.desktop)",
                "suggested_name": suggested_name,
                "action_label": "Add to App Launcher",
                "description": "Installs this .desktop shortcut into your Goshawk App Launcher.",
                "native_match": None,
            }

        return {
            "path": str(p),
            "filename": fname,
            "size_bytes": size_bytes,
            "size_label": format_bytes(size_bytes),
            "kind": "unsupported",
            "format_label": "Unrecognized Installer File",
            "suggested_name": suggested_name,
            "action_label": "Unsupported Format",
            "description": "Supported drop formats: .AppImage, .pkg.tar.zst, .flatpak, .flatpakref, .exe, .msi, .tar.gz, .tar.xz, .zip, and .desktop.",
            "native_match": None,
        }

    # ------------------------------------------------------------------
    # Background Job Engine (Install / Uninstall / Drop Install / Update)
    # ------------------------------------------------------------------
    def list_jobs(self) -> list[dict[str, Any]]:
        with self._lock:
            return sorted(self._jobs.values(), key=lambda j: j["created_at"], reverse=True)[:20]

    def _create_job(self, kind: str, title: str, target_id: str) -> str:
        job_id = uuid.uuid4().hex[:12]
        with self._lock:
            self._jobs[job_id] = {
                "id": job_id,
                "kind": kind,
                "title": title,
                "target_id": target_id,
                "status": "running",
                "message": "Starting…",
                "logs": [],
                "created_at": time.time(),
                "finished_at": None,
            }
        return job_id

    def _job_log(self, job_id: str, line: str, message: str | None = None) -> None:
        clean = line.rstrip("\r\n")
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return
            if clean:
                job["logs"].append(clean)
                if len(job["logs"]) > 200:
                    job["logs"] = job["logs"][-200:]
            if message is not None:
                job["message"] = message

    def _job_finish(self, job_id: str, ok: bool, message: str) -> None:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return
            job["status"] = "completed" if ok else "failed"
            job["message"] = message
            job["finished_at"] = time.time()

    def _run_cmd_streaming(
        self,
        job_id: str,
        cmd: list[str],
        cwd: str | None = None,
        extra_env: dict[str, str] | None = None,
    ) -> int:
        self._job_log(job_id, f"$ {' '.join(cmd)}")
        env = {**os.environ, "LC_ALL": "C"}
        if extra_env:
            env.update(extra_env)
        proc = subprocess.Popen(
            cmd,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            cwd=cwd,
            env=env,
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            s = line.strip()
            if s:
                self._job_log(job_id, s, s[:110])
        return proc.wait()

    def _refresh_desktop_caches(self) -> None:
        apps_dir = Path.home() / ".local/share/applications"
        if apps_dir.is_dir() and shutil.which("update-desktop-database"):
            subprocess.run(["update-desktop-database", str(apps_dir)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
        if shutil.which("kbuildsycoca6"):
            subprocess.run(["kbuildsycoca6", "--noincremental"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)

    def start_install(self, source: str, package_id: str, display_name: str) -> str:
        src = source.strip().lower()
        pkg = package_id.strip()
        if src == "flatpak":
            if not FLATPAK_ID_RE.match(pkg):
                raise ValueError("Invalid Flatpak application ID.")
        elif src in ("pacman", "aur"):
            if not PKG_NAME_RE.match(pkg) or pkg.startswith("-"):
                raise ValueError("Invalid package name.")
        else:
            raise ValueError("Unsupported package source.")

        job_id = self._create_job("install", f"Install {display_name or pkg}", pkg)

        def _worker() -> None:
            try:
                if src == "flatpak":
                    if not shutil.which("flatpak"):
                        self._job_finish(job_id, False, "Flatpak is not installed on this system.")
                        return
                    self._job_log(job_id, "Ensuring Flathub repository is enabled…", "Checking Flathub…")
                    subprocess.run(
                        ["flatpak", "remote-add", "--user", "--if-not-exists", "flathub", "https://dl.flathub.org/repo/flathub.flatpakrepo"],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        check=False,
                    )
                    rc = self._run_cmd_streaming(job_id, ["flatpak", "install", "--user", "-y", "--noninteractive", "flathub", pkg])
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Installed {display_name}" if rc == 0 else "Flatpak install failed.")
                    return

                if src == "pacman":
                    rc = self._run_cmd_streaming(job_id, ["pkexec", "/usr/local/bin/condor-helper", "pkg-install", pkg])
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Installed {display_name}" if rc == 0 else "System package install failed or cancelled.")
                    return

                if src == "aur":
                    helper = shutil.which("paru") or shutil.which("yay")
                    if not helper:
                        self._job_log(job_id, "No AUR helper found — installing paru from CachyOS repository...")
                        self._run_cmd_streaming(job_id, ["pkexec", "/usr/local/bin/condor-helper", "pkg-install", "paru"])
                        self._run_cmd_streaming(job_id, ["pkexec", "/usr/local/bin/condor-helper", "pkg-install", "base-devel"])
                        helper = shutil.which("paru") or shutil.which("yay")
                        if helper:
                            self._aur_helper = helper
                    if not helper:
                        self._job_finish(job_id, False, "No AUR helper (paru or yay) found. Run: sudo pacman -S paru base-devel")
                        return
                    askpass = "/usr/local/bin/condor-askpass"
                    extra_env = {"SUDO_ASKPASS": askpass} if os.access(askpass, os.X_OK) else None
                    helper_name = Path(helper).name
                    cmd = [helper, "-S", "--needed", "--noconfirm"]
                    if helper_name == "paru":
                        cmd.append("--skipreview")
                    else:
                        cmd.extend(["--answerdiff", "None", "--answerclean", "None"])
                    if extra_env:
                        cmd.extend(["--sudoloop", "--sudoflags", "-A"])
                    cmd.extend(["--", pkg])
                    rc = self._run_cmd_streaming(job_id, cmd, extra_env=extra_env)
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Installed {display_name} from AUR" if rc == 0 else "AUR build/install failed.")
                    return
            except Exception as exc:
                self._job_finish(job_id, False, str(exc))

        threading.Thread(target=_worker, daemon=True).start()
        return job_id

    def start_uninstall(
        self,
        source: str,
        package_id: str,
        display_name: str,
        desktop_path: str = "",
        remove_data: bool = False,
    ) -> str:
        src = source.strip().lower()
        pkg = package_id.strip()
        job_id = self._create_job("uninstall", f"Uninstall {display_name or pkg}", pkg)

        def _worker() -> None:
            try:
                if src == "flatpak":
                    if not FLATPAK_ID_RE.match(pkg):
                        self._job_finish(job_id, False, "Invalid Flatpak app ID.")
                        return
                    cmd = ["flatpak", "uninstall", "-y", "--noninteractive"]
                    if remove_data:
                        cmd.append("--delete-data")
                    cmd.append(pkg)
                    rc = self._run_cmd_streaming(job_id, cmd)
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Uninstalled {display_name}" if rc == 0 else "Flatpak uninstall failed.")
                    return

                if src in ("pacman", "aur"):
                    if not PKG_NAME_RE.match(pkg) or pkg.startswith("-"):
                        self._job_finish(job_id, False, "Invalid package name.")
                        return
                    if is_protected_pkg(pkg):
                        self._job_finish(job_id, False, f"{pkg} is a protected core Goshawk OS package.")
                        return
                    rc = self._run_cmd_streaming(job_id, ["pkexec", "/usr/local/bin/condor-helper", "pkg-remove", pkg])
                    if rc == 0 and remove_data:
                        for base in (Path.home() / ".config", Path.home() / ".cache", Path.home() / ".local/share"):
                            cand = (base / pkg).resolve()
                            if cand.is_relative_to(base.resolve()) and cand.exists():
                                shutil.rmtree(cand, ignore_errors=True)
                                self._job_log(job_id, f"Cleaned leftover data: {cand}")
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Uninstalled {display_name}" if rc == 0 else "Uninstall failed or cancelled.")
                    return

                if src in ("appimage", "portable", "desktop"):
                    removed = self._remove_managed(pkg)
                    if removed:
                        target_path = Path(str(removed.get("install_path") or "")).resolve() if removed.get("install_path") else None
                        if target_path and target_path.exists():
                            allowed_roots = (self.appimages_dir.resolve(), self.portable_dir.resolve())
                            if any(target_path.is_relative_to(r) for r in allowed_roots):
                                if target_path.is_dir():
                                    shutil.rmtree(target_path, ignore_errors=True)
                                else:
                                    target_path.unlink(missing_ok=True)
                                self._job_log(job_id, f"Removed {target_path}")
                        dpath = Path(str(removed.get("desktop_path") or ""))
                        user_apps = (Path.home() / ".local/share/applications").resolve()
                        if dpath.is_file() and dpath.resolve().is_relative_to(user_apps):
                            dpath.unlink(missing_ok=True)
                            self._job_log(job_id, f"Removed launcher {dpath.name}")
                        icon_str = str(removed.get("icon") or "")
                        if icon_str and "/" in icon_str:
                            ip = Path(icon_str)
                            if ip.is_file() and any(
                                ip.resolve().is_relative_to(r.resolve())
                                for r in (self.icons_dir, self.icon_cache_dir)
                            ):
                                ip.unlink(missing_ok=True)
                    elif desktop_path:
                        dpath = Path(desktop_path)
                        user_apps = (Path.home() / ".local/share/applications").resolve()
                        if dpath.is_file() and dpath.resolve().is_relative_to(user_apps):
                            dpath.unlink(missing_ok=True)
                            self._job_log(job_id, f"Removed launcher {dpath.name}")
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, True, f"Uninstalled {display_name}")
                    return

                if src == "goshawk":
                    # Allow removing optional Goshawk local apps (except protected core condor/vulture)
                    if pkg in ("condor", "vulture"):
                        self._job_finish(job_id, False, f"{display_name} is protected.")
                        return
                    if desktop_path:
                        user_override = Path.home() / ".local/share/applications" / Path(desktop_path).name
                        user_override.parent.mkdir(parents=True, exist_ok=True)
                        user_override.write_text("[Desktop Entry]\nHidden=true\nNoDisplay=true\n", encoding="utf-8")
                        self._refresh_desktop_caches()
                        self._job_finish(job_id, True, f"Removed {display_name} from your apps.")
                        return

                self._job_finish(job_id, False, f"Cannot uninstall source '{src}'.")
            except Exception as exc:
                self._job_finish(job_id, False, str(exc))

        threading.Thread(target=_worker, daemon=True).start()
        return job_id

    def _safe_extract_archive(self, archive: Path, dest_dir: Path) -> None:
        dest_res = dest_dir.resolve()
        low = archive.name.lower()
        if low.endswith(".zip"):
            with zipfile.ZipFile(archive, "r") as zf:
                for member in zf.infolist():
                    target = (dest_res / member.filename).resolve()
                    if not target.is_relative_to(dest_res):
                        raise ValueError("Blocked unsafe path in zip archive.")
                zf.extractall(dest_res)
            return

        mode = "r:*"
        if low.endswith(".tar.zst"):
            # Use tar --zstd safely after listing members first
            listing = subprocess.check_output(["tar", "--zstd", "-tf", str(archive)], text=True, timeout=15)
            for member_name in listing.splitlines():
                norm = member_name.lstrip("./")
                target = (dest_res / norm).resolve()
                if member_name.startswith("/") or ".." in Path(member_name).parts or not target.is_relative_to(dest_res):
                    raise ValueError("Blocked unsafe path in .tar.zst archive.")
            subprocess.check_call(["tar", "--zstd", "-xf", str(archive), "-C", str(dest_res)], timeout=120)
            return

        with tarfile.open(archive, mode) as tf:
            for member in tf.getmembers():
                if member.name.startswith("/") or ".." in Path(member.name).parts:
                    raise ValueError("Blocked unsafe path in tar archive.")
                target = (dest_res / member.name).resolve()
                if not target.is_relative_to(dest_res):
                    raise ValueError("Blocked path traversal in tar archive.")
                if member.issym() or member.islnk():
                    link_target = (target.parent / member.linkname).resolve()
                    if not link_target.is_relative_to(dest_res):
                        raise ValueError("Blocked escaping symlink in tar archive.")
            tf.extractall(dest_res)

    @staticmethod
    def _detect_image_ext(path: Path) -> str | None:
        try:
            st = path.stat()
            if st.st_size <= 0 or st.st_size > 20 * 1024 * 1024:
                return None
            with path.open("rb") as fh:
                head = fh.read(4096)
        except OSError:
            return None
        if head.startswith(b"\x89PNG\r\n\x1a\n"):
            return ".png"
        low = head.lstrip().lower()
        if b"<svg" in low or (low.startswith(b"<?xml") and b"svg" in low):
            return ".svg"
        if head.startswith(b"RIFF") and len(head) >= 12 and head[8:12] == b"WEBP":
            return ".webp"
        if head.startswith(b"\xff\xd8\xff"):
            return ".jpg"
        if head.startswith(b"\x00\x00\x01\x00"):
            return ".ico"
        return None

    @staticmethod
    def _png_dimensions(path: Path) -> tuple[int, int]:
        try:
            with path.open("rb") as fh:
                hdr = fh.read(24)
            if len(hdr) >= 24 and hdr.startswith(b"\x89PNG\r\n\x1a\n"):
                w, h = struct.unpack(">II", hdr[16:24])
                return int(w), int(h)
        except Exception:
            pass
        return 0, 0

    @staticmethod
    def _safe_resolve_inside(path: Path, root: Path) -> Path | None:
        root_res = root.resolve()
        cur = path
        seen: set[str] = set()
        for _ in range(8):
            key = str(cur)
            if key in seen:
                return None
            seen.add(key)
            if os.path.islink(cur):
                try:
                    target = os.readlink(cur)
                except OSError:
                    return None
                if target.startswith("/"):
                    cur = root_res / target.lstrip("/")
                else:
                    cur = cur.parent / target
                continue
            try:
                res = cur.resolve(strict=True)
            except OSError:
                return None
            if res.is_file() and res.is_relative_to(root_res):
                return res
            return None
        return None

    @staticmethod
    def _parse_desktop_fields(desktop_file: Path) -> dict[str, str]:
        out: dict[str, str] = {}
        try:
            in_main = False
            for raw_line in desktop_file.read_text(encoding="utf-8", errors="ignore").splitlines():
                line = raw_line.strip()
                if not line or line.startswith("#"):
                    continue
                if line.startswith("[") and line.endswith("]"):
                    in_main = line == "[Desktop Entry]"
                    continue
                if not in_main or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                k = k.strip()
                v = v.strip()
                if k in ("Name", "Icon", "Categories", "StartupWMClass", "Comment", "MimeType") and k not in out:
                    out[k] = v
        except OSError:
            pass
        return out

    def _run_appimage_extract_pattern(self, appimage_path: Path, tmp_path: Path, pattern: str | None = None, timeout: int = 12) -> None:
        cmd = [str(appimage_path), "--appimage-extract"]
        if pattern:
            cmd.append(pattern)
        try:
            subprocess.run(
                cmd,
                cwd=str(tmp_path),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                env={**os.environ, "APPIMAGE_EXTRACT_AND_RUN": "0"},
                timeout=timeout,
                check=False,
            )
        except Exception:
            pass

    def _get_appimage_squashfs_offset(self, appimage_path: Path) -> int | None:
        try:
            proc = subprocess.run(
                [str(appimage_path), "--appimage-offset"],
                capture_output=True,
                text=True,
                timeout=5,
                check=False,
            )
            if proc.returncode == 0:
                val = proc.stdout.strip().splitlines()[-1].strip()
                if val.isdigit():
                    return int(val)
        except Exception:
            pass
        # Fallback: scan ELF header area for SquashFS magic "hsqs"
        try:
            with appimage_path.open("rb") as fh:
                chunk = fh.read(4 * 1024 * 1024)
            idx = chunk.find(b"hsqs")
            if idx > 0:
                return idx
        except OSError:
            pass
        return None

    def _extract_via_unsquashfs(self, appimage_path: Path, sq: Path) -> None:
        unsquashfs = shutil.which("unsquashfs")
        if not unsquashfs:
            return
        offset = self._get_appimage_squashfs_offset(appimage_path)
        if offset is None:
            return
        try:
            listing = subprocess.check_output(
                [unsquashfs, "-o", str(offset), "-lc", str(appimage_path)],
                stderr=subprocess.DEVNULL,
                text=True,
                timeout=12,
            )
        except Exception:
            return
        wanted: list[str] = []
        for raw in listing.splitlines():
            p = raw.strip().lstrip("/")
            if not p:
                continue
            low = p.lower()
            parts = p.split("/")
            is_root = len(parts) == 1
            if (
                p == ".DirIcon"
                or (is_root and low.endswith((".desktop", ".svg", ".png", ".webp", ".ico")))
                or (low.startswith("usr/share/applications/") and low.endswith(".desktop"))
                or (low.startswith("usr/share/icons/") and low.endswith((".svg", ".png", ".webp", ".ico")))
                or (low.startswith("usr/share/pixmaps/") and low.endswith((".svg", ".png", ".webp", ".ico")))
            ):
                wanted.append(p)
        if not wanted:
            return
        # Cap extraction list so huge icon themes stay instant
        wanted = wanted[:120]
        try:
            subprocess.run(
                [unsquashfs, "-o", str(offset), "-f", "-d", str(sq), str(appimage_path), *wanted],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                timeout=15,
                check=False,
            )
        except Exception:
            pass

    def _pick_best_extracted_icon(
        self,
        sq: Path,
        desktop_icon_name: str,
        slug: str,
    ) -> tuple[Path, str] | None:
        if not sq.is_dir():
            return None

        dir_icon_resolved = self._safe_resolve_inside(sq / ".DirIcon", sq)
        icon_stem = Path(desktop_icon_name).stem.lower() if desktop_icon_name else ""
        slug_low = slug.lower()

        best: tuple[tuple[int, int], Path, str] | None = None
        seen: set[Path] = set()

        def consider(raw_path: Path, is_dir_icon: bool = False) -> None:
            nonlocal best
            resolved = self._safe_resolve_inside(raw_path, sq)
            if not resolved or resolved in seen:
                return
            seen.add(resolved)
            ext = self._detect_image_ext(resolved)
            if not ext:
                return
            rel = str(resolved.relative_to(sq.resolve())).lower()
            stem = resolved.stem.lower()
            w, h = self._png_dimensions(resolved) if ext == ".png" else (512, 512)
            area = (w * h) if ext == ".png" else 262144
            high_res = (ext == ".svg") or (w >= 128)

            tier = 25
            if is_dir_icon or (dir_icon_resolved and resolved == dir_icon_resolved):
                tier = 100 if ext == ".svg" else (96 if high_res else 72)
            elif icon_stem and (stem == icon_stem or stem.endswith(f".{icon_stem}")):
                tier = 94 if ext == ".svg" else (90 if high_res else 68)
            elif slug_low and (stem == slug_low or slug_low in stem):
                tier = 86 if ext == ".svg" else (82 if high_res else 62)
            elif "/icons/hicolor/" in f"/{rel}" or "/pixmaps/" in f"/{rel}":
                tier = 80 if ext == ".svg" else (76 if high_res else 56)
            elif "/" not in rel:
                tier = 74 if ext == ".svg" else (70 if high_res else 52)
            elif "/icons/" in f"/{rel}":
                tier = 50 if ext == ".svg" else (46 if high_res else 35)

            # Penalize tiny tray/symbolic/status icons
            if any(tok in rel for tok in ("symbolic", "16x16", "22x22", "24x24", "tray", "status")):
                tier -= 25

            score = (tier, area)
            if best is None or score > best[0]:
                best = (score, resolved, ext)

        if dir_icon_resolved:
            consider(dir_icon_resolved, is_dir_icon=True)

        # Scan root and standard icon dirs first
        for p in sq.iterdir():
            if p.name == ".DirIcon" or p.suffix.lower() in (".svg", ".png", ".webp", ".jpg", ".ico"):
                consider(p, is_dir_icon=(p.name == ".DirIcon"))

        for sub in ("usr/share/icons", "usr/share/pixmaps", "share/icons", "share/pixmaps", "resources", "icons"):
            sub_dir = sq / sub
            if sub_dir.is_dir():
                for p in sub_dir.rglob("*"):
                    if p.suffix.lower() in (".svg", ".png", ".webp", ".jpg", ".ico"):
                        consider(p)

        if best is None:
            return None
        return best[1], best[2]

    def _extract_appimage_metadata(self, appimage_path: Path, slug: str) -> dict[str, str]:
        meta: dict[str, str] = {
            "icon": "",
            "wm_class": "",
            "categories": "Utility;",
            "comment": "AppImage installed with Condor",
            "mime_type": "",
        }
        with tempfile.TemporaryDirectory(prefix="condor-ai-") as tmp:
            tmp_path = Path(tmp)
            sq = tmp_path / "squashfs-root"

            # 1. Fast targeted extraction via AppImage runtime
            for pat in ("*.desktop", ".DirIcon", "*.svg", "*.png", "usr/share/applications/*.desktop"):
                self._run_appimage_extract_pattern(appimage_path, tmp_path, pat, timeout=10)

            # Follow .DirIcon symlink target if .DirIcon was extracted as a symlink
            dir_icon_path = sq / ".DirIcon"
            if os.path.islink(dir_icon_path):
                try:
                    raw_target = os.readlink(dir_icon_path).lstrip("./").lstrip("/")
                    if raw_target:
                        self._run_appimage_extract_pattern(appimage_path, tmp_path, raw_target, timeout=10)
                        base_name = Path(raw_target).name
                        if base_name and base_name != raw_target:
                            self._run_appimage_extract_pattern(appimage_path, tmp_path, f"*{base_name}", timeout=10)
                except OSError:
                    pass

            # Parse extracted .desktop file for Icon=, StartupWMClass=, Categories=, Comment=
            desktop_icon_name = ""
            if sq.is_dir():
                desktop_files = sorted(sq.glob("*.desktop")) + sorted((sq / "usr/share/applications").glob("*.desktop") if (sq / "usr/share/applications").is_dir() else [])
                for df in desktop_files:
                    fields = self._parse_desktop_fields(df)
                    if fields:
                        if fields.get("Icon") and not desktop_icon_name:
                            desktop_icon_name = fields["Icon"]
                        if fields.get("StartupWMClass") and not meta["wm_class"]:
                            meta["wm_class"] = fields["StartupWMClass"]
                        if fields.get("Categories"):
                            meta["categories"] = fields["Categories"] if fields["Categories"].endswith(";") else fields["Categories"] + ";"
                        if fields.get("Comment"):
                            meta["comment"] = fields["Comment"]
                        if fields.get("MimeType"):
                            meta["mime_type"] = fields["MimeType"]
                        break

            # If we don't have a high-res icon yet, extract hicolor/pixmaps icons
            picked = self._pick_best_extracted_icon(sq, desktop_icon_name, slug)
            if not picked or (picked[1] == ".png" and self._png_dimensions(picked[0])[0] < 128):
                extra_patterns: list[str] = ["usr/share/icons/*", "usr/share/pixmaps/*"]
                if desktop_icon_name:
                    stem = Path(desktop_icon_name).stem
                    extra_patterns = [
                        f"*{stem}.svg",
                        f"*{stem}.png",
                        f"usr/share/icons/*/*/*/{stem}.*",
                        f"usr/share/pixmaps/{stem}.*",
                        *extra_patterns,
                    ]
                for pat in extra_patterns:
                    self._run_appimage_extract_pattern(appimage_path, tmp_path, pat, timeout=10)
                picked = self._pick_best_extracted_icon(sq, desktop_icon_name, slug)

            # 2. Fast unsquashfs offset extraction fallback (works even if runtime ignores glob args)
            if not picked:
                self._extract_via_unsquashfs(appimage_path, sq)
                if not desktop_icon_name and sq.is_dir():
                    for df in sorted(sq.glob("*.desktop")):
                        fields = self._parse_desktop_fields(df)
                        if fields.get("Icon"):
                            desktop_icon_name = fields["Icon"]
                        if fields.get("StartupWMClass") and not meta["wm_class"]:
                            meta["wm_class"] = fields["StartupWMClass"]
                        if fields.get("Categories"):
                            meta["categories"] = fields["Categories"] if fields["Categories"].endswith(";") else fields["Categories"] + ";"
                        break
                picked = self._pick_best_extracted_icon(sq, desktop_icon_name, slug)

            # 3. Last-resort full extraction for stubborn / Type-1 AppImages (< 350 MB)
            if not picked:
                try:
                    if appimage_path.stat().st_size < 350 * 1024 * 1024:
                        self._run_appimage_extract_pattern(appimage_path, tmp_path, None, timeout=25)
                        if not desktop_icon_name and sq.is_dir():
                            for df in sorted(sq.glob("*.desktop")):
                                fields = self._parse_desktop_fields(df)
                                if fields.get("Icon"):
                                    desktop_icon_name = fields["Icon"]
                                if fields.get("StartupWMClass") and not meta["wm_class"]:
                                    meta["wm_class"] = fields["StartupWMClass"]
                                if fields.get("Categories"):
                                    meta["categories"] = fields["Categories"] if fields["Categories"].endswith(";") else fields["Categories"] + ";"
                                break
                        picked = self._pick_best_extracted_icon(sq, desktop_icon_name, slug)
                except OSError:
                    pass

            if picked:
                src_icon, ext = picked
                # Remove any stale icon for this slug with a different extension
                for old in self.icons_dir.glob(f"condor-{slug}.*"):
                    old.unlink(missing_ok=True)
                dst = self.icons_dir / f"condor-{slug}{ext}"
                shutil.copy2(src_icon, dst)
                meta["icon"] = str(dst)
                return meta

            # Fallback: use embedded .desktop icon name if it resolves in the system theme
            if desktop_icon_name and self.resolve_icon_path(desktop_icon_name):
                meta["icon"] = desktop_icon_name
                return meta

        meta["icon"] = "application-x-executable"
        return meta

    def _try_extract_appimage_icon(self, appimage_path: Path, slug: str) -> str:
        return self._extract_appimage_metadata(appimage_path, slug)["icon"]

    def repair_appimage_icons(self) -> int:
        """Re-extract icons for any existing Condor-installed AppImages stuck on Condor/missing icons."""
        if not self._repair_lock.acquire(blocking=False):
            return 0
        try:
            return self._repair_appimage_icons_locked()
        finally:
            self._repair_lock.release()

    def _repair_appimage_icons_locked(self) -> int:
        apps_dir = Path.home() / ".local/share/applications"
        if not apps_dir.is_dir():
            return 0
        fixed = 0
        managed = self._load_managed()
        managed_by_desktop = {str(m.get("desktop_path") or ""): m for m in managed}
        managed_dirty = False

        for df in sorted(apps_dir.glob("condor-appimage-*.desktop")):
            try:
                text = df.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            fields = self._parse_desktop_fields(df)
            cur_icon = fields.get("Icon", "")
            needs_fix = (
                not cur_icon
                or cur_icon in ("condor", "application-x-executable")
                or ("/" in cur_icon and not Path(cur_icon).is_file())
            )
            if not needs_fix:
                continue

            # Resolve AppImage path from Exec= or managed.json
            appimage_path: Path | None = None
            m_entry = managed_by_desktop.get(str(df))
            if m_entry and m_entry.get("install_path"):
                cand = Path(str(m_entry["install_path"]))
                if cand.is_file():
                    appimage_path = cand
            if appimage_path is None:
                for line in text.splitlines():
                    if line.startswith("Exec="):
                        try:
                            parts = shlex.split(line.split("=", 1)[1].strip())
                            if parts and Path(parts[0]).is_file():
                                appimage_path = Path(parts[0])
                        except ValueError:
                            pass
                        break
            if appimage_path is None:
                continue

            slug = df.stem.removeprefix("condor-appimage-") or slugify(appimage_path.stem)
            meta = self._extract_appimage_metadata(appimage_path, slug)
            new_icon = meta["icon"]
            if not new_icon or new_icon == cur_icon:
                continue

            new_lines: list[str] = []
            replaced_icon = False
            has_wm_class = False
            for line in text.splitlines():
                if line.startswith("Icon="):
                    new_lines.append(f"Icon={new_icon}")
                    replaced_icon = True
                elif line.startswith("Categories=Utility;") and meta["categories"] != "Utility;":
                    new_lines.append(f"Categories={meta['categories']}")
                else:
                    if line.startswith("StartupWMClass="):
                        has_wm_class = True
                    new_lines.append(line)
            if not replaced_icon:
                new_lines.append(f"Icon={new_icon}")
            if meta["wm_class"] and not has_wm_class:
                new_lines.append(f"StartupWMClass={meta['wm_class']}")

            try:
                df.write_text("\n".join(new_lines) + "\n", encoding="utf-8")
                fixed += 1
                if m_entry is not None:
                    m_entry["icon"] = new_icon
                    managed_dirty = True
            except OSError:
                continue

        if managed_dirty:
            self._save_managed(managed)
        if fixed > 0:
            self._icon_path_cache.clear()
            self._refresh_desktop_caches()
        return fixed

    def start_install_dropped_file(
        self,
        file_path: str,
        display_name: str = "",
        mode: str = "auto",
    ) -> str:
        info = self.inspect_dropped_file(file_path)
        kind = info["kind"]
        if kind == "unsupported":
            raise ValueError(info["description"])

        # Windows .exe/.msi with native Linux 1-click choice
        if kind == "windows-installer" and mode == "native" and info.get("native_match"):
            nm = info["native_match"]
            return self.start_install(nm["source"], nm["package_id"], nm["name"])

        app_name = display_name.strip() or info["suggested_name"]
        slug = slugify(app_name)
        src_file = Path(info["path"])
        job_id = self._create_job("drop-install", f"Install {app_name}", src_file.name)

        def _worker() -> None:
            try:
                if kind == "appimage":
                    self._job_log(job_id, f"Installing AppImage {src_file.name}…", "Copying AppImage…")
                    dst = self.appimages_dir / f"{slug}.AppImage"
                    shutil.copy2(src_file, dst)
                    dst.chmod(dst.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
                    self._job_log(job_id, "Extracting application icon & metadata…", "Extracting icon…")
                    meta = self._extract_appimage_metadata(dst, slug)
                    icon_val = meta["icon"]
                    apps_dir = Path.home() / ".local/share/applications"
                    apps_dir.mkdir(parents=True, exist_ok=True)
                    desktop_path = apps_dir / f"condor-appimage-{slug}.desktop"
                    desktop_lines = [
                        "[Desktop Entry]",
                        "Type=Application",
                        f"Name={app_name}",
                        f"Comment={meta['comment']}",
                        f"Exec={shlex.quote(str(dst))} %U",
                        f"Icon={icon_val}",
                        "Terminal=false",
                        f"Categories={meta['categories']}",
                    ]
                    if meta["wm_class"]:
                        desktop_lines.append(f"StartupWMClass={meta['wm_class']}")
                    if meta["mime_type"]:
                        desktop_lines.append(f"MimeType={meta['mime_type']}")
                    desktop_path.write_text("\n".join(desktop_lines) + "\n", encoding="utf-8")
                    self._upsert_managed({
                        "id": f"appimage:{slug}",
                        "name": app_name,
                        "source": "appimage",
                        "install_path": str(dst),
                        "desktop_path": str(desktop_path),
                        "exec": str(dst),
                        "icon": icon_val,
                        "size_bytes": dst.stat().st_size,
                        "version": "AppImage",
                    })
                    self._icon_path_cache.clear()
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, True, f"Installed {app_name} (AppImage)")
                    return

                if kind == "arch-pkg":
                    rc = self._run_cmd_streaming(
                        job_id,
                        ["pkexec", "/usr/local/bin/condor-helper", "pkg-install-local", str(src_file)],
                    )
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Installed {app_name}" if rc == 0 else "Package install failed or cancelled.")
                    return

                if kind == "flatpak-file":
                    if not shutil.which("flatpak"):
                        self._job_finish(job_id, False, "Flatpak is not installed.")
                        return
                    subprocess.run(
                        ["flatpak", "remote-add", "--user", "--if-not-exists", "flathub", "https://dl.flathub.org/repo/flathub.flatpakrepo"],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        check=False,
                    )
                    rc = self._run_cmd_streaming(
                        job_id,
                        ["flatpak", "install", "--user", "-y", "--noninteractive", str(src_file)],
                    )
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, rc == 0, f"Installed {app_name} (Flatpak)" if rc == 0 else "Flatpak bundle install failed.")
                    return

                if kind == "portable-archive":
                    dest_dir = self.portable_dir / slug
                    if dest_dir.exists():
                        shutil.rmtree(dest_dir)
                    dest_dir.mkdir(parents=True, exist_ok=True)
                    self._job_log(job_id, f"Extracting {src_file.name} safely…", "Extracting archive…")
                    self._safe_extract_archive(src_file, dest_dir)

                    # Find main executable & icon
                    exec_candidate: Path | None = None
                    icon_candidate = "application-x-executable"
                    for p in sorted(dest_dir.rglob("*")):
                        if p.is_file():
                            if icon_candidate == "application-x-executable" and p.suffix.lower() in (".svg", ".png") and ("icon" in p.name.lower() or slug in p.name.lower()):
                                dst_ic = self.icons_dir / f"condor-port-{slug}{p.suffix.lower()}"
                                shutil.copy2(p, dst_ic)
                                icon_candidate = str(dst_ic)
                            if exec_candidate is None and os.access(p, os.X_OK) and not p.name.endswith((".so", ".txt", ".md")):
                                exec_candidate = p
                    if exec_candidate is None:
                        for p in sorted(dest_dir.rglob("*")):
                            if p.is_file() and p.suffix.lower() in (".sh", ".bin", ".run"):
                                p.chmod(p.stat().st_mode | stat.S_IXUSR)
                                exec_candidate = p
                                break

                    total_size = sum(f.stat().st_size for f in dest_dir.rglob("*") if f.is_file())
                    apps_dir = Path.home() / ".local/share/applications"
                    apps_dir.mkdir(parents=True, exist_ok=True)
                    desktop_path = apps_dir / f"condor-portable-{slug}.desktop"
                    exec_str = shlex.quote(str(exec_candidate)) if exec_candidate else f"xdg-open {shlex.quote(str(dest_dir))}"
                    desktop_path.write_text(
                        f"[Desktop Entry]\n"
                        f"Type=Application\n"
                        f"Name={app_name}\n"
                        f"Comment=Portable app installed with Condor\n"
                        f"Exec={exec_str}\n"
                        f"Icon={icon_candidate}\n"
                        f"Terminal=false\n"
                        f"Categories=Utility;\n",
                        encoding="utf-8",
                    )
                    self._upsert_managed({
                        "id": f"portable:{slug}",
                        "name": app_name,
                        "source": "portable",
                        "install_path": str(dest_dir),
                        "desktop_path": str(desktop_path),
                        "exec": str(exec_candidate or dest_dir),
                        "icon": icon_candidate,
                        "size_bytes": total_size,
                        "version": "Portable",
                    })
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, True, f"Extracted & installed {app_name}")
                    return

                if kind == "desktop-file":
                    apps_dir = Path.home() / ".local/share/applications"
                    apps_dir.mkdir(parents=True, exist_ok=True)
                    dst = apps_dir / src_file.name
                    shutil.copy2(src_file, dst)
                    df_fields = self._parse_desktop_fields(dst)
                    self._upsert_managed({
                        "id": f"desktop:{src_file.name}",
                        "name": app_name,
                        "source": "desktop",
                        "install_path": "",
                        "desktop_path": str(dst),
                        "exec": "",
                        "icon": df_fields.get("Icon") or "application-x-executable",
                        "size_bytes": dst.stat().st_size,
                        "version": "Shortcut",
                    })
                    self._refresh_desktop_caches()
                    self._job_finish(job_id, True, f"Added {app_name} to App Launcher")
                    return

                if kind == "windows-installer":
                    if shutil.which("bottles"):
                        subprocess.Popen(["bottles", str(src_file)], start_new_session=True)
                        self._job_finish(job_id, True, f"Opened {src_file.name} in Bottles")
                        return
                    flatpaks = self._get_installed_flatpaks()
                    if "com.usebottles.bottles" not in flatpaks:
                        self._job_log(job_id, "Installing Bottles from Flathub to run Windows installer…", "Installing Bottles…")
                        subprocess.run(
                            ["flatpak", "remote-add", "--user", "--if-not-exists", "flathub", "https://dl.flathub.org/repo/flathub.flatpakrepo"],
                            stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL,
                            check=False,
                        )
                        rc = self._run_cmd_streaming(
                            job_id,
                            ["flatpak", "install", "--user", "-y", "--noninteractive", "flathub", "com.usebottles.bottles"],
                        )
                        if rc != 0:
                            self._job_finish(job_id, False, "Could not install Bottles.")
                            return
                    subprocess.Popen(["flatpak", "run", "com.usebottles.bottles", str(src_file)], start_new_session=True)
                    self._job_finish(job_id, True, f"Opened {src_file.name} in Bottles")
                    return
            except Exception as exc:
                self._job_finish(job_id, False, str(exc))

        threading.Thread(target=_worker, daemon=True).start()
        return job_id

    # ------------------------------------------------------------------
    # Launch Installed App & Updates
    # ------------------------------------------------------------------
    def launch_app(self, desktop_id: str = "", source: str = "", package_id: str = "", exec_cmd: str = "") -> bool:
        if source == "flatpak" and FLATPAK_ID_RE.match(package_id):
            subprocess.Popen(["flatpak", "run", package_id], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return True
        if desktop_id and shutil.which("gtk-launch"):
            clean_id = Path(desktop_id).name
            subprocess.Popen(["gtk-launch", clean_id], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return True
        if exec_cmd:
            tokens = [t for t in shlex.split(exec_cmd) if not t.startswith("%")]
            if tokens:
                subprocess.Popen(tokens, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
                return True
        return False

    def check_updates(self) -> list[dict[str, Any]]:
        updates: list[dict[str, Any]] = []
        if shutil.which("checkupdates"):
            try:
                proc = subprocess.run(["checkupdates"], capture_output=True, text=True, timeout=12, check=False)
                for line in proc.stdout.splitlines():
                    parts = line.split()
                    if len(parts) >= 4:
                        updates.append({
                            "id": f"pacman:{parts[0]}",
                            "name": parts[0],
                            "source": "pacman",
                            "current_version": parts[1],
                            "new_version": parts[3],
                        })
            except Exception:
                pass
        if shutil.which("flatpak"):
            try:
                proc = subprocess.run(
                    ["flatpak", "remote-ls", "--updates", "--app", "--columns=application,name,version"],
                    capture_output=True,
                    text=True,
                    timeout=10,
                    check=False,
                )
                for line in proc.stdout.splitlines():
                    parts = line.split("\t")
                    if parts and parts[0].strip():
                        updates.append({
                            "id": parts[0].strip(),
                            "name": parts[1].strip() if len(parts) > 1 and parts[1].strip() else parts[0].strip(),
                            "source": "flatpak",
                            "current_version": "Installed",
                            "new_version": parts[2].strip() if len(parts) > 2 and parts[2].strip() else "Update ready",
                        })
            except Exception:
                pass
        return updates

    def start_update_all(self) -> str:
        job_id = self._create_job("update", "Update All System & Flatpak Apps", "all")

        def _worker() -> None:
            ok = True
            try:
                if shutil.which("flatpak"):
                    self._job_log(job_id, "Updating Flatpak apps…", "Updating Flatpaks…")
                    rc_fp = self._run_cmd_streaming(job_id, ["flatpak", "update", "-y", "--noninteractive"])
                    if rc_fp != 0:
                        ok = False
                if shutil.which("pacman"):
                    self._job_log(job_id, "Updating Goshawk OS & Arch packages…", "Updating system packages…")
                    rc_pm = self._run_cmd_streaming(job_id, ["pkexec", "/usr/local/bin/condor-helper", "system-update"])
                    if rc_pm != 0:
                        ok = False
                self._refresh_desktop_caches()
                self._job_finish(job_id, ok, "All apps and system packages are up to date." if ok else "Some updates failed or were cancelled.")
            except Exception as exc:
                self._job_finish(job_id, False, str(exc))

        threading.Thread(target=_worker, daemon=True).start()
        return job_id
