# Aegis Browser for Windows 10/11 - Core Engine, Theme Sync, uBlock Origin & Extensions Firewall
# Zero admin rights required | Pure ASCII for Windows PowerShell 5.1+ compatibility
param(
    [switch]$Private,
    [switch]$SyncOnly,
    [switch]$CheckUpdate,
    [switch]$CreateShortcuts,
    [string]$Theme = "",
    [string]$Url = ""
)

$ErrorActionPreference = "Stop"
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}

$AEGIS_VERSION = "1.0.0"
$UBLOCK_ID = "uBlock0@raymondhill.net"
$UBLOCK_XPI_URL = "https://addons.mozilla.org/firefox/downloads/latest/ublock-origin/latest.xpi"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DataDir = Join-Path $env:LOCALAPPDATA "Aegis"
$ProfileDir = Join-Path $DataDir "profile"
$ChromeDir = Join-Path $ProfileDir "chrome"
$ExtDir = Join-Path $ProfileDir "extensions"
$ConfigFile = Join-Path $DataDir "config.json"
$FirewallFile = Join-Path $DataDir "firewall.json"
$NewTabFile = Join-Path $DataDir "newtab.html"
$LogFile = Join-Path $DataDir "aegis-launch.log"

$SearchEngines = @(
    @{ Name = "DuckDuckGo";   Alias = "@ddg"; Url = "https://duckduckgo.com/?q={q}";                Summary = "Private search with zero tracking" },
    @{ Name = "Startpage";    Alias = "@sp";  Url = "https://www.startpage.com/sp/search?query={q}"; Summary = "Private search without profiling" },
    @{ Name = "Brave Search"; Alias = "@br";  Url = "https://search.brave.com/search?q={q}";        Summary = "Independent privacy-preserving index" },
    @{ Name = "Qwant";        Alias = "@qw";  Url = "https://www.qwant.com/?q={q}";                 Summary = "European privacy-respecting search" },
    @{ Name = "SearXNG";      Alias = "@sx";  Url = "https://searx.be/search?q={q}";                Summary = "Open-source privacy metasearch" },
    @{ Name = "Mojeek";       Alias = "@mj";  Url = "https://www.mojeek.com/search?q={q}";          Summary = "Independent no-tracking crawler" }
)

$Palettes = @{
    "dark" = @{
        Label = "Goshawk Dark"; IsDark = $true; Bg = "#090C12"; BgAlt = "#0E131D"; Surface = "#131926";
        SurfaceHover = "#1A2233"; SurfaceActive = "#1E293E"; Border = "rgba(148,163,184,0.16)";
        BorderStrong = "rgba(148,163,184,0.28)"; Text = "#F1F5F9"; TextMuted = "#94A3B8";
        Accent = "#0084FF"; AccentSoft = "rgba(0,132,255,0.18)"; Radius = "8px"
    }
    "light" = @{
        Label = "Soft Dove Light"; IsDark = $false; Bg = "#EDF1F7"; BgAlt = "#E3E9F3"; Surface = "#FFFFFF";
        SurfaceHover = "#F4F7FC"; SurfaceActive = "#FFFFFF"; Border = "rgba(15,23,42,0.11)";
        BorderStrong = "rgba(15,23,42,0.22)"; Text = "#0F172A"; TextMuted = "#475569";
        Accent = "#0066CC"; AccentSoft = "rgba(0,102,204,0.12)"; Radius = "8px"
    }
    "coast-dark" = @{
        Label = "Goshawk Coast Dark"; IsDark = $true; Bg = "#14161D"; BgAlt = "#1A1D26"; Surface = "#222632";
        SurfaceHover = "#2A2F3D"; SurfaceActive = "#2E3444"; Border = "rgba(255,255,255,0.11)";
        BorderStrong = "rgba(255,255,255,0.22)"; Text = "#F5F7FA"; TextMuted = "#9BA3B4";
        Accent = "#0A84FF"; AccentSoft = "rgba(10,132,255,0.20)"; Radius = "9px"
    }
    "coast-light" = @{
        Label = "Goshawk Coast Light"; IsDark = $false; Bg = "#ECEEF3"; BgAlt = "#E2E6EE"; Surface = "#FFFFFF";
        SurfaceHover = "#F5F6FA"; SurfaceActive = "#FFFFFF"; Border = "rgba(15,23,42,0.10)";
        BorderStrong = "rgba(15,23,42,0.20)"; Text = "#111827"; TextMuted = "#4B5563";
        Accent = "#007AFF"; AccentSoft = "rgba(0,122,255,0.13)"; Radius = "9px"
    }
}

