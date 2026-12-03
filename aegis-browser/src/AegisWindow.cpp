#include "AegisWindow.h"
#include "AegisAdblock.h"
#include "AegisConfig.h"
#include "AegisSchemeHandler.h"
#include "AegisShields.h"
#include "AegisUpdater.h"

#include <QApplication>
#include <QDesktopServices>
#include <QIcon>
#include <QJsonDocument>
#include <QJsonObject>
#include <QLabel>
#include <QMenu>
#include <QMessageBox>
#include <QShortcut>
#include <QTabBar>
#include <QVBoxLayout>
#include <QWebEngineCookieStore>
#include <QWebEngineHistory>

// ---------------- AegisSettingsBridge ----------------

AegisSettingsBridge::AegisSettingsBridge(AegisAdblock* adblock, AegisUpdater* updater, QObject* parent)
    : QObject(parent), m_adblock(adblock), m_updater(updater) {
    auto* cfg = AegisConfig::instance();
    connect(cfg, &AegisConfig::configChanged, this, &AegisSettingsBridge::stateChanged);
    connect(cfg, &AegisConfig::addonsChanged, this, &AegisSettingsBridge::stateChanged);
    connect(cfg, &AegisConfig::bookmarksChanged, this, &AegisSettingsBridge::stateChanged);
    connect(cfg, &AegisConfig::statsChanged, this, &AegisSettingsBridge::stateChanged);
    if (m_adblock) {
        connect(m_adblock, &AegisAdblock::filterListsUpdated, this, &AegisSettingsBridge::stateChanged);
    }
    if (m_updater) {
        connect(m_updater, &AegisUpdater::updateStatusChanged, this, &AegisSettingsBridge::stateChanged);
    }
}

QString AegisSettingsBridge::getState() const {
    QJsonObject obj = AegisConfig::instance()->toJson();
    if (m_adblock) {
        obj["ruleCount"] = m_adblock->ruleCount();
        obj["filterUpdated"] = m_adblock->lastUpdatedText();
    }
    if (m_updater) {
        obj["updateStatus"] = m_updater->statusMessage();
        obj["updateAvailable"] = m_updater->updateAvailable();
    }
    return QString::fromUtf8(QJsonDocument(obj).toJson(QJsonDocument::Compact));
}

void AegisSettingsBridge::updateConfig(const QString& jsonPatch) {
    const auto doc = QJsonDocument::fromJson(jsonPatch.toUtf8());
    if (doc.isObject()) {
        AegisConfig::instance()->applyJsonPatch(doc.object());
    }
}

void AegisSettingsBridge::setAddonPolicy(const QString& id, const QString& policy, const QString& allowCsv, bool enabled) {
    QStringList list;
    for (const auto& s : allowCsv.split(',', Qt::SkipEmptyParts)) {
        const QString clean = s.trimmed().toLower();
        if (!clean.isEmpty()) list.append(clean);
    }
    AegisConfig::instance()->setAddonPolicy(id, policy, list, enabled);
}

void AegisSettingsBridge::refreshFilters() {
    if (m_adblock) m_adblock->updateFilterListsAsync();
}

void AegisSettingsBridge::checkUpdates() {
    if (m_updater) m_updater->checkForUpdates(true);
}

void AegisSettingsBridge::clearBrowsingData() {
    emit clearDataRequested();
}

void AegisSettingsBridge::navigateInput(const QString& text) {
    emit navigateRequested(text);
}

// ---------------- AegisWebPage ----------------

AegisWebPage::AegisWebPage(QWebEngineProfile* profile, QObject* parent)
    : QWebEnginePage(profile, parent) {}

void AegisWebPage::javaScriptConsoleMessage(JavaScriptConsoleMessageLevel level,
                                            const QString& message,
                                            int lineNumber,
                                            const QString& sourceID) {
    Q_UNUSED(level);
    Q_UNUSED(lineNumber);
    Q_UNUSED(sourceID);
    const QString prefix = QStringLiteral("[AEGIS_FW_BLOCK]");
    if (message.startsWith(prefix)) {
        const QString rest = message.mid(prefix.size());
        const int sep = rest.indexOf('|');
        if (sep > 0) {
            emit addonFirewallBlocked(rest.left(sep), rest.mid(sep + 1));
        }
    }
}

