#pragma once

#include <QObject>
#include <QString>
#include <QStringList>
#include <QVector>
#include <QJsonObject>

struct AegisThemePalette {
    QString id;
    QString name;
    bool isDark;
    QString windowBg;
    QString toolbarBg;
    QString tabBg;
    QString tabActiveBg;
    QString inputBg;
    QString border;
    QString text;
    QString textMuted;
    QString accent;
    QString accentHover;
    QString badgeBg;
    QString badgeText;
    int radius;
};

struct AegisBookmark {
    QString title;
    QString url;
};

struct AegisAddonRule {
    QString id;
    QString name;
    QString description;
    bool enabled = true;
    // "block_all" | "localhost_only" | "allowlist" | "allow_all"
    QString policy = "block_all";
    QStringList allowlist;
    QString scriptCode;
    int blockedCount = 0;
};

struct AegisSearchEngine {
    QString id;
    QString name;
    QString queryUrl; // contains %s
    QString homepage;
};

class AegisConfig : public QObject {
    Q_OBJECT
public:
    explicit AegisConfig(QObject* parent = nullptr);

    static AegisConfig* instance();

    QString dataDir() const { return m_dataDir; }
    QString profileDir() const { return m_dataDir + "/profile"; }
    QString filtersDir() const { return m_dataDir + "/filters"; }
    QString settingsPath() const { return m_dataDir + "/settings.json"; }

    // Theme
    QString themeMode() const { return m_themeMode; } // "auto", "goshawk-dark", "goshawk-light", "coast-dark", "coast-light"
    QString resolvedThemeId() const;
    AegisThemePalette palette(bool incognito = false) const;

    // UI
    bool showBookmarksBar() const { return m_showBookmarksBar; }
    QString searchEngineId() const { return m_searchEngineId; }
    QVector<AegisSearchEngine> searchEngines() const;
    AegisSearchEngine activeSearchEngine() const;
    QString buildSearchUrl(const QString& query) const;

    // Privacy & Shields
    bool adblockEnabled() const { return m_adblockEnabled; }
    bool cosmeticFiltering() const { return m_cosmeticFiltering; }
    QString fingerprintMode() const { return m_fingerprintMode; } // "balanced" | "strict" | "minimal"
    bool disableWebGL() const { return m_disableWebGL; }
    bool blockThirdPartyCookies() const { return m_blockThirdPartyCookies; }
    bool stripTrackingParams() const { return m_stripTrackingParams; }
    bool sendGpc() const { return m_sendGpc; }
    bool autoUpdateEnabled() const { return m_autoUpdateEnabled; }
    qint64 totalBlockedLifetime() const { return m_totalBlockedLifetime; }

    // Bookmarks & Add-on Firewall
    QVector<AegisBookmark> bookmarks() const { return m_bookmarks; }
    QVector<AegisAddonRule> addons() const { return m_addons; }
    QStringList firewallLog() const { return m_firewallLog; }

    // Mutators
    void load();
    void save();
    void applyJsonPatch(const QJsonObject& patch);
    QJsonObject toJson() const;

    void addBookmark(const QString& title, const QString& url);
    void removeBookmark(const QString& url);
    bool isBookmarked(const QString& url) const;

    void setAddonPolicy(const QString& id, const QString& policy, const QStringList& allowlist, bool enabled);
    void recordAddonBlocked(const QString& addonId, const QString& domain);
    void incrementBlockedCounter(int delta = 1);

    static QString detectOsThemeId();

signals:
    void configChanged();
    void bookmarksChanged();
    void addonsChanged();
    void statsChanged();

private:
    void initDefaults();
    void initDefaultAddons();

    QString m_dataDir;
    QString m_themeMode = "auto";
    bool m_showBookmarksBar = true;
    QString m_searchEngineId = "duckduckgo";

    bool m_adblockEnabled = true;
    bool m_cosmeticFiltering = true;
    QString m_fingerprintMode = "balanced";
    bool m_disableWebGL = false;
    bool m_blockThirdPartyCookies = true;
    bool m_stripTrackingParams = true;
    bool m_sendGpc = true;
    bool m_autoUpdateEnabled = true;
    qint64 m_totalBlockedLifetime = 0;

    QVector<AegisBookmark> m_bookmarks;
    QVector<AegisAddonRule> m_addons;
    QStringList m_firewallLog;
};
