#!/usr/bin/env python3
"""Aegis Browser Core — Privacy-Hardened Firefox Engine, Goshawk Theme Sync & Extensions Firewall.

Pure Python 3 standard library (zero third-party dependencies).
Responsibilities:
  1. Detect active Goshawk OS theme (dark, light, coast-dark, coast-light)
  2. Generate minimal, ultra-fast userChrome.css, userContent.css, and local zero-network newtab.html
  3. Apply zero-telemetry, hardened privacy & performance user.js preferences
  4. Build Firefox enterprise policies.json (uBlock Origin built-in, privacy-only search engines,
     zero Mozilla telemetry/studies/Pocket, and Extensions Firewall restricted domains)
  5. Enforce per-extension Internet Access Firewall rules directly on Firefox's
     extension-preferences.json + policies.json (Offline / Allowlist Only / Trusted)
"""

from __future__ import annotations

import argparse
import configparser
import json
import os
import re
import shutil
import subprocess
import sys
import zipfile
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

AEGIS_VERSION = "1.0.0"

DATA_DIR = Path(os.environ.get("XDG_DATA_HOME") or (Path.home() / ".local/share")) / "aegis"
PROFILE_DIR = DATA_DIR / "profile"
CHROME_DIR = PROFILE_DIR / "chrome"
NEWTAB_FILE = DATA_DIR / "newtab.html"

CONFIG_DIR = Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config")) / "aegis"
CONFIG_FILE = CONFIG_DIR / "config.json"
FIREWALL_FILE = CONFIG_DIR / "firewall.json"
USER_POLICY_COPY = DATA_DIR / "policies.json"
SYSTEM_POLICY_FILE = Path("/etc/firefox/policies/policies.json")

UBLOCK_ID = "uBlock0@raymondhill.net"
UBLOCK_XPI_URL = "https://addons.mozilla.org/firefox/downloads/latest/ublock-origin/latest.xpi"

PRIVACY_SEARCH_ENGINES: list[dict[str, str]] = [
    {
        "Name": "DuckDuckGo",
        "Alias": "@ddg",
        "Description": "Private search with zero tracking",
        "URLTemplate": "https://duckduckgo.com/?q={searchTerms}",
        "Method": "GET",
    },
    {
        "Name": "Startpage",
        "Alias": "@sp",
        "Description": "Private search results without profiling",
        "URLTemplate": "https://www.startpage.com/sp/search?query={searchTerms}",
        "Method": "GET",
    },
    {
        "Name": "Brave Search",
        "Alias": "@br",
        "Description": "Independent privacy-preserving search index",
        "URLTemplate": "https://search.brave.com/search?q={searchTerms}",
        "Method": "GET",
    },
    {
        "Name": "Qwant",
        "Alias": "@qw",
        "Description": "European privacy-respecting search engine",
        "URLTemplate": "https://www.qwant.com/?q={searchTerms}",
        "Method": "GET",
    },
    {
        "Name": "SearXNG",
        "Alias": "@sx",
        "Description": "Open-source privacy metasearch engine",
        "URLTemplate": "https://searx.be/search?q={searchTerms}",
        "Method": "GET",
    },
    {
        "Name": "Mojeek",
        "Alias": "@mj",
        "Description": "Independent no-tracking crawler search",
        "URLTemplate": "https://www.mojeek.com/search?q={searchTerms}",
        "Method": "GET",
    },
]

TRACKING_ENGINES_TO_REMOVE = [
    "Google",
    "Bing",
    "Amazon.com",
    "Amazon.co.uk",
    "eBay",
    "Perplexity",
]

THEME_PALETTES: dict[str, dict[str, str]] = {
    "dark": {
        "label": "Goshawk Dark",
        "is_dark": "1",
        "is_coast": "0",
        "bg": "#090C12",
        "bg_alt": "#0E131D",
        "surface": "#131926",
        "surface_hover": "#1A2233",
        "surface_active": "#1E293E",
        "border": "rgba(148, 163, 184, 0.14)",
        "border_strong": "rgba(148, 163, 184, 0.24)",
        "text": "#F1F5F9",
        "text_muted": "#94A3B8",
        "accent": "#0084FF",
        "accent_soft": "rgba(0, 132, 255, 0.18)",
        "accent_ring": "rgba(0, 132, 255, 0.45)",
        "flame": "#F59E0B",
        "radius": "9px",
    },
    "light": {
        "label": "Goshawk Soft Dove Light",
        "is_dark": "0",
        "is_coast": "0",
        "bg": "#EDF1F7",
        "bg_alt": "#E5EBF4",
        "surface": "#FFFFFF",
        "surface_hover": "#F4F7FC",
        "surface_active": "#FFFFFF",
        "border": "rgba(15, 23, 42, 0.10)",
        "border_strong": "rgba(15, 23, 42, 0.20)",
        "text": "#0F172A",
        "text_muted": "#475569",
        "accent": "#0066CC",
        "accent_soft": "rgba(0, 102, 204, 0.12)",
        "accent_ring": "rgba(0, 102, 204, 0.35)",
        "flame": "#D97706",
        "radius": "9px",
    },
    "coast-dark": {
        "label": "Goshawk Coast Dark",
        "is_dark": "1",
        "is_coast": "1",
        "bg": "#14161D",
        "bg_alt": "#1A1D26",
        "surface": "#222632",
        "surface_hover": "#2A2F3D",
        "surface_active": "#2E3444",
        "border": "rgba(255, 255, 255, 0.10)",
        "border_strong": "rgba(255, 255, 255, 0.20)",
        "text": "#F5F7FA",
        "text_muted": "#9BA3B4",
        "accent": "#0A84FF",
        "accent_soft": "rgba(10, 132, 255, 0.20)",
        "accent_ring": "rgba(10, 132, 255, 0.45)",
        "flame": "#FF9F0A",
        "radius": "10px",
    },
    "coast-light": {
        "label": "Goshawk Coast Light",
        "is_dark": "0",
        "is_coast": "1",
        "bg": "#ECEEF3",
        "bg_alt": "#E4E7EE",
        "surface": "#FFFFFF",
        "surface_hover": "#F5F6FA",
        "surface_active": "#FFFFFF",
        "border": "rgba(15, 23, 42, 0.09)",
        "border_strong": "rgba(15, 23, 42, 0.18)",
        "text": "#111827",
        "text_muted": "#64748B",
        "accent": "#007AFF",
        "accent_soft": "rgba(0, 122, 255, 0.12)",
        "accent_ring": "rgba(0, 122, 255, 0.35)",
        "flame": "#F59E0B",
        "radius": "10px",
    },
}

