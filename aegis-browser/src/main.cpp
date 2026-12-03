#include "AegisWindow.h"
#include "AegisConfig.h"

#include <QApplication>
#include <QCommandLineParser>
#include <QWebEngineUrlScheme>

int main(int argc, char* argv[]) {
    // Strip Chromium/Google background telemetry, crash reporting, autofill cloud & WebRTC IP leaks
    const QByteArray existingFlags = qgetenv("QTWEBENGINE_CHROMIUM_FLAGS");
    const QByteArray privacyFlags =
        "--disable-background-networking "
        "--disable-sync "
        "--disable-breakpad "
        "--disable-crash-reporter "
        "--disable-component-update "
        "--disable-domain-reliability "
        "--disable-features=AutofillServerCommunication,MediaRouter,OptimizationHints,InterestFeedContentSuggestions,Translate "
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp "
        "--enable-gpu-rasterization "
        "--enable-zero-copy";
    qputenv("QTWEBENGINE_CHROMIUM_FLAGS",
            existingFlags.isEmpty() ? privacyFlags : (existingFlags + " " + privacyFlags));

    // Must register custom aegis:// scheme BEFORE QApplication initialization
    QWebEngineUrlScheme scheme("aegis");
    scheme.setSyntax(QWebEngineUrlScheme::Syntax::Host);
    scheme.setFlags(QWebEngineUrlScheme::SecureScheme
                    | QWebEngineUrlScheme::LocalAccessAllowed
                    | QWebEngineUrlScheme::ContentSecurityPolicyIgnored);
    QWebEngineUrlScheme::registerScheme(scheme);

    QApplication app(argc, argv);
    app.setApplicationName("Aegis Browser");
    app.setOrganizationName("Goshawk OS");
    app.setApplicationVersion(QStringLiteral(AEGIS_VERSION_STR));

    QCommandLineParser parser;
    parser.setApplicationDescription("Aegis Private Browser — Native Qt6 WebEngine");
    parser.addHelpOption();
    parser.addVersionOption();

    QCommandLineOption incOpt({"i", "incognito"}, "Launch in zero-trace Incognito mode.");
    QCommandLineOption settingsOpt({"s", "settings"}, "Open directly to Aegis Settings & Firewall.");
    parser.addOption(incOpt);
    parser.addOption(settingsOpt);
    parser.addPositionalArgument("url", "Optional URL to open.");
    parser.process(app);

    const bool incognito = parser.isSet(incOpt);
    QString startUrl;
    if (parser.isSet(settingsOpt)) {
        startUrl = "aegis://settings";
    } else if (!parser.positionalArguments().isEmpty()) {
        startUrl = parser.positionalArguments().first();
    }

    // Initialize config singleton
    AegisConfig::instance();

    AegisWindow win(incognito, startUrl);
    win.show();

    return app.exec();
}