function Write-AegisLog($msg) {
    try {
        $stamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
        Add-Content -Path $LogFile -Value "[$stamp] $msg" -Encoding UTF8 -ErrorAction SilentlyContinue
    } catch {}
}

function Ensure-Dirs {
    foreach ($d in @($DataDir, $ProfileDir, $ChromeDir, $ExtDir)) {
        if (-not (Test-Path -LiteralPath $d)) {
            New-Item -ItemType Directory -Path $d -Force | Out-Null
        }
    }
}

function Load-AegisConfig {
    Ensure-Dirs
    $defaults = @{
        theme_mode        = "auto"
        layout_mode       = "minimal"
        bookmarks_bar     = "always"
        default_search    = "DuckDuckGo"
        fingerprint_mode  = "balanced"
        disable_webgl     = $false
        https_only        = $true
        webrtc_protect    = $true
        ram_cache         = $true
        auto_update_check = $true
        update_origin     = "https://goshawk-os.com"
    }
    if (Test-Path -LiteralPath $ConfigFile) {
        try {
            $raw = Get-Content -Raw -LiteralPath $ConfigFile | ConvertFrom-Json
            foreach ($k in @($defaults.Keys)) {
                if ($null -ne $raw.$k) { $defaults[$k] = $raw.$k }
            }
        } catch {}
    } else {
        $defaults | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ConfigFile -Encoding UTF8
    }
    return $defaults
}

function Load-AegisFirewall {
    Ensure-Dirs
    $extMap = @{
        "uBlock0@raymondhill.net" = @{
            name      = "uBlock Origin"
            mode      = "trusted"
            allowlist = @()
        }
    }
    $quarantine = $true

    if (Test-Path -LiteralPath $FirewallFile) {
        try {
            $raw = Get-Content -Raw -LiteralPath $FirewallFile | ConvertFrom-Json
            if ($null -ne $raw.quarantine_new_extensions) {
                $quarantine = [bool]$raw.quarantine_new_extensions
            }
            if ($null -ne $raw.extensions) {
                $extMap = @{}
                foreach ($prop in $raw.extensions.PSObject.Properties) {
                    $al = @()
                    if ($null -ne $prop.Value.allowlist) { $al = @($prop.Value.allowlist) }
                    $extMap[$prop.Name] = @{
                        name      = if ($prop.Value.name) { [string]$prop.Value.name } else { $prop.Name }
                        mode      = if ($prop.Value.mode) { [string]$prop.Value.mode } else { "offline" }
                        allowlist = $al
                    }
                }
            }
            if (-not $extMap.ContainsKey($UBLOCK_ID)) {
                $extMap[$UBLOCK_ID] = @{ name = "uBlock Origin"; mode = "trusted"; allowlist = @() }
            }
        } catch {}
    }

    $result = @{
        quarantine_new_extensions = $quarantine
        extensions                = $extMap
    }
    if (-not (Test-Path -LiteralPath $FirewallFile)) {
        $result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $FirewallFile -Encoding UTF8
    }
    return $result
}

function Detect-WindowsTheme($cfg) {
    if ($Theme -and $Palettes.ContainsKey($Theme)) { return $Theme }
    $mode = [string]$cfg["theme_mode"]
    if ($mode -ne "auto" -and $Palettes.ContainsKey($mode)) { return $mode }
    try {
        $reg = Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize" -Name "AppsUseLightTheme" -ErrorAction Stop
        if ($reg.AppsUseLightTheme -eq 1) { return "light" }
    } catch {}
    return "dark"
}

function Write-ThemeChrome($cfg) {
    $themeId = Detect-WindowsTheme $cfg
    $p = $Palettes[$themeId]
    $isOneLine = ([string]$cfg["layout_mode"] -eq "oneline")

    $oneLineCss = ""
    if ($isOneLine) {
        $oneLineCss = @"
/* One-Line Ultra-Compact Mode: tabs and URL bar side by side */
#navigator-toolbox {
  display: flex !important;
  flex-wrap: wrap !important;
}
#TabsToolbar {
  flex: 0 1 42% !important;
  min-width: 240px !important;
}
#nav-bar {
  flex: 1 1 56% !important;
  border-bottom: none !important;
}
#PersonalToolbar {
  flex: 1 0 100% !important;
}
"@
    }

    $userChrome = @"