DEFAULT_CONFIG: dict[str, Any] = {
    "theme_mode": "auto",  # auto | dark | light | coast-dark | coast-light
    "default_search": "DuckDuckGo",
    "fingerprint_mode": "balanced",  # balanced | strict | off
    "disable_webgl": False,
    "auto_update_check": True,
    "update_origin": "https://goshawk-os.com",
    "minimal_tabs": True,
    "https_only": True,
    "webrtc_protect": True,
    "ram_cache": True,
}

DEFAULT_FIREWALL: dict[str, Any] = {
    "default_deny_new": True,
    "rules": {
        UBLOCK_ID: {
            "mode": "trusted",  # offline | allowlist | trusted
            "allowed_domains": [],
            "note": "Built-in content & tracker blocker",
        }
    },
}


@dataclass
class InstalledExtension:
    ext_id: str
    name: str
    version: str
    active: bool
    requested_origins: list[str] = field(default_factory=list)
    requested_permissions: list[str] = field(default_factory=list)
    current_granted_origins: list[str] = field(default_factory=list)
    mode: str = "offline"  # offline | allowlist | trusted
    allowed_domains: list[str] = field(default_factory=list)
    is_builtin: bool = False
    risk_level: str = "low"  # low | medium | high


def load_config() -> dict[str, Any]:
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_FILE.is_file():
        try:
            raw = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                cfg.update(raw)
        except Exception:
            pass
    return cfg


def save_config(cfg: dict[str, Any]) -> None:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    CONFIG_FILE.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8")


def load_firewall() -> dict[str, Any]:
    fw: dict[str, Any] = {
        "default_deny_new": DEFAULT_FIREWALL["default_deny_new"],
        "rules": {k: dict(v) for k, v in DEFAULT_FIREWALL["rules"].items()},
    }
    if FIREWALL_FILE.is_file():
        try:
            raw = json.loads(FIREWALL_FILE.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                if "default_deny_new" in raw:
                    fw["default_deny_new"] = bool(raw["default_deny_new"])
                if isinstance(raw.get("rules"), dict):
                    merged = dict(fw["rules"])
                    for k, v in raw["rules"].items():
                        if isinstance(v, dict):
                            merged[k] = {
                                "mode": str(v.get("mode", "offline")),
                                "allowed_domains": [
                                    str(d).strip().lower()
                                    for d in (v.get("allowed_domains") or [])
                                    if str(d).strip()
                                ],
                                "note": str(v.get("note", "")),
                            }
                    fw["rules"] = merged
        except Exception:
            pass
    return fw


def save_firewall(fw: dict[str, Any]) -> None:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    FIREWALL_FILE.write_text(json.dumps(fw, indent=2) + "\n", encoding="utf-8")


def detect_goshawk_theme(cfg: dict[str, Any] | None = None) -> str:
    """Resolve the active Goshawk OS theme (dark | light | coast-dark | coast-light)."""
    if cfg is None:
        cfg = load_config()
    override = str(cfg.get("theme_mode", "auto")).strip().lower()
    if override in THEME_PALETTES:
        return override

    # 1. Check Goshawk Coast / layout state file
    layout_state = Path.home() / ".config/apexos-layout.state"
    if layout_state.is_file():
        txt = layout_state.read_text(encoding="utf-8", errors="ignore").strip().lower()
        if txt in ("coast-dark", "coast-light"):
            return txt

    # 2. Check KDE Plasma kdeglobals LookAndFeelPackage & ColorScheme
    kdeglobals = Path.home() / ".config/kdeglobals"
    if kdeglobals.is_file():
        cp = configparser.ConfigParser(interpolation=None, strict=False)
        cp.optionxform = str
        try:
            cp.read(kdeglobals, encoding="utf-8")
            laf = cp.get("KDE", "LookAndFeelPackage", fallback="").strip().lower()
            scheme = cp.get("General", "ColorScheme", fallback="").strip().lower()
            if "coast-light" in laf or "coastlight" in scheme:
                return "coast-light"
            if "coast-dark" in laf or "coastdark" in scheme:
                return "coast-dark"
            if "light" in laf or "light" in scheme or "breezeclassic" in scheme:
                return "light"
            if "dark" in laf or "dark" in scheme:
                return "dark"
        except Exception:
            pass

    return "dark"


def _build_newtab_html(palette: dict[str, str], default_search: str) -> str:
    engines_json = json.dumps(
        [
            {"name": e["Name"], "url": e["URLTemplate"], "alias": e["Alias"]}
            for e in PRIVACY_SEARCH_ENGINES
        ]
    )
    safe_default = default_search if any(e["Name"] == default_search for e in PRIVACY_SEARCH_ENGINES) else "DuckDuckGo"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Aegis — Private New Tab</title>
<style>
  :root {{
    --bg: {palette['bg']};
    --surface: {palette['surface']};
    --surface-hover: {palette['surface_hover']};
    --border: {palette['border']};
    --border-strong: {palette['border_strong']};
    --text: {palette['text']};
    --muted: {palette['text_muted']};
    --accent: {palette['accent']};
    --accent-soft: {palette['accent_soft']};
    --accent-ring: {palette['accent_ring']};
    --flame: {palette['flame']};
  }}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0;
    padding: 0;
    min-height: 100vh;
    background: var(--bg);
    color: var(--text);
    font-family: "Inter", "Cantarell", "Noto Sans", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }}
  .wrap {{
    width: 100%;
    max-width: 620px;
    padding: 32px 24px 64px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
  }}
  .brand {{
    display: flex;
    align-items: center;
    gap: 14px;
    user-select: none;
  }}
  .brand-mark {{
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: linear-gradient(135deg, var(--accent), var(--flame));
    display: grid;
    place-items: center;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.22);
  }}
  .brand-title {{
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.025em;
  }}
  .brand-sub {{
    font-size: 12px;
    color: var(--muted);
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }}
  form.search-box {{
    width: 100%;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: 14px;
    padding: 6px 8px 6px 14px;
    transition: border-color 140ms ease, box-shadow 140ms ease;
  }}
  form.search-box:focus-within {{
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-ring);
  }}
  select.engine-pick {{
    background: var(--surface-hover);
    color: var(--text);
    border: 1px solid var(--border);
    border-radius: 9px;
    padding: 8px 10px;
    font-size: 13px;
    font-weight: 600;
    outline: none;
    cursor: pointer;
  }}
  input.query {{
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: var(--text);
    font-size: 15px;
    padding: 10px 6px;
  }}
  input.query::placeholder {{ color: var(--muted); }}
  button.go-btn {{
    background: var(--accent);
    color: #ffffff;
    border: none;
    border-radius: 10px;
    padding: 10px 18px;
    font-size: 13.5px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 120ms ease;
  }}
  button.go-btn:hover {{ opacity: 0.9; }}
  .shields {{
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 16px;
    font-size: 12.5px;
    color: var(--muted);
    margin-top: 4px;
  }}
  .shield-item {{
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }}
  .dot {{
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #10B981;
  }}
  .hint {{
    font-size: 11.5px;
    color: var(--muted);
    opacity: 0.78;
    text-align: center;
  }}