QWebEnginePage* AegisWebPage::createWindow(WebWindowType type) {
    Q_UNUSED(type);
    auto* temp = new AegisWebPage(profile(), this);
    connect(temp, &QWebEnginePage::urlChanged, this, [this, temp](const QUrl& u) {
        if (u.isValid() && !u.isEmpty()) {
            emit newTabRequested(u);
            temp->deleteLater();
        }
    });
    return temp;
}

// ---------------- AegisWindow ----------------

AegisWindow::AegisWindow(bool incognito, const QString& startUrl, QWidget* parent)
    : QMainWindow(parent), m_incognito(incognito) {
    setWindowTitle(m_incognito ? "Aegis Browser (Incognito)" : "Aegis Browser");
    setWindowIcon(QIcon(":/aegis/aegis.svg"));
    resize(1240, 820);

    m_updater = new AegisUpdater(this);
    setupProfile();
    m_bridge = new AegisSettingsBridge(m_adblock, m_updater, this);
    connect(m_bridge, &AegisSettingsBridge::navigateRequested, this, &AegisWindow::navigateFromOmnibox);
    connect(m_bridge, &AegisSettingsBridge::clearDataRequested, this, [this]() {
        if (m_profile) {
            m_profile->clearHttpCache();
            m_profile->clearAllVisitedLinks();
            if (m_profile->cookieStore()) m_profile->cookieStore()->deleteAllCookies();
        }
    });

    setupUi();
    setupShortcuts();
    applyThemeStylesheet();
    rebuildBookmarksBar();

    auto* cfg = AegisConfig::instance();
    connect(cfg, &AegisConfig::configChanged, this, [this]() {
        applyThemeStylesheet();
        AegisShields::applyToProfile(m_profile);
        m_bookmarksBar->setVisible(AegisConfig::instance()->showBookmarksBar());
    });
    connect(cfg, &AegisConfig::bookmarksChanged, this, [this]() {
        rebuildBookmarksBar();
        updateBookmarkStar();
    });

    if (startUrl == "aegis://settings") {
        openSettingsTab();
    } else if (!startUrl.isEmpty()) {
        openNewTab(QUrl::fromUserInput(startUrl), true);
    } else {
        openNewTab(QUrl(m_incognito ? "aegis://incognito" : "aegis://newtab"), true);
    }

    if (cfg->autoUpdateEnabled() && !m_incognito) {
        m_updater->checkForUpdates(false);
    }
}