/* Aegis Browser v$AEGIS_VERSION for Windows - Synced to $($p.Label) */
:root {
  --aegis-bg: $($p.Bg);
  --aegis-bg-alt: $($p.BgAlt);
  --aegis-surface: $($p.Surface);
  --aegis-surface-hover: $($p.SurfaceHover);
  --aegis-surface-active: $($p.SurfaceActive);
  --aegis-border: $($p.Border);
  --aegis-border-strong: $($p.BorderStrong);
  --aegis-text: $($p.Text);
  --aegis-text-muted: $($p.TextMuted);
  --aegis-accent: $($p.Accent);
  --aegis-radius: $($p.Radius);
  --tab-min-height: 28px !important;
  --toolbarbutton-border-radius: 7px !important;
}

:root[privatebrowsingmode="temporary"] {
  --aegis-bg: #100D18 !important;
  --aegis-bg-alt: #161124 !important;
  --aegis-surface: #1D1630 !important;
  --aegis-surface-hover: #251D3D !important;
  --aegis-surface-active: #2B2246 !important;
  --aegis-accent: #9D7BFF !important;
  --aegis-border: rgba(196, 181, 253, 0.16) !important;
  --aegis-text: #F5F3FF !important;
}

#navigator-toolbox,
#TabsToolbar,
#nav-bar {
  background-color: var(--aegis-bg-alt) !important;
  color: var(--aegis-text) !important;
  border-color: var(--aegis-border) !important;
}

#nav-bar {
  padding-block: 2px !important;
  padding-inline: 6px !important;
  box-shadow: none !important;
}

#urlbar-background {
  background-color: var(--aegis-surface) !important;
  border: 1px solid var(--aegis-border-strong) !important;
  border-radius: var(--aegis-radius) !important;
}

#urlbar[focused="true"] > #urlbar-background {
  border-color: var(--aegis-accent) !important;
}

.tab-background {
  border-radius: 7px !important;
  margin-block: 2px !important;
}

.tab-background[selected="true"] {
  background-color: var(--aegis-surface-active) !important;
  border: 1px solid var(--aegis-border-strong) !important;
  box-shadow: none !important;
}

/* Compact bookmarks bar directly under URL box */
#PersonalToolbar {
  background-color: var(--aegis-bg-alt) !important;
  border-top: 1px solid var(--aegis-border) !important;
  border-bottom: 1px solid var(--aegis-border) !important;
  min-height: 24px !important;
  max-height: 24px !important;
  padding-block: 0 !important;
  padding-inline: 6px !important;
}

#PersonalToolbar toolbarbutton.bookmark-item {
  padding-block: 1px !important;
  padding-inline: 6px !important;
  margin-block: 1px !important;
  border-radius: 5px !important;
  font-size: 11px !important;
}

/* Hide clutter (Pocket, FxA sync nag, list-all-tabs) */
#fxa-toolbar-menu-button,
#save-to-pocket-button,
#alltabs-button {
  display: none !important;
}

$oneLineCss
"@
    Set-Content -LiteralPath (Join-Path $ChromeDir "userChrome.css") -Value $userChrome -Encoding UTF8

    $userContent = @"
