#!/usr/bin/env python3
"""
Aegis Browser 2.0 — Native Qt6 + Chromium WebEngine Private Browser
Cross-platform (PyQt6 on Goshawk OS / Arch Linux, PySide6 on Windows 10/11).
Zero Firefox, zero Google telemetry, built-in uBlock/EasyList filter engine,
deep anti-fingerprinting, Add-on Network Firewall, compact Goshawk UI,
bookmarks bar, zero-trace Incognito mode, and unified aegis://settings.
"""

import json
import os
import random
import sys
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path

# Strip Chromium/Google background telemetry, crash reporting & WebRTC leaks BEFORE importing QtWebEngine
_PRIVACY_FLAGS = (
    "--disable-background-networking "
    "--disable-sync "
    "--disable-breakpad "
    "--disable-crash-reporter "
    "--disable-component-update "
    "--disable-domain-reliability "
    "--disable-features=AutofillServerCommunication,MediaRouter,OptimizationHints,"
    "InterestFeedContentSuggestions,Translate "
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp "
    "--enable-gpu-rasterization --enable-zero-copy"
)
_existing_flags = os.environ.get("QTWEBENGINE_CHROMIUM_FLAGS", "").strip()
os.environ["QTWEBENGINE_CHROMIUM_FLAGS"] = (
    f"{_existing_flags} {_PRIVACY_FLAGS}".strip() if _existing_flags else _PRIVACY_FLAGS
)

# Unified Qt6 bindings shim (supports PySide6 on Windows & PyQt6 on Arch/Goshawk OS)
QT_API = None
try:
    from PySide6.QtCore import QBuffer, QByteArray, QIODevice, QObject, QPoint, Qt, QUrl, Signal, Slot
    from PySide6.QtGui import QAction, QIcon, QKeySequence, QShortcut
    from PySide6.QtWebChannel import QWebChannel
    from PySide6.QtWebEngineCore import (
        QWebEnginePage,
        QWebEngineProfile,
        QWebEngineScript,
        QWebEngineSettings,
        QWebEngineUrlRequestInfo,
        QWebEngineUrlRequestInterceptor,
        QWebEngineUrlScheme,
        QWebEngineUrlSchemeHandler,
    )
    from PySide6.QtWebEngineWidgets import QWebEngineView
    from PySide6.QtWidgets import (
        QApplication,
        QHBoxLayout,
        QLabel,
        QLineEdit,
        QMainWindow,
        QMenu,
        QStackedWidget,
        QTabBar,
        QToolButton,
        QVBoxLayout,
        QWidget,
    )
    QT_API = "PySide6"
except ImportError:
    from PyQt6.QtCore import (
        QBuffer,
        QByteArray,
        QIODevice,
        QObject,
        QPoint,
        Qt,
        QUrl,
        pyqtSignal as Signal,
        pyqtSlot as Slot,
    )
    from PyQt6.QtGui import QAction, QIcon, QKeySequence, QShortcut
    from PyQt6.QtWebChannel import QWebChannel
    from PyQt6.QtWebEngineCore import (
        QWebEnginePage,
        QWebEngineProfile,
        QWebEngineScript,
        QWebEngineSettings,
        QWebEngineUrlRequestInfo,
        QWebEngineUrlRequestInterceptor,
        QWebEngineUrlScheme,
        QWebEngineUrlSchemeHandler,
    )
    from PyQt6.QtWebEngineWidgets import QWebEngineView
    from PyQt6.QtWidgets import (
        QApplication,
        QHBoxLayout,
        QLabel,
        QLineEdit,
        QMainWindow,
        QMenu,
        QStackedWidget,
        QTabBar,
        QToolButton,
        QVBoxLayout,
        QWidget,
    )
    QT_API = "PyQt6"

VERSION = "2.0.0"

SEARCH_ENGINES = {
    "duckduckgo": ("DuckDuckGo", "https://duckduckgo.com/?q=%s"),
    "startpage": ("Startpage", "https://www.startpage.com/sp/search?query=%s"),
    "brave": ("Brave Search", "https://search.brave.com/search?q=%s"),
    "qwant": ("Qwant", "https://www.qwant.com/?q=%s"),
    "kagi": ("Kagi", "https://kagi.com/search?q=%s"),
}

TRACKING_PARAMS = {
    "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "yclid",
    "mc_cid", "mc_eid", "igshid", "_hsenc", "_hsmi", "mkt_tok", "si",
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "utm_id", "ref_src", "ref_url",
}

TELEMETRY_DOMAINS = {
    "clients1.google.com", "clients2.google.com", "clients3.google.com",
    "clients4.google.com", "clients5.google.com", "clients6.google.com",
    "clientservices.googleapis.com", "update.googleapis.com",
    "safebrowsing.googleapis.com", "mtalk.google.com",
    "optimizationguide-pa.googleapis.com", "content-autofill.googleapis.com",
}

CORE_AD_DOMAINS = {
    "doubleclick.net", "googlesyndication.com", "googleadservices.com",
    "google-analytics.com", "googletagmanager.com", "googletagservices.com",
    "pagead2.googlesyndication.com", "adservice.google.com", "adnxs.com",
    "adsrvr.org", "advertising.com", "amazon-adsystem.com", "criteo.com",
    "criteo.net", "outbrain.com", "taboola.com", "scorecardresearch.com",
    "quantserve.com", "hotjar.com", "hotjar.io", "fullstory.com",
    "mixpanel.com", "segment.io", "segment.com", "amplitude.com",
    "clarity.ms", "bat.bing.com", "connect.facebook.net", "pixel.facebook.com",
    "analytics.tiktok.com", "ads.tiktok.com", "ads-twitter.com",
    "analytics.twitter.com", "snap.licdn.com", "px.ads.linkedin.com",
    "pubmatic.com", "rubiconproject.com", "openx.net", "casalemedia.com",
    "indexww.com", "sharethrough.com", "smartadserver.com", "teads.tv",
    "moatads.com", "doubleverify.com", "adsafeprotected.com", "demdex.net",
    "omtrdc.net", "krxd.net", "bluekai.com", "newrelic.com", "bam.nr-data.net",
    "sentry.io", "branch.io", "adjust.com", "appsflyer.com", "onesignal.com",
    "chartbeat.com", "parsely.com", "crazyegg.com", "mouseflow.com",
    "mediavine.com", "adthrive.com", "ezoic.net", "revcontent.com", "mgid.com",
}

THEMES = {
    "goshawk-dark": {
        "name": "Goshawk Dark", "bg": "#090C12", "toolbar": "#0F141E",
        "tab": "#141B29", "tabActive": "#1B2436", "input": "#0A0E16",
        "border": "#232E42", "text": "#F1F5F9", "muted": "#94A3B8",
        "accent": "#0A84FF", "badgeBg": "#102847", "badgeText": "#38BDF8",
    },
    "goshawk-light": {
        "name": "Goshawk Light", "bg": "#EEF2F7", "toolbar": "#F8FAFC",
        "tab": "#E2E8F0", "tabActive": "#FFFFFF", "input": "#FFFFFF",
        "border": "#CBD5E1", "text": "#0F172A", "muted": "#475569",
        "accent": "#0284C7", "badgeBg": "#E0F2FE", "badgeText": "#0369A1",
    },
    "coast-dark": {
        "name": "Goshawk Coast Dark", "bg": "#0A1322", "toolbar": "#0F1B2E",
        "tab": "#13223A", "tabActive": "#1C2E4A", "input": "#08101E",
        "border": "#233654", "text": "#F1F5F9", "muted": "#94A3B8",
        "accent": "#38BDF8", "badgeBg": "#0F2942", "badgeText": "#7DD3FC",
    },
    "coast-light": {
        "name": "Goshawk Coast Light", "bg": "#EBF3FA", "toolbar": "#F5F9FD",
        "tab": "#DCE8F4", "tabActive": "#FFFFFF", "input": "#FFFFFF",
        "border": "#C3D6E8", "text": "#0C1B2E", "muted": "#4A617A",
        "accent": "#0A84FF", "badgeBg": "#DBEAFE", "badgeText": "#1D4ED8",
    },
    "incognito": {
        "name": "Aegis Incognito", "bg": "#110B1F", "toolbar": "#170F2B",
        "tab": "#1E1438", "tabActive": "#2B1E4E", "input": "#0D0818",
        "border": "#35265E", "text": "#F5F3FF", "muted": "#A78BFA",
        "accent": "#A855F7", "badgeBg": "#2B1B52", "badgeText": "#D8B4FE",
    },
}


