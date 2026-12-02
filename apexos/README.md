# Goshawk OS — Gaming Linux Distribution

**Goshawk OS** ([goshawk-os.com](https://goshawk-os.com)) is an Arch Linux distribution built on an **x86-64-v3** optimized performance stack, tuned specifically for **NVIDIA GPUs**, **KDE Plasma 6 (Wayland)**, and out-of-the-box **Steam + Proton** Windows gaming.

---

## What’s Included Out of the Box

### Performance & Gaming Engine
- **Kernel:** BORE low-latency gaming kernel + `sched_ext`
- **CPU Scheduler:** `scx-scheds` (`scx_lavd` gaming scheduler enabled automatically) + `ananicy-cpp` with automated game priority rules
- **NVIDIA Stack:** NVIDIA Open Kernel Modules, `nvidia-utils`, `lib32-nvidia-utils`, `nvidia-settings`, `libva-nvidia-driver`, Wayland DRM KMS (`modeset=1`, `fbdev=1`), 10 GB shader cache, VRAM suspend preservation, and Resizable BAR
- **Windows Gaming / Proton:**
  - `steam`, Proton runtime stack, `protonup-qt`, `gamescope`, `gamemode`, `mangohud`, `goverlay`, `lutris`, `winetricks`
  - Kernel tweaks: **NTSYNC** enabled at boot, `vm.max_map_count=2147483642`, `kernel.split_lock_mitigate=0`, `1048576` file descriptors for Esync/Fsync, **ZRAM (`zstd`)**, and **BBR + CAKE** networking
  - Built-in Steam wrapper: set any Steam game’s Launch Options to:
    ```bash
    goshawk-game-launch %command%
    ```

### Desktop, Installer & Preinstalled Software
- **Graphical Installer:** Full **Calamares** installer (**Install Goshawk OS** right on the live desktop) with custom obsidian-glass branding, 4-slide presentation, Btrfs `zstd:1` / ext4 / xfs partitioning, automatic **`Goshawk OS`** root drive labeling, pre-configured **GB** live/installer defaults (no first-boot country prompt), and automatic NVIDIA initramfs + `systemd-boot` setup
- **Desktop Environment:** KDE Plasma 6 (Wayland) + SDDM + **Goshawk OS** Plymouth boot splash, 4 built-in frosted-glass themes (**Goshawk Dark**, **Goshawk Light** Soft Dove, **Goshawk Coast Dark**, and **Goshawk Coast Light** with top Global Menu bar, **Goshawk System Menu**, floating rounded dock, frosted Dolphin/System Settings Kvantum skinning, and full-screen **Goshawk App Grid** launcher), **Goshawk Dock Task Manager** (live hover window previews & indicator bars) as default across all themes, full-canvas **Papirus-style Goshawk icon pack**, customizable **Goshawk App Launcher**, and 4K Bloom & Coast wallpapers
- **Software Suite:**
  - **Native KDE / CachyOS System Settings & Discover** *(Global Themes with accurate previews, Display, Audio, Printers, Firewall, and Software Center)*
  - **Condor** *(App Manager, Uninstaller & Drag-and-Drop AppImage Integrator)*
  - **Merlin Assistant** *(AI system helper with Live USB Boot Rescue)*
  - **Vulture** *(PC Cleaner & Cache Sweep)*
  - **Lyrebird** *(Local Music Library & Audio Player)*
  - **Brave Browser** (`brave-bin`), **VLC Media Player**, and **Okular**

---

## Option 1: Build the Bootable ISO Locally (On Arch Linux)

1. Install `archiso` on your Linux machine:
   ```bash
   sudo pacman -S archiso base-devel git curl
   ```
2. Open a terminal inside the `apexos` folder and run:
   ```bash
   chmod +x build-iso.sh
   ./build-iso.sh
   ```
3. Your bootable ISO will be generated in `out/GoshawkOS-YYYY.MM.DD-x86_64.iso`.

---

## Option 2: Build Automatically on GitHub’s Free Servers (GitHub Actions)

1. Push or upload the contents of this `apexos` folder to the root of a **Public** GitHub repository (so `.github/workflows/build-iso.yml` sits at the root).
2. Open the **Actions** tab → select **Build Goshawk OS ISO** → click **Run workflow**.
3. Download your finished `GoshawkOS` ISO (or `.part*` files + `rejoin-iso.sh` / `rejoin-iso.bat`) straight from the **Releases** tab.

## Live Session Credentials
- **Username:** `apex` (auto-logs into KDE Plasma Wayland)
- **Password:** `apex` (passwordless `sudo` enabled in live session)
- **Installer:** Double-click **Install Goshawk OS** on the desktop to launch the branded Calamares graphical installer!