@-moz-document url("about:blank"), url("about:newtab"), url("about:home"), url("about:privatebrowsing") {
  html, body {
    background-color: $($p.Bg) !important;
    color: $($p.Text) !important;
  }
}
@-moz-document url-prefix("about:preferences"), url-prefix("about:addons") {
  :root {
    --in-content-page-background: $($p.Bg) !important;
    --in-content-box-background: $($p.Surface) !important;
    --in-content-page-color: $($p.Text) !important;
    --in-content-primary-button-background: $($p.Accent) !important;
  }
}
"@
    Set-Content -LiteralPath (Join-Path $ChromeDir "userContent.css") -Value $userContent -Encoding UTF8

    $engineObj = $SearchEngines | Where-Object { $_.Name -eq $cfg["default_search"] } | Select-Object -First 1
    if (-not $engineObj) { $engineObj = $SearchEngines[0] }
    $engineOptionsHtml = ($SearchEngines | ForEach-Object {
        $sel = if ($_.Name -eq $engineObj.Name) { " selected" } else { "" }
        "<option value='$($_.Url)'$sel>$($_.Name) ($($_.Alias))</option>"
    }) -join "`r`n"

    $newTabHtml = @"
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Aegis - New Tab</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: $($p.Bg);
    color: $($p.Text);
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
  }
  .wrap { width: 100%; max-width: 580px; text-align: center; }
  .logo { width: 54px; height: 54px; margin: 0 auto 12px; display: block; }
  h1 { font-size: 24px; font-weight: 700; letter-spacing: -0.02em; }
  .sub { color: $($p.TextMuted); font-size: 12.5px; margin-top: 6px; }
  form {
    margin-top: 24px;
    display: flex;
    gap: 8px;
    background: $($p.Surface);
    border: 1px solid $($p.BorderStrong);
    border-radius: $($p.Radius);
    padding: 8px 10px;
  }
  select {
    background: $($p.BgAlt);
    color: $($p.Text);
    border: 1px solid $($p.Border);
    border-radius: 6px;
    padding: 6px 8px;
    font-size: 12px;
    outline: none;
  }
  input {
    flex: 1;
    background: transparent;
    color: $($p.Text);
    border: none;
    outline: none;
    font-size: 14px;
    padding: 4px 6px;
  }
  button {
    background: $($p.Accent);
    color: #fff;
    border: none;
    border-radius: 6px;
    padding: 8px 16px;
    font-weight: 600;
    font-size: 13px;
    cursor: pointer;
  }
  .links {
    margin-top: 22px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
  }
  .card {
    text-decoration: none;
    color: $($p.Text);
    background: $($p.Surface);
    border: 1px solid $($p.Border);
    border-radius: $($p.Radius);
    padding: 12px 10px;
    text-align: left;
  }
  .card:hover { border-color: $($p.Accent); }
  .card b { display: block; font-size: 12.5px; }
  .card span { display: block; font-size: 11px; color: $($p.TextMuted); margin-top: 3px; }
</style>
</head>
<body>
  <div class="wrap">
    <svg class="logo" viewBox="0 0 128 128" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="8" width="112" height="112" rx="28" fill="#111827" stroke="rgba(148,163,184,0.28)" stroke-width="2"/>
      <path d="M64 23L96 35V62C96 82.5 82.4 98.4 64 105C45.6 98.4 32 82.5 32 62V35L64 23Z" fill="#0084FF"/>
      <path d="M64 44L76 74H68.8L66.4 67.5H61.6L59.2 74H52L64 44ZM64 54.4L61.2 62.2H66.8L64 54.4Z" fill="#F8FAFC"/>
    </svg>
    <h1>Aegis</h1>
    <p class="sub">Zero Telemetry &middot; uBlock Origin &middot; HTTPS-Only &middot; Extensions Firewall &middot; $($p.Label)</p>
    <form id="f">
      <select id="eng">$engineOptionsHtml</select>
      <input id="q" type="text" placeholder="Search privately..." autofocus />
      <button type="submit">Search</button>
    </form>
    <div class="links">
      <a class="card" href="https://goshawk-os.com"><b>Goshawk OS</b><span>goshawk-os.com</span></a>
      <a class="card" href="https://duckduckgo.com"><b>DuckDuckGo</b><span>Private Search</span></a>
      <a class="card" href="https://www.protondb.com"><b>ProtonDB</b><span>Linux Gaming</span></a>
      <a class="card" href="https://wiki.archlinux.org"><b>ArchWiki</b><span>Documentation</span></a>
    </div>
  </div>
  <script>
    document.getElementById('f').addEventListener('submit', function(e) {
      e.preventDefault();
      var q = document.getElementById('q').value.trim();
      if (!q) return;
      if (/^https?:\/\//i.test(q)) { location.href = q; return; }
      var tpl = document.getElementById('eng').value;
      location.href = tpl.replace('{q}', encodeURIComponent(q));
    });
  </script>
</body>
</html>
"@
    Set-Content -LiteralPath $NewTabFile -Value $newTabHtml -Encoding UTF8
    return $themeId
}