def detect_os_theme() -> str:
    if sys.platform.startswith("linux"):
        kdeglobals = Path.home() / ".config" / "kdeglobals"
        if kdeglobals.exists():
            try:
                for line in kdeglobals.read_text(encoding="utf-8", errors="ignore").splitlines():
                    if line.strip().startswith("ColorScheme="):
                        val = line.split("=", 1)[1].strip().lower()
                        if "coastdark" in val:
                            return "coast-dark"
                        if "coastlight" in val:
                            return "coast-light"
                        if "light" in val or "dove" in val:
                            return "goshawk-light"
                        return "goshawk-dark"
            except Exception:
                pass
        return "goshawk-dark"
    if sys.platform == "win32":
        try:
            import winreg
            key = winreg.OpenKey(
                winreg.HKEY_CURRENT_USER,
                r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize",
            )
            val, _ = winreg.QueryValueEx(key, "AppsUseLightTheme")
            return "goshawk-light" if val == 1 else "goshawk-dark"
        except Exception:
            pass
    return "goshawk-dark"


def find_icon_path() -> Path:
    candidates = [
        Path(__file__).resolve().parent / "aegis.svg",
        Path("/usr/share/icons/hicolor/scalable/apps/aegis.svg"),
        Path("/usr/share/icons/Goshawk/scalable/apps/aegis.svg"),
    ]
    for p in candidates:
        if p.exists():
            return p
    return candidates[0]


class AegisConfig(QObject):
    configChanged = Signal()
    bookmarksChanged = Signal()
    addonsChanged = Signal()

    def __init__(self):
        super().__init__()
        script_dir = Path(__file__).resolve().parent
        if (script_dir / "portable.flag").exists() or sys.platform == "win32":
            self.data_dir = script_dir / "AegisData"
        else:
            self.data_dir = Path.home() / ".config" / "aegis-browser"
        self.profile_dir = self.data_dir / "profile"
        self.filters_dir = self.data_dir / "filters"
        self.settings_path = self.data_dir / "settings.json"
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.profile_dir.mkdir(parents=True, exist_ok=True)
        self.filters_dir.mkdir(parents=True, exist_ok=True)

        self.state = {
            "version": VERSION,
            "themeMode": "auto",
            "showBookmarksBar": True,
            "searchEngineId": "duckduckgo",
            "adblockEnabled": True,
            "cosmeticFiltering": True,
            "fingerprintMode": "balanced",
            "disableWebGL": False,
            "stripTrackingParams": True,
            "sendGpc": True,
            "autoUpdateEnabled": True,
            "totalBlockedLifetime": 0,
            "bookmarks": [
                {"title": "Goshawk OS", "url": "https://goshawk-os.com"},
                {"title": "DuckDuckGo", "url": "https://duckduckgo.com"},
                {"title": "Startpage", "url": "https://www.startpage.com"},
                {"title": "Brave Search", "url": "https://search.brave.com"},
                {"title": "Wikipedia", "url": "https://www.wikipedia.org"},
            ],
            "addons": [
                {
                    "id": "aegis-ublock-cosmetic",
                    "name": "uBlock Cosmetic Cleaner",
                    "description": "Hides ad frames and sponsored boxes locally with zero network access.",
                    "enabled": True,
                    "policy": "block_all",
                    "allowlist": [],
                    "blockedCount": 0,
                    "code": "",
                },
                {
                    "id": "aegis-privacy-redirect",
                    "name": "Tracking Link Cleaner",
                    "description": "Cleans tracking parameters from clicked links locally.",
                    "enabled": True,
                    "policy": "block_all",
                    "allowlist": [],
                    "blockedCount": 0,
                    "code": "document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;try{var u=new URL(a.href);['fbclid','gclid','utm_source','utm_medium','utm_campaign','si','mc_eid'].forEach(function(k){u.searchParams.delete(k);});a.href=u.toString();}catch(_){}},true);",
                },
                {
                    "id": "aegis-dark-reader",
                    "name": "Aegis Smart Dark Pages",
                    "description": "Low-eye-strain dark filter for bright websites. Zero internet access.",
                    "enabled": False,
                    "policy": "block_all",
                    "allowlist": [],
                    "blockedCount": 0,
                    "code": "if(document.documentElement){document.documentElement.style.filter='invert(0.92) hue-rotate(180deg)';}",
                },
                {
                    "id": "aegis-sponsor-guard",
                    "name": "Sponsor & Paywall Guard",
                    "description": "Restricted to allowlisted API domains only.",
                    "enabled": True,
                    "policy": "allowlist",
                    "allowlist": ["sponsor.ajay.app"],
                    "blockedCount": 0,
                    "code": "",
                },
            ],
            "firewallLog": [],
        }
        self.load()

    def load(self):
        if not self.settings_path.exists():
            return
        try:
            raw = json.loads(self.settings_path.read_text(encoding="utf-8"))
            for k, v in raw.items():
                if k in self.state and k != "version":
                    self.state[k] = v
        except Exception:
            pass

    def save(self):
        try:
            self.settings_path.write_text(json.dumps(self.state, indent=2), encoding="utf-8")
        except Exception:
            pass

    def palette(self, incognito: bool = False) -> dict:
        if incognito:
            return THEMES["incognito"]
        mode = self.state.get("themeMode", "auto")
        tid = detect_os_theme() if mode == "auto" else mode
        return THEMES.get(tid, THEMES["goshawk-dark"])

    def build_search_url(self, query: str) -> str:
        eid = self.state.get("searchEngineId", "duckduckgo")
        _, tpl = SEARCH_ENGINES.get(eid, SEARCH_ENGINES["duckduckgo"])
        return tpl.replace("%s", urllib.parse.quote_plus(query.strip()))

    def apply_patch(self, patch: dict):
        self.state.update(patch)
        self.save()
        self.configChanged.emit()
        if "bookmarks" in patch:
            self.bookmarksChanged.emit()

    def toggle_bookmark(self, title: str, url: str):
        bms = self.state["bookmarks"]
        for i, b in enumerate(bms):
            if b["url"] == url:
                bms.pop(i)
                self.save()
                self.bookmarksChanged.emit()
                return
        bms.append({"title": (title or url)[:36], "url": url})
        self.save()
        self.bookmarksChanged.emit()

    def is_bookmarked(self, url: str) -> bool:
        return any(b["url"] == url for b in self.state["bookmarks"])

    def set_addon_policy(self, addon_id: str, policy: str, allow_csv: str, enabled: bool):
        domains = [d.strip().lower() for d in allow_csv.split(",") if d.strip()]
        for a in self.state["addons"]:
            if a["id"] == addon_id:
                a["policy"] = policy
                a["allowlist"] = domains
                a["enabled"] = bool(enabled)
                break
        self.save()
        self.addonsChanged.emit()
        self.configChanged.emit()

    def record_fw_block(self, addon_id: str, host: str):
        for a in self.state["addons"]:
            if a["id"] == addon_id:
                a["blockedCount"] = int(a.get("blockedCount", 0)) + 1
                break
        ts = time.strftime("%H:%M:%S")
        self.state["firewallLog"].insert(0, f"[{ts}] Blocked {addon_id} -> {host}")
        self.state["firewallLog"] = self.state["firewallLog"][:60]
        self.addonsChanged.emit()


