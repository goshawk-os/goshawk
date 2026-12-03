#include "AegisSchemeHandler.h"
#include "AegisAdblock.h"
#include "AegisConfig.h"

#include <QBuffer>
#include <QFile>
#include <QUrl>

AegisSchemeHandler::AegisSchemeHandler(AegisAdblock* adblock, QObject* parent)
    : QWebEngineUrlSchemeHandler(parent), m_adblock(adblock) {}

void AegisSchemeHandler::requestStarted(QWebEngineUrlRequestJob* job) {
    const QUrl url = job->requestUrl();
    const QString host = url.host().toLower();
    QByteArray html;

    if (host == "settings") {
        html = renderSettingsHtml();
    } else if (host == "incognito") {
        html = renderNewTabHtml(true);
    } else if (host == "icon") {
        QFile f(":/aegis/aegis.svg");
        if (f.open(QIODevice::ReadOnly)) {
            auto* buf = new QBuffer(job);
            buf->setData(f.readAll());
            buf->open(QIODevice::ReadOnly);
            job->reply("image/svg+xml", buf);
            return;
        }
    } else {
        html = renderNewTabHtml(false);
    }

    auto* buf = new QBuffer(job);
    buf->setData(html);
    buf->open(QIODevice::ReadOnly);
    job->reply("text/html; charset=utf-8", buf);
}

QByteArray AegisSchemeHandler::renderNewTabHtml(bool incognito) const {
    auto* cfg = AegisConfig::instance();
    const auto pal = cfg->palette(incognito);
    const auto eng = cfg->activeSearchEngine();
    const int rules = m_adblock ? m_adblock->ruleCount() : 0;

    QString html = QStringLiteral(R"HTML(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>%1</title>
<script src="qrc:///qtwebchannel/qwebchannel.js"></script>
<style>
  :root {
    --bg: %2; --surface: %3; --surface2: %4; --border: %5;
    --text: %6; --muted: %7; --accent: %8; --radius: %9px;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", system-ui, sans-serif;
    background: var(--bg); color: var(--text);
    min-height: 100vh; display: flex; flex-direction: column;
    align-items: center; justify-content: center; padding: 28px 20px;
  }
  .wrap { width: 100%; max-width: 680px; text-align: center; }
  .brand { display: inline-flex; align-items: center; gap: 14px; margin-bottom: 22px; }
  .brand img { width: 46px; height: 46px; }
  .brand h1 { font-size: 28px; font-weight: 800; letter-spacing: -0.02em; }
  .brand span { color: var(--accent); }
  .sub { font-size: 13.5px; color: var(--muted); margin-bottom: 22px; }
  .search-form {
    display: flex; align-items: center; gap: 8px;
    background: var(--surface); border: 1px solid var(--border);
    border-radius: calc(var(--radius) + 4px); padding: 6px 8px 6px 16px;
    box-shadow: 0 12px 32px rgba(0,0,0,0.22);
  }
  .search-form:focus-within { border-color: var(--accent); }
  .search-form input {
    flex: 1; background: transparent; border: none; outline: none;
    color: var(--text); font-size: 15px; height: 34px;
  }
  .search-form button {
    background: var(--accent); color: #fff; border: none;
    border-radius: var(--radius); padding: 8px 16px; font-size: 13px;
    font-weight: 600; cursor: pointer;
  }
  .stats {
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
    margin-top: 22px; text-align: left;
  }
  .stat {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: var(--radius); padding: 12px 14px;
  }
  .stat-val { font-size: 19px; font-weight: 800; color: var(--accent); }
  .stat-lbl { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
  .tiles {
    display: flex; flex-wrap: wrap; justify-content: center; gap: 8px;
    margin-top: 22px;
  }
  .tile {
    background: var(--surface); border: 1px solid var(--border);
    color: var(--text); text-decoration: none; font-size: 12.5px; font-weight: 600;
    padding: 8px 14px; border-radius: var(--radius); cursor: pointer;
  }
  .tile:hover { border-color: var(--accent); background: var(--surface2); }
</style>
</head>
<body>
  <div class="wrap">
    <div class="brand">
      <img src="aegis://icon" alt="Aegis" />
      <h1>Aegis <span>%10</span></h1>
    </div>
    <p class="sub">%11</p>
    <form class="search-form" id="searchForm">
      <input id="q" type="text" autofocus placeholder="Search privately with %12 or enter a URL..." autocomplete="off" />
      <button type="submit">Search</button>
    </form>
    <div class="stats">
      <div class="stat"><div class="stat-val" id="blockedCount">%13</div><div class="stat-lbl">Trackers &amp; Ads Blocked</div></div>
      <div class="stat"><div class="stat-val">%14</div><div class="stat-lbl">Active uBlock Rules</div></div>
      <div class="stat"><div class="stat-val">%15</div><div class="stat-lbl">Anti-Fingerprinting</div></div>
    </div>
    <div class="tiles" id="tiles"></div>
  </div>
<script>
  let bridge = null;
  const form = document.getElementById('searchForm');
  const q = document.getElementById('q');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = q.value.trim();
    if (!val) return;
    if (bridge) bridge.navigateInput(val);
    else location.href = 'https://duckduckgo.com/?q=' + encodeURIComponent(val);
  });
  function renderTiles(bookmarks) {
    const root = document.getElementById('tiles');
    root.textContent = '';
    (bookmarks || []).slice(0, 8).forEach(b => {
      const a = document.createElement('a');
      a.className = 'tile';
      a.textContent = b.title || b.url;
      a.href = b.url;
      root.appendChild(a);
    });
    const settingsBtn = document.createElement('a');
    settingsBtn.className = 'tile';
    settingsBtn.textContent = 'Aegis Settings';
    settingsBtn.href = 'aegis://settings';
    root.appendChild(settingsBtn);
  }
  if (window.qt && window.qt.webChannelTransport) {
    new QWebChannel(qt.webChannelTransport, (ch) => {
      bridge = ch.objects.aegisBridge;
      bridge.getState((raw) => {
        try {
          const st = JSON.parse(raw);
          renderTiles(st.bookmarks);
          document.getElementById('blockedCount').textContent = String(st.totalBlockedLifetime || 0);
        } catch (_) {}
      });
    });
  }
</script>
</body>
</html>)HTML")
        .arg(incognito ? "Aegis Incognito" : "New Tab — Aegis Browser")
        .arg(pal.windowBg, pal.toolbarBg, pal.tabActiveBg, pal.border)
        .arg(pal.text, pal.textMuted, pal.accent, QString::number(pal.radius))
        .arg(incognito ? "Incognito" : "Browser")
        .arg(incognito
             ? "Zero-trace RAM-only session — history, cookies, and cache vanish when you close this window."
             : "Native Qt6 + Blink engine · Zero telemetry · Built-in uBlock filters · Add-on Firewall")
        .arg(eng.name)
        .arg(QString::number(cfg->totalBlockedLifetime()))
        .arg(QString::number(rules))
        .arg(cfg->fingerprintMode().toUpper());

    return html.toUtf8();
}

