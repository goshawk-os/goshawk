#include "AegisConfig.h"

#include <QCoreApplication>
#include <QDateTime>
#include <QDir>
#include <QFile>
#include <QJsonArray>
#include <QJsonDocument>
#include <QSettings>
#include <QStandardPaths>
#include <QTextStream>
#include <QUrl>

static AegisConfig* s_instance = nullptr;

AegisConfig* AegisConfig::instance() {
    if (!s_instance) {
        s_instance = new AegisConfig(qApp);
    }
    return s_instance;
}

AegisConfig::AegisConfig(QObject* parent) : QObject(parent) {
    // Support portable mode if portable.flag or AegisData exists beside binary
    const QString appDir = QCoreApplication::applicationDirPath();
    if (QFile::exists(appDir + "/portable.flag") || QDir(appDir + "/AegisData").exists()) {
        m_dataDir = appDir + "/AegisData";
    } else {
        m_dataDir = QStandardPaths::writableLocation(QStandardPaths::AppDataLocation);
        if (m_dataDir.isEmpty()) {
            m_dataDir = QDir::homePath() + "/.config/aegis-browser";
        }
    }
    QDir().mkpath(m_dataDir);
    QDir().mkpath(profileDir());
    QDir().mkpath(filtersDir());

    initDefaults();
    load();
}

void AegisConfig::initDefaults() {
    m_bookmarks = {
        {"Goshawk OS", "https://goshawk-os.com"},
        {"DuckDuckGo", "https://duckduckgo.com"},
        {"Startpage", "https://www.startpage.com"},
        {"Brave Search", "https://search.brave.com"},
        {"Wikipedia", "https://www.wikipedia.org"},
    };
    initDefaultAddons();
}

void AegisConfig::initDefaultAddons() {
    m_addons = {
        {
            "aegis-ublock-cosmetic",
            "uBlock Cosmetic Cleaner",
            "Hides ad banners, sponsored boxes, and cookie popups locally without network access.",
            true,
            "block_all",
            {},
            "/* Native cosmetic cleaner active via AegisShields */",
            0
        },
        {
            "aegis-dark-reader",
            "Aegis Smart Dark Pages",
            "Applies low-eye-strain dark styling on bright pages. Needs zero internet access.",
            false,
            "block_all",
            {},
            "(function(){if(document.documentElement){document.documentElement.style.filter='invert(0.92) hue-rotate(180deg)';}})();",
            0
        },
        {
            "aegis-privacy-redirect",
            "Tracking Link Cleaner",
            "Strips redirect wrappers and cleans outbound hyperlinks on click.",
            true,
            "block_all",
            {},
            "(function(){document.addEventListener('click',function(e){var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;try{var u=new URL(a.href);['fbclid','gclid','utm_source','utm_medium','utm_campaign','utm_term','utm_content','si','mc_eid'].forEach(function(k){u.searchParams.delete(k);});a.href=u.toString();}catch(_){}},true);})();",
            0
        },
        {
            "aegis-sponsor-guard",
            "Sponsor & Paywall Guard",
            "Skips embedded promotional overlays. Restricted to allowlisted API domains only.",
            true,
            "allowlist",
            {"sponsor.ajay.app"},
            "/* Optional allowlist-guarded helper */",
            0
        }
    };
}

QString AegisConfig::detectOsThemeId() {
#if defined(Q_OS_LINUX)
    // Read Goshawk OS / KDE Plasma active color scheme from ~/.config/kdeglobals
    const QString kdeGlobals = QDir::homePath() + "/.config/kdeglobals";
    QFile f(kdeGlobals);
    if (f.open(QIODevice::ReadOnly | QIODevice::Text)) {
        QTextStream in(&f);
        while (!in.atEnd()) {
            const QString line = in.readLine().trimmed();
            if (line.startsWith("ColorScheme=")) {
                const QString val = line.mid(QString("ColorScheme=").length()).trimmed();
                if (val.compare("GoshawkCoastDark", Qt::CaseInsensitive) == 0) return "coast-dark";
                if (val.compare("GoshawkCoastLight", Qt::CaseInsensitive) == 0) return "coast-light";
                if (val.contains("Light", Qt::CaseInsensitive) || val.contains("Dove", Qt::CaseInsensitive)) {
                    return "goshawk-light";
                }
                return "goshawk-dark";
            }
        }
    }
    return "goshawk-dark";
#elif defined(Q_OS_WIN)
    QSettings reg("HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize",
                  QSettings::NativeFormat);
    const int appsLight = reg.value("AppsUseLightTheme", 0).toInt();
    return appsLight == 1 ? "goshawk-light" : "goshawk-dark";
#else
    return "goshawk-dark";
#endif
}