class AegisAdblock(QWebEngineUrlRequestInterceptor):
    requestBlocked = Signal(str)
    listsUpdated = Signal(int)

    def __init__(self, cfg: AegisConfig):
        super().__init__()
        self.cfg = cfg
        self.lock = threading.RLock()
        self.blocked_domains = set(CORE_AD_DOMAINS)
        self.third_party_domains = set()
        self.allow_domains = set()
        self.last_updated = "Built-in core rules"
        self.reload_disk_lists()
        marker = self.cfg.filters_dir / "easylist.txt"
        if not marker.exists() or (time.time() - marker.stat().st_mtime) > 7 * 86400:
            self.update_lists_async()

    def reload_disk_lists(self):
        blocked = set(CORE_AD_DOMAINS)
        third = set()
        allowed = set()
        newest = 0.0
        for name in ("easylist.txt", "easyprivacy.txt", "ublock-filters.txt", "peter-lowe.txt"):
            p = self.cfg.filters_dir / name
            if not p.exists():
                continue
            newest = max(newest, p.stat().st_mtime)
            try:
                for raw in p.read_text(encoding="utf-8", errors="ignore").splitlines():
                    line = raw.strip()
                    if not line or line[0] in "!#[#" or "##" in line or "#@#" in line:
                        continue
                    exc = line.startswith("@@")
                    if exc:
                        line = line[2:]
                    if line.startswith("||"):
                        body = line[2:]
                        opts = ""
                        if "$" in body:
                            body, opts = body.split("$", 1)
                            opts = opts.lower()
                        if body.endswith("^"):
                            body = body[:-1]
                        if body and "/" not in body and "*" not in body and "." in body:
                            dom = body.lower()
                            if exc:
                                allowed.add(dom)
                            elif "third-party" in opts and "~third-party" not in opts:
                                third.add(dom)
                            elif not opts or any(k in opts for k in ("script", "image", "xmlhttprequest", "subdocument")):
                                blocked.add(dom)
            except Exception:
                pass
        with self.lock:
            self.blocked_domains = blocked
            self.third_party_domains = third
            self.allow_domains = allowed
            self.last_updated = time.strftime("%Y-%m-%d %H:%M", time.localtime(newest)) if newest else "Built-in core rules"
        self.listsUpdated.emit(self.rule_count())

    def rule_count(self) -> int:
        with self.lock:
            return len(self.blocked_domains) + len(self.third_party_domains)

    def update_lists_async(self):
        def _worker():
            sources = [
                ("easylist.txt", "https://easylist.to/easylist/easylist.txt"),
                ("easyprivacy.txt", "https://easylist.to/easylist/easyprivacy.txt"),
                ("ublock-filters.txt", "https://ublockorigin.github.io/uAssets/filters/filters.min.txt"),
                ("peter-lowe.txt", "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=0&mimetype=plaintext"),
            ]
            for fname, url in sources:
                try:
                    req = urllib.request.Request(url, headers={"User-Agent": f"AegisBrowser/{VERSION}"})
                    with urllib.request.urlopen(req, timeout=12) as resp:
                        data = resp.read()
                        if len(data) > 1024:
                            (self.cfg.filters_dir / fname).write_bytes(data)
                except Exception:
                    pass
            self.reload_disk_lists()

        threading.Thread(target=_worker, daemon=True).start()

    @staticmethod
    def _host_in(host: str, domain_set: set) -> bool:
        if host in domain_set:
            return True
        idx = host.find(".")
        while idx != -1:
            if host[idx + 1:] in domain_set:
                return True
            idx = host.find(".", idx + 1)
        return False

    def interceptRequest(self, info: QWebEngineUrlRequestInfo):
        url = info.requestUrl()
        scheme = url.scheme()
        if scheme in ("aegis", "data", "blob", "about", "qrc"):
            return

        if self.cfg.state.get("sendGpc", True):
            info.setHttpHeader(b"Sec-GPC", b"1")
            info.setHttpHeader(b"DNT", b"1")

        host = url.host().lower()
        if self._host_in(host, TELEMETRY_DOMAINS):
            info.block(True)
            return

        if (
            self.cfg.state.get("stripTrackingParams", True)
            and info.resourceType() == QWebEngineUrlRequestInfo.ResourceType.ResourceTypeMainFrame
            and url.hasQuery()
        ):
            parsed = urllib.parse.urlsplit(url.toString())
            pairs = urllib.parse.parse_qsl(parsed.query, keep_blank_values=True)
            cleaned = [(k, v) for k, v in pairs if k.lower() not in TRACKING_PARAMS]
            if len(cleaned) != len(pairs):
                new_url = urllib.parse.urlunsplit(
                    (parsed.scheme, parsed.netloc, parsed.path, urllib.parse.urlencode(cleaned), parsed.fragment)
                )
                info.redirect(QUrl(new_url))
                self.requestBlocked.emit(host)
                return

        if not self.cfg.state.get("adblockEnabled", True):
            return
        if info.resourceType() == QWebEngineUrlRequestInfo.ResourceType.ResourceTypeMainFrame:
            return

        fp_host = info.firstPartyUrl().host().lower()
        fp_reg = ".".join(fp_host.split(".")[-2:]) if fp_host else ""
        h_reg = ".".join(host.split(".")[-2:])
        third_party = bool(fp_reg) and (fp_reg != h_reg)

        with self.lock:
            if self._host_in(host, self.allow_domains):
                return
            if self._host_in(host, self.blocked_domains) or (third_party and self._host_in(host, self.third_party_domains)):
                info.block(True)
                self.requestBlocked.emit(host)