</style>
</head>
<body>
  <main class="wrap">
    <div class="brand">
      <div class="brand-mark" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path d="M12 2.5C15.5 6 18 9.2 18 13.2C18 16.9 15.3 20 12 20C8.7 20 6 16.9 6 13.2C6 10.6 7.3 8.4 9.2 6.8C9 8.7 9.8 10 11.2 10.6C10.4 7.7 10.8 4.8 12 2.5Z" fill="#FFFFFF"/>
        </svg>
      </div>
      <div>
        <div class="brand-title">Aegis</div>
        <div class="brand-sub">Goshawk Private Browser</div>
      </div>
    </div>

    <form class="search-box" id="searchForm" autocomplete="off">
      <select class="engine-pick" id="engineSelect" aria-label="Privacy Search Engine"></select>
      <input class="query" id="queryInput" type="search" placeholder="Search privately or enter a URL…" autofocus />
      <button class="go-btn" type="submit">Search</button>
    </form>

    <div class="shields">
      <span class="shield-item"><span class="dot"></span>Zero Telemetry</span>
      <span class="shield-item"><span class="dot"></span>uBlock Origin</span>
      <span class="shield-item"><span class="dot"></span>HTTPS-Only</span>
      <span class="shield-item"><span class="dot"></span>Extensions Firewall</span>
    </div>
    <div class="hint">Zero tracking requests • Theme synced with {palette['label']}</div>
  </main>
<script>
  const ENGINES = {engines_json};
  const DEFAULT_ENGINE = {json.dumps(safe_default)};
  const sel = document.getElementById('engineSelect');
  const inp = document.getElementById('queryInput');
  const saved = (() => {{ try {{ return localStorage.getItem('aegis_engine'); }} catch {{ return null; }} }})() || DEFAULT_ENGINE;
  ENGINES.forEach((e) => {{
    const opt = document.createElement('option');
    opt.value = e.name;
    opt.textContent = e.name;
    if (e.name === saved) opt.selected = true;
    sel.appendChild(opt);
  }});
  sel.addEventListener('change', () => {{
    try {{ localStorage.setItem('aegis_engine', sel.value); }} catch {{}}
    inp.focus();
  }});
  document.getElementById('searchForm').addEventListener('submit', (ev) => {{
    ev.preventDefault();
    const q = inp.value.trim();
    if (!q) return;
    if (/^https?:\\/\\//i.test(q)) {{
      window.location.href = q;
      return;
    }}
    if (/^[a-z0-9-]+(\\.[a-z0-9-]+)+(\\/.*)?$/i.test(q) && !q.includes(' ')) {{
      window.location.href = 'https://' + q;
      return;
    }}
    const eng = ENGINES.find((e) => e.name === sel.value) || ENGINES[0];
    window.location.href = eng.url.replace('{{searchTerms}}', encodeURIComponent(q));
  }});
</script>
</body>
</html>
"""


def _build_user_chrome_css(palette: dict[str, str], minimal_tabs: bool = True) -> str:
    tab_height = "30px" if minimal_tabs else "34px"
    return f"""/* Aegis Browser — Minimal Goshawk Theme ({palette['label']}) */
/* Auto-generated by aegis_core.py — synced with Goshawk OS active theme */

