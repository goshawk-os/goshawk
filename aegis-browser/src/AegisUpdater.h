#pragma once

#include <QObject>
#include <QNetworkAccessManager>
#include <QString>

class AegisUpdater : public QObject {
    Q_OBJECT
public:
    explicit AegisUpdater(QObject* parent = nullptr);

    void checkForUpdates(bool userInitiated = false);
    QString latestVersion() const { return m_latestVersion; }
    QString downloadUrl() const { return m_downloadUrl; }
    QString statusMessage() const { return m_statusMessage; }
    bool updateAvailable() const { return m_updateAvailable; }

signals:
    void updateStatusChanged(bool available, const QString& latestVersion,
                             const QString& downloadUrl, const QString& message);

private:
    static bool isNewerVersion(const QString& remote, const QString& local);

    QNetworkAccessManager* m_nam = nullptr;
    QString m_latestVersion;
    QString m_downloadUrl;
    QString m_statusMessage = "Up to date";
    bool m_updateAvailable = false;
};