void AegisWindow::setupProfile() {
    if (m_incognito) {
        // Off-the-record RAM-only profile (zero cookies/cache/history written to disk)
        m_profile = new QWebEngineProfile(this);
        m_profile->setHttpCacheType(QWebEngineProfile::MemoryHttpCache);
        m_profile->setPersistentCookiesPolicy(QWebEngineProfile::NoPersistentCookies);
    } else {
        m_profile = new QWebEngineProfile("AegisDefault", this);
        m_profile->setPersistentStoragePath(AegisConfig::instance()->profileDir());
        m_profile->setCachePath(AegisConfig::instance()->profileDir() + "/cache");
        m_profile->setHttpCacheType(QWebEngineProfile::DiskHttpCache);
        m_profile->setPersistentCookiesPolicy(QWebEngineProfile::AllowPersistentCookies);
    }

    // Neutral, privacy-hardened User-Agent without OS/branding leaks
    m_profile->setHttpUserAgent(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");

    m_adblock = new AegisAdblock(this);
    m_profile->setUrlRequestInterceptor(m_adblock);
    connect(m_adblock, &AegisAdblock::requestBlocked, this, [this](const QString&, const QString&) {
        AegisConfig::instance()->incrementBlockedCounter(1);
        if (auto* v = currentView()) {
            m_tabBlockedCounts[v] = m_tabBlockedCounts.value(v, 0) + 1;
            updateNavigationState();
        }
    }, Qt::QueuedConnection);

    m_schemeHandler = new AegisSchemeHandler(m_adblock, this);
    m_profile->installUrlSchemeHandler("aegis", m_schemeHandler);

    AegisShields::applyToProfile(m_profile);
}

void AegisWindow::setupUi() {
    auto* central = new QWidget(this);
    auto* root = new QVBoxLayout(central);
    root->setContentsMargins(0, 0, 0, 0);
    root->setSpacing(0);

    // Row 1: Compact Tab Strip (30px tall)
    m_tabStrip = new QWidget(this);
    m_tabStrip->setObjectName("tabStrip");
    m_tabStrip->setFixedHeight(32);
    auto* stripLay = new QHBoxLayout(m_tabStrip);
    stripLay->setContentsMargins(4, 2, 6, 0);
    stripLay->setSpacing(4);

    m_tabBar = new QTabBar(m_tabStrip);
    m_tabBar->setDocumentMode(true);
    m_tabBar->setTabsClosable(true);
    m_tabBar->setMovable(true);
    m_tabBar->setElideMode(Qt::ElideRight);
    m_tabBar->setExpanding(false);
    m_tabBar->setDrawBase(false);

    auto* btnAddTab = new QToolButton(m_tabStrip);
    btnAddTab->setText("+");
    btnAddTab->setToolTip("New Tab (Ctrl+T)");
    btnAddTab->setFixedSize(26, 24);
    connect(btnAddTab, &QToolButton::clicked, this, [this]() {
        openNewTab(QUrl(m_incognito ? "aegis://incognito" : "aegis://newtab"), true);
    });

    stripLay->addWidget(m_tabBar);
    stripLay->addWidget(btnAddTab);
    stripLay->addStretch(1);
    if (m_incognito) {
        auto* incLbl = new QLabel("INCOGNITO", m_tabStrip);
        incLbl->setObjectName("incognitoBadge");
        stripLay->addWidget(incLbl);
    }

    // Row 2: Compact Navigation Toolbar (34px tall)
    m_toolbar = new QWidget(this);
    m_toolbar->setObjectName("aegisToolbar");
    m_toolbar->setFixedHeight(34);
    auto* navLay = new QHBoxLayout(m_toolbar);
    navLay->setContentsMargins(6, 3, 6, 3);
    navLay->setSpacing(4);

    auto makeNavBtn = [this](const QString& txt, const QString& tip, int w = 26) {
        auto* b = new QToolButton(this);
        b->setText(txt);
        b->setToolTip(tip);
        b->setFixedSize(w, 26);
        return b;
    };

    m_btnBack = makeNavBtn("<", "Back (Alt+Left)");
    m_btnForward = makeNavBtn(">", "Forward (Alt+Right)");
    m_btnReload = makeNavBtn("↻", "Reload (Ctrl+R)");
    m_btnShield = makeNavBtn("Shield 0", "Aegis Shield & uBlock Engine (Click for Settings)", 70);
    m_btnShield->setObjectName("shieldBtn");

    m_urlEdit = new QLineEdit(this);
    m_urlEdit->setObjectName("urlEdit");
    m_urlEdit->setPlaceholderText("Search privately or enter URL...");
    m_urlEdit->setFixedHeight(26);

    m_btnStar = makeNavBtn("☆", "Bookmark this page (Ctrl+D)");
    m_btnMenu = makeNavBtn("☰", "Aegis Menu");

    navLay->addWidget(m_btnBack);
    navLay->addWidget(m_btnForward);
    navLay->addWidget(m_btnReload);
    navLay->addWidget(m_btnShield);
    navLay->addWidget(m_urlEdit, 1);
    navLay->addWidget(m_btnStar);
    navLay->addWidget(m_btnMenu);

    // Row 3: Compact Bookmarks Bar (24px tall)
    m_bookmarksBar = new QWidget(this);
    m_bookmarksBar->setObjectName("bookmarksBar");
    m_bookmarksBar->setFixedHeight(24);
    m_bookmarksLayout = new QHBoxLayout(m_bookmarksBar);
    m_bookmarksLayout->setContentsMargins(8, 1, 8, 1);
    m_bookmarksLayout->setSpacing(4);
    m_bookmarksBar->setVisible(AegisConfig::instance()->showBookmarksBar());

    // Viewport stack
    m_stack = new QStackedWidget(this);

    root->addWidget(m_tabStrip);
    root->addWidget(m_toolbar);
    root->addWidget(m_bookmarksBar);
    root->addWidget(m_stack, 1);
    setCentralWidget(central);

    // Connections
    connect(m_btnBack, &QToolButton::clicked, this, [this]() { if (auto* v = currentView()) v->back(); });
    connect(m_btnForward, &QToolButton::clicked, this, [this]() { if (auto* v = currentView()) v->forward(); });
    connect(m_btnReload, &QToolButton::clicked, this, [this]() { if (auto* v = currentView()) v->reload(); });
    connect(m_btnShield, &QToolButton::clicked, this, &AegisWindow::openSettingsTab);
    connect(m_btnStar, &QToolButton::clicked, this, &AegisWindow::toggleCurrentBookmark);
    connect(m_btnMenu, &QToolButton::clicked, this, &AegisWindow::showMainMenu);

    connect(m_urlEdit, &QLineEdit::returnPressed, this, [this]() {
        navigateFromOmnibox(m_urlEdit->text());
    });

    connect(m_tabBar, &QTabBar::currentChanged, this, [this](int idx) {
        if (idx >= 0 && idx < m_stack->count()) {
            m_stack->setCurrentIndex(idx);
        }
        updateNavigationState();
        updateBookmarkStar();
    });

    connect(m_tabBar, &QTabBar::tabMoved, this, [this](int from, int to) {
        if (QWidget* w = m_stack->widget(from)) {
            m_stack->removeWidget(w);
            m_stack->insertWidget(to, w);
            m_stack->setCurrentIndex(m_tabBar->currentIndex());
        }
    });

    connect(m_tabBar, &QTabBar::tabCloseRequested, this, &AegisWindow::closeTabAt);
}

void AegisWindow::closeTabAt(int idx) {
    if (idx < 0 || idx >= m_stack->count()) return;
    if (auto* v = qobject_cast<QWebEngineView*>(m_stack->widget(idx))) {
        if (v->url().isValid() && v->url().scheme() != "aegis") {
            m_closedTabs.push(v->url());
        }
        m_tabBlockedCounts.remove(v);
        m_stack->removeWidget(v);
        m_tabBar->removeTab(idx);
        v->deleteLater();
    }
    if (m_tabBar->count() == 0) {
        close();
    } else {
        m_stack->setCurrentIndex(m_tabBar->currentIndex());
        updateNavigationState();
        updateBookmarkStar();
    }
}

void AegisWindow::setupShortcuts() {
    auto bind = [this](const QKeySequence& ks, auto fn) {
        auto* sc = new QShortcut(ks, this);
        connect(sc, &QShortcut::activated, this, fn);
    };
    bind(QKeySequence("Ctrl+T"), [this]() { openNewTab(QUrl(m_incognito ? "aegis://incognito" : "aegis://newtab"), true); });
    bind(QKeySequence("Ctrl+W"), [this]() { closeTabAt(m_tabBar->currentIndex()); });
    bind(QKeySequence("Ctrl+Shift+N"), [this]() { openIncognitoWindow(); });
    bind(QKeySequence("Ctrl+L"), [this]() { m_urlEdit->setFocus(); m_urlEdit->selectAll(); });
    bind(QKeySequence("Ctrl+R"), [this]() { if (auto* v = currentView()) v->reload(); });
    bind(QKeySequence("F5"), [this]() { if (auto* v = currentView()) v->reload(); });
    bind(QKeySequence("Ctrl+D"), [this]() { toggleCurrentBookmark(); });
    bind(QKeySequence("Ctrl+Shift+B"), [this]() {
        const bool next = !AegisConfig::instance()->showBookmarksBar();
        QJsonObject p; p["showBookmarksBar"] = next;
        AegisConfig::instance()->applyJsonPatch(p);
    });
    bind(QKeySequence("Ctrl+,"), [this]() { openSettingsTab(); });
    bind(QKeySequence("Ctrl+Shift+T"), [this]() {
        if (!m_closedTabs.isEmpty()) openNewTab(m_closedTabs.pop(), true);
    });
    bind(QKeySequence("Ctrl+Tab"), [this]() {
        if (m_tabBar->count() > 1) {
            m_tabBar->setCurrentIndex((m_tabBar->currentIndex() + 1) % m_tabBar->count());
        }
    });
}

void AegisWindow::applyThemeStylesheet() {
    const auto p = AegisConfig::instance()->palette(m_incognito);
    const QString qss = QStringLiteral(R"QSS(
      QMainWindow { background: %1; color: %7; }
      #tabStrip { background: %1; border-bottom: 1px solid %6; }
      #aegisToolbar { background: %2; border-bottom: 1px solid %6; }
      #bookmarksBar { background: %2; border-bottom: 1px solid %6; }
      QToolButton {
        background: transparent; color: %7; border: none;
        border-radius: 6px; font-weight: 600; font-size: 12px; padding: 1px 6px;
      }
      QToolButton:hover { background: %4; }
      QToolButton:disabled { color: %8; }
      #shieldBtn {
        background: %11; color: %12; border-radius: 6px; font-size: 11px; font-weight: 700;
      }
      #shieldBtn:hover { background: %9; color: #FFFFFF; }
      #urlEdit {
        background: %5; color: %7; border: 1px solid %6;
        border-radius: 7px; padding: 0 10px; font-size: 12.5px;
      }
      #urlEdit:focus { border-color: %9; }
      #incognitoBadge {
        background: %11; color: %12; border-radius: 5px;
        padding: 2px 7px; font-size: 10px; font-weight: 800;
      }
      QTabBar { background: transparent; }
      QTabBar::tab {
        background: %3; color: %8; border: none; border-top-left-radius: 7px; border-top-right-radius: 7px;
        margin-right: 3px; padding: 4px 10px; min-width: 110px; max-width: 210px; height: 22px;
        font-size: 11.5px; font-weight: 600;
      }
      QTabBar::tab:selected { background: %2; color: %7; border-top: 2px solid %9; }
      QTabBar::tab:hover:!selected { background: %4; color: %7; }
    )QSS")
        .arg(p.windowBg, p.toolbarBg, p.tabBg, p.tabActiveBg, p.inputBg, p.border, p.text, p.textMuted)
        .arg(p.accent, p.accentHover, p.badgeBg, p.badgeText);

    setStyleSheet(qss);
}

