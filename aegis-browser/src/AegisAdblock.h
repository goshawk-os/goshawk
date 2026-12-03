#pragma once

#include <QObject>
#include <QReadWriteLock>
#include <QSet>
#include <QString>
#include <QStringList>
#include <QWebEngineUrlRequestInterceptor>
#include <QNetworkAccessManager>
#include <atomic>

class AegisAdblock : public QWebEngineUrlRequestInterceptor {
    Q_OBJECT
public:
    explicit AegisAdblock(QObject* parent = nullptr);

    void interceptRequest(QWebEngineUrlRequestInfo& info) override;

    int ruleCount() const;
    QString lastUpdatedText() const;

    void reloadListsFromDisk();
    void updateFilterListsAsync();

signals:
    void requestBlocked(const QString& host, const QString& firstPartyHost);
    void filterListsUpdated(int totalRules);

private:
    void loadBuiltInCoreRules();
    void parseFilterFile(const QString& path,
                         QSet<QString>& blockedDomains,
                         QSet<QString>& thirdPartyDomains,
                         QSet<QString>& allowDomains,
                         QStringList& urlSubstrings);
    static bool hostMatchesSet(const QString& host, const QSet<QString>& set);
    static QString registrableHost(const QString& host);

    mutable QReadWriteLock m_lock;
    QSet<QString> m_blockedDomains;
    QSet<QString> m_thirdPartyDomains;
    QSet<QString> m_allowDomains;
    QSet<QString> m_telemetryDomains;
    QStringList m_urlSubstrings;
    QSet<QString> m_trackingParams;
    QString m_lastUpdated;

    QNetworkAccessManager* m_nam = nullptr;
    int m_pendingDownloads = 0;
};