:root {{
  --aegis-bg: {palette['bg']};
  --aegis-bg-alt: {palette['bg_alt']};
  --aegis-surface: {palette['surface']};
  --aegis-surface-hover: {palette['surface_hover']};
  --aegis-surface-active: {palette['surface_active']};
  --aegis-border: {palette['border']};
  --aegis-border-strong: {palette['border_strong']};
  --aegis-text: {palette['text']};
  --aegis-muted: {palette['text_muted']};
  --aegis-accent: {palette['accent']};
  --aegis-accent-soft: {palette['accent_soft']};
  --aegis-accent-ring: {palette['accent_ring']};
  --aegis-radius: {palette['radius']};

  --toolbar-bgcolor: var(--aegis-bg) !important;
  --toolbar-color: var(--aegis-text) !important;
  --lwt-accent-color: var(--aegis-bg) !important;
  --lwt-text-color: var(--aegis-text) !important;
  --toolbar-field-background-color: var(--aegis-surface) !important;
  --toolbar-field-color: var(--aegis-text) !important;
  --toolbar-field-border-color: var(--aegis-border) !important;
  --toolbar-field-focus-background-color: var(--aegis-surface-active) !important;
  --toolbar-field-focus-color: var(--aegis-text) !important;
  --toolbar-field-focus-border-color: var(--aegis-accent) !important;
  --tab-selected-bgcolor: var(--aegis-surface-active) !important;
  --tab-selected-textcolor: var(--aegis-text) !important;
  --arrowpanel-background: var(--aegis-surface) !important;
  --arrowpanel-color: var(--aegis-text) !important;
  --arrowpanel-border-color: var(--aegis-border-strong) !important;
  --chrome-content-separator-color: var(--aegis-border) !important;
  --tab-min-height: {tab_height} !important;
  --tab-border-radius: var(--aegis-radius) !important;
  --toolbarbutton-border-radius: 7px !important;
  --urlbar-icon-border-radius: 6px !important;
}}

/* Hide Mozilla bloat & visual clutter for minimal UI */
#firefox-view-button,
#fxa-toolbar-menu-button,
#alltabs-button,
#save-to-pocket-button,
#pageAction-urlbar-_testpilot-containers,
#tracking-protection-icon-container[hidden],
.titlebar-spacer[type="pre-tabs"] {{
  display: none !important;
}}

/* Compact, seamless top chrome */
#navigator-toolbox {{
  background-color: var(--aegis-bg) !important;
  border-bottom: 1px solid var(--aegis-border) !important;
}}

#TabsToolbar {{
  background-color: var(--aegis-bg) !important;
  padding-inline: 6px !important;
  padding-top: 3px !important;
  padding-bottom: 2px !important;
}}

/* Sleek minimal tabs */
.tabbrowser-tab .tab-background {{
  border-radius: var(--aegis-radius) !important;
  margin-block: 2px !important;
  transition: background-color 120ms ease !important;
}}

.tabbrowser-tab:not([selected="true"]):hover .tab-background {{
  background-color: var(--aegis-surface-hover) !important;
}}

.tabbrowser-tab[selected="true"] .tab-background {{
  background-color: var(--aegis-surface-active) !important;
  border: 1px solid var(--aegis-border) !important;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.14) !important;
}}

/* Slim navigation toolbar */
#nav-bar {{
  background-color: var(--aegis-bg) !important;
  padding-block: 3px !important;
  padding-inline: 6px !important;
  box-shadow: none !important;
}}

/* Clean URL bar */
#urlbar-background {{
  background-color: var(--aegis-surface) !important;
  border: 1px solid var(--aegis-border) !important;
  border-radius: var(--aegis-radius) !important;
  box-shadow: none !important;
}}

#urlbar[focused="true"] > #urlbar-background,
#urlbar[open] > #urlbar-background {{
  background-color: var(--aegis-surface-active) !important;
  border-color: var(--aegis-accent) !important;
  box-shadow: 0 0 0 2px var(--aegis-accent-ring) !important;
}}

#urlbar-input-container {{
  height: 30px !important;
}}

/* Subtle toolbar buttons */
toolbarbutton.toolbarbutton-1 {{
  color: var(--aegis-text) !important;
}}

toolbarbutton.toolbarbutton-1:hover > .toolbarbutton-icon,
toolbarbutton.toolbarbutton-1:hover > .toolbarbutton-badge-stack {{
  background-color: var(--aegis-surface-hover) !important;
}}

/* Compact bookmarks bar directly under URL bar */
#PersonalToolbar {{
  background-color: var(--aegis-bg-alt) !important;
  border-top: 1px solid var(--aegis-border) !important;
  border-bottom: 1px solid var(--aegis-border) !important;
  min-height: 24px !important;
  max-height: 24px !important;
  padding-block: 0 !important;
  padding-inline: 6px !important;
}}

#PersonalToolbar toolbarbutton.bookmark-item {{
  padding-block: 1px !important;
  padding-inline: 6px !important;
  margin-block: 1px !important;
  border-radius: 5px !important;
  font-size: 11px !important;
}}

/* Refined Incognito / Private Browsing tint */
:root[privatebrowsingmode="temporary"] {{
  --aegis-bg: #100D18 !important;
  --aegis-bg-alt: #161124 !important;
  --aegis-surface: #1D1630 !important;
  --aegis-surface-hover: #251D3D !important;
  --aegis-surface-active: #2B2246 !important;
  --aegis-accent: #9D7BFF !important;
  --aegis-border: rgba(196, 181, 253, 0.16) !important;
}}

/* Clean sidebar */
#sidebar-box,
#sidebar-header {{
  background-color: var(--aegis-bg-alt) !important;
  color: var(--aegis-text) !important;
  border-color: var(--aegis-border) !important;
}}
"""


def _build_user_content_css(palette: dict[str, str]) -> str:
    return f"""/* Aegis Browser — Internal Pages Theme ({palette['label']}) */
@-moz-document url("about:blank"), url("about:newtab"), url("about:home"), url("about:privatebrowsing") {{
  html, body {{
    background-color: {palette['bg']} !important;
    color: {palette['text']} !important;
  }}
}}

@-moz-document url-prefix("about:preferences"), url-prefix("about:addons") {{
  :root {{
    --in-content-page-background: {palette['bg']} !important;
    --in-content-box-background: {palette['surface']} !important;
    --in-content-page-color: {palette['text']} !important;
    --in-content-primary-button-background: {palette['accent']} !important;
  }}
}}
"""


def sync_theme_css(cfg: dict[str, Any] | None = None) -> str:
    """Write Aegis userChrome.css, userContent.css, and newtab.html matching Goshawk's active theme."""
    if cfg is None:
        cfg = load_config()
    theme_id = detect_goshawk_theme(cfg)
    palette = THEME_PALETTES[theme_id]

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    CHROME_DIR.mkdir(parents=True, exist_ok=True)

    (CHROME_DIR / "userChrome.css").write_text(
        _build_user_chrome_css(palette, minimal_tabs=bool(cfg.get("minimal_tabs", True))),
        encoding="utf-8",
    )
    (CHROME_DIR / "userContent.css").write_text(
        _build_user_content_css(palette),
        encoding="utf-8",
    )
    NEWTAB_FILE.write_text(
        _build_newtab_html(palette, str(cfg.get("default_search", "DuckDuckGo"))),
        encoding="utf-8",
    )
    return theme_id