function Write-HardenedUserJs($cfg) {
    $themeId = Detect-WindowsTheme $cfg
    $isDark = [bool]$Palettes[$themeId].IsDark
    $sysDarkNum = if ($isDark) { 1 } else { 0 }
    $prefersDark = if ($isDark) { 0 } else { 1 }
    $httpsOnly = if ($cfg["https_only"]) { "true" } else { "false" }
    $webrtc = if ($cfg["webrtc_protect"]) { "true" } else { "false" }
    $ramCache = [bool]$cfg["ram_cache"]
    $fpMode = [string]$cfg["fingerprint_mode"]
    if (-not $fpMode) { $fpMode = "balanced" }
    $disableWebgl = if ($cfg["disable_webgl"]) { "true" } else { "false" }
    $bmVis = switch ([string]$cfg["bookmarks_bar"]) {
        "newtab" { "newtab" }
        "hidden" { "never" }
        default  { "always" }
    }
    $newtabUri = "file:///" + ($NewTabFile -replace "\\", "/")

    $cacheLines = if ($ramCache) {
        @(
            'user_pref("browser.cache.disk.enable", false);',
            'user_pref("browser.cache.memory.enable", true);',
            'user_pref("browser.cache.memory.capacity", 524288);'
        )
    } else {
        @(
            'user_pref("browser.cache.disk.enable", true);',
            'user_pref("browser.cache.memory.enable", true);'
        )
    }

    $fpLines = if ($fpMode -eq "strict") {
        @(
            "// Anti-Fingerprinting: Strict Mode (RFP + Letterboxing + Canvas/Audio/GPU/Timezone)",
            'user_pref("privacy.resistFingerprinting", true);',
            'user_pref("privacy.resistFingerprinting.pbmode", true);',
            'user_pref("privacy.resistFingerprinting.letterboxing", true);',
            'user_pref("privacy.resistFingerprinting.randomization.canvas.use_siphash", true);',
            'user_pref("privacy.resistFingerprinting.block_mozAddonManager", true);',
            'user_pref("privacy.fingerprintingProtection", true);',
            'user_pref("privacy.fingerprintingProtection.pbmode", true);',
            'user_pref("privacy.fingerprintingProtection.overrides", "+AllTargets,-CSSPrefersColorScheme");',
            'user_pref("privacy.spoof_english", 2);',
            'user_pref("layout.css.font-visibility.standard", 1);',
            'user_pref("layout.css.font-visibility.private", 1);',
            'user_pref("layout.css.font-visibility.trackingprotection", 1);',
            'user_pref("webgl.enable-debug-renderer-info", false);',
            'user_pref("webgl.min_capability_mode", true);',
            'user_pref("webgl.disable-fail-if-major-performance-caveat", true);',
            'user_pref("media.navigator.enabled", false);',
            'user_pref("dom.gamepad.enabled", false);',
            'user_pref("media.webspeech.synth.enabled", false);',
            'user_pref("dom.battery.enabled", false);',
            'user_pref("device.sensors.enabled", false);',
            'user_pref("dom.netinfo.enabled", false);'
        )
    } elseif ($fpMode -eq "off") {
        @(
            "// Anti-Fingerprinting: Minimal (Tracking Protection only)",
            'user_pref("privacy.resistFingerprinting", false);',
            'user_pref("privacy.resistFingerprinting.letterboxing", false);',
            'user_pref("privacy.fingerprintingProtection", false);',
            'user_pref("privacy.fingerprintingProtection.pbmode", true);',
            'user_pref("webgl.enable-debug-renderer-info", false);'
        )
    } else {
        @(
            "// Anti-Fingerprinting: Balanced FPP (Canvas/Audio/WebGL/Font/Hardware protection)",
            'user_pref("privacy.resistFingerprinting", false);',
            'user_pref("privacy.resistFingerprinting.letterboxing", false);',
            'user_pref("privacy.fingerprintingProtection", true);',
            'user_pref("privacy.fingerprintingProtection.pbmode", true);',
            'user_pref("privacy.fingerprintingProtection.overrides", "+AllTargets,-CSSPrefersColorScheme");',
            'user_pref("layout.css.font-visibility.standard", 1);',
            'user_pref("layout.css.font-visibility.private", 1);',
            'user_pref("layout.css.font-visibility.trackingprotection", 1);',
            'user_pref("webgl.enable-debug-renderer-info", false);',
            'user_pref("dom.gamepad.enabled", false);',
            'user_pref("media.webspeech.synth.enabled", false);',
            'user_pref("dom.battery.enabled", false);',
            'user_pref("device.sensors.enabled", false);',
            'user_pref("dom.netinfo.enabled", false);'
        )
    }

    $lines = @(
        "// Aegis Browser v$AEGIS_VERSION for Windows - Zero Telemetry and Speed Hardening",
        'user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);',
        ('user_pref("ui.systemUsesDarkTheme", ' + $sysDarkNum + ');'),
        ('user_pref("layout.css.prefers-color-scheme.content-override", ' + $prefersDark + ');'),
        'user_pref("browser.compactmode.show", true);',
        'user_pref("browser.uidensity", 1);',
        'user_pref("browser.tabs.inTitlebar", 1);',
        ('user_pref("browser.toolbars.bookmarks.visibility", "' + $bmVis + '");'),
        'user_pref("browser.shell.checkDefaultBrowser", false);',
        'user_pref("browser.startup.page", 1);',
        ('user_pref("browser.startup.homepage", "' + $newtabUri + '");'),
        'user_pref("browser.newtabpage.enabled", false);',
        'user_pref("browser.newtab.preload", false);',
        'user_pref("extensions.autoDisableScopes", 0);',
        'user_pref("extensions.enabledScopes", 15);',
        "",
        "// Zero Telemetry, Studies, Crash Reports and Sponsored Tiles",
        'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
        'user_pref("datareporting.healthreport.uploadEnabled", false);',
        'user_pref("toolkit.telemetry.unified", false);',
        'user_pref("toolkit.telemetry.enabled", false);',
        'user_pref("toolkit.telemetry.server", "data:,");',
        'user_pref("toolkit.telemetry.archive.enabled", false);',
        'user_pref("toolkit.telemetry.newProfilePing.enabled", false);',
        'user_pref("toolkit.telemetry.shutdownPingSender.enabled", false);',
        'user_pref("toolkit.telemetry.updatePing.enabled", false);',
        'user_pref("toolkit.telemetry.bhrPing.enabled", false);',
        'user_pref("toolkit.telemetry.firstShutdownPing.enabled", false);',
        'user_pref("toolkit.telemetry.coverage.opt-out", true);',
        'user_pref("app.shield.optoutstudies.enabled", false);',
        'user_pref("app.normandy.enabled", false);',
        'user_pref("breakpad.reportURL", "");',
        'user_pref("browser.tabs.crashReporting.sendReport", false);',
        'user_pref("extensions.pocket.enabled", false);',
        'user_pref("browser.newtabpage.activity-stream.feeds.topsites", false);',
        'user_pref("browser.newtabpage.activity-stream.showSponsored", false);',
        'user_pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);',
        'user_pref("browser.urlbar.suggest.quicksuggest.sponsored", false);',
        'user_pref("browser.urlbar.suggest.quicksuggest.nonsponsored", false);',
        'user_pref("dom.private-attribution.submission.enabled", false);',
        "",
        "// Privacy, Tracking Protection and Network Hardening",
        'user_pref("browser.contentblocking.category", "strict");',
        ('user_pref("dom.security.https_only_mode", ' + $httpsOnly + ');'),
        ('user_pref("dom.security.https_only_mode_pbm", ' + $httpsOnly + ');'),
        'user_pref("network.cookie.cookieBehavior", 5);',
        'user_pref("privacy.trackingprotection.enabled", true);',
        'user_pref("privacy.trackingprotection.socialtracking.enabled", true);',
        'user_pref("privacy.trackingprotection.fingerprinting.enabled", true);',
        'user_pref("privacy.trackingprotection.cryptomining.enabled", true);',
        'user_pref("privacy.trackingprotection.emailtracking.enabled", true);',
        'user_pref("privacy.trackingprotection.emailtracking.pbmode.enabled", true);',
        'user_pref("privacy.query_stripping.enabled", true);',
        'user_pref("privacy.query_stripping.enabled.pbmode", true);',
        'user_pref("privacy.bounceTrackingProtection.mode", 1);',
        'user_pref("privacy.window.name.update.enabled", true);',
        'user_pref("privacy.donottrackheader.enabled", true);',
        'user_pref("privacy.globalprivacycontrol.enabled", true);',
        'user_pref("network.http.referer.XOriginTrimmingPolicy", 2);',
        'user_pref("beacon.enabled", false);',
        'user_pref("geo.enabled", false);',
        'user_pref("network.dns.echconfig.enabled", true);',
        'user_pref("network.dns.http3_echconfig.enabled", true);',
        ('user_pref("webgl.disabled", ' + $disableWebgl + ');'),
        ('user_pref("media.peerconnection.ice.default_address_only", ' + $webrtc + ');'),
        ('user_pref("media.peerconnection.ice.no_host", ' + $webrtc + ');'),
        'user_pref("network.prefetch-next", false);',
        'user_pref("network.dns.disablePrefetch", true);',
        'user_pref("network.predictor.enabled", false);',
        ""
    ) + $fpLines + @("") + $cacheLines

    Set-Content -LiteralPath (Join-Path $ProfileDir "user.js") -Value ($lines -join "`r`n") -Encoding UTF8
}