QString AegisConfig::resolvedThemeId() const {
    if (m_themeMode == "auto" || m_themeMode.isEmpty()) {
        return detectOsThemeId();
    }
    return m_themeMode;
}

AegisThemePalette AegisConfig::palette(bool incognito) const {
    if (incognito) {
        return {
            "incognito", "Aegis Incognito", true,
            "#110B1F", "#170F2B", "#1E1438", "#2B1E4E",
            "#0D0818", "#35265E", "#F5F3FF", "#A78BFA",
            "#A855F7", "#C084FC", "#2B1B52", "#D8B4FE", 8
        };
    }
    const QString id = resolvedThemeId();
    if (id == "goshawk-light") {
        return {
            "goshawk-light", "Goshawk Light", false,
            "#EEF2F7", "#F8FAFC", "#E2E8F0", "#FFFFFF",
            "#FFFFFF", "#CBD5E1", "#0F172A", "#475569",
            "#0284C7", "#0369A1", "#E0F2FE", "#0369A1", 8
        };
    }
    if (id == "coast-dark") {
        return {
            "coast-dark", "Goshawk Coast Dark", true,
            "#0A1322", "#0F1B2E", "#13223A", "#1C2E4A",
            "#08101E", "#233654", "#F1F5F9", "#94A3B8",
            "#38BDF8", "#7DD3FC", "#0F2942", "#7DD3FC", 10
        };
    }
    if (id == "coast-light") {
        return {
            "coast-light", "Goshawk Coast Light", false,
            "#EBF3FA", "#F5F9FD", "#DCE8F4", "#FFFFFF",
            "#FFFFFF", "#C3D6E8", "#0C1B2E", "#4A617A",
            "#0A84FF", "#006EE6", "#DBEAFE", "#1D4ED8", 10
        };
    }
    // Default: goshawk-dark
    return {
        "goshawk-dark", "Goshawk Dark", true,
        "#090C12", "#0F141E", "#141B29", "#1B2436",
        "#0A0E16", "#232E42", "#F1F5F9", "#94A3B8",
        "#0A84FF", "#2B96FF", "#102847", "#38BDF8", 8
    };
}

QVector<AegisSearchEngine> AegisConfig::searchEngines() const {
    return {
        {"duckduckgo", "DuckDuckGo", "https://duckduckgo.com/?q=%s", "https://duckduckgo.com"},
        {"startpage", "Startpage", "https://www.startpage.com/sp/search?query=%s", "https://www.startpage.com"},
        {"brave", "Brave Search", "https://search.brave.com/search?q=%s", "https://search.brave.com"},
        {"qwant", "Qwant", "https://www.qwant.com/?q=%s", "https://www.qwant.com"},
        {"kagi", "Kagi", "https://kagi.com/search?q=%s", "https://kagi.com"},
    };
}

AegisSearchEngine AegisConfig::activeSearchEngine() const {
    for (const auto& eng : searchEngines()) {
        if (eng.id == m_searchEngineId) return eng;
    }
    return searchEngines().first();
}

QString AegisConfig::buildSearchUrl(const QString& query) const {
    const QString encoded = QString::fromUtf8(QUrl::toPercentEncoding(query.trimmed()));
    QString tpl = activeSearchEngine().queryUrl;
    return tpl.replace("%s", encoded);
}