def write_user_js(cfg: dict[str, Any] | None = None) -> Path:
    """Write Aegis's zero-telemetry, privacy-hardened, fast user.js into the Aegis profile."""
    if cfg is None:
        cfg = load_config()
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    theme_id = detect_goshawk_theme(cfg)
    is_dark = THEME_PALETTES[theme_id]["is_dark"] == "1"
    prefers_dark = 0 if is_dark else 1  # Firefox ui.systemUsesDarkTheme / layout.css.prefers-color-scheme.content-override
    https_only = "true" if cfg.get("https_only", True) else "false"
    webrtc_protect = "true" if cfg.get("webrtc_protect", True) else "false"
    ram_cache = bool(cfg.get("ram_cache", True))
    fp_mode = str(cfg.get("fingerprint_mode", "balanced")).strip().lower()
    if fp_mode not in ("balanced", "strict", "off"):
        fp_mode = "balanced"
    disable_webgl = "true" if cfg.get("disable_webgl", False) else "false"
    newtab_url = NEWTAB_FILE.as_uri()

    if fp_mode == "strict":
        fp_lines = [
            "// --- Anti-Fingerprinting: Strict RFP + Letterboxing (Tor-level) ---",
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
            'user_pref("dom.netinfo.enabled", false);',
        ]
    elif fp_mode == "off":
        fp_lines = [
            "// --- Anti-Fingerprinting: Minimal (Tracking Protection only) ---",
            'user_pref("privacy.resistFingerprinting", false);',
            'user_pref("privacy.resistFingerprinting.letterboxing", false);',
            'user_pref("privacy.fingerprintingProtection", false);',
            'user_pref("privacy.fingerprintingProtection.pbmode", true);',
            'user_pref("webgl.enable-debug-renderer-info", false);',
        ]
    else:
        fp_lines = [
            "// --- Anti-Fingerprinting: Balanced FPP (Canvas/Audio/WebGL/Font/Hardware) ---",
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
            'user_pref("dom.netinfo.enabled", false);',
        ]

    lines = [
        f"// Aegis Browser v{AEGIS_VERSION} — Hardened Privacy, Zero Telemetry & Speed Config",
        "// Managed by aegis_core.py (edit ~/.config/aegis/config.json for persistent overrides)",
        "",
        "// --- UI & Goshawk Theme Integration ---",
        'user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);',
        f'user_pref("ui.systemUsesDarkTheme", {1 if is_dark else 0});',
        f'user_pref("layout.css.prefers-color-scheme.content-override", {prefers_dark});',
        'user_pref("browser.compactmode.show", true);',
        'user_pref("browser.uidensity", 1);',
        'user_pref("browser.tabs.inTitlebar", 1);',
        'user_pref("browser.toolbars.bookmarks.visibility", "always");',
        'user_pref("browser.aboutConfig.showWarning", false);',
        'user_pref("browser.shell.checkDefaultBrowser", false);',
        'user_pref("browser.startup.page", 1);',
        f'user_pref("browser.startup.homepage", "{newtab_url}");',
        'user_pref("browser.newtabpage.enabled", false);',
        'user_pref("browser.newtab.preload", false);',
        "",
        "// --- Zero Telemetry, Crash Reporting, Studies & Sponsored Content ---",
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
        'user_pref("toolkit.coverage.opt-out", true);',
        'user_pref("toolkit.coverage.endpoint.base", "");',
        'user_pref("browser.ping-centre.telemetry", false);',
        'user_pref("browser.newtabpage.activity-stream.feeds.telemetry", false);',
        'user_pref("browser.newtabpage.activity-stream.telemetry", false);',
        'user_pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);',
        'user_pref("browser.newtabpage.activity-stream.feeds.topsites", false);',
        'user_pref("browser.newtabpage.activity-stream.showSponsored", false);',
        'user_pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);',
        'user_pref("app.shield.optoutstudies.enabled", false);',
        'user_pref("app.normandy.enabled", false);',
        'user_pref("app.normandy.api_url", "");',
        'user_pref("breakpad.reportURL", "");',
        'user_pref("browser.tabs.crashReporting.sendReport", false);',
        'user_pref("browser.crashReports.unsubmittedCheck.autoSubmit2", false);',
        'user_pref("captivedetect.canonicalURL", "");',
        'user_pref("network.captive-portal-service.enabled", false);',
        'user_pref("network.connectivity-service.enabled", false);',
        'user_pref("extensions.pocket.enabled", false);',
        'user_pref("browser.discovery.enabled", false);',
        'user_pref("extensions.getAddons.showPane", false);',
        'user_pref("extensions.htmlaboutaddons.recommendations.enabled", false);',
        'user_pref("browser.ml.enable", false);',
        'user_pref("browser.ml.chat.enabled", false);',
        'user_pref("browser.ml.linkPreview.enabled", false);',
        'user_pref("dom.private-attribution.submission.enabled", false);',
        "",
        "// --- Strong Privacy Protections ---",
        'user_pref("browser.contentblocking.category", "strict");',
        'user_pref("network.cookie.cookieBehavior", 5);',
        'user_pref("privacy.trackingprotection.enabled", true);',
        'user_pref("privacy.trackingprotection.socialtracking.enabled", true);',
        'user_pref("privacy.trackingprotection.cryptomining.enabled", true);',
        'user_pref("privacy.trackingprotection.fingerprinting.enabled", true);',
        'user_pref("privacy.trackingprotection.emailtracking.enabled", true);',
        'user_pref("privacy.trackingprotection.emailtracking.pbmode.enabled", true);',
        'user_pref("privacy.query_stripping.enabled", true);',
        'user_pref("privacy.query_stripping.enabled.pbmode", true);',
        'user_pref("privacy.bounceTrackingProtection.mode", 1);',
        'user_pref("privacy.window.name.update.enabled", true);',
        'user_pref("privacy.globalprivacycontrol.enabled", true);',
        'user_pref("privacy.donottrackheader.enabled", true);',
        f'user_pref("dom.security.https_only_mode", {https_only});',
        f'user_pref("dom.security.https_only_mode_pbm", {https_only});',
        'user_pref("network.http.referer.XOriginTrimmingPolicy", 2);',
        'user_pref("network.dns.echconfig.enabled", true);',
        'user_pref("network.dns.http3_echconfig.enabled", true);',
        f'user_pref("webgl.disabled", {disable_webgl});',
        'user_pref("beacon.enabled", false);',
        'user_pref("geo.enabled", false);',
        'user_pref("dom.battery.enabled", false);',
        'user_pref("device.sensors.enabled", false);',
        f'user_pref("media.peerconnection.ice.default_address_only", {webrtc_protect});',
        f'user_pref("media.peerconnection.ice.no_host", {webrtc_protect});',
        f'user_pref("media.peerconnection.ice.proxy_only_if_behind_proxy", {webrtc_protect});',
        "",
        *fp_lines,
        "",
        "// --- Privacy-Respecting Search Only (No Keystroke Leaking) ---",
        'user_pref("browser.search.suggest.enabled", false);',
        'user_pref("browser.urlbar.suggest.searches", false);',
        'user_pref("browser.urlbar.suggest.quicksuggest.sponsored", false);',
        'user_pref("browser.urlbar.suggest.quicksuggest.nonsponsored", false);',
        'user_pref("browser.urlbar.speculativeConnect.enabled", false);',
        'user_pref("browser.urlbar.trending.featureGate", false);',
        'user_pref("browser.urlbar.addons.featureGate", false);',
        'user_pref("browser.urlbar.mdn.featureGate", false);',
        'user_pref("browser.urlbar.pocket.featureGate", false);',
        'user_pref("browser.urlbar.weather.featureGate", false);',
        'user_pref("browser.urlbar.yelp.featureGate", false);',
        'user_pref("browser.search.separatePrivateDefault", true);',
        "",
        "// --- Lightweight & Super Fast Tuning ---",
        'user_pref("gfx.webrender.all", true);',
        'user_pref("layers.acceleration.force-enabled", true);',
        'user_pref("media.ffmpeg.vaapi.enabled", true);',
        'user_pref("nglayout.initialpaint.delay", 0);',
        'user_pref("nglayout.initialpaint.delay_in_oopif", 0);',
        'user_pref("network.prefetch-next", false);',
        'user_pref("network.dns.disablePrefetch", true);',
        'user_pref("network.dns.disablePrefetchFromHTTPS", true);',
        'user_pref("network.http.speculative-parallel-limit", 0);',
        'user_pref("network.predictor.enabled", false);',
        'user_pref("accessibility.force_disabled", 1);',
        'user_pref("browser.sessionstore.interval", 60000);',
        f'user_pref("browser.cache.disk.enable", {"false" if ram_cache else "true"});',
        'user_pref("browser.cache.memory.enable", true);',
        'user_pref("browser.cache.memory.capacity", 524288);',
        'user_pref("extensions.autoDisableScopes", 0);',
        'user_pref("extensions.enabledScopes", 15);',
        'user_pref("extensions.quarantinedDomains.enabled", true);',
        "",
    ]

    out = PROFILE_DIR / "user.js"
    out.write_text("\n".join(lines), encoding="utf-8")
    return out