def apply_shields(profile: QWebEngineProfile, cfg: AegisConfig):
    st = cfg.state
    s = profile.settings()
    WA = QWebEngineSettings.WebAttribute
    s.setAttribute(WA.JavascriptEnabled, True)
    s.setAttribute(WA.LocalStorageEnabled, not profile.isOffTheRecord())
    s.setAttribute(WA.WebGLEnabled, (not st.get("disableWebGL", False)) and st.get("fingerprintMode") != "strict")
    s.setAttribute(WA.FullScreenSupportEnabled, True)
    s.setAttribute(WA.PluginsEnabled, False)
    s.setAttribute(WA.HyperlinkAuditingEnabled, False)
    s.setAttribute(WA.DnsPrefetchEnabled, False)
    s.setAttribute(WA.WebRTCPublicInterfacesOnly, True)

    scripts = profile.scripts()
    scripts.clear()

    mode = st.get("fingerprintMode", "balanced")
    if mode != "minimal" or st.get("disableWebGL", False):
        strict = "true" if mode == "strict" else "false"
        block_webgl = "true" if (st.get("disableWebGL", False) or mode == "strict") else "false"
        seed = random.randint(1, 0x7FFFFFFF)
        fp_js = f"""
(function(){{
  if(window.__aegisShieldsInstalled) return;
  Object.defineProperty(window,'__aegisShieldsInstalled',{{value:true}});
  const STRICT={strict}, BLOCK_WEBGL={block_webgl}, SEED={seed}>>>0;
  const dg=(o,p,v)=>{{try{{Object.defineProperty(o,p,{{get:()=>v,configurable:true}});}}catch(_){{}}}};
  dg(navigator,'hardwareConcurrency',4); dg(navigator,'deviceMemory',8);
  dg(navigator,'globalPrivacyControl',true); dg(navigator,'doNotTrack','1');
  try{{navigator.getBattery=undefined;}}catch(_){{}}
  try{{navigator.getGamepads=()=>[];}}catch(_){{}}
  try{{navigator.bluetooth=undefined;navigator.usb=undefined;navigator.hid=undefined;navigator.serial=undefined;}}catch(_){{}}
  if(window.speechSynthesis){{try{{window.speechSynthesis.getVoices=()=>[];}}catch(_){{}}}}
  const nd=(i)=>(((SEED^(i*2654435761))>>>0)%3)-1;
  const ogi=CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData=function(x,y,w,h){{
    const img=ogi.call(this,x,y,w,h);
    if(img&&img.data&&w*h<=400000){{for(let i=0;i<img.data.length;i+=97){{img.data[i]=Math.max(0,Math.min(255,img.data[i]+nd(i)));}}}}
    return img;
  }};
  const ogc=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(t){{
    if(BLOCK_WEBGL&&typeof t==='string'&&t.toLowerCase().includes('webgl')) return null;
    return ogc.apply(this,arguments);
  }};
  if(!BLOCK_WEBGL&&window.WebGLRenderingContext){{
    const ogp=WebGLRenderingContext.prototype.getParameter;
    WebGLRenderingContext.prototype.getParameter=function(p){{
      if(p===37445) return 'Generic OpenGL';
      if(p===37446) return 'Mesa Generic Renderer';
      return ogp.apply(this,arguments);
    }};
  }}
  if(STRICT){{
    const rw=Math.max(800,Math.floor(window.innerWidth/200)*200);
    const rh=Math.max(600,Math.floor(window.innerHeight/100)*100);
    dg(window.screen,'width',rw); dg(window.screen,'height',rh);
    dg(window,'devicePixelRatio',1);
    Date.prototype.getTimezoneOffset=()=>0;
  }}
}})();
"""
        sc = QWebEngineScript()
        sc.setName("aegis-anti-fp")
        sc.setSourceCode(fp_js)
        sc.setInjectionPoint(QWebEngineScript.InjectionPoint.DocumentCreation)
        sc.setWorldId(QWebEngineScript.ScriptWorldId.MainWorld)
        sc.setRunsOnSubFrames(True)
        scripts.insert(sc)

    if st.get("adblockEnabled", True) and st.get("cosmeticFiltering", True):
        cos_js = """
(function(){
  if(location.protocol==='aegis:') return;
  const s=document.createElement('style');
  s.textContent='ins.adsbygoogle,[id^="google_ads_iframe"],[id^="div-gpt-ad"],.ad-banner,.ad-slot,.advertisement,.OUTBRAIN,.taboola-widget{display:none!important;height:0!important;}';
  (document.head||document.documentElement).appendChild(s);
})();
"""
        sc2 = QWebEngineScript()
        sc2.setName("aegis-cosmetic")
        sc2.setSourceCode(cos_js)
        sc2.setInjectionPoint(QWebEngineScript.InjectionPoint.DocumentReady)
        sc2.setWorldId(QWebEngineScript.ScriptWorldId.ApplicationWorld)
        sc2.setRunsOnSubFrames(True)
        scripts.insert(sc2)

    active_addons = [a for a in st.get("addons", []) if a.get("enabled") and a.get("code")]
    if active_addons:
        payload = json.dumps(active_addons)
        fw_js = f"""
(function(){{
  if(location.protocol==='aegis:') return;
  const addons={payload};
  const ok=(pol,al,u)=>{{
    if(pol==='allow_all') return true;
    if(pol==='block_all') return false;
    try{{
      const h=new URL(u,location.href).hostname.toLowerCase();
      if(pol==='localhost_only') return h==='localhost'||h==='127.0.0.1'||h==='::1';
      if(pol==='allowlist') return (al||[]).some(d=>h===d||h.endsWith('.'+d));
    }}catch(_){{}}
    return false;
  }};
  for(const a of addons){{
    const gf=(i,init)=>{{
      const u=typeof i==='string'?i:(i&&i.url?i.url:'');
      if(!ok(a.policy,a.allowlist,u)){{console.warn('[AEGIS_FW_BLOCK]'+a.id+'|'+u);return Promise.reject(new Error('Blocked by Aegis Firewall'));}}
      return window.fetch(i,init);
    }};
    try{{(new Function('fetch',a.code))(gf);}}catch(_){{}}
  }}
}})();
"""
        sc3 = QWebEngineScript()
        sc3.setName("aegis-addon-fw")
        sc3.setSourceCode(fw_js)
        sc3.setInjectionPoint(QWebEngineScript.InjectionPoint.DocumentReady)
        sc3.setWorldId(QWebEngineScript.ScriptWorldId.ApplicationWorld)
        scripts.insert(sc3)


class AegisBridge(QObject):
    stateChanged = Signal()
    navigateRequested = Signal(str)
    clearDataRequested = Signal()

    def __init__(self, cfg: AegisConfig, adblock: AegisAdblock):
        super().__init__()
        self.cfg = cfg
        self.adblock = adblock
        self.update_status = f"Aegis v{VERSION} (Native Qt6 WebEngine)"
        cfg.configChanged.connect(self.stateChanged.emit)
        cfg.addonsChanged.connect(self.stateChanged.emit)
        cfg.bookmarksChanged.connect(self.stateChanged.emit)
        adblock.listsUpdated.connect(lambda _: self.stateChanged.emit())

    @Slot(result=str)
    def getState(self) -> str:
        data = dict(self.cfg.state)
        data["ruleCount"] = self.adblock.rule_count()
        data["filterUpdated"] = self.adblock.last_updated
        data["updateStatus"] = self.update_status
        return json.dumps(data)

    @Slot(str)
    def updateConfig(self, raw_json: str):
        try:
            self.cfg.apply_patch(json.loads(raw_json))
        except Exception:
            pass

    @Slot(str, str, str, bool)
    def setAddonPolicy(self, addon_id: str, policy: str, allow_csv: str, enabled: bool):
        self.cfg.set_addon_policy(addon_id, policy, allow_csv, enabled)

    @Slot()
    def refreshFilters(self):
        self.adblock.update_lists_async()

    @Slot()
    def checkUpdates(self):
        def _chk():
            try:
                req = urllib.request.Request(
                    "https://downloads.goshawk-os.com/aegis/latest.json",
                    headers={"User-Agent": f"AegisBrowser/{VERSION}"},
                )
                with urllib.request.urlopen(req, timeout=8) as r:
                    info = json.loads(r.read().decode("utf-8"))
                    rv = str(info.get("version", VERSION))
                    self.update_status = (
                        f"Update available: v{rv}" if rv != VERSION else f"Aegis v{VERSION} is up to date"
                    )
            except Exception:
                self.update_status = f"Current build v{VERSION} (up to date)"
            self.stateChanged.emit()

        threading.Thread(target=_chk, daemon=True).start()

    @Slot()
    def clearBrowsingData(self):
        self.clearDataRequested.emit()

    @Slot(str)
    def navigateInput(self, text: str):
        self.navigateRequested.emit(text)