QByteArray AegisSchemeHandler::renderSettingsHtml() const {
    auto* cfg = AegisConfig::instance();
    const auto pal = cfg->palette(false);

    QString html = QStringLiteral(R"HTML(<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Settings — Aegis Browser</title>
<script src="qrc:///qtwebchannel/qwebchannel.js"></script>
<style>
  :root {
    --bg: %1; --surface: %2; --surface2: %3; --border: %4;
    --text: %5; --muted: %6; --accent: %7; --radius: %8px;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", system-ui, sans-serif;
    background: var(--bg); color: var(--text); min-height: 100vh;
    display: flex;
  }
  aside {
    width: 224px; background: var(--surface); border-right: 1px solid var(--border);
    padding: 20px 12px; display: flex; flex-direction: column; gap: 4px; flex-shrink: 0;
  }
  .logo { display: flex; align-items: center; gap: 10px; padding: 4px 10px 16px; border-bottom: 1px solid var(--border); margin-bottom: 10px; }
  .logo img { width: 26px; height: 26px; }
  .logo strong { font-size: 15px; font-weight: 800; }
  .nav-btn {
    text-align: left; background: transparent; border: none; color: var(--muted);
    padding: 9px 12px; border-radius: var(--radius); font-size: 13px; font-weight: 600;
    cursor: pointer;
  }
  .nav-btn:hover { background: var(--surface2); color: var(--text); }
  .nav-btn.active { background: var(--accent); color: #fff; }
  main { flex: 1; padding: 28px 34px; max-width: 820px; }
  h2 { font-size: 20px; font-weight: 800; margin-bottom: 6px; }
  .desc { font-size: 13px; color: var(--muted); margin-bottom: 20px; }
  .card {
    background: var(--surface); border: 1px solid var(--border);
    border-radius: calc(var(--radius) + 2px); padding: 16px 18px; margin-bottom: 14px;
  }
  .row {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    padding: 10px 0; border-bottom: 1px solid var(--border);
  }
  .row:last-child { border-bottom: none; padding-bottom: 0; }
  .row:first-child { padding-top: 0; }
  .row-title { font-size: 13.5px; font-weight: 600; }
  .row-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  select, input[type="text"] {
    background: var(--bg); color: var(--text); border: 1px solid var(--border);
    border-radius: 7px; padding: 7px 10px; font-size: 12.5px; outline: none;
  }
  select:focus, input[type="text"]:focus { border-color: var(--accent); }
  input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--accent); cursor: pointer; }
  .btn {
    background: var(--accent); color: #fff; border: none; border-radius: 7px;
    padding: 8px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .btn-ghost {
    background: var(--surface2); color: var(--text); border: 1px solid var(--border);
    border-radius: 7px; padding: 7px 12px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .section { display: none; }
  .section.active { display: block; }
  .log-box {
    background: var(--bg); border: 1px solid var(--border); border-radius: 8px;
    padding: 10px; font-family: monospace; font-size: 11.5px; color: var(--muted);
    max-height: 150px; overflow-y: auto; margin-top: 10px;
  }
  .status { font-size: 12.5px; color: var(--accent); font-weight: 600; margin-top: 8px; }
</style>
</head>
<body>
  <aside>
    <div class="logo"><img src="aegis://icon" alt="Aegis" /><strong>Aegis Settings</strong></div>
    <button class="nav-btn active" data-sec="appearance">Appearance &amp; Theme</button>
    <button class="nav-btn" data-sec="privacy">Privacy &amp; Fingerprinting</button>
    <button class="nav-btn" data-sec="adblock">uBlock Ad &amp; Tracker Shield</button>
    <button class="nav-btn" data-sec="firewall">Add-ons &amp; Firewall</button>
    <button class="nav-btn" data-sec="search">Privacy Search Engines</button>
    <button class="nav-btn" data-sec="updates">Updates &amp; Engine</button>
  </aside>

  <main>
    <section id="sec-appearance" class="section active">
      <h2>Appearance &amp; Goshawk Theme Sync</h2>
      <p class="desc">Aegis automatically mirrors your Goshawk OS or Windows theme and keeps top chrome ultra-compact.</p>
      <div class="card">
        <div class="row">
          <div><div class="row-title">Theme Palette</div><div class="row-sub">Auto-syncs with Goshawk OS (kdeglobals) or Windows dark/light mode.</div></div>
          <select id="themeMode">
            <option value="auto">Auto-Sync with OS</option>
            <option value="goshawk-dark">Goshawk Dark</option>
            <option value="goshawk-light">Goshawk Soft Dove Light</option>
            <option value="coast-dark">Goshawk Coast Dark</option>
            <option value="coast-light">Goshawk Coast Light</option>
          </select>
        </div>
        <div class="row">
          <div><div class="row-title">Compact Bookmarks Bar</div><div class="row-sub">Show the slim 24px bookmarks bar underneath the address bar (Ctrl+Shift+B).</div></div>
          <input type="checkbox" id="showBookmarksBar" />
        </div>
      </div>
    </section>

    <section id="sec-privacy" class="section">
      <h2>Privacy &amp; Anti-Fingerprinting</h2>
      <p class="desc">Hardware entropy clamping, Canvas/Audio noise, WebGL renderer masking, WebRTC leak prevention, and zero telemetry.</p>
      <div class="card">
        <div class="row">
          <div><div class="row-title">Fingerprinting Protection Level</div><div class="row-sub">Balanced FPP preserves site compatibility; Strict RFP adds viewport rounding, UTC clamping &amp; WebGL block.</div></div>
          <select id="fingerprintMode">
            <option value="balanced">Balanced FPP (Recommended)</option>
            <option value="strict">Strict RFP (Maximum Hardening)</option>
            <option value="minimal">Minimal (Compatibility)</option>
          </select>
        </div>
        <div class="row">
          <div><div class="row-title">Disable WebGL Completely</div><div class="row-sub">Prevents GPU shader fingerprinting even in Balanced mode.</div></div>
          <input type="checkbox" id="disableWebGL" />
        </div>
        <div class="row">
          <div><div class="row-title">Strip Tracking URL Parameters</div><div class="row-sub">Removes fbclid, gclid, utm_*, msclkid, igshid, and si before requests leave.</div></div>
          <input type="checkbox" id="stripTrackingParams" />
        </div>
        <div class="row">
          <div><div class="row-title">Send Global Privacy Control (Sec-GPC &amp; DNT)</div><div class="row-sub">Automatically notifies websites not to sell or share browsing data.</div></div>
          <input type="checkbox" id="sendGpc" />
        </div>
        <div class="row">
          <div><div class="row-title">Clear Browsing Data</div><div class="row-sub">Wipe disk HTTP cache, cookies, and site storage now.</div></div>
          <button class="btn-ghost" id="clearDataBtn">Clear Now</button>
        </div>
      </div>
    </section>

    <section id="sec-adblock" class="section">
      <h2>Built-in uBlock Origin Filter Engine</h2>
      <p class="desc">Native C++ IO-thread blocker using EasyList, EasyPrivacy, uBlock filters, and Peter Lowe's list — zero JS extension overhead.</p>
      <div class="card">
        <div class="row">
          <div><div class="row-title">Enable Native Ad &amp; Tracker Blocking</div><div class="row-sub" id="rulesMeta">Loading filter count...</div></div>
          <input type="checkbox" id="adblockEnabled" />
        </div>
        <div class="row">
          <div><div class="row-title">Cosmetic Element Hiding</div><div class="row-sub">Collapses empty ad frames and sponsored containers cleanly.</div></div>
          <input type="checkbox" id="cosmeticFiltering" />
        </div>
        <div class="row">
          <div><div class="row-title">Refresh Filter Lists</div><div class="row-sub">Download latest EasyList, EasyPrivacy &amp; uBlock Origin rules directly.</div></div>
          <button class="btn" id="refreshFiltersBtn">Update Lists Now</button>
        </div>
      </div>
    </section>

    <section id="sec-firewall" class="section">
      <h2>Add-ons &amp; Network Firewall</h2>
      <p class="desc">Limit internet access per add-on: block all outbound connections, restrict to localhost, or allowlist specific domains only.</p>
      <div id="addonsList"></div>
      <div class="card">
        <div class="row-title">Live Firewall Activity</div>
        <div class="log-box" id="fwLog">No blocked add-on connections yet.</div>
      </div>
    </section>

    <section id="sec-search" class="section">
      <h2>Privacy-Respecting Search Engines</h2>
      <p class="desc">Aegis ships exclusively with privacy-first search engines — zero Google or Bing defaults.</p>
      <div class="card">
        <div class="row">
          <div><div class="row-title">Default Search Engine</div><div class="row-sub">Used in the address bar and new tab search box.</div></div>
          <select id="searchEngineId">
            <option value="duckduckgo">DuckDuckGo</option>
            <option value="startpage">Startpage</option>
            <option value="brave">Brave Search</option>
            <option value="qwant">Qwant</option>
            <option value="kagi">Kagi</option>
          </select>
        </div>
      </div>
    </section>

    <section id="sec-updates" class="section">
      <h2>Updates &amp; Native Engine</h2>
      <p class="desc">Aegis 2.0 runs on a standalone native C++ Qt6 + Chromium Blink/V8 WebEngine shell built for Goshawk OS &amp; Windows.</p>
      <div class="card">
        <div class="row">
          <div><div class="row-title">Automatic Update Checks</div><div class="row-sub">Checks downloads.goshawk-os.com for new security builds without sending telemetry.</div></div>
          <input type="checkbox" id="autoUpdateEnabled" />
        </div>
        <div class="row">
          <div><div class="row-title" id="verTitle">Aegis Browser v2.0.0</div><div class="row-sub" id="updateStatus">Ready</div></div>
          <button class="btn" id="checkUpdateBtn">Check for Updates</button>
        </div>
      </div>
      <div class="status" id="toastMsg"></div>
    </section>
  </main>

<script>
  let bridge = null;
  let state = {};

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('sec-' + btn.dataset.sec).classList.add('active');
    });
  });

  function showToast(msg) {
    const el = document.getElementById('toastMsg');
    el.textContent = msg;
    setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 3500);
  }

  function patch(obj) {
    if (!bridge) return;
    bridge.updateConfig(JSON.stringify(obj));
  }

  function bindControl(id, isCheck) {
    const el = document.getElementById(id);
    el.addEventListener('change', () => {
      const o = {};
      o[id] = isCheck ? el.checked : el.value;
      patch(o);
    });
  }

  ['themeMode','fingerprintMode','searchEngineId'].forEach(id => bindControl(id, false));
  ['showBookmarksBar','disableWebGL','stripTrackingParams','sendGpc','adblockEnabled','cosmeticFiltering','autoUpdateEnabled'].forEach(id => bindControl(id, true));

  function renderAddons(addons) {
    const root = document.getElementById('addonsList');
    root.textContent = '';
    (addons || []).forEach(a => {
      const card = document.createElement('div');
      card.className = 'card';

      const top = document.createElement('div');
      top.className = 'row';
      const info = document.createElement('div');
      const t = document.createElement('div');
      t.className = 'row-title';
      t.textContent = a.name + ' (blocked: ' + (a.blockedCount || 0) + ')';
      const d = document.createElement('div');
      d.className = 'row-sub';
      d.textContent = a.description;
      info.appendChild(t);
      info.appendChild(d);

      const en = document.createElement('input');
      en.type = 'checkbox';
      en.checked = !!a.enabled;
      top.appendChild(info);
      top.appendChild(en);
      card.appendChild(top);

      const polRow = document.createElement('div');
      polRow.className = 'row';
      const sel = document.createElement('select');
      [
        ['block_all', 'Block All Network (Strictest)'],
        ['localhost_only', 'Localhost Only'],
        ['allowlist', 'Allowlisted Domains Only'],
        ['allow_all', 'Allow All Network']
      ].forEach(([val, lbl]) => {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = lbl;
        if (a.policy === val) opt.selected = true;
        sel.appendChild(opt);
      });

      const allowInput = document.createElement('input');
      allowInput.type = 'text';
      allowInput.placeholder = 'domain1.com, domain2.org';
      allowInput.value = (a.allowlist || []).join(', ');
      allowInput.style.flex = '1';
      allowInput.style.display = a.policy === 'allowlist' ? 'block' : 'none';

      const saveFn = () => {
        allowInput.style.display = sel.value === 'allowlist' ? 'block' : 'none';
        const domains = allowInput.value.split(',').map(s => s.trim()).filter(Boolean);
        if (bridge) bridge.setAddonPolicy(a.id, sel.value, domains.join(','), en.checked);
      };
      en.addEventListener('change', saveFn);
      sel.addEventListener('change', saveFn);
      allowInput.addEventListener('change', saveFn);

      polRow.appendChild(sel);
      polRow.appendChild(allowInput);
      card.appendChild(polRow);
      root.appendChild(card);
    });
  }

  function hydrate(st) {
    state = st;
    ['themeMode','fingerprintMode','searchEngineId'].forEach(id => {
      if (st[id] !== undefined) document.getElementById(id).value = st[id];
    });
    ['showBookmarksBar','disableWebGL','stripTrackingParams','sendGpc','adblockEnabled','cosmeticFiltering','autoUpdateEnabled'].forEach(id => {
      if (st[id] !== undefined) document.getElementById(id).checked = !!st[id];
    });
    document.getElementById('verTitle').textContent = 'Aegis Browser v' + (st.version || '2.0.0');
    document.getElementById('rulesMeta').textContent =
      (st.ruleCount || 0) + ' active rules · Updated: ' + (st.filterUpdated || 'Built-in') +
      ' · Lifetime blocked: ' + (st.totalBlockedLifetime || 0);
    if (st.updateStatus) document.getElementById('updateStatus').textContent = st.updateStatus;
    renderAddons(st.addons);
    const log = document.getElementById('fwLog');
    log.textContent = (st.firewallLog && st.firewallLog.length)
      ? st.firewallLog.join('\n')
      : 'No blocked add-on connections yet.';
  }

  document.getElementById('refreshFiltersBtn').addEventListener('click', () => {
    if (bridge) { bridge.refreshFilters(); showToast('Refreshing EasyList, EasyPrivacy & uBlock lists...'); }
  });
  document.getElementById('checkUpdateBtn').addEventListener('click', () => {
    if (bridge) { bridge.checkUpdates(); showToast('Checking for Aegis updates...'); }
  });
  document.getElementById('clearDataBtn').addEventListener('click', () => {
    if (bridge) { bridge.clearBrowsingData(); showToast('Browsing cache and cookies cleared.'); }
  });

  if (window.qt && window.qt.webChannelTransport) {
    new QWebChannel(qt.webChannelTransport, (ch) => {
      bridge = ch.objects.aegisBridge;
      const pull = () => bridge.getState((raw) => { try { hydrate(JSON.parse(raw)); } catch (_) {} });
      bridge.stateChanged.connect(pull);
      pull();
    });
  }
</script>
</body>
</html>)HTML")
        .arg(pal.windowBg, pal.toolbarBg, pal.tabActiveBg, pal.border)
        .arg(pal.text, pal.textMuted, pal.accent, QString::number(pal.radius));

    return html.toUtf8();
}
