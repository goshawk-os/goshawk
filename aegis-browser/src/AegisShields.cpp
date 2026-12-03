#include "AegisShields.h"
#include "AegisConfig.h"

#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QRandomGenerator>
#include <QWebEngineScript>
#include <QWebEngineScriptCollection>
#include <QWebEngineSettings>

QString AegisShields::buildAntiFingerprintScript() {
    auto* cfg = AegisConfig::instance();
    const QString mode = cfg->fingerprintMode();
    if (mode == "minimal" && !cfg->disableWebGL()) {
        return QString();
    }

    const bool strict = (mode == "strict");
    const bool blockWebGL = cfg->disableWebGL() || strict;
    const quint32 sessionSeed = QRandomGenerator::global()->generate();

    QString js = QStringLiteral(R"AEGIS_JS(
(function() {
  'use strict';
  if (window.__aegisShieldsInstalled) return;
  Object.defineProperty(window, '__aegisShieldsInstalled', { value: true, enumerable: false });

  const STRICT = %1;
  const BLOCK_WEBGL = %2;
  const SEED = %3 >>> 0;

  // 1. Hardware & device entropy normalization
  const defineGetter = (obj, prop, val) => {
    try {
      Object.defineProperty(obj, prop, { get: () => val, configurable: true });
    } catch (_) {}
  };
  defineGetter(navigator, 'hardwareConcurrency', 4);
  defineGetter(navigator, 'deviceMemory', 8);
  defineGetter(navigator, 'globalPrivacyControl', true);
  defineGetter(navigator, 'doNotTrack', '1');
  if (navigator.connection) {
    defineGetter(navigator.connection, 'rtt', 50);
    defineGetter(navigator.connection, 'downlink', 10);
    defineGetter(navigator.connection, 'effectiveType', '4g');
  }

  // Neutralize high-entropy fingerprinting APIs (Battery, Gamepad, Speech voices, Bluetooth/USB/Serial)
  try { navigator.getBattery = undefined; } catch (_) {}
  try { navigator.getGamepads = () => []; } catch (_) {}
  try { navigator.bluetooth = undefined; } catch (_) {}
  try { navigator.usb = undefined; } catch (_) {}
  try { navigator.hid = undefined; } catch (_) {}
  try { navigator.serial = undefined; } catch (_) {}
  if (window.speechSynthesis && window.speechSynthesis.getVoices) {
    try { window.speechSynthesis.getVoices = () => []; } catch (_) {}
  }

  // 2. Subtle deterministic per-session Canvas 2D anti-fingerprinting noise
  const noiseDelta = (i) => (((SEED ^ (i * 2654435761)) >>> 0) % 3) - 1;
  const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function(x, y, w, h) {
    const img = origGetImageData.call(this, x, y, w, h);
    if (img && img.data && img.data.length > 0 && w * h <= 400000) {
      for (let i = 0; i < img.data.length; i += 97) {
        const v = img.data[i] + noiseDelta(i);
        img.data[i] = v < 0 ? 0 : (v > 255 ? 255 : v);
      }
    }
    return img;
  };
  const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL = function() {
    try {
      const ctx = this.getContext && this.getContext('2d');
      if (ctx && this.width > 0 && this.height > 0 && this.width * this.height <= 400000) {
        const px = origGetImageData.call(ctx, 0, 0, 1, 1);
        px.data[0] = (px.data[0] + (SEED & 1)) & 255;
        ctx.putImageData(px, 0, 0);
      }
    } catch (_) {}
    return origToDataURL.apply(this, arguments);
  };

  // 3. WebGL renderer masking or complete WebGL disable
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type) {
    if (BLOCK_WEBGL && typeof type === 'string' && type.toLowerCase().indexOf('webgl') !== -1) {
      return null;
    }
    return origGetContext.apply(this, arguments);
  };
  if (!BLOCK_WEBGL && window.WebGLRenderingContext) {
    const origGetParam = WebGLRenderingContext.prototype.getParameter;
    WebGLRenderingContext.prototype.getParameter = function(p) {
      if (p === 37445) return 'Generic OpenGL';
      if (p === 37446) return 'Mesa Generic Renderer';
      return origGetParam.apply(this, arguments);
    };
  }

  // 4. AudioContext fingerprint protection
  if (window.AudioBuffer && AudioBuffer.prototype.getChannelData) {
    const origChannel = AudioBuffer.prototype.getChannelData;
    AudioBuffer.prototype.getChannelData = function() {
      const arr = origChannel.apply(this, arguments);
      if (arr && arr.length > 0) {
        for (let i = 0; i < arr.length; i += 500) {
          arr[i] = arr[i] + (noiseDelta(i) * 1e-7);
        }
      }
      return arr;
    };
  }

  // 5. Strict RFP extras: screen rounding + UTC timezone clamp
  if (STRICT) {
    const roundedW = Math.max(800, Math.floor(window.innerWidth / 200) * 200);
    const roundedH = Math.max(600, Math.floor(window.innerHeight / 100) * 100);
    defineGetter(window.screen, 'width', roundedW);
    defineGetter(window.screen, 'height', roundedH);
    defineGetter(window.screen, 'availWidth', roundedW);
    defineGetter(window.screen, 'availHeight', roundedH);
    defineGetter(window, 'devicePixelRatio', 1);
    Date.prototype.getTimezoneOffset = () => 0;
  }
})();
)AEGIS_JS").arg(strict ? "true" : "false", blockWebGL ? "true" : "false", QString::number(sessionSeed));

    return js;
}

