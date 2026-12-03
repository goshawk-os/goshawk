#pragma once

#include <QMainWindow>
#include <QTabBar>
#include <QStackedWidget>
#include <QLineEdit>
#include <QToolButton>
#include <QWidget>
#include <QHBoxLayout>
#include <QWebEngineProfile>
#include <QWebEngineView>
#include <QWebEnginePage>
#include <QWebChannel>
#include <QStack>
#include <QHash>
#include <QAction>

class AegisAdblock;
class AegisUpdater;
class AegisSchemeHandler;

class AegisSettingsBridge : public QObject {
    Q_OBJECT
public:
    explicit AegisSettingsBridge(AegisAdblock* adblock, AegisUpdater* updater, QObject* parent = nullptr);

    Q_INVOKABLE QString getState() const;
    Q_INVOKABLE void updateConfig(const QString& jsonPatch);
    Q_INVOKABLE void setAddonPolicy(const QString& id, const QString& policy, const QString& allowCsv, bool enabled);
    Q_INVOKABLE void refreshFilters();
    Q_INVOKABLE void checkUpdates();
    Q_INVOKABLE void clearBrowsingData();
    Q_INVOKABLE void navigateInput(const QString& text);

signals:
    void stateChanged();
    void clearDataRequested();
    void navigateRequested(const QString& text);

private:
    AegisAdblock* m_adblock = nullptr;
    AegisUpdater* m_updater = nullptr;
};

class AegisWebPage : public QWebEnginePage {
    Q_OBJECT
public:
    explicit AegisWebPage(QWebEngineProfile* profile, QObject* parent = nullptr);

signals:
    void addonFirewallBlocked(const QString& addonId, const QString& url);
    void newTabRequested(const QUrl& url);

protected:
    void javaScriptConsoleMessage(JavaScriptConsoleMessageLevel level,
                                  const QString& message,
                                  int lineNumber,
                                  const QString& sourceID) override;
    QWebEnginePage* createWindow(WebWindowType type) override;
};

class AegisWindow : public QMainWindow {
    Q_OBJECT
public:
    explicit AegisWindow(bool incognito = false, const QString& startUrl = QString(), QWidget* parent = nullptr);

    void openNewTab(const QUrl& url = QUrl(), bool switchTo = true);
    void openSettingsTab();
    void navigateFromOmnibox(const QString& rawInput);

private:
    void setupProfile();
    void setupUi();
    void setupShortcuts();
    void applyThemeStylesheet();
    void rebuildBookmarksBar();
    void updateNavigationState();
    void updateBookmarkStar();
    void toggleCurrentBookmark();
    void showMainMenu();
    void openIncognitoWindow();
    void closeTabAt(int idx);

    QWebEngineView* currentView() const;

    bool m_incognito = false;
    QWebEngineProfile* m_profile = nullptr;
    AegisAdblock* m_adblock = nullptr;
    AegisSchemeHandler* m_schemeHandler = nullptr;
    AegisUpdater* m_updater = nullptr;
    AegisSettingsBridge* m_bridge = nullptr;

    QWidget* m_tabStrip = nullptr;
    QTabBar* m_tabBar = nullptr;
    QStackedWidget* m_stack = nullptr;
    QWidget* m_toolbar = nullptr;
    QWidget* m_bookmarksBar = nullptr;
    QHBoxLayout* m_bookmarksLayout = nullptr;

    QToolButton* m_btnBack = nullptr;
    QToolButton* m_btnForward = nullptr;
    QToolButton* m_btnReload = nullptr;
    QToolButton* m_btnShield = nullptr;
    QLineEdit* m_urlEdit = nullptr;
    QToolButton* m_btnStar = nullptr;
    QToolButton* m_btnMenu = nullptr;

    QHash<QWebEngineView*, int> m_tabBlockedCounts;
    QStack<QUrl> m_closedTabs;
};