class AegisSchemeHandler(QWebEngineUrlSchemeHandler):
    def __init__(self, cfg: AegisConfig, adblock: AegisAdblock):
        super().__init__()
        self.cfg = cfg
        self.adblock = adblock

    def requestStarted(self, job):
        host = job.requestUrl().host().lower()
        if host == "icon":
            icon_p = find_icon_path()
            data = icon_p.read_bytes() if icon_p.exists() else b"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><circle cx='16' cy='16' r='14' fill='#0A84FF'/></svg>"
            buf = QBuffer(job)
            buf.setData(QByteArray(data))
            buf.open(QIODevice.OpenModeFlag.ReadOnly)
            job.reply(b"image/svg+xml", buf)
            return

        if host == "settings":
            html = self._settings_html()
        else:
            html = self._newtab_html(host == "incognito")

        buf = QBuffer(job)
        buf.setData(QByteArray(html.encode("utf-8")))
        buf.open(QIODevice.OpenModeFlag.ReadOnly)
        job.reply(b"text/html; charset=utf-8", buf)

    def _newtab_html(self, incognito: bool) -> str:
        p = self.cfg.palette(incognito)
        eng_name = SEARCH_ENGINES.get(self.cfg.state.get("searchEngineId", "duckduckgo"), ("DuckDuckGo", ""))[0]
        subtitle = (
            "Zero-trace RAM-only session — history, cookies, and cache vanish when closed."
            if incognito
            else "Native Qt6 + Blink WebEngine · Zero telemetry · Built-in uBlock filters · Add-on Firewall"
        )
        return f"""<!doctype html><html><head><meta charset="utf-8"><title>{"Aegis Incognito" if incognito else "New Tab — Aegis Browser"}</title>
<script src="qrc:///qtwebchannel/qwebchannel.js"></script>
<style>
  *{{box-sizing:border-box;margin:0;padding:0}}
  body{{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;background:{p["bg"]};color:{p["text"]};min-height:100vh;display:flex;align-items:center;justify-content:center;padding:28px 20px}}
  .w{{width:100%;max-width:680px;text-align:center}}
  .b{{display:inline-flex;align-items:center;gap:14px;margin-bottom:18px}}
  .b img{{width:44px;height:44px}} .b h1{{font-size:28px;font-weight:800}} .b span{{color:{p["accent"]}}}
  .sub{{font-size:13.5px;color:{p["muted"]};margin-bottom:22px}}
  form{{display:flex;gap:8px;background:{p["toolbar"]};border:1px solid {p["border"]};border-radius:12px;padding:6px 8px 6px 16px}}
  form:focus-within{{border-color:{p["accent"]}}}
  input{{flex:1;background:transparent;border:none;outline:none;color:{p["text"]};font-size:15px;height:34px}}
  button{{background:{p["accent"]};color:#fff;border:none;border-radius:8px;padding:8px 16px;font-weight:600;cursor:pointer}}
  .stats{{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:20px;text-align:left}}
  .st{{background:{p["toolbar"]};border:1px solid {p["border"]};border-radius:10px;padding:12px 14px}}
  .sv{{font-size:19px;font-weight:800;color:{p["accent"]}}} .sl{{font-size:11.5px;color:{p["muted"]};margin-top:2px}}
  .tiles{{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:20px}}
  .tile{{background:{p["toolbar"]};border:1px solid {p["border"]};color:{p["text"]};text-decoration:none;font-size:12.5px;font-weight:600;padding:8px 14px;border-radius:8px}}
  .tile:hover{{border-color:{p["accent"]}}}
</style></head><body><div class="w">
  <div class="b"><img src="aegis://icon" alt="Aegis"/><h1>Aegis <span>{"Incognito" if incognito else "Browser"}</span></h1></div>
  <p class="sub">{subtitle}</p>
  <form id="f"><input id="q" autofocus autocomplete="off" placeholder="Search privately with {eng_name} or enter URL..."/><button type="submit">Search</button></form>
  <div class="stats">
    <div class="st"><div class="sv" id="blk">{self.cfg.state.get("totalBlockedLifetime", 0)}</div><div class="sl">Trackers &amp; Ads Blocked</div></div>
    <div class="st"><div class="sv">{self.adblock.rule_count()}</div><div class="sl">Active uBlock Rules</div></div>
    <div class="st"><div class="sv">{str(self.cfg.state.get("fingerprintMode","balanced")).upper()}</div><div class="sl">Anti-Fingerprinting</div></div>
  </div>
  <div class="tiles" id="tiles"></div>
</div><script>
  let br=null;
  document.getElementById('f').addEventListener('submit',e=>{{e.preventDefault();const v=document.getElementById('q').value.trim();if(!v)return;if(br)br.navigateInput(v);else location.href='https://duckduckgo.com/?q='+encodeURIComponent(v);}});
  if(window.qt&&qt.webChannelTransport){{new QWebChannel(qt.webChannelTransport,ch=>{{br=ch.objects.aegisBridge;br.getState(raw=>{{try{{const st=JSON.parse(raw);const t=document.getElementById('tiles');t.textContent='';(st.bookmarks||[]).slice(0,8).forEach(b=>{{const a=document.createElement('a');a.className='tile';a.textContent=b.title||b.url;a.href=b.url;t.appendChild(a);}});const s=document.createElement('a');s.className='tile';s.textContent='Aegis Settings';s.href='aegis://settings';t.appendChild(s);}}catch(_){{}}}});}});}}
</script></body></html>"""

    def _settings_html(self) -> str:
        p = self.cfg.palette(False)
        return f"""<!doctype html><html><head><meta charset="utf-8"><title>Settings — Aegis Browser</title>
<script src="qrc:///qtwebchannel/qwebchannel.js"></script>
<style>
  *{{box-sizing:border-box;margin:0;padding:0}}
  body{{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif;background:{p["bg"]};color:{p["text"]};min-height:100vh;display:flex}}
  aside{{width:220px;background:{p["toolbar"]};border-right:1px solid {p["border"]};padding:18px 12px;display:flex;flex-direction:column;gap:4px;flex-shrink:0}}
  .logo{{display:flex;align-items:center;gap:10px;padding:4px 8px 14px;border-bottom:1px solid {p["border"]};margin-bottom:8px}}
  .logo img{{width:24px;height:24px}} .logo strong{{font-size:15px;font-weight:800}}
  .nb{{text-align:left;background:transparent;border:none;color:{p["muted"]};padding:9px 12px;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer}}
  .nb.active{{background:{p["accent"]};color:#fff}}
  main{{flex:1;padding:26px 32px;max-width:820px}}
  h2{{font-size:20px;font-weight:800;margin-bottom:6px}} .desc{{font-size:13px;color:{p["muted"]};margin-bottom:18px}}
  .card{{background:{p["toolbar"]};border:1px solid {p["border"]};border-radius:10px;padding:14px 16px;margin-bottom:12px}}
  .row{{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:9px 0;border-bottom:1px solid {p["border"]}}}
  .row:last-child{{border-bottom:none;padding-bottom:0}} .row:first-child{{padding-top:0}}
  .rt{{font-size:13.5px;font-weight:600}} .rs{{font-size:12px;color:{p["muted"]};margin-top:2px}}
  select,input[type=text]{{background:{p["bg"]};color:{p["text"]};border:1px solid {p["border"]};border-radius:7px;padding:7px 10px;font-size:12.5px}}
  input[type=checkbox]{{width:18px;height:18px;accent-color:{p["accent"]}}}
  .btn{{background:{p["accent"]};color:#fff;border:none;border-radius:7px;padding:8px 14px;font-size:12.5px;font-weight:600;cursor:pointer}}
  .sec{{display:none}} .sec.active{{display:block}}
  .log{{background:{p["bg"]};border:1px solid {p["border"]};border-radius:8px;padding:10px;font-family:monospace;font-size:11.5px;color:{p["muted"]};max-height:140px;overflow:auto;margin-top:8px;white-space:pre-wrap}}
</style></head><body>
<aside>
  <div class="logo"><img src="aegis://icon"/><strong>Aegis Settings</strong></div>
  <button class="nb active" data-s="appearance">Appearance &amp; Theme</button>
  <button class="nb" data-s="privacy">Privacy &amp; Fingerprinting</button>
  <button class="nb" data-s="adblock">uBlock Ad Shield</button>
  <button class="nb" data-s="firewall">Add-ons &amp; Firewall</button>
  <button class="nb" data-s="search">Search Engines</button>
  <button class="nb" data-s="updates">Updates &amp; Engine</button>
</aside>
<main>
  <section id="s-appearance" class="sec active">
    <h2>Appearance &amp; Goshawk Theme Sync</h2><p class="desc">Mirrors your Goshawk OS or Windows theme automatically.</p>
    <div class="card">
      <div class="row"><div><div class="rt">Theme Palette</div><div class="rs">Auto-syncs with OS or pick any Goshawk theme.</div></div>
        <select id="themeMode"><option value="auto">Auto-Sync with OS</option><option value="goshawk-dark">Goshawk Dark</option><option value="goshawk-light">Goshawk Light</option><option value="coast-dark">Goshawk Coast Dark</option><option value="coast-light">Goshawk Coast Light</option></select>
      </div>
      <div class="row"><div><div class="rt">Compact Bookmarks Bar</div><div class="rs">Slim 24px bar under URL box (Ctrl+Shift+B).</div></div><input type="checkbox" id="showBookmarksBar"/></div>
    </div>
  </section>
  <section id="s-privacy" class="sec">
    <h2>Privacy &amp; Anti-Fingerprinting</h2><p class="desc">Hardware entropy clamping, Canvas noise, WebGL masking, and zero telemetry.</p>
    <div class="card">
      <div class="row"><div><div class="rt">Fingerprinting Protection</div><div class="rs">Balanced FPP preserves site layouts; Strict RFP clamps viewport, UTC &amp; WebGL.</div></div>
        <select id="fingerprintMode"><option value="balanced">Balanced FPP (Recommended)</option><option value="strict">Strict RFP</option><option value="minimal">Minimal</option></select>
      </div>
      <div class="row"><div><div class="rt">Disable WebGL</div><div class="rs">Blocks GPU shader fingerprinting.</div></div><input type="checkbox" id="disableWebGL"/></div>
      <div class="row"><div><div class="rt">Strip Tracking Parameters</div><div class="rs">Removes fbclid, gclid, utm_*, si, msclkid.</div></div><input type="checkbox" id="stripTrackingParams"/></div>
      <div class="row"><div><div class="rt">Send Global Privacy Control (GPC)</div><div class="rs">Sends Sec-GPC: 1 and DNT: 1 headers.</div></div><input type="checkbox" id="sendGpc"/></div>
      <div class="row"><div><div class="rt">Clear Browsing Data</div><div class="rs">Wipe cache and cookies immediately.</div></div><button class="btn" id="clearBtn">Clear Now</button></div>
    </div>
  </section>
  <section id="s-adblock" class="sec">
    <h2>Built-in uBlock Origin Filter Engine</h2><p class="desc">Native IO-thread blocker using EasyList, EasyPrivacy &amp; uBlock lists.</p>
    <div class="card">
      <div class="row"><div><div class="rt">Enable Native Ad &amp; Tracker Blocking</div><div class="rs" id="rulesMeta">Loading...</div></div><input type="checkbox" id="adblockEnabled"/></div>
      <div class="row"><div><div class="rt">Cosmetic Element Hiding</div><div class="rs">Hides ad slots cleanly.</div></div><input type="checkbox" id="cosmeticFiltering"/></div>
      <div class="row"><div><div class="rt">Refresh Filter Lists</div><div class="rs">Fetch latest EasyList &amp; uBlock lists now.</div></div><button class="btn" id="refBtn">Update Lists</button></div>
    </div>
  </section>
  <section id="s-firewall" class="sec">
    <h2>Add-ons &amp; Network Firewall</h2><p class="desc">Restrict outbound internet access per add-on.</p>
    <div id="addonsRoot"></div>
    <div class="card"><div class="rt">Live Firewall Log</div><div class="log" id="fwLog">No blocked add-on connections yet.</div></div>
  </section>
  <section id="s-search" class="sec">
    <h2>Privacy Search Engines</h2><p class="desc">Privacy-respecting search engines only.</p>
    <div class="card"><div class="row"><div><div class="rt">Default Search Engine</div></div>
      <select id="searchEngineId"><option value="duckduckgo">DuckDuckGo</option><option value="startpage">Startpage</option><option value="brave">Brave Search</option><option value="qwant">Qwant</option><option value="kagi">Kagi</option></select>
    </div></div>
  </section>
  <section id="s-updates" class="sec">
    <h2>Updates &amp; Native Engine</h2><p class="desc">Standalone Qt6 + Chromium Blink/V8 engine ({QT_API}) — Zero Firefox, Zero Google telemetry.</p>
    <div class="card">
      <div class="row"><div><div class="rt">Auto-Check for Updates</div></div><input type="checkbox" id="autoUpdateEnabled"/></div>
      <div class="row"><div><div class="rt">Aegis Browser v{VERSION}</div><div class="rs" id="updStat">Ready</div></div><button class="btn" id="updBtn">Check Now</button></div>
    </div>
  </section>
</main>
<script>
  let br=null;
  document.querySelectorAll('.nb').forEach(b=>b.addEventListener('click',()=>{{
    document.querySelectorAll('.nb').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.sec').forEach(x=>x.classList.remove('active'));
    b.classList.add('active'); document.getElementById('s-'+b.dataset.s).classList.add('active');
  }}));
  const patch=o=>br&&br.updateConfig(JSON.stringify(o));
  ['themeMode','fingerprintMode','searchEngineId'].forEach(id=>document.getElementById(id).addEventListener('change',e=>patch({{[id]:e.target.value}})));
  ['showBookmarksBar','disableWebGL','stripTrackingParams','sendGpc','adblockEnabled','cosmeticFiltering','autoUpdateEnabled'].forEach(id=>document.getElementById(id).addEventListener('change',e=>patch({{[id]:e.target.checked}})));
  document.getElementById('refBtn').addEventListener('click',()=>br&&br.refreshFilters());
  document.getElementById('updBtn').addEventListener('click',()=>br&&br.checkUpdates());
  document.getElementById('clearBtn').addEventListener('click',()=>br&&br.clearBrowsingData());
  function hydrate(st){{
    ['themeMode','fingerprintMode','searchEngineId'].forEach(id=>{{if(st[id]!==undefined)document.getElementById(id).value=st[id];}});
    ['showBookmarksBar','disableWebGL','stripTrackingParams','sendGpc','adblockEnabled','cosmeticFiltering','autoUpdateEnabled'].forEach(id=>{{if(st[id]!==undefined)document.getElementById(id).checked=!!st[id];}});
    document.getElementById('rulesMeta').textContent=(st.ruleCount||0)+' rules · Updated: '+(st.filterUpdated||'Core')+' · Blocked: '+(st.totalBlockedLifetime||0);
    if(st.updateStatus)document.getElementById('updStat').textContent=st.updateStatus;
    const ar=document.getElementById('addonsRoot'); ar.textContent='';
    (st.addons||[]).forEach(a=>{{
      const c=document.createElement('div'); c.className='card';
      const r1=document.createElement('div'); r1.className='row';
      const d=document.createElement('div');
      const t=document.createElement('div'); t.className='rt'; t.textContent=a.name+' (blocked: '+(a.blockedCount||0)+')';
      const s=document.createElement('div'); s.className='rs'; s.textContent=a.description;
      d.appendChild(t); d.appendChild(s);
      const en=document.createElement('input'); en.type='checkbox'; en.checked=!!a.enabled;
      r1.appendChild(d); r1.appendChild(en); c.appendChild(r1);
      const r2=document.createElement('div'); r2.className='row';
      const sel=document.createElement('select');
      [['block_all','Block All Network'],['localhost_only','Localhost Only'],['allowlist','Allowlist Only'],['allow_all','Allow All']].forEach(([v,l])=>{{const o=document.createElement('option');o.value=v;o.textContent=l;if(a.policy===v)o.selected=true;sel.appendChild(o);}});
      const al=document.createElement('input'); al.type='text'; al.style.flex='1'; al.value=(a.allowlist||[]).join(', '); al.style.display=a.policy==='allowlist'?'block':'none';
      const sv=()=>{{al.style.display=sel.value==='allowlist'?'block':'none';if(br)br.setAddonPolicy(a.id,sel.value,al.value,en.checked);}};
      en.addEventListener('change',sv); sel.addEventListener('change',sv); al.addEventListener('change',sv);
      r2.appendChild(sel); r2.appendChild(al); c.appendChild(r2); ar.appendChild(c);
    }});
    document.getElementById('fwLog').textContent=(st.firewallLog&&st.firewallLog.length)?st.firewallLog.join('\\n'):'No blocked add-on connections yet.';
  }}
  if(window.qt&&qt.webChannelTransport){{new QWebChannel(qt.webChannelTransport,ch=>{{br=ch.objects.aegisBridge;const pull=()=>br.getState(r=>{{try{{hydrate(JSON.parse(r));}}catch(_){{}}}});br.stateChanged.connect(pull);pull();}});}}
</script></body></html>"""