QString AegisShields::buildCosmeticHideScript() {
    auto* cfg = AegisConfig::instance();
    if (!cfg->adblockEnabled() || !cfg->cosmeticFiltering()) {
        return QString();
    }
    return QStringLiteral(R"AEGIS_CSS(
(function() {
  if (location.protocol === 'aegis:') return;
  const css = `
    ins.adsbygoogle, [id^="google_ads_iframe"], [id^="div-gpt-ad"],
    .ad-banner, .ad-container, .ad-slot, .advertisement, .sponsored-post,
    .OUTBRAIN, .taboola-widget, [data-ad-slot], [data-testid="ad-slot"] {
      display: none !important;
      visibility: hidden !important;
      height: 0 !important;
      min-height: 0 !important;
    }
  `;
  const inject = () => {
    if (document.getElementById('__aegis_cosmetic_css')) return;
    const style = document.createElement('style');
    style.id = '__aegis_cosmetic_css';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  };
  if (document.head || document.documentElement) inject();
  else document.addEventListener('DOMContentLoaded', inject, { once: true });
})();
)AEGIS_CSS");
}

QString AegisShields::buildAddonFirewallScript() {
    auto* cfg = AegisConfig::instance();
    QJsonArray enabledAddons;
    for (const auto& a : cfg->addons()) {
        if (!a.enabled || a.scriptCode.trimmed().isEmpty()) continue;
        QJsonObject o;
        o["id"] = a.id;
        o["policy"] = a.policy;
        o["code"] = a.scriptCode;
        QJsonArray al;
        for (const auto& d : a.allowlist) al.append(d.toLower());
        o["allowlist"] = al;
        enabledAddons.append(o);
    }
    if (enabledAddons.isEmpty()) return QString();

    const QString jsonStr = QString::fromUtf8(QJsonDocument(enabledAddons).toJson(QJsonDocument::Compact));
    return QStringLiteral(R"AEGIS_FW(
(function() {
  if (location.protocol === 'aegis:') return;
  const addons = %1;
  const isAllowed = (policy, allowlist, rawUrl) => {
    if (policy === 'allow_all') return true;
    if (policy === 'block_all') return false;
    try {
      const u = new URL(rawUrl, location.href);
      const host = u.hostname.toLowerCase();
      if (policy === 'localhost_only') {
        return host === 'localhost' || host === '127.0.0.1' || host === '::1';
      }
      if (policy === 'allowlist') {
        return allowlist.some(d => host === d || host.endsWith('.' + d));
      }
    } catch (_) {}
    return false;
  };

  for (const addon of addons) {
    const guardedFetch = (input, init) => {
      const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      if (!isAllowed(addon.policy, addon.allowlist, url)) {
        console.warn('[AEGIS_FW_BLOCK]' + addon.id + '|' + url);
        return Promise.reject(new Error('Blocked by Aegis Add-on Firewall'));
      }
      return window.fetch(input, init);
    };
    const GuardedXHR = function() {
      const xhr = new window.XMLHttpRequest();
      const origOpen = xhr.open.bind(xhr);
      xhr.open = function(method, url) {
        if (!isAllowed(addon.policy, addon.allowlist, url)) {
          console.warn('[AEGIS_FW_BLOCK]' + addon.id + '|' + url);
          throw new Error('Blocked by Aegis Add-on Firewall');
        }
        return origOpen.apply(xhr, arguments);
      };
      return xhr;
    };
    const run = () => {
      try {
        const fn = new Function('fetch', 'XMLHttpRequest', addon.code);
        fn(guardedFetch, GuardedXHR);
      } catch (_) {}
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run, { once: true });
    } else {
      run();
    }
  }
})();
)AEGIS_FW").arg(jsonStr);
}