void AegisConfig::load() {
    QFile f(settingsPath());
    if (!f.open(QIODevice::ReadOnly)) return;
    const QJsonDocument doc = QJsonDocument::fromJson(f.readAll());
    if (!doc.isObject()) return;
    const QJsonObject obj = doc.object();

    if (obj.contains("themeMode")) m_themeMode = obj.value("themeMode").toString("auto");
    if (obj.contains("showBookmarksBar")) m_showBookmarksBar = obj.value("showBookmarksBar").toBool(true);
    if (obj.contains("searchEngineId")) m_searchEngineId = obj.value("searchEngineId").toString("duckduckgo");
    if (obj.contains("adblockEnabled")) m_adblockEnabled = obj.value("adblockEnabled").toBool(true);
    if (obj.contains("cosmeticFiltering")) m_cosmeticFiltering = obj.value("cosmeticFiltering").toBool(true);
    if (obj.contains("fingerprintMode")) m_fingerprintMode = obj.value("fingerprintMode").toString("balanced");
    if (obj.contains("disableWebGL")) m_disableWebGL = obj.value("disableWebGL").toBool(false);
    if (obj.contains("blockThirdPartyCookies")) m_blockThirdPartyCookies = obj.value("blockThirdPartyCookies").toBool(true);
    if (obj.contains("stripTrackingParams")) m_stripTrackingParams = obj.value("stripTrackingParams").toBool(true);
    if (obj.contains("sendGpc")) m_sendGpc = obj.value("sendGpc").toBool(true);
    if (obj.contains("autoUpdateEnabled")) m_autoUpdateEnabled = obj.value("autoUpdateEnabled").toBool(true);
    if (obj.contains("totalBlockedLifetime")) m_totalBlockedLifetime = obj.value("totalBlockedLifetime").toVariant().toLongLong();

    if (obj.contains("bookmarks") && obj.value("bookmarks").isArray()) {
        m_bookmarks.clear();
        for (const auto& v : obj.value("bookmarks").toArray()) {
            const auto b = v.toObject();
            const QString u = b.value("url").toString().trimmed();
            if (!u.isEmpty()) {
                m_bookmarks.push_back({b.value("title").toString(u), u});
            }
        }
    }

    if (obj.contains("addons") && obj.value("addons").isArray()) {
        const auto arr = obj.value("addons").toArray();
        for (const auto& v : arr) {
            const auto o = v.toObject();
            const QString id = o.value("id").toString();
            for (auto& rule : m_addons) {
                if (rule.id == id) {
                    rule.enabled = o.value("enabled").toBool(rule.enabled);
                    rule.policy = o.value("policy").toString(rule.policy);
                    rule.blockedCount = o.value("blockedCount").toInt(rule.blockedCount);
                    if (o.contains("allowlist") && o.value("allowlist").isArray()) {
                        rule.allowlist.clear();
                        for (const auto& d : o.value("allowlist").toArray()) {
                            const QString dom = d.toString().trimmed();
                            if (!dom.isEmpty()) rule.allowlist.append(dom);
                        }
                    }
                }
            }
        }
    }
}

void AegisConfig::save() {
    QFile f(settingsPath());
    if (!f.open(QIODevice::WriteOnly | QIODevice::Truncate)) return;
    QJsonDocument doc(toJson());
    f.write(doc.toJson(QJsonDocument::Indented));
}

QJsonObject AegisConfig::toJson() const {
    QJsonObject obj;
    obj["version"] = QStringLiteral(AEGIS_VERSION_STR);
    obj["themeMode"] = m_themeMode;
    obj["resolvedThemeId"] = resolvedThemeId();
    obj["showBookmarksBar"] = m_showBookmarksBar;
    obj["searchEngineId"] = m_searchEngineId;
    obj["adblockEnabled"] = m_adblockEnabled;
    obj["cosmeticFiltering"] = m_cosmeticFiltering;
    obj["fingerprintMode"] = m_fingerprintMode;
    obj["disableWebGL"] = m_disableWebGL;
    obj["blockThirdPartyCookies"] = m_blockThirdPartyCookies;
    obj["stripTrackingParams"] = m_stripTrackingParams;
    obj["sendGpc"] = m_sendGpc;
    obj["autoUpdateEnabled"] = m_autoUpdateEnabled;
    obj["totalBlockedLifetime"] = static_cast<qint64>(m_totalBlockedLifetime);

    QJsonArray bArr;
    for (const auto& b : m_bookmarks) {
        QJsonObject bo;
        bo["title"] = b.title;
        bo["url"] = b.url;
        bArr.append(bo);
    }
    obj["bookmarks"] = bArr;

    QJsonArray aArr;
    for (const auto& a : m_addons) {
        QJsonObject ao;
        ao["id"] = a.id;
        ao["name"] = a.name;
        ao["description"] = a.description;
        ao["enabled"] = a.enabled;
        ao["policy"] = a.policy;
        ao["blockedCount"] = a.blockedCount;
        QJsonArray al;
        for (const auto& d : a.allowlist) al.append(d);
        ao["allowlist"] = al;
        aArr.append(ao);
    }
    obj["addons"] = aArr;

    QJsonArray logArr;
    for (const auto& entry : m_firewallLog) logArr.append(entry);
    obj["firewallLog"] = logArr;

    return obj;
}

