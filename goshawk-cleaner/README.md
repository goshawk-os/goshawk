# Goshawk Cleaner

A simple, plain-English standalone cleaner, privacy helper, and quick app uninstaller made for **Goshawk OS** (and compatible Arch/KDE desktops).

## What It Does

1. **Smart PC Clean**
   - Empties your Recycle Bin (Trash) with an exact size and item preview first
   - Clears old picture and video thumbnail previews
   - Cleans temporary and everyday app cache files (without touching your personal documents or settings)
   - Clears old downloaded software installers (`paccache`, keeping the newest backup copy) and AUR build leftovers
   - Removes obsolete leftover code libraries (`pacman` orphans and unused Flatpak runtimes)
   - Trims old system logs (older than 7 days) and old crash reports
   - Removes broken desktop shortcuts and clears recent file history

2. **Browser Privacy & Smart Cookie Keeper**
   - Automatically detects Brave, Firefox, Chrome, Chromium, Vivaldi, Edge, LibreWolf, and Zen Browser
   - Clears browser cache and browsing history while keeping all your bookmarks
   - Lets you choose what happens to cookies:
     - **Keep useful sign-in cookies (Recommended)** — protects logins for your editable list of trusted websites and clears tracking cookies everywhere else
     - **Keep all cookies** — never signs you out anywhere
     - **Clear all cookies** — wipes all website cookies for a fresh start

3. **Quick Uninstall Apps**
   - Lists your installed system apps and Flatpak apps with human-friendly names and disk sizes
   - Search and sort by largest first, then remove unwanted apps in one click
   - Protects essential Goshawk OS system packages so you can never accidentally break your computer

4. **Startup & Optimise**
   - Turn off unnecessary apps that slow down login
   - One-click SSD speed trim, Start menu & icon cache refresh, and leftover code cleanup

## Install on Goshawk OS

```bash
chmod +x install.sh
./install.sh
```

Then launch **Goshawk Cleaner** straight from your Start menu!
