#pragma once

#include <QWebEngineUrlSchemeHandler>
#include <QWebEngineUrlRequestJob>

class AegisAdblock;

class AegisSchemeHandler : public QWebEngineUrlSchemeHandler {
    Q_OBJECT
public:
    explicit AegisSchemeHandler(AegisAdblock* adblock, QObject* parent = nullptr);

    void requestStarted(QWebEngineUrlRequestJob* job) override;

private:
    QByteArray renderNewTabHtml(bool incognito) const;
    QByteArray renderSettingsHtml() const;

    AegisAdblock* m_adblock = nullptr;
};