def _domain_to_origin_patterns(domain: str) -> list[str]:
    clean = domain.strip().lower()
    clean = re.sub(r"^https?://", "", clean).split("/")[0].strip(".")
    if not clean:
        return []
    return [f"https://{clean}/*", f"https://*.{clean}/*", f"http://{clean}/*"]


def _inspect_xpi_manifest(xpi_path: Path) -> tuple[list[str], list[str]]:
    """Inspect an extension .xpi or unpacked directory manifest.json for permissions & host origins."""
    manifest: dict[str, Any] = {}
    try:
        if xpi_path.is_file() and xpi_path.suffix.lower() == ".xpi":
            with zipfile.ZipFile(xpi_path, "r") as zf:
                if "manifest.json" in zf.namelist():
                    manifest = json.loads(zf.read("manifest.json").decode("utf-8", errors="ignore"))
        elif xpi_path.is_dir() and (xpi_path / "manifest.json").is_file():
            manifest = json.loads((xpi_path / "manifest.json").read_text(encoding="utf-8", errors="ignore"))
    except Exception:
        return [], []

    origins: list[str] = []
    perms: list[str] = []

    for item in manifest.get("host_permissions", []) or []:
        if isinstance(item, str) and item not in origins:
            origins.append(item)

    for item in manifest.get("permissions", []) or []:
        if not isinstance(item, str):
            continue
        if "://" in item or item == "<all_urls>":
            if item not in origins:
                origins.append(item)
        elif item not in perms:
            perms.append(item)

    return origins, perms


