<div align="center">
  <img src="public/goshawk-site-logo.png" alt="Goshawk OS" width="220" />
  <h1>Goshawk OS</h1>
  <p><strong>Fast, modern PC &amp; gaming Linux operating system — built for clarity, speed, and zero friction.</strong></p>

  <p>
    <a href="https://goshawk-os.com"><img src="https://img.shields.io/badge/Website-goshawk--os.com-0ea5e9?style=for-the-badge" alt="Website" /></a>
    <img src="https://img.shields.io/badge/Base-Arch%20Linux%20(x86--64--v3)-1793d1?style=for-the-badge&logo=archlinux&logoColor=white" alt="Arch Linux x86-64-v3" />
    <img src="https://img.shields.io/badge/Desktop-KDE%20Plasma%206%20Wayland-1d99f3?style=for-the-badge&logo=kde&logoColor=white" alt="KDE Plasma 6" />
    <img src="https://img.shields.io/badge/GPU-NVIDIA%20%2B%20Steam%20Proton-76b900?style=for-the-badge&logo=nvidia&logoColor=white" alt="NVIDIA + Proton" />
  </p>

  <img src="public/goshawk-og-cover.jpg" alt="Goshawk OS Desktop" width="100%" />
</div>

---

## Overview

**Goshawk OS** ([goshawk-os.com](https://goshawk-os.com)) is a desktop and gaming Linux distribution built on an **x86-64-v3** performance stack, tuned out of the box for **KDE Plasma 6 (Wayland)**, **NVIDIA GPUs**, **Steam + Proton**, and everyday productivity.

This repository contains both the **Goshawk OS build system & native application suite** (`apexos/`) and the official **goshawk-os.com** web portal, community forum, and web installer backend.

---

## Highlights

### Performance & Gaming Engine
- **Low-Latency Kernel & Scheduler:** BORE gaming kernel with `sched_ext` (`scx_lavd` enabled automatically) and `ananicy-cpp` process priority rules.
- **Ready-to-Play NVIDIA Stack:** NVIDIA Open Kernel Modules, `libva-nvidia-driver`, Wayland DRM KMS (`modeset=1`, `fbdev=1`), 10 GB shader cache, VRAM suspend preservation, and Resizable BAR support.
- **Steam & Windows Gaming:** Preinstalled `steam`, Proton runtime stack, `protonup-qt`, `gamescope`, `gamemode`, `mangohud`, `goverlay`, `lutris`, and `winetricks`. Includes **NTSYNC**, ZRAM (`zstd`), BBR + CAKE networking, and the built-in `goshawk-game-launch %command%` wrapper.

### Desktop Experience & Installer
- **Branded Calamares Graphical Installer:** One-click desktop installer supporting Btrfs (`zstd:1`), ext4, and XFS with automatic NVIDIA initramfs and `systemd-boot` setup.
- **Four Frosted-Glass Themes:** **Goshawk Dark**, **Goshawk Light (Soft Dove)**, **Goshawk Coast Dark**, and **Goshawk Coast Light** — complete with custom Plasma widgets (Goshawk Dock Task Manager, App Grid, System Menu), Papirus-styled full-canvas icon pack, and 4K Bloom & Coast wallpapers.

---

## Built-In Native App Suite

| Application | Purpose |
| :--- | :--- |
| **Mockingbird** | Native KVM/QEMU VM & Windows Coherence Studio — run Windows or Linux VMs seamlessly, with optional default `.exe`/`.msi` handler that auto-launches Mockingbird when opening Windows files. |
| **Condor** | App manager, clean uninstaller, and drag-and-drop `.AppImage` desktop integrator. |
| **Vulture** | System cleaner, cache sweeper, and disk health utility. |
| **Merlin Assistant** | System helper with Live USB Boot Rescue diagnostics. |
| **Lyrebird** | Fast local music library and audio player. |
| **Kingfisher** | Photo viewer and lightweight image organizer. |
| **Goshawk Office** | Built-in Writer & Sheets document suite. |
| **Goshawk Settings & Finder** | Native system control centre and streamlined file browser alongside KDE System Settings & Discover. |

---

## Repository Structure

```text
.
├── apexos/                  # ArchISO profile, Calamares branding, themes, native PyQt6 apps & ISO scripts
│   ├── airootfs/            # Live & installed root filesystem overlay (Mockingbird, Vulture, Settings, Finder, themes)
│   ├── .github/workflows/   # Automated ISO build & Cloudflare R2 release upload workflows
│   ├── build-iso.sh         # Local Arch Linux ISO builder
│   └── packages.x86_64      # Full OS package manifest
├── src/                     # goshawk-os.com React + TypeScript + Tailwind frontend
├── server/ & server.ts      # Express API, SQLite database, web installer & SEO server
├── scripts/                 # Packaging scripts (goshawk-os-bundle.zip & standalone repo export)
├── condor-app/              # Condor standalone web/desktop bundle source
├── goshawk-assistant-app/   # Merlin Assistant source
├── goshawk-office-app/      # Goshawk Office source
├── kingfisher-app/          # Kingfisher source
├── lyrebird-app/            # Lyrebird source
└── public/                  # Static site assets & packaged OS component tarballs
```

---

## Building the Goshawk OS ISO

### Option 1: Build Locally on Arch Linux
```bash
sudo pacman -S archiso base-devel git curl
cd apexos
chmod +x build-iso.sh
./build-iso.sh
```
The finished bootable image is written to `apexos/out/GoshawkOS-YYYY.MM.DD-x86_64.iso`.

### Option 2: Build with GitHub Actions
Push the contents of `apexos/` to a repository with GitHub Actions enabled (so `apexos/.github/workflows/build-iso.yml` sits at `.github/workflows/build-iso.yml`), then open **Actions → Build Goshawk OS ISO → Run workflow**.

### Live Session Credentials
- **Username:** `apex` (auto-logs into KDE Plasma Wayland)
- **Password:** `apex` (passwordless `sudo` enabled in the live environment)

---

## Running the `goshawk-os.com` Website Locally

```bash
# Install dependencies
npm install

# Start the development server (http://localhost:3000)
npm run dev

# Build for production & package goshawk-os-bundle.zip
npm run build
npm start
```

Copy `.env.example` to `.env` and configure your environment variables (`SITE_URL`, R2 storage keys, SMTP, and admin credentials) before deploying to production.

---

<div align="center">
  <p>Built for <a href="https://goshawk-os.com"><strong>goshawk-os.com</strong></a></p>
</div>