void AegisConfig::applyJsonPatch(const QJsonObject& patch) {
    bool changed = false;
    bool bChanged = false;
    if (patch.contains("themeMode")) { m_themeMode = patch.value("themeMode").toString("auto"); changed = true; }
    if (patch.contains("showBookmarksBar")) { m_showBookmarksBar = patch.value("showBookmarksBar").toBool(true); changed = true; }
    if (patch.contains("searchEngineId")) { m_searchEngineId = patch.value("searchEngineId").toString("duckduckgo"); changed = true; }
    if (patch.contains("adblockEnabled")) { m_adblockEnabled = patch.value("adblockEnabled").toBool(true); changed = true; }
    if (patch.contains("cosmeticFiltering")) { m_cosmeticFiltering = patch.value("cosmeticFiltering").toBool(true); changed = true; }
    if (patch.contains("fingerprintMode")) { m_fingerprintMode = patch.value("fingerprintMode").toString("balanced"); changed = true; }
    if (patch.contains("disableWebGL")) { m_disableWebGL = patch.value("disableWebGL").toBool(false); changed = true; }
    if (patch.contains("blockThirdPartyCookies")) { m_blockThirdPartyCookies = patch.value("blockThirdPartyCookies").toBool(true); changed = true; }
    if (patch.contains("stripTrackingParams")) { m_stripTrackingParams = patch.value("stripTrackingParams").toBool(true); changed = true; }
    if (patch.contains("sendGpc")) { m_sendGpc = patch.value("sendGpc").toBool(true); changed = true; }
    if (patch.contains("autoUpdateEnabled")) { m_autoUpdateEnabled = patch.value("autoUpdateEnabled").toBool(true); changed = true; }

    if (patch.contains("bookmarks") && patch.value("bookmarks").isArray()) {
        m_bookmarks.clear();
        for (const auto& v : patch.value("bookmarks").toArray()) {
            const auto o = v.toObject();
            const QString u = o.value("url").toString().trimmed();
            if (!u.isEmpty()) m_bookmarks.push_back({o.value("title").toString(u), u});
        }
        bChanged = true;
    }

    if (changed || bChanged) {
        save();
        if (changed) emit configChanged();
        if (bChanged) emit bookmarksChanged();
    }
}

void AegisConfig::addBookmark(const QString& title, const QString& url) {
    const QString cleanUrl = url.trimmed();
    if (cleanUrl.isEmpty()) return;
    for (auto& b : m_bookmarks) {
        if (b.url == cleanUrl) {
            b.title = title.trimmed().isEmpty() ? cleanUrl : title.trimmed();
            save();
            emit bookmarksChanged();
            return;
        }
    }
    m_bookmarks.push_back({title.trimmed().isEmpty() ? cleanUrl : title.trimmed(), cleanUrl});
    save();
    emit bookmarksChanged();
}

void AegisConfig::removeBookmark(const QString& url) {
    for (int i = 0; i < m_bookmarks.size(); ++i) {
        if (m_bookmarks[i].url == url) {
            m_bookmarks.removeAt(i);
            save();
            emit bookmarksChanged();
            return;
        }
    }
}

bool AegisConfig::isBookmarked(const QString& url) const {
    for (const auto& b : m_bookmarks) {
        if (b.url == url) return true;
    }
    return false;
}

void AegisConfig::setAddonPolicy(const QString& id, const QString& policy, const QStringList& allowlist, bool enabled) {
    for (auto& a : m_addons) {
        if (a.id == id) {
            a.policy = policy;
            a.allowlist = allowlist;
            a.enabled = enabled;
            save();
            emit addonsChanged();
            emit configChanged();
            return;
        }
    }
}

void AegisConfig::recordAddonBlocked(const QString& addonId, const QString& domain) {
    for (auto& a : m_addons) {
        if (a.id == addonId) {
            a.blockedCount++;
            break;
        }
    }
    const QString ts = QDateTime::currentDateTime().toString("HH:mm:ss");
    m_firewallLog.prepend(QString("[%1] Blocked %2 -> %3").arg(ts, addonId, domain));
    if (m_firewallLog.size() > 60) m_firewallLog.resize(60);
    emit addonsChanged();
}

void AegisConfig::incrementBlockedCounter(int delta) {
    m_totalBlockedLifetime += delta;
    emit statsChanged();
}
