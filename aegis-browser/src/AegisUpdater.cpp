#include "AegisUpdater.h"

#include <QJsonDocument>
#include <QJsonObject>
#include <QNetworkReply>
#include <QNetworkRequest>
#include <QVersionNumber>

AegisUpdater::AegisUpdater(QObject* parent) : QObject(parent) {
    m_nam = new QNetworkAccessManager(this);
}

bool AegisUpdater::isNewerVersion(const QString& remote, const QString& local) {
    QString r = remote.trimmed();
    QString l = local.trimmed();
    if (r.startsWith('v') || r.startsWith('V')) r = r.mid(1);
    if (l.startsWith('v') || l.startsWith('V')) l = l.mid(1);
    return QVersionNumber::compare(QVersionNumber::fromString(r), QVersionNumber::fromString(l)) > 0;
}

void AegisUpdater::checkForUpdates(bool userInitiated) {
    m_statusMessage = "Checking for updates...";
    emit updateStatusChanged(m_updateAvailable, m_latestVersion, m_downloadUrl, m_statusMessage);

    QNetworkRequest req(QUrl("https://downloads.goshawk-os.com/aegis/latest.json"));
    req.setHeader(QNetworkRequest::UserAgentHeader, "AegisBrowser/" AEGIS_VERSION_STR);
    req.setTransferTimeout(8000);

    QNetworkReply* reply = m_nam->get(req);
    connect(reply, &QNetworkReply::finished, this, [this, reply, userInitiated]() {
        reply->deleteLater();
        if (reply->error() != QNetworkReply::NoError) {
            m_statusMessage = userInitiated
                ? QStringLiteral("Current build v%1 (update feed unreachable)").arg(AEGIS_VERSION_STR)
                : QStringLiteral("v%1").arg(AEGIS_VERSION_STR);
            emit updateStatusChanged(false, AEGIS_VERSION_STR, QString(), m_statusMessage);
            return;
        }
        const QJsonDocument doc = QJsonDocument::fromJson(reply->readAll());
        if (!doc.isObject()) {
            m_statusMessage = QStringLiteral("Up to date (v%1)").arg(AEGIS_VERSION_STR);
            emit updateStatusChanged(false, AEGIS_VERSION_STR, QString(), m_statusMessage);
            return;
        }
        const QJsonObject obj = doc.object();
        const QString ver = obj.value("version").toString(AEGIS_VERSION_STR);
#if defined(Q_OS_WIN)
        const QString dl = obj.value("windowsUrl").toString("https://goshawk-os.com/download");
#else
        const QString dl = obj.value("linuxUrl").toString("https://goshawk-os.com/download");
#endif
        m_latestVersion = ver;
        m_downloadUrl = dl;
        m_updateAvailable = isNewerVersion(ver, AEGIS_VERSION_STR);
        m_statusMessage = m_updateAvailable
            ? QStringLiteral("Update available: v%1").arg(ver)
            : QStringLiteral("Aegis v%1 is up to date").arg(AEGIS_VERSION_STR);
        emit updateStatusChanged(m_updateAvailable, m_latestVersion, m_downloadUrl, m_statusMessage);
    });
}
