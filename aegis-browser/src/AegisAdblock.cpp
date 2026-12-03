#include "AegisAdblock.h"
#include "AegisConfig.h"

#include <QDateTime>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QNetworkReply>
#include <QNetworkRequest>
#include <QTextStream>
#include <QUrl>
#include <QUrlQuery>
#include <QVector>

AegisAdblock::AegisAdblock(QObject* parent) : QWebEngineUrlRequestInterceptor(parent) {
    m_nam = new QNetworkAccessManager(this);

    m_trackingParams = {
        "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid",
        "yclid", "mc_cid", "mc_eid", "igshid", "_hsenc", "_hsmi",
        "hsctatracking", "vero_id", "mkt_tok", "spm", "si",
        "utm_source", "utm_medium", "utm_campaign", "utm_term",
        "utm_content", "utm_id", "utm_cid", "ref_src", "ref_url"
    };

    // Always block Chromium / Google telemetry & phone-home endpoints
    m_telemetryDomains = {
        "clients1.google.com", "clients2.google.com", "clients3.google.com",
        "clients4.google.com", "clients5.google.com", "clients6.google.com",
        "clientservices.googleapis.com", "update.googleapis.com",
        "safebrowsing.googleapis.com", "mtalk.google.com",
        "optimizationguide-pa.googleapis.com", "content-autofill.googleapis.com",
        "chromewebstore.googleapis.com", "accounts.google.com/ListAccounts"
    };

    reloadListsFromDisk();

    // Auto-refresh filter lists if disk cache is missing or older than 7 days
    const QString marker = AegisConfig::instance()->filtersDir() + "/easylist.txt";
    QFileInfo fi(marker);
    if (!fi.exists() || fi.lastModified().daysTo(QDateTime::currentDateTime()) >= 7) {
        updateFilterListsAsync();
    }
}

void AegisAdblock::loadBuiltInCoreRules() {
    const QStringList coreBlocked = {
        "doubleclick.net", "googlesyndication.com", "googleadservices.com",
        "google-analytics.com", "googletagmanager.com", "googletagservices.com",
        "pagead2.googlesyndication.com", "adservice.google.com", "adnxs.com",
        "adsrvr.org", "advertising.com", "amazon-adsystem.com", "criteo.com",
        "criteo.net", "outbrain.com", "taboola.com", "scorecardresearch.com",
        "quantserve.com", "hotjar.com", "hotjar.io", "fullstory.com",
        "mixpanel.com", "segment.io", "segment.com", "amplitude.com",
        "clarity.ms", "bat.bing.com", "connect.facebook.net", "pixel.facebook.com",
        "analytics.tiktok.com", "ads.tiktok.com", "ads-twitter.com",
        "analytics.twitter.com", "snap.licdn.com", "px.ads.linkedin.com",
        "pubmatic.com", "rubiconproject.com", "openx.net", "casalemedia.com",
        "indexww.com", "sharethrough.com", "smartadserver.com", "teads.tv",
        "moatads.com", "doubleverify.com", "adsafeprotected.com",
        "demdex.net", "omtrdc.net", "2o7.net", "krxd.net", "bluekai.com",
        "exelator.com", "mathtag.com", "rlcdn.com", "tapad.com",
        "newrelic.com", "bam.nr-data.net", "sentry.io", "bugsnag.com",
        "branch.io", "app.link", "adjust.com", "appsflyer.com",
        "onesignal.com", "pushwoosh.com", "chartbeat.com", "chartbeat.net",
        "parsely.com", "kissmetrics.com", "crazyegg.com", "mouseflow.com",
        "luckyorange.com", "yandex.ru", "mc.yandex.ru", "adform.net",
        "mediavine.com", "adthrive.com", "ezoic.net", "yieldmo.com",
        "33across.com", "lijit.com", "sovrn.com", "bidswitch.net",
        "contextweb.com", "spotxchange.com", "springserve.com", "revcontent.com",
        "mgid.com", "zedo.com", "popads.net", "popcash.net", "propellerads.com"
    };
    for (const auto& d : coreBlocked) {
        m_blockedDomains.insert(d);
    }
    m_urlSubstrings = {
        "/pagead/", "/adserver/", "/adservice/", "/ads/banner",
        "/pixel/track", "/analytics.js", "/gtag/js", "/fbevents.js",
        "/prebid.js", "/pubads_impl"
    };
}