void AegisWindow::rebuildBookmarksBar() {
    while (QLayoutItem* item = m_bookmarksLayout->takeAt(0)) {
        if (item->widget()) item->widget()->deleteLater();
        delete item;
    }

    for (const auto& bm : AegisConfig::instance()->bookmarks()) {
        auto* btn = new QToolButton(m_bookmarksBar);
        btn->setText(bm.title);
        btn->setToolTip(bm.url);
        btn->setFixedHeight(20);
        btn->setContextMenuPolicy(Qt::CustomContextMenu);
        connect(btn, &QToolButton::clicked, this, [this, url = bm.url]() {
            if (auto* v = currentView()) v->setUrl(QUrl(url));
        });
        connect(btn, &QToolButton::customContextMenuRequested, this, [this, btn, url = bm.url](const QPoint& pos) {
            QMenu menu(this);
            menu.addAction("Open in New Tab", [this, url]() { openNewTab(QUrl(url), true); });
            menu.addAction("Remove Bookmark", [url]() { AegisConfig::instance()->removeBookmark(url); });
            menu.exec(btn->mapToGlobal(pos));
        });
        m_bookmarksLayout->addWidget(btn);
    }
    m_bookmarksLayout->addStretch(1);
}

void AegisWindow::openNewTab(const QUrl& url, bool switchTo) {
    auto* view = new QWebEngineView(m_stack);
    auto* page = new AegisWebPage(m_profile, view);
    view->setPage(page);

    auto* channel = new QWebChannel(page);
    channel->registerObject(QStringLiteral("aegisBridge"), m_bridge);
    page->setWebChannel(channel);

    m_tabBlockedCounts[view] = 0;

    connect(page, &AegisWebPage::addonFirewallBlocked, this, [](const QString& addonId, const QString& blockedUrl) {
        const QUrl u(blockedUrl);
        AegisConfig::instance()->recordAddonBlocked(addonId, u.host().isEmpty() ? blockedUrl : u.host());
    });
    connect(page, &AegisWebPage::newTabRequested, this, [this](const QUrl& u) {
        openNewTab(u, true);
    });

    const int idx = m_stack->addWidget(view);
    m_tabBar->addTab("New Tab");

    connect(view, &QWebEngineView::titleChanged, this, [this, view](const QString& title) {
        const int i = m_stack->indexOf(view);
        if (i >= 0) m_tabBar->setTabText(i, title.isEmpty() ? "Aegis" : title.left(28));
    });
    connect(view, &QWebEngineView::urlChanged, this, [this, view](const QUrl& u) {
        if (u.scheme() != "aegis") m_tabBlockedCounts[view] = 0;
        if (view == currentView()) {
            updateNavigationState();
            updateBookmarkStar();
        }
    });
    connect(view, &QWebEngineView::iconChanged, this, [this, view](const QIcon& ic) {
        const int i = m_stack->indexOf(view);
        if (i >= 0 && !ic.isNull()) m_tabBar->setTabIcon(i, ic);
    });
    connect(view, &QWebEngineView::loadFinished, this, [this, view](bool) {
        if (view == currentView()) updateNavigationState();
    });

    const QUrl target = url.isValid() && !url.isEmpty()
        ? url
        : QUrl(m_incognito ? "aegis://incognito" : "aegis://newtab");
    view->setUrl(target);

    if (switchTo) {
        m_tabBar->setCurrentIndex(idx);
        m_stack->setCurrentIndex(idx);
    }
}