void AegisShields::applyToProfile(QWebEngineProfile* profile) {
    if (!profile) return;
    auto* cfg = AegisConfig::instance();

    // Configure WebEngine security & privacy settings
    QWebEngineSettings* s = profile->settings();
    s->setAttribute(QWebEngineSettings::JavascriptEnabled, true);
    s->setAttribute(QWebEngineSettings::LocalStorageEnabled, !profile->isOffTheRecord());
    s->setAttribute(QWebEngineSettings::WebGLEnabled, !cfg->disableWebGL() && cfg->fingerprintMode() != "strict");
    s->setAttribute(QWebEngineSettings::Accelerated2dCanvasEnabled, true);
    s->setAttribute(QWebEngineSettings::FullScreenSupportEnabled, true);
    s->setAttribute(QWebEngineSettings::ScrollAnimatorEnabled, true);
    s->setAttribute(QWebEngineSettings::PluginsEnabled, false);
    s->setAttribute(QWebEngineSettings::HyperlinkAuditingEnabled, false);
    s->setAttribute(QWebEngineSettings::DnsPrefetchEnabled, false);
    s->setAttribute(QWebEngineSettings::WebRTCPublicInterfacesOnly, true);
    s->setAttribute(QWebEngineSettings::ReadingFromCanvasEnabled, true);

    // Clear and re-inject scripts
    auto* scripts = profile->scripts();
    scripts->clear();

    const QString fpJs = buildAntiFingerprintScript();
    if (!fpJs.isEmpty()) {
        QWebEngineScript sc;
        sc.setName("aegis-anti-fp");
        sc.setSourceCode(fpJs);
        sc.setInjectionPoint(QWebEngineScript::DocumentCreation);
        sc.setWorldId(QWebEngineScript::MainWorld);
        sc.setRunsOnSubFrames(true);
        scripts->insert(sc);
    }

    const QString cosJs = buildCosmeticHideScript();
    if (!cosJs.isEmpty()) {
        QWebEngineScript sc;
        sc.setName("aegis-cosmetic-adblock");
        sc.setSourceCode(cosJs);
        sc.setInjectionPoint(QWebEngineScript::DocumentReady);
        sc.setWorldId(QWebEngineScript::ApplicationWorld);
        sc.setRunsOnSubFrames(true);
        scripts->insert(sc);
    }

    const QString fwJs = buildAddonFirewallScript();
    if (!fwJs.isEmpty()) {
        QWebEngineScript sc;
        sc.setName("aegis-addon-firewall");
        sc.setSourceCode(fwJs);
        sc.setInjectionPoint(QWebEngineScript::DocumentReady);
        sc.setWorldId(QWebEngineScript::ApplicationWorld);
        sc.setRunsOnSubFrames(false);
        scripts->insert(sc);
    }
}