void AegisAdblock::parseFilterFile(const QString& path,
                                   QSet<QString>& blockedDomains,
                                   QSet<QString>& thirdPartyDomains,
                                   QSet<QString>& allowDomains,
                                   QStringList& urlSubstrings) {
    QFile f(path);
    if (!f.open(QIODevice::ReadOnly | QIODevice::Text)) return;
    QTextStream in(&f);
    while (!in.atEnd()) {
        QString line = in.readLine().trimmed();
        if (line.isEmpty() || line.startsWith('!') || line.startsWith('[') || line.startsWith('#')) {
            continue;
        }
        // Skip cosmetic/scriptlet rules here (handled separately)
        if (line.contains("##") || line.contains("#@#") || line.contains("#?#")) {
            continue;
        }

        const bool isException = line.startsWith("@@");
        if (isException) line = line.mid(2);

        if (line.startsWith("||")) {
            QString body = line.mid(2);
            QString options;
            const int dollarIdx = body.indexOf('$');
            if (dollarIdx != -1) {
                options = body.mid(dollarIdx + 1).toLower();
                body = body.left(dollarIdx);
            }
            if (body.endsWith('^')) body.chop(1);

            // Pure domain rule without path/wildcards
            if (!body.isEmpty() && !body.contains('/') && !body.contains('*') && body.contains('.')) {
                const QString dom = body.toLower();
                if (isException) {
                    allowDomains.insert(dom);
                } else if (options.contains("third-party") && !options.contains("~third-party")) {
                    thirdPartyDomains.insert(dom);
                } else if (options.isEmpty() || options.contains("script") || options.contains("image")
                           || options.contains("xmlhttprequest") || options.contains("subdocument")) {
                    blockedDomains.insert(dom);
                }
            }
        } else if (!isException && line.startsWith('/') && line.size() >= 8 && line.size() <= 48
                   && !line.contains('$') && !line.contains('*')) {
            if (urlSubstrings.size() < 250) {
                urlSubstrings.append(line.toLower());
            }
        }
    }
}

void AegisAdblock::reloadListsFromDisk() {
    QSet<QString> blocked;
    QSet<QString> thirdParty;
    QSet<QString> allowed;
    QStringList substrings;

    {
        QWriteLocker wl(&m_lock);
        m_blockedDomains.clear();
        m_thirdPartyDomains.clear();
        m_allowDomains.clear();
        m_urlSubstrings.clear();
        loadBuiltInCoreRules();
        blocked = m_blockedDomains;
        substrings = m_urlSubstrings;
    }

    const QString dir = AegisConfig::instance()->filtersDir();
    const QStringList files = {"easylist.txt", "easyprivacy.txt", "ublock-filters.txt", "peter-lowe.txt"};
    QDateTime newest;
    for (const auto& name : files) {
        const QString full = dir + "/" + name;
        QFileInfo fi(full);
        if (fi.exists()) {
            parseFilterFile(full, blocked, thirdParty, allowed, substrings);
            if (!newest.isValid() || fi.lastModified() > newest) {
                newest = fi.lastModified();
            }
        }
    }

    {
        QWriteLocker wl(&m_lock);
        m_blockedDomains = std::move(blocked);
        m_thirdPartyDomains = std::move(thirdParty);
        m_allowDomains = std::move(allowed);
        m_urlSubstrings = std::move(substrings);
        m_lastUpdated = newest.isValid()
            ? newest.toString("yyyy-MM-dd HH:mm")
            : QStringLiteral("Built-in core rules");
    }

    emit filterListsUpdated(ruleCount());
}

void AegisAdblock::updateFilterListsAsync() {
    if (m_pendingDownloads > 0) return;

    struct Source { QString file; QString url; };
    const QVector<Source> sources = {
        {"easylist.txt", "https://easylist.to/easylist/easylist.txt"},
        {"easyprivacy.txt", "https://easylist.to/easylist/easyprivacy.txt"},
        {"ublock-filters.txt", "https://ublockorigin.github.io/uAssets/filters/filters.min.txt"},
        {"peter-lowe.txt", "https://pgl.yoyo.org/adservers/serverlist.php?hostformat=adblockplus&showintro=0&mimetype=plaintext"},
    };

    const QString dir = AegisConfig::instance()->filtersDir();
    QDir().mkpath(dir);
    m_pendingDownloads = sources.size();

    for (const auto& src : sources) {
        QNetworkRequest req(QUrl(src.url));
        req.setHeader(QNetworkRequest::UserAgentHeader, "AegisBrowser/2.0 (Goshawk OS)");
        req.setAttribute(QNetworkRequest::RedirectPolicyAttribute, QNetworkRequest::NoLessSafeRedirectPolicy);
        QNetworkReply* reply = m_nam->get(req);
        connect(reply, &QNetworkReply::finished, this, [this, reply, outPath = dir + "/" + src.file]() {
            reply->deleteLater();
            if (reply->error() == QNetworkReply::NoError) {
                const QByteArray body = reply->readAll();
                if (body.size() > 1024) {
                    QFile f(outPath);
                    if (f.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
                        f.write(body);
                    }
                }
            }
            m_pendingDownloads--;
            if (m_pendingDownloads <= 0) {
                m_pendingDownloads = 0;
                reloadListsFromDisk();
            }
        });
    }
}

