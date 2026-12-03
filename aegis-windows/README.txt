Aegis Browser for Windows 10 / 11 (Portable, No Admin Required)
===============================================================

1. Extract this folder anywhere (e.g. Desktop or Documents).
2. Double-click "Aegis.cmd" to launch Aegis Browser.
   - Uses an isolated profile in %LOCALAPPDATA%\Aegis\profile
     so it never touches any existing Firefox installation on your PC.
   - Automatically syncs with your Windows Dark/Light theme (or any
     Goshawk OS theme via Aegis-Settings.cmd).
   - Automatically installs uBlock Origin, disables all Mozilla telemetry,
     shows a compact bookmarks bar under the URL box, and enables privacy-only
     search engines (DuckDuckGo, Startpage, Brave Search, Qwant, SearXNG, Mojeek).
3. Double-click "Aegis-Incognito.cmd" to open a zero-trace Incognito window.
4. Double-click "Aegis-Settings.cmd" to configure:
   - Theme Sync (Auto Windows, Goshawk Dark, Soft Dove Light, Coast Dark/Light)
   - Top Chrome Layout (Minimal Tabs vs One-Line Ultra-Compact) & Bookmarks Bar
   - Privacy & Search Engine settings
   - Extensions Firewall (Quarantine new add-ons, No Internet / Selected Sites / Trusted)
   - Desktop & Start Menu shortcuts + Update checker

Requirements:
- Windows 10 or Windows 11 (uses built-in PowerShell & WPF — zero extra runtimes).
- Mozilla Firefox (if not already installed, Aegis offers one-click user-level install
  with no administrator privileges required).
