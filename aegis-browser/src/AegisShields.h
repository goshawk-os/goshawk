#pragma once

#include <QWebEngineProfile>
#include <QString>

class AegisShields {
public:
    static void applyToProfile(QWebEngineProfile* profile);
    static QString buildAntiFingerprintScript();
    static QString buildCosmeticHideScript();
    static QString buildAddonFirewallScript();
};