int AegisAdblock::ruleCount() const {
    QReadLocker rl(&m_lock);
    return m_blockedDomains.size() + m_thirdPartyDomains.size() + m_urlSubstrings.size();
}

QString AegisAdblock::lastUpdatedText() const {
    QReadLocker rl(&m_lock);
    return m_lastUpdated;
}

bool AegisAdblock::hostMatchesSet(const QString& host, const QSet<QString>& set) {
    if (set.contains(host)) return true;
    int dot = host.indexOf('.');
    while (dot != -1) {
        const QString parent = host.mid(dot + 1);
        if (set.contains(parent)) return true;
        dot = host.indexOf('.', dot + 1);
    }
    return false;
}

QString AegisAdblock::registrableHost(const QString& host) {
    const QStringList parts = host.split('.', Qt::SkipEmptyParts);
    if (parts.size() <= 2) return host;
    return parts.at(parts.size() - 2) + "." + parts.at(parts.size() - 1);
}

void AegisAdblock::interceptRequest(QWebEngineUrlRequestInfo& info) {
    const QUrl url = info.requestUrl();
    const QString scheme = url.scheme();
    if (scheme == "aegis" || scheme == "data" || scheme == "blob" || scheme == "about") {
        return;
    }

    auto* cfg = AegisConfig::instance();
    const QString host = url.host().toLower();
    const QString firstPartyHost = info.firstPartyUrl().host().toLower();

    // Always inject GPC / DNT privacy headers if enabled
    if (cfg->sendGpc()) {
        info.setHttpHeader("Sec-GPC", "1");
        info.setHttpHeader("DNT", "1");
    }

    // Always block Chromium/Google background telemetry endpoints
    if (hostMatchesSet(host, m_telemetryDomains)) {
        info.block(true);
        return;
    }

    // Strip known tracking query parameters from top-level navigations
    if (cfg->stripTrackingParams()
        && info.resourceType() == QWebEngineUrlRequestInfo::ResourceTypeMainFrame
        && url.hasQuery()) {
        QUrlQuery q(url);
        const auto items = q.queryItems(QUrl::FullyEncoded);
        QUrlQuery cleaned;
        bool stripped = false;
        for (const auto& kv : items) {
            if (m_trackingParams.contains(kv.first.toLower())) {
                stripped = true;
            } else {
                cleaned.addQueryItem(kv.first, kv.second);
            }
        }
        if (stripped) {
            QUrl newUrl = url;
            newUrl.setQuery(cleaned);
            info.redirect(newUrl);
            emit requestBlocked(host, firstPartyHost);
            return;
        }
    }

    if (!cfg->adblockEnabled()) {
        return;
    }

    // Never block direct main-frame user navigation
    if (info.resourceType() == QWebEngineUrlRequestInfo::ResourceTypeMainFrame) {
        return;
    }

    const bool isThirdParty = !firstPartyHost.isEmpty()
        && registrableHost(host) != registrableHost(firstPartyHost);

    bool shouldBlock = false;
    {
        QReadLocker rl(&m_lock);
        if (!hostMatchesSet(host, m_allowDomains)) {
            if (hostMatchesSet(host, m_blockedDomains)) {
                shouldBlock = true;
            } else if (isThirdParty && hostMatchesSet(host, m_thirdPartyDomains)) {
                shouldBlock = true;
            } else {
                const QString pathLower = url.path().toLower();
                for (const auto& sub : m_urlSubstrings) {
                    if (pathLower.contains(sub)) {
                        shouldBlock = true;
                        break;
                    }
                }
            }
        }
    }

    if (shouldBlock) {
        info.block(true);
        emit requestBlocked(host, firstPartyHost);
    }
}