void AegisWindow::openSettingsTab() {
    for (int i = 0; i < m_stack->count(); ++i) {
        if (auto* v = qobject_cast<QWebEngineView*>(m_stack->widget(i))) {
            if (v->url().toString() == "aegis://settings") {
                m_tabBar->setCurrentIndex(i);
                m_stack->setCurrentIndex(i);
                return;
            }
        }
    }
    openNewTab(QUrl("aegis://settings"), true);
}

void AegisWindow::navigateFromOmnibox(const QString& rawInput) {
    const QString text = rawInput.trimmed();
    if (text.isEmpty()) return;

    QUrl target;
    if (text.startsWith("aegis://", Qt::CaseInsensitive)
        || text.startsWith("http://", Qt::CaseInsensitive)
        || text.startsWith("https://", Qt::CaseInsensitive)) {
        target = QUrl(text);
    } else if (!text.contains(' ') && (text.contains('.') || text.startsWith("localhost"))) {
        target = QUrl::fromUserInput(text);
    } else {
        target = QUrl(AegisConfig::instance()->buildSearchUrl(text));
    }

    if (auto* v = currentView()) {
        v->setUrl(target);
        v->setFocus();
    }
}

void AegisWindow::updateNavigationState() {
    auto* v = currentView();
    if (!v) return;
    m_btnBack->setEnabled(v->history()->canGoBack());
    m_btnForward->setEnabled(v->history()->canGoForward());
    if (!m_urlEdit->hasFocus()) {
        const QString u = v->url().toString();
        m_urlEdit->setText((u == "aegis://newtab" || u == "aegis://incognito") ? QString() : u);
    }
    const int blocked = m_tabBlockedCounts.value(v, 0);
    m_btnShield->setText(QString("Shield %1").arg(blocked));
}