function Ensure-UBlockOrigin {
    $xpiPath = Join-Path $ExtDir "$UBLOCK_ID.xpi"
    if (Test-Path -LiteralPath $xpiPath) { return }
    Write-Host "[Aegis] Downloading built-in uBlock Origin..."
    try {
        Invoke-WebRequest -Uri $UBLOCK_XPI_URL -OutFile $xpiPath -UseBasicParsing -TimeoutSec 20
        Write-AegisLog "Downloaded uBlock Origin XPI."
    } catch {
        Write-AegisLog "uBlock Origin download skipped (offline or proxy): $($_.Exception.Message)"
    }
}

function Apply-ExtensionsFirewall($fw) {
    $prefsPath = Join-Path $ProfileDir "extension-preferences.json"
    $prefs = @{}
    if (Test-Path -LiteralPath $prefsPath) {
        try {
            $parsed = Get-Content -Raw -LiteralPath $prefsPath | ConvertFrom-Json
            if ($null -ne $parsed) {
                foreach ($prop in $parsed.PSObject.Properties) {
                    $prefs[$prop.Name] = $prop.Value
                }
            }
        } catch {}
    }

    if (Test-Path -LiteralPath $ExtDir) {
        Get-ChildItem -LiteralPath $ExtDir -Filter "*.xpi" -ErrorAction SilentlyContinue | ForEach-Object {
            $extId = $_.BaseName
            if (-not $fw["extensions"].ContainsKey($extId)) {
                $defaultMode = if ($fw["quarantine_new_extensions"]) { "offline" } else { "trusted" }
                $fw["extensions"][$extId] = @{ name = $extId; mode = $defaultMode; allowlist = @() }
            }
        }
    }

    foreach ($extId in @($fw["extensions"].Keys)) {
        $entry = $fw["extensions"][$extId]
        $mode = [string]$entry["mode"]
        if ($mode -eq "offline") {
            $prefs[$extId] = @{ permissions = @(); origins = @() }
        } elseif ($mode -eq "allowlist") {
            $origins = @()
            foreach ($dom in @($entry["allowlist"])) {
                $d = ([string]$dom).Trim()
                if ($d) { $origins += "https://$d/*"; $origins += "https://*.$d/*" }
            }
            $prefs[$extId] = @{ permissions = @(); origins = $origins }
        }
    }

    $prefs | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $prefsPath -Encoding UTF8
    $fw | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $FirewallFile -Encoding UTF8
}