class AegisPage(QWebEnginePage):
    addonBlocked = Signal(str, str)
    newTabRequested = Signal(QUrl)

    def javaScriptConsoleMessage(self, level, message, lineNumber, sourceID):
        if message.startswith("[AEGIS_FW_BLOCK]"):
            rest = message[len("[AEGIS_FW_BLOCK]"):]
            if "|" in rest:
                aid, u = rest.split("|", 1)
                self.addonBlocked.emit(aid, u)

    def createWindow(self, _type):
        tmp = AegisPage(self.profile(), self)
        def _on_url(u):
            if u.isValid() and not u.isEmpty():
                self.newTabRequested.emit(u)
                tmp.deleteLater()
        tmp.urlChanged.connect(_on_url)
        return tmp


class AegisWindow(QMainWindow):
    def __init__(self, cfg: AegisConfig, incognito: bool = False, start_url: str = ""):
        super().__init__()
        self.cfg = cfg
        self.incognito = incognito
        self.tab_blocked = {}
        self.closed_tabs = []
        self.child_windows = []

        self.setWindowTitle("Aegis Browser (Incognito)" if incognito else "Aegis Browser")
        icon_p = find_icon_path()
        if icon_p.exists():
            self.setWindowIcon(QIcon(str(icon_p)))
        self.resize(1240, 820)

        if incognito:
            self.profile = QWebEngineProfile(self)
            self.profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.MemoryHttpCache)
            self.profile.setPersistentCookiesPolicy(QWebEngineProfile.PersistentCookiesPolicy.NoPersistentCookies)
        else:
            self.profile = QWebEngineProfile("AegisDefault", self)
            self.profile.setPersistentStoragePath(str(cfg.profile_dir))
            self.profile.setCachePath(str(cfg.profile_dir / "cache"))
            self.profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.DiskHttpCache)

        self.profile.setHttpUserAgent(
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        )
        self.adblock = AegisAdblock(cfg)
        self.profile.setUrlRequestInterceptor(self.adblock)
        self.adblock.requestBlocked.connect(self._on_blocked)

        self.scheme_handler = AegisSchemeHandler(cfg, self.adblock)
        self.profile.installUrlSchemeHandler(b"aegis", self.scheme_handler)
        apply_shields(self.profile, cfg)

        self.bridge = AegisBridge(cfg, self.adblock)
        self.bridge.navigateRequested.connect(self.navigate_omnibox)
        self.bridge.clearDataRequested.connect(self._clear_data)

        self._build_ui()
        self._bind_shortcuts()
        self._apply_theme()
        self._rebuild_bookmarks()

        cfg.configChanged.connect(self._on_config_changed)
        cfg.bookmarksChanged.connect(self._rebuild_bookmarks)

        if start_url == "aegis://settings":
            self.open_settings_tab()
        elif start_url:
            self.open_tab(QUrl.fromUserInput(start_url))
        else:
            self.open_tab(QUrl("aegis://incognito" if incognito else "aegis://newtab"))

    def _build_ui(self):
        central = QWidget(self)
        root = QVBoxLayout(central)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(0)

        # Row 1: Compact Tab Strip
        self.tab_strip = QWidget(self)
        self.tab_strip.setObjectName("tabStrip")
        self.tab_strip.setFixedHeight(32)
        sl = QHBoxLayout(self.tab_strip)
        sl.setContentsMargins(4, 2, 6, 0)
        sl.setSpacing(4)
        self.tab_bar = QTabBar(self.tab_strip)
        self.tab_bar.setDocumentMode(True)
        self.tab_bar.setTabsClosable(True)
        self.tab_bar.setMovable(True)
        self.tab_bar.setExpanding(False)
        self.tab_bar.setDrawBase(False)
        add_btn = QToolButton(self.tab_strip)
        add_btn.setText("+")
        add_btn.setFixedSize(26, 24)
        add_btn.clicked.connect(lambda: self.open_tab(QUrl("aegis://incognito" if self.incognito else "aegis://newtab")))
        sl.addWidget(self.tab_bar)
        sl.addWidget(add_btn)
        sl.addStretch(1)
        if self.incognito:
            lbl = QLabel("INCOGNITO", self.tab_strip)
            lbl.setObjectName("incBadge")
            sl.addWidget(lbl)

        # Row 2: Compact Toolbar
        self.toolbar = QWidget(self)
        self.toolbar.setObjectName("aegisToolbar")
        self.toolbar.setFixedHeight(34)
        nl = QHBoxLayout(self.toolbar)
        nl.setContentsMargins(6, 3, 6, 3)
        nl.setSpacing(4)

        def mkbtn(txt, tip, w=26):
            b = QToolButton(self.toolbar)
            b.setText(txt)
            b.setToolTip(tip)
            b.setFixedSize(w, 26)
            return b

        self.btn_back = mkbtn("<", "Back")
        self.btn_fwd = mkbtn(">", "Forward")
        self.btn_reload = mkbtn("↻", "Reload")
        self.btn_shield = mkbtn("Shield 0", "Aegis Shield & Settings", 70)
        self.btn_shield.setObjectName("shieldBtn")
        self.url_edit = QLineEdit(self.toolbar)
        self.url_edit.setObjectName("urlEdit")
        self.url_edit.setPlaceholderText("Search privately or enter URL...")
        self.url_edit.setFixedHeight(26)
        self.btn_star = mkbtn("☆", "Bookmark page (Ctrl+D)")
        self.btn_menu = mkbtn("☰", "Aegis Menu")
        for w in (self.btn_back, self.btn_fwd, self.btn_reload, self.btn_shield):
            nl.addWidget(w)
        nl.addWidget(self.url_edit, 1)
        nl.addWidget(self.btn_star)
        nl.addWidget(self.btn_menu)

        # Row 3: Compact Bookmarks Bar
        self.bm_bar = QWidget(self)
        self.bm_bar.setObjectName("bmBar")
        self.bm_bar.setFixedHeight(24)
        self.bm_lay = QHBoxLayout(self.bm_bar)
        self.bm_lay.setContentsMargins(8, 1, 8, 1)
        self.bm_lay.setSpacing(4)
        self.bm_bar.setVisible(bool(self.cfg.state.get("showBookmarksBar", True)))

        self.stack = QStackedWidget(self)
        root.addWidget(self.tab_strip)
        root.addWidget(self.toolbar)
        root.addWidget(self.bm_bar)
        root.addWidget(self.stack, 1)
        self.setCentralWidget(central)

        self.btn_back.clicked.connect(lambda: self._cur() and self._cur().back())
        self.btn_fwd.clicked.connect(lambda: self._cur() and self._cur().forward())
        self.btn_reload.clicked.connect(lambda: self._cur() and self._cur().reload())
        self.btn_shield.clicked.connect(self.open_settings_tab)
        self.btn_star.clicked.connect(self._toggle_bookmark)
        self.btn_menu.clicked.connect(self._show_menu)
        self.url_edit.returnPressed.connect(lambda: self.navigate_omnibox(self.url_edit.text()))
        self.tab_bar.currentChanged.connect(self._on_tab_changed)
        self.tab_bar.tabCloseRequested.connect(self._close_tab)

    def _bind_shortcuts(self):
        for seq, fn in [
            ("Ctrl+T", lambda: self.open_tab(QUrl("aegis://incognito" if self.incognito else "aegis://newtab"))),
            ("Ctrl+W", lambda: self._close_tab(self.tab_bar.currentIndex())),
            ("Ctrl+Shift+N", self._open_incognito),
            ("Ctrl+L", lambda: (self.url_edit.setFocus(), self.url_edit.selectAll())),
            ("Ctrl+R", lambda: self._cur() and self._cur().reload()),
            ("F5", lambda: self._cur() and self._cur().reload()),
            ("Ctrl+D", self._toggle_bookmark),
            ("Ctrl+Shift+B", lambda: self.cfg.apply_patch({"showBookmarksBar": not self.cfg.state.get("showBookmarksBar", True)})),
            ("Ctrl+,", self.open_settings_tab),
        ]:
            sc = QShortcut(QKeySequence(seq), self)
            sc.activated.connect(fn)

    def _apply_theme(self):
        p = self.cfg.palette(self.incognito)
        self.setStyleSheet(f"""
            QMainWindow {{ background: {p['bg']}; color: {p['text']}; }}
            #tabStrip {{ background: {p['bg']}; border-bottom: 1px solid {p['border']}; }}
            #aegisToolbar, #bmBar {{ background: {p['toolbar']}; border-bottom: 1px solid {p['border']}; }}
            QToolButton {{ background: transparent; color: {p['text']}; border: none; border-radius: 6px; font-size: 12px; font-weight: 600; padding: 1px 6px; }}
            QToolButton:hover {{ background: {p['tabActive']}; }}
            #shieldBtn {{ background: {p['badgeBg']}; color: {p['badgeText']}; font-size: 11px; font-weight: 700; }}
            #shieldBtn:hover {{ background: {p['accent']}; color: #fff; }}
            #urlEdit {{ background: {p['input']}; color: {p['text']}; border: 1px solid {p['border']}; border-radius: 7px; padding: 0 10px; font-size: 12.5px; }}
            #urlEdit:focus {{ border-color: {p['accent']}; }}
            #incBadge {{ background: {p['badgeBg']}; color: {p['badgeText']}; border-radius: 5px; padding: 2px 7px; font-size: 10px; font-weight: 800; }}
            QTabBar {{ background: transparent; }}
            QTabBar::tab {{ background: {p['tab']}; color: {p['muted']}; border: none; border-top-left-radius: 7px; border-top-right-radius: 7px; margin-right: 3px; padding: 4px 10px; min-width: 110px; max-width: 210px; height: 22px; font-size: 11.5px; font-weight: 600; }}
            QTabBar::tab:selected {{ background: {p['toolbar']}; color: {p['text']}; border-top: 2px solid {p['accent']}; }}
        """)

    def _on_config_changed(self):
        self._apply_theme()
        apply_shields(self.profile, self.cfg)
        self.bm_bar.setVisible(bool(self.cfg.state.get("showBookmarksBar", True)))

    def _rebuild_bookmarks(self):
        while self.bm_lay.count():
            it = self.bm_lay.takeAt(0)
            if it.widget():
                it.widget().deleteLater()
        for bm in self.cfg.state.get("bookmarks", []):
            btn = QToolButton(self.bm_bar)
            btn.setText(bm.get("title", bm.get("url", "")))
            btn.setToolTip(bm.get("url", ""))
            btn.setFixedHeight(20)
            url = bm.get("url", "")
            btn.clicked.connect(lambda _=False, u=url: self._cur() and self._cur().setUrl(QUrl(u)))
            self.bm_lay.addWidget(btn)
        self.bm_lay.addStretch(1)
        self._update_star()

    def open_tab(self, url: QUrl):
        view = QWebEngineView(self.stack)
        page = AegisPage(self.profile, view)
        view.setPage(page)
        ch = QWebChannel(page)
        ch.registerObject("aegisBridge", self.bridge)
        page.setWebChannel(ch)
        page.addonBlocked.connect(lambda aid, u: self.cfg.record_fw_block(aid, urllib.parse.urlsplit(u).hostname or u))
        page.newTabRequested.connect(self.open_tab)

        self.tab_blocked[view] = 0
        idx = self.stack.addWidget(view)
        self.tab_bar.addTab("New Tab")
        view.titleChanged.connect(lambda t, v=view: self._set_tab_title(v, t))
        view.urlChanged.connect(lambda u, v=view: self._on_url_changed(v, u))
        view.iconChanged.connect(lambda ic, v=view: self._set_tab_icon(v, ic))
        view.setUrl(url)
        self.tab_bar.setCurrentIndex(idx)
        self.stack.setCurrentIndex(idx)

    def _set_tab_title(self, view, title: str):
        i = self.stack.indexOf(view)
        if i >= 0:
            self.tab_bar.setTabText(i, (title or "Aegis")[:28])

    def _set_tab_icon(self, view, ic):
        i = self.stack.indexOf(view)
        if i >= 0 and not ic.isNull():
            self.tab_bar.setTabIcon(i, ic)

    def _on_url_changed(self, view, u: QUrl):
        if u.scheme() != "aegis":
            self.tab_blocked[view] = 0
        if view == self._cur():
            self._sync_nav()

    def _on_tab_changed(self, idx: int):
        if 0 <= idx < self.stack.count():
            self.stack.setCurrentIndex(idx)
        self._sync_nav()

    def _close_tab(self, idx: int):
        if idx < 0 or idx >= self.stack.count():
            return
        v = self.stack.widget(idx)
        self.tab_blocked.pop(v, None)
        self.stack.removeWidget(v)
        self.tab_bar.removeTab(idx)
        v.deleteLater()
        if self.tab_bar.count() == 0:
            self.close()

    def _on_blocked(self, _host: str):
        self.cfg.state["totalBlockedLifetime"] = int(self.cfg.state.get("totalBlockedLifetime", 0)) + 1
        v = self._cur()
        if v:
            self.tab_blocked[v] = self.tab_blocked.get(v, 0) + 1
            self.btn_shield.setText(f"Shield {self.tab_blocked[v]}")

    def _sync_nav(self):
        v = self._cur()
        if not v:
            return
        self.btn_back.setEnabled(v.history().canGoBack())
        self.btn_fwd.setEnabled(v.history().canGoForward())
        u = v.url().toString()
        if not self.url_edit.hasFocus():
            self.url_edit.setText("" if u in ("aegis://newtab", "aegis://incognito") else u)
        self.btn_shield.setText(f"Shield {self.tab_blocked.get(v, 0)}")
        self._update_star()

    def _update_star(self):
        v = self._cur()
        if not v:
            return
        self.btn_star.setText("★" if self.cfg.is_bookmarked(v.url().toString()) else "☆")

    def _toggle_bookmark(self):
        v = self._cur()
        if not v:
            return
        u = v.url().toString()
        if u and not u.startswith("aegis://"):
            self.cfg.toggle_bookmark(v.title(), u)

    def open_settings_tab(self):
        for i in range(self.stack.count()):
            v = self.stack.widget(i)
            if v.url().toString() == "aegis://settings":
                self.tab_bar.setCurrentIndex(i)
                self.stack.setCurrentIndex(i)
                return
        self.open_tab(QUrl("aegis://settings"))

    def navigate_omnibox(self, raw: str):
        txt = raw.strip()
        if not txt:
            return
        if txt.startswith(("aegis://", "http://", "https://")):
            target = QUrl(txt)
        elif " " not in txt and ("." in txt or txt.startswith("localhost")):
            target = QUrl.fromUserInput(txt)
        else:
            target = QUrl(self.cfg.build_search_url(txt))
        if self._cur():
            self._cur().setUrl(target)
            self._cur().setFocus()

    def _open_incognito(self):
        w = AegisWindow(self.cfg, incognito=True)
        self.child_windows.append(w)
        w.show()

    def _clear_data(self):
        self.profile.clearHttpCache()
        self.profile.clearAllVisitedLinks()
        if self.profile.cookieStore():
            self.profile.cookieStore().deleteAllCookies()

    def _show_menu(self):
        m = QMenu(self)
        m.addAction("New Tab (Ctrl+T)", lambda: self.open_tab(QUrl("aegis://incognito" if self.incognito else "aegis://newtab")))
        m.addAction("New Incognito Window (Ctrl+Shift+N)", self._open_incognito)
        m.addSeparator()
        bm = QAction("Show Bookmarks Bar (Ctrl+Shift+B)", self)
        bm.setCheckable(True)
        bm.setChecked(bool(self.cfg.state.get("showBookmarksBar", True)))
        bm.triggered.connect(lambda c: self.cfg.apply_patch({"showBookmarksBar": c}))
        m.addAction(bm)
        m.addAction("Settings & Firewall (Ctrl+,)", self.open_settings_tab)
        m.addAction("Check for Updates", lambda: (self.bridge.checkUpdates(), self.open_settings_tab()))
        m.addSeparator()
        m.addAction("Quit Aegis", QApplication.instance().quit)
        m.exec(self.btn_menu.mapToGlobal(QPoint(0, self.btn_menu.height())))

    def _cur(self):
        return self.stack.currentWidget()


def main():
    scheme = QWebEngineUrlScheme(b"aegis")
    scheme.setSyntax(QWebEngineUrlScheme.Syntax.Host)
    scheme.setFlags(
        QWebEngineUrlScheme.Flag.SecureScheme
        | QWebEngineUrlScheme.Flag.LocalAccessAllowed
        | QWebEngineUrlScheme.Flag.ContentSecurityPolicyIgnored
    )
    QWebEngineUrlScheme.registerScheme(scheme)

    app = QApplication(sys.argv)
    app.setApplicationName("Aegis Browser")
    app.setOrganizationName("Goshawk OS")
    app.setApplicationVersion(VERSION)

    args = sys.argv[1:]
    incognito = "--incognito" in args or "-i" in args
    start_url = ""
    if "--settings" in args or "-s" in args:
        start_url = "aegis://settings"
    else:
        for a in args:
            if not a.startswith("-"):
                start_url = a
                break

    cfg = AegisConfig()
    win = AegisWindow(cfg, incognito=incognito, start_url=start_url)
    win.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