def list_installed_extensions() -> list[InstalledExtension]:
    """Scan Aegis's Firefox profile for installed user extensions + firewall status."""
    fw = load_firewall()
    rules = fw.get("rules", {})
    default_mode = "offline" if fw.get("default_deny_new", True) else "trusted"

    ext_json = PROFILE_DIR / "extensions.json"
    prefs_json = PROFILE_DIR / "extension-preferences.json"

    granted_map: dict[str, list[str]] = {}
    if prefs_json.is_file():
        try:
            pdata = json.loads(prefs_json.read_text(encoding="utf-8"))
            for ext_id, entry in pdata.items():
                if isinstance(entry, dict):
                    orig = entry.get("origins") or []
                    if isinstance(orig, list):
                        granted_map[ext_id] = [str(o) for o in orig]
        except Exception:
            pass

    results: list[InstalledExtension] = []
    seen_ids: set[str] = set()

    if ext_json.is_file():
        try:
            data = json.loads(ext_json.read_text(encoding="utf-8"))
            for addon in data.get("addons", []) or []:
                if addon.get("type") != "extension":
                    continue
                if addon.get("location") in ("app-builtin", "app-system-defaults"):
                    continue
                ext_id = str(addon.get("id") or "").strip()
                if not ext_id or ext_id in seen_ids:
                    continue
                seen_ids.add(ext_id)

                loc = addon.get("defaultLocale") or {}
                name = str(loc.get("name") or ext_id)
                version = str(addon.get("version") or "")
                active = bool(addon.get("active", True))

                req_origins: list[str] = []
                req_perms: list[str] = []
                path_str = addon.get("path")
                if path_str:
                    req_origins, req_perms = _inspect_xpi_manifest(Path(path_str))

                # Also inspect userPermissions from extensions.json
                user_perms = addon.get("userPermissions") or {}
                for o in user_perms.get("origins", []) or []:
                    if isinstance(o, str) and o not in req_origins:
                        req_origins.append(o)
                for p in user_perms.get("permissions", []) or []:
                    if isinstance(p, str) and p not in req_perms:
                        req_perms.append(p)

                rule = rules.get(ext_id)
                mode = rule["mode"] if isinstance(rule, dict) and rule.get("mode") in ("offline", "allowlist", "trusted") else default_mode
                allowed_domains = list(rule.get("allowed_domains", [])) if isinstance(rule, dict) else []

                has_wildcard = any(o in ("<all_urls>", "*://*/*", "https://*/*", "http://*/*") for o in req_origins)
                has_sensitive = any(p in ("cookies", "webRequest", "webRequestBlocking", "history", "nativeMessaging") for p in req_perms)
                if has_wildcard and has_sensitive:
                    risk = "high"
                elif has_wildcard or req_origins:
                    risk = "medium"
                else:
                    risk = "low"

                results.append(
                    InstalledExtension(
                        ext_id=ext_id,
                        name=name,
                        version=version,
                        active=active,
                        requested_origins=req_origins,
                        requested_permissions=req_perms,
                        current_granted_origins=granted_map.get(ext_id, req_origins),
                        mode=mode,
                        allowed_domains=allowed_domains,
                        is_builtin=(ext_id == UBLOCK_ID),
                        risk_level=risk,
                    )
                )
        except Exception:
            pass

    # Always show built-in uBlock Origin even before first Firefox launch finishes installing it
    if UBLOCK_ID not in seen_ids:
        ub_rule = rules.get(UBLOCK_ID, {"mode": "trusted", "allowed_domains": []})
        results.insert(
            0,
            InstalledExtension(
                ext_id=UBLOCK_ID,
                name="uBlock Origin (Built-in)",
                version="Auto-managed",
                active=True,
                requested_origins=["<all_urls>"],
                requested_permissions=["webRequest", "webRequestBlocking", "storage", "tabs"],
                current_granted_origins=["<all_urls>"],
                mode=str(ub_rule.get("mode", "trusted")),
                allowed_domains=list(ub_rule.get("allowed_domains", [])),
                is_builtin=True,
                risk_level="low",
            ),
        )

    return results