function Find-FirefoxExe {
    $candidates = @(
        (Join-Path $ScriptDir "firefox\firefox.exe"),
        (Join-Path $DataDir "firefox\firefox.exe"),
        "$env:LOCALAPPDATA\Mozilla Firefox\firefox.exe",
        "$env:ProgramFiles\Mozilla Firefox\firefox.exe",
        "${env:ProgramFiles(x86)}\Mozilla Firefox\firefox.exe",
        "$env:ProgramFiles\Firefox Developer Edition\firefox.exe",
        "$env:ProgramFiles\Firefox Nightly\firefox.exe"
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
    foreach ($regPath in @(
        "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\firefox.exe",
        "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\firefox.exe"
    )) {
        try {
            $val = (Get-ItemProperty -Path $regPath -ErrorAction Stop).'(default)'
            if ($val -and (Test-Path -LiteralPath $val)) { return $val }
        } catch {}
    }
    return $null
}

function Try-InstallFirefoxNoAdmin {
    Write-Host "[Aegis] Mozilla Firefox was not found on this PC."
    try { Add-Type -AssemblyName PresentationFramework -ErrorAction SilentlyContinue } catch {}
    $msg = "Aegis uses Mozilla Firefox as its hardened engine, but Firefox was not found on this PC.`r`n`r`nClick YES to install Firefox automatically (user-level via winget, no admin required), or NO to open Mozilla's official download page."
    $res = "No"
    try {
        $res = [System.Windows.MessageBox]::Show($msg, "Aegis Browser - Engine Setup", "YesNoCancel", "Information")
    } catch {
        Write-Host $msg
    }
    if ($res -eq "Yes") {
        if (Get-Command winget -ErrorAction SilentlyContinue) {
            Write-Host "[Aegis] Installing Firefox (user scope) via winget..."
            Start-Process -FilePath "winget" -ArgumentList "install --id Mozilla.Firefox --scope user --silent --accept-package-agreements --accept-source-agreements" -Wait
            return Find-FirefoxExe
        } else {
            Write-Host "[Aegis] winget is not available. Opening Mozilla Firefox download page..."
            Start-Process "https://www.mozilla.org/firefox/new/"
        }
    } elseif ($res -eq "No") {
        Start-Process "https://www.mozilla.org/firefox/new/"
    }
    return $null
}

function Create-DesktopShortcuts {
    $WshShell = New-Object -ComObject WScript.Shell
    $desktop = [Environment]::GetFolderPath("Desktop")
    $startDir = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs\Aegis"
    if (-not (Test-Path -LiteralPath $startDir)) { New-Item -ItemType Directory -Path $startDir -Force | Out-Null }

    $shortcuts = @(
        @{ Name = "Aegis Browser.lnk";             Target = (Join-Path $ScriptDir "Aegis.cmd");           Desc = "Aegis Privacy Browser" },
        @{ Name = "Aegis Incognito.lnk";           Target = (Join-Path $ScriptDir "Aegis-Incognito.cmd"); Desc = "Aegis Private Incognito Window" },
        @{ Name = "Aegis Settings & Firewall.lnk"; Target = (Join-Path $ScriptDir "Aegis-Settings.cmd");  Desc = "Aegis Theme, Layout and Extensions Firewall" }
    )
    foreach ($sc in $shortcuts) {
        foreach ($folder in @($desktop, $startDir)) {
            $lnk = $WshShell.CreateShortcut((Join-Path $folder $sc.Name))
            $lnk.TargetPath = $sc.Target
            $lnk.WorkingDirectory = $ScriptDir
            $lnk.Description = $sc.Desc
            $lnk.WindowStyle = 7
            $lnk.Save()
        }
    }
}

function Check-AegisUpdates($cfg) {
    $origin = [string]$cfg["update_origin"]
    if (-not $origin) { $origin = "https://goshawk-os.com" }
    try {
        $resp = Invoke-RestMethod -Uri "$origin/api/goshawk/aegis-version" -TimeoutSec 10
        $remoteVer = [string]$resp.version
        if ($remoteVer -and $remoteVer -ne $AEGIS_VERSION) {
            return "Update available: Aegis v$remoteVer (current: v$AEGIS_VERSION)"
        }
        return "Aegis v$AEGIS_VERSION is up to date."
    } catch {
        return "Could not reach $origin (offline or blocked by work firewall)."
    }
}

# --- Main Execution ---
try {
    Ensure-Dirs
    Write-AegisLog "Starting Aegis v$AEGIS_VERSION (Private=$Private, SyncOnly=$SyncOnly)"

    $cfg = Load-AegisConfig
    $fw = Load-AegisFirewall

    if ($Theme -and $Palettes.ContainsKey($Theme)) {
        $cfg["theme_mode"] = $Theme
        $cfg | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $ConfigFile -Encoding UTF8
    }

    $activeTheme = Write-ThemeChrome $cfg
    Write-HardenedUserJs $cfg
    Ensure-UBlockOrigin
    Apply-ExtensionsFirewall $fw
    Write-AegisLog "Profile synced (theme=$activeTheme, layout=$($cfg['layout_mode']))"

    if ($CreateShortcuts) {
        Create-DesktopShortcuts
        exit 0
    }

    if ($CheckUpdate) {
        Write-Output (Check-AegisUpdates $cfg)
        exit 0
    }

    if ($SyncOnly) {
        exit 0
    }

    $ff = Find-FirefoxExe
    if (-not $ff) {
        $ff = Try-InstallFirefoxNoAdmin
    }
    if (-not $ff) {
        Write-Host ""
        Write-Host "[Aegis] Firefox engine is required to run Aegis." -ForegroundColor Yellow
        Write-Host "Install Firefox (regular or portable) and double-click Aegis.cmd again."
        exit 1
    }

    Write-Host "[Aegis] Launching Aegis Browser ($activeTheme)..."
    Write-AegisLog "Launching Firefox from: $ff"

    $argString = '-no-remote -profile "' + $ProfileDir + '"'
    if ($Private) {
        $argString += ' -private-window'
    }
    if ($Url) {
        $argString += ' "' + $Url + '"'
    }

    Start-Process -FilePath $ff -ArgumentList $argString
    exit 0
} catch {
    $errMsg = $_.Exception.Message
    Write-AegisLog "ERROR: $errMsg"
    Write-Host ""
    Write-Host "[Aegis] Launch error: $errMsg" -ForegroundColor Red
    Write-Host "Log saved to: $LogFile"
    exit 1
}