void AegisWindow::updateBookmarkStar() {
    auto* v = currentView();
    if (!v) return;
    const bool marked = AegisConfig::instance()->isBookmarked(v->url().toString());
    m_btnStar->setText(marked ? "★" : "☆");
}

void AegisWindow::toggleCurrentBookmark() {
    auto* v = currentView();
    if (!v) return;
    const QString u = v->url().toString();
    if (u.isEmpty() || u.startsWith("aegis://")) return;
    if (AegisConfig::instance()->isBookmarked(u)) {
        AegisConfig::instance()->removeBookmark(u);
    } else {
        AegisConfig::instance()->addBookmark(v->title(), u);
    }
}

void AegisWindow::openIncognitoWindow() {
    auto* win = new AegisWindow(true);
    win->setAttribute(Qt::WA_DeleteOnClose);
    win->show();
}

void AegisWindow::showMainMenu() {
    QMenu menu(this);
    menu.addAction("New Tab (Ctrl+T)", [this]() {
        openNewTab(QUrl(m_incognito ? "aegis://incognito" : "aegis://newtab"), true);
    });
    menu.addAction("New Incognito Window (Ctrl+Shift+N)", [this]() { openIncognitoWindow(); });
    menu.addSeparator();
    auto* bmAct = menu.addAction("Show Bookmarks Bar (Ctrl+Shift+B)");
    bmAct->setCheckable(true);
    bmAct->setChecked(AegisConfig::instance()->showBookmarksBar());
    connect(bmAct, &QAction::triggered, this, [](bool checked) {
        QJsonObject p; p["showBookmarksBar"] = checked;
        AegisConfig::instance()->applyJsonPatch(p);
    });
    menu.addAction("Settings & Firewall (Ctrl+,)", [this]() { openSettingsTab(); });
    menu.addAction("Check for Updates", [this]() {
        m_updater->checkForUpdates(true);
        openSettingsTab();
    });
    menu.addSeparator();
    menu.addAction("Quit Aegis", qApp, &QApplication::quit);
    menu.exec(m_btnMenu->mapToGlobal(QPoint(0, m_btnMenu->height())));
}

QWebEngineView* AegisWindow::currentView() const {
    return qobject_cast<QWebEngineView*>(m_stack ? m_stack->currentWidget() : nullptr);
}