def enforce_extensions_firewall(fw: dict[str, Any] | None = None) -> dict[str, int]:
    """Enforce Aegis Extensions Firewall rules on Aegis's extension-preferences.json.

    - mode == 'offline': revokes all host/origin permissions so the extension cannot reach external websites.
    - mode == 'allowlist': grants ONLY origins for user-approved domains, stripping wildcard <all_urls>.
    - mode == 'trusted': preserves full requested origins.
    """
    if fw is None:
        fw = load_firewall()
    rules = fw.get("rules", {})
    default_deny = bool(fw.get("default_deny_new", True))

    PROFILE_DIR.mkdir(parents=True, exist_ok=True)
    prefs_json = PROFILE_DIR / "extension-preferences.json"

    pdata: dict[str, Any] = {}
    if prefs_json.is_file():
        try:
            loaded = json.loads(prefs_json.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                pdata = loaded
        except Exception:
            pdata = {}

    extensions = list_installed_extensions()
    counts = {"offline": 0, "allowlist": 0, "trusted": 0}
    modified = False

    for ext in extensions:
        rule = rules.get(ext.ext_id)
        if rule is None and ext.ext_id != UBLOCK_ID:
            mode = "offline" if default_deny else "trusted"
            allowed_domains: list[str] = []
            rules[ext.ext_id] = {"mode": mode, "allowed_domains": allowed_domains, "note": "Auto-quarantined by Extensions Firewall" if default_deny else ""}
            modified = True
        else:
            mode = str((rule or {}).get("mode", "trusted" if ext.ext_id == UBLOCK_ID else "offline"))
            allowed_domains = list((rule or {}).get("allowed_domains", []))

        counts[mode if mode in counts else "offline"] += 1

        entry = pdata.get(ext.ext_id)
        if not isinstance(entry, dict):
            entry = {"permissions": list(ext.requested_permissions), "origins": []}

        if mode == "offline":
            entry["origins"] = []
            pdata[ext.ext_id] = entry
        elif mode == "allowlist":
            allowed_origins: list[str] = []
            for dom in allowed_domains:
                for pat in _domain_to_origin_patterns(dom):
                    if pat not in allowed_origins:
                        allowed_origins.append(pat)
            entry["origins"] = allowed_origins
            pdata[ext.ext_id] = entry
        else:
            # Trusted: restore requested origins if previously stripped
            if ext.requested_origins and not entry.get("origins"):
                entry["origins"] = list(ext.requested_origins)
            pdata[ext.ext_id] = entry

    if modified:
        fw["rules"] = rules
        save_firewall(fw)

    if pdata:
        prefs_json.write_text(json.dumps(pdata, indent=2) + "\n", encoding="utf-8")

    return counts


def build_firefox_policies(cfg: dict[str, Any] | None = None, fw: dict[str, Any] | None = None) -> dict[str, Any]:
    """Generate Firefox enterprise policies.json enforcing zero telemetry, uBlock Origin,
    privacy-only search engines, and Extensions Firewall rules."""
    if cfg is None:
        cfg = load_config()
    if fw is None:
        fw = load_firewall()

    default_search = str(cfg.get("default_search", "DuckDuckGo"))
    if not any(e["Name"] == default_search for e in PRIVACY_SEARCH_ENGINES):
        default_search = "DuckDuckGo"

    ext_settings: dict[str, Any] = {
        "*": {
            "installation_mode": "allowed",
            "allowed_types": ["extension", "dictionary", "locale"],
        },
        UBLOCK_ID: {
            "installation_mode": "force_installed",
            "install_url": UBLOCK_XPI_URL,
            "default_area": "navbar",
            "private_browsing": True,
        },
    }

    # Apply per-extension firewall restrictions in ExtensionSettings as well
    for ext_id, rule in (fw.get("rules") or {}).items():
        if not ext_id or ext_id == UBLOCK_ID:
            continue
        mode = str(rule.get("mode", "offline"))
        if mode == "offline":
            ext_settings[ext_id] = {
                "installation_mode": "allowed",
                "restricted_domains": ["*"],
            }

    return {
        "policies": {
            "DisableTelemetry": True,
            "DisableFirefoxStudies": True,
            "DisablePocket": True,
            "DisableFeedbackCommands": True,
            "DisableProfileImport": False,
            "DontCheckDefaultBrowser": False,
            "NoDefaultBookmarks": True,
            "OfferToSaveLogins": False,
            "PasswordManagerEnabled": True,
            "OverrideFirstRunPage": "",
            "OverridePostUpdatePage": "",
            "AppAutoUpdate": False,
            "DisableAppUpdate": False,
            "EnableTrackingProtection": {
                "Value": True,
                "Locked": False,
                "Cryptomining": True,
                "Fingerprinting": True,
                "EmailTracking": True,
            },
            "FirefoxHome": {
                "Search": True,
                "TopSites": False,
                "SponsoredTopSites": False,
                "Highlights": False,
                "Pocket": False,
                "SponsoredPocket": False,
                "Snippets": False,
                "Locked": False,
            },
            "FirefoxSuggest": {
                "WebSuggestions": False,
                "SponsoredSuggestions": False,
                "ImproveSuggest": False,
                "Locked": True,
            },
            "UserMessaging": {
                "ExtensionRecommendations": False,
                "FeatureRecommendations": False,
                "UrlbarInterventions": False,
                "SkipOnboarding": True,
                "MoreFromMozilla": False,
            },
            "SearchEngines": {
                "Default": default_search,
                "Remove": TRACKING_ENGINES_TO_REMOVE,
                "Add": PRIVACY_SEARCH_ENGINES,
            },
            "ExtensionSettings": ext_settings,
        }
    }


def write_policies(install_system: bool = False) -> Path:
    """Write policies.json to user data dir, and optionally /etc/firefox/policies/policies.json."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    policies = build_firefox_policies()
    payload = json.dumps(policies, indent=2) + "\n"
    USER_POLICY_COPY.write_text(payload, encoding="utf-8")

    if install_system:
        if os.geteuid() == 0:
            SYSTEM_POLICY_FILE.parent.mkdir(parents=True, exist_ok=True)
            SYSTEM_POLICY_FILE.write_text(payload, encoding="utf-8")
            os.chmod(SYSTEM_POLICY_FILE, 0o644)
        else:
            # Try pkexec when running interactively
            pkexec = shutil.which("pkexec")
            if pkexec:
                subprocess.run(
                    [
                        pkexec,
                        "install",
                        "-Dm644",
                        str(USER_POLICY_COPY),
                        str(SYSTEM_POLICY_FILE),
                    ],
                    check=False,
                )
    return USER_POLICY_COPY


def prepare_profile() -> dict[str, Any]:
    """Fast pre-launch preparation: sync Goshawk theme, write user.js, enforce Extensions Firewall."""
    cfg = load_config()
    fw = load_firewall()
    theme_id = sync_theme_css(cfg)
    write_user_js(cfg)
    fw_counts = enforce_extensions_firewall(fw)
    write_policies(install_system=False)
    return {
        "version": AEGIS_VERSION,
        "theme": theme_id,
        "profile": str(PROFILE_DIR),
        "firewall": fw_counts,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Aegis Browser Core Engine")
    parser.add_argument("--prepare", action="store_true", help="Sync theme, user.js, and Extensions Firewall before launch")
    parser.add_argument("--sync-theme", action="store_true", help="Sync Aegis UI CSS to current Goshawk OS theme")
    parser.add_argument("--apply-firewall", action="store_true", help="Enforce Extensions Firewall rules on Aegis profile")
    parser.add_argument("--write-system-policies", action="store_true", help="Write /etc/firefox/policies/policies.json")
    parser.add_argument("--status", action="store_true", help="Print JSON status summary")
    args = parser.parse_args()

    if args.sync_theme:
        theme = sync_theme_css()
        write_user_js()
        print(f"Aegis theme synced to: {theme}")
        return 0

    if args.apply_firewall:
        counts = enforce_extensions_firewall()
        write_policies(install_system=args.write_system_policies)
        print(json.dumps({"firewall": counts}))
        return 0

    if args.write_system_policies:
        write_policies(install_system=True)
        print(f"Policies written to {SYSTEM_POLICY_FILE}")
        return 0

    if args.status:
        info = prepare_profile()
        info["extensions"] = [asdict(e) for e in list_installed_extensions()]
        print(json.dumps(info, indent=2))
        return 0

    # Default / --prepare
    prepare_profile()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
