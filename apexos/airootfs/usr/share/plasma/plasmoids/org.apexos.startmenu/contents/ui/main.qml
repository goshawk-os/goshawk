import QtQuick
import QtQuick.Layouts
import QtQuick.Window
import QtQuick.Controls as QQC2
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.components as PlasmaComponents3
import org.kde.plasma.plasma5support as Plasma5Support
import org.kde.kirigami as Kirigami
import org.kde.plasma.private.kicker as Kicker
import org.kde.plasma.private.sessions as Sessions

PlasmoidItem {
    id: root

    // Tapping the Meta/Super key toggles Goshawk OS App Launcher cleanly
    activationTogglesExpanded: true
    preferredRepresentation: compactRepresentation

    property bool showAllApps: false
    property bool powerMenuOpen: false
    property bool appMenuOpen: false
    property real appMenuX: 0
    property real appMenuY: 0
    property var appMenuModel: null
    property int appMenuRow: -1
    property bool appMenuFromFavGrid: false
    property var appMenuItems: []
    property var appMenuRawItems: []
    property string searchQuery: ""
    property int selectedCategorySlot: -1
    property string selectedCategoryName: ""
    property var modelRegistry: []
    property var categoryAppsMap: ({})

    readonly property bool isDark: Kirigami.Theme.backgroundColor.hslLightness < 0.5
    readonly property color footerBg: isDark ? Qt.rgba(0.03, 0.03, 0.05, 0.22) : Qt.rgba(0.73, 0.72, 0.69, 0.24)
    readonly property color cardBg: isDark ? Qt.rgba(1, 1, 1, 0.06) : Qt.rgba(0.85, 0.84, 0.82, 0.28)
    readonly property color hoverBg: isDark ? Qt.rgba(1, 1, 1, 0.11) : Qt.rgba(0.09, 0.10, 0.12, 0.09)
    readonly property color pressedBg: isDark ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(0.09, 0.10, 0.12, 0.15)
    readonly property color borderSubtle: isDark ? Qt.rgba(1, 1, 1, 0.15) : Qt.rgba(0.09, 0.10, 0.12, 0.14)
    readonly property color textPrimary: isDark ? "#FFFFFF" : "#181A1E"
    readonly property color textSecondary: isDark ? "#B8B8B8" : "#3E4249"
    readonly property color accentBlue: isDark ? "#60CDFF" : "#2B506E"
    readonly property color flyoutBg: isDark ? Qt.rgba(0.12, 0.13, 0.15, 0.84) : Qt.rgba(0.80, 0.79, 0.77, 0.86)

    readonly property bool useCategoryGroups: (Plasmoid.configuration.allAppsMode === "categories")
    readonly property bool hasSharedFavorites: (rootModel.favoritesModel !== null && rootModel.favoritesModel !== undefined && rootModel.favoritesModel.count > 0)

    property string homeDirPath: ""

    readonly property var footerAppSpecs: [
        {
            label: "Condor",
            desktopIds: ["condor.desktop"],
            fallbackIcon: "condor",
            fallbackExec: "/usr/local/bin/condor"
        },
        {
            label: "Merlin",
            desktopIds: ["merlin-assistant.desktop", "merlin.desktop"],
            fallbackIcon: "merlin-assistant",
            fallbackExec: "env PATH=/usr/local/libexec/goshawk-brave-x11:/usr/local/sbin:/usr/local/bin:/usr/bin /usr/local/bin/merlin-assistant"
        },
        {
            label: "System Settings",
            desktopIds: ["systemsettings.desktop", "kdesystemsettings.desktop"],
            fallbackIcon: "systemsettings",
            fallbackExec: "systemsettings"
        },
        {
            label: "Dolphin",
            desktopIds: ["org.kde.dolphin.desktop", "dolphin.desktop"],
            fallbackIcon: "system-file-manager",
            fallbackExec: "dolphin"
        },
        {
            label: "Konsole",
            desktopIds: ["org.kde.konsole.desktop", "konsole.desktop"],
            fallbackIcon: "utilities-terminal",
            fallbackExec: "konsole"
        }
    ]

    Sessions.SessionManagement {
        id: sessionMgmt
    }

    Plasma5Support.DataSource {
        id: execSource
        engine: "executable"
        connectedSources: []
        onNewData: function(sourceName, data) {
            disconnectSource(sourceName);
        }
        function run(cmd) {
            if (cmd && cmd.length > 0) {
                connectSource(cmd);
            }
        }
    }

    Plasma5Support.DataSource {
        id: homeFoldersSource
        engine: "executable"
        connectedSources: []
        readonly property string scanCmd: "sh -c 'printf \"__HOME__\\t%s\\n\" \"$HOME\"; find \"$HOME\" -mindepth 1 -maxdepth 1 -xtype d ! -name \".*\" -printf \"%f\\t%p\\n\" 2>/dev/null | LC_ALL=C sort -f'"
        onNewData: function(sourceName, data) {
            var stdout = String((data && data["stdout"]) ? data["stdout"] : "");
            disconnectSource(sourceName);
            root.parseHomeFolders(stdout);
        }
        function refresh() {
            disconnectSource(scanCmd);
            connectSource(scanCmd);
        }
    }

    Kicker.RootModel {
        id: rootModel
        autoPopulate: true
        flat: false
        sorted: true
        showSeparators: false
        showAllApps: false
        showRecentApps: false
        showRecentDocs: false
        showPowerSession: false
        appletInterface: root
    }

    Kicker.RunnerModel {
        id: runnerModel
        appletInterface: root
        mergeResults: true
        query: root.searchQuery
    }

    ListModel {
        id: allAppsList
    }

    ListModel {
        id: categoriesList
    }

    ListModel {
        id: activeCategoryAppsList
    }

    ListModel {
        id: fallbackPinnedList
    }

    ListModel {
        id: homeFoldersList
    }

    ListModel {
        id: footerAppsList
    }

    function folderIconForName(name) {
        var lower = String(name || "").toLowerCase();
        if (lower === "desktop") return "user-desktop";
        if (lower === "documents") return "folder-documents";
        if (lower === "downloads") return "folder-downloads";
        if (lower === "music") return "folder-music";
        if (lower === "pictures" || lower === "photos") return "folder-pictures";
        if (lower === "videos" || lower === "movies") return "folder-videos";
        if (lower === "public") return "folder-publicshare";
        if (lower === "templates") return "folder-templates";
        if (lower === "applications" || lower === "apps") return "folder-applications";
        if (lower === "games") return "folder-games";
        if (lower === "projects" || lower === "code" || lower === "dev") return "folder-development";
        if (lower === "cloud" || lower === "nextcloud" || lower === "dropbox") return "folder-cloud";
        return "folder";
    }

    function pathToFileUrl(pathStr) {
        var s = String(pathStr || "").trim();
        if (!s) return "";
        if (s.indexOf("file://") === 0) return s;
        var segs = s.split("/");
        for (var i = 0; i < segs.length; ++i) {
            segs[i] = encodeURIComponent(segs[i]);
        }
        return "file://" + segs.join("/");
    }

    function parseHomeFolders(stdout) {
        var lines = String(stdout || "").split("\n");
        var parsed = [];
        for (var i = 0; i < lines.length; ++i) {
            var line = lines[i];
            if (!line) continue;
            var tabIdx = line.indexOf("\t");
            if (tabIdx <= 0) continue;
            var folderName = line.substring(0, tabIdx).trim();
            var folderPath = line.substring(tabIdx + 1).trim();
            if (!folderName || !folderPath) continue;
            if (folderName === "__HOME__") {
                root.homeDirPath = folderPath;
                continue;
            }
            parsed.push({
                folderName: folderName,
                folderPath: folderPath,
                folderIcon: root.folderIconForName(folderName)
            });
        }
        homeFoldersList.clear();
        for (var j = 0; j < parsed.length; ++j) {
            homeFoldersList.append(parsed[j]);
        }
    }

    function openFolderPath(dirPath) {
        var url = root.pathToFileUrl(dirPath);
        if (url) {
            Qt.openUrlExternally(url);
        } else {
            execSource.run("dolphin");
        }
        root.expanded = false;
    }

    function populateFooterApps(byDesktop) {
        footerAppsList.clear();
        var map = byDesktop || {};
        for (var i = 0; i < root.footerAppSpecs.length; ++i) {
            var spec = root.footerAppSpecs[i];
            var match = null;
            for (var d = 0; d < spec.desktopIds.length; ++d) {
                var candidate = map[spec.desktopIds[d].toLowerCase()];
                if (candidate) {
                    match = candidate;
                    break;
                }
            }
            footerAppsList.append({
                appLabel: spec.label,
                appIcon: match ? match.appIcon : spec.fallbackIcon,
                modelSlot: match ? match.modelSlot : -1,
                childIndex: match ? match.childIndex : -1,
                desktopId: match ? match.desktopId : spec.desktopIds[0],
                favoriteId: match ? match.favoriteId : spec.desktopIds[0],
                fallbackExec: spec.fallbackExec
            });
        }
    }

    function launchFooterApp(modelSlot, childIdx, fallbackExec) {
        if (modelSlot >= 0 && modelSlot < root.modelRegistry.length && childIdx >= 0) {
            var targetModel = root.modelRegistry[modelSlot];
            if (targetModel && typeof targetModel.trigger === "function") {
                targetModel.trigger(childIdx, "", null);
                root.expanded = false;
                return;
            }
        }
        if (fallbackExec && fallbackExec.length > 0) {
            execSource.run(fallbackExec);
        }
        root.expanded = false;
    }

    function firstAlphaSection(appName) {
        var trimmed = String(appName || "").trim();
        if (trimmed.length === 0) return "#";
        var ch = trimmed.charAt(0).toUpperCase();
        if (ch >= "A" && ch <= "Z") return ch;
        return "#";
    }

    function collectAppsRecursive(modelObj, categoryName, seenIds, collected, byDesktop, catBucket) {
        if (!modelObj || typeof modelObj.count !== "number" || modelObj.count <= 0) {
            return;
        }
        var slot = root.modelRegistry.length;
        root.modelRegistry.push(modelObj);

        for (var j = 0; j < modelObj.count; ++j) {
            var idx = modelObj.index(j, 0);
            var subModel = (typeof modelObj.modelForRow === "function") ? modelObj.modelForRow(j) : null;
            if (subModel && typeof subModel.count === "number" && subModel.count > 0) {
                collectAppsRecursive(subModel, categoryName, seenIds, collected, byDesktop, catBucket);
                continue;
            }

            var name = modelObj.data(idx, Qt.DisplayRole) || "";
            if (!name) continue;
            var icon = modelObj.data(idx, Qt.DecorationRole) || "application-x-executable";
            var desc = modelObj.data(idx, Qt.UserRole + 1) || "";
            var rawFavId = String(modelObj.data(idx, Qt.UserRole + 3) || "");
            var desktopId = rawFavId.split("/").pop().split(":").pop();
            var dedupKey = (desktopId || String(name)).toLowerCase();

            var itemObj = {
                appName: String(name),
                appIcon: String(icon),
                appDesc: String(desc),
                sectionLetter: firstAlphaSection(name),
                modelSlot: slot,
                childIndex: j,
                desktopId: desktopId,
                favoriteId: rawFavId || desktopId,
                categoryName: categoryName
            };

            if (catBucket) {
                catBucket.push(itemObj);
            }

            if (!seenIds[dedupKey]) {
                seenIds[dedupKey] = true;
                collected.push(itemObj);
                if (desktopId) {
                    byDesktop[desktopId.toLowerCase()] = itemObj;
                }
            }
        }
    }

    function rebuildAppModels() {
        allAppsList.clear();
        categoriesList.clear();
        fallbackPinnedList.clear();
        root.modelRegistry = [];
        root.categoryAppsMap = {};

        var seenIds = {};
        var byDesktop = {};
        var collected = [];
        var catEntries = [];

        for (var i = 0; i < rootModel.count; ++i) {
            var idx = rootModel.index(i, 0);
            var catName = String(rootModel.data(idx, Qt.DisplayRole) || "").trim();
            var catIcon = String(rootModel.data(idx, Qt.DecorationRole) || "applications-other");
            var grpModel = rootModel.modelForRow(i);

            if (!grpModel || typeof grpModel.count !== "number" || grpModel.count <= 0) {
                continue;
            }

            var bucket = [];
            collectAppsRecursive(grpModel, catName, seenIds, collected, byDesktop, bucket);

            if (bucket.length > 0 && catName.length > 0) {
                bucket.sort(function(a, b) {
                    return a.appName.toLowerCase().localeCompare(b.appName.toLowerCase());
                });
                catEntries.push({
                    catName: catName,
                    catIcon: catIcon,
                    appCount: bucket.length,
                    apps: bucket
                });
            }
        }

        collected.sort(function(a, b) {
            return a.appName.toLowerCase().localeCompare(b.appName.toLowerCase());
        });
        for (var k = 0; k < collected.length; ++k) {
            allAppsList.append(collected[k]);
        }

        catEntries.sort(function(a, b) {
            return a.catName.toLowerCase().localeCompare(b.catName.toLowerCase());
        });
        var cMap = {};
        for (var c = 0; c < catEntries.length; ++c) {
            categoriesList.append({
                catName: catEntries[c].catName,
                catIcon: catEntries[c].catIcon,
                appCount: catEntries[c].appCount,
                catSlot: c
            });
            cMap[c] = catEntries[c].apps;
        }
        root.categoryAppsMap = cMap;

        var wanted = Plasmoid.configuration.favorites || [];
        var usedPinned = {};
        for (var w = 0; w < wanted.length && fallbackPinnedList.count < 18; ++w) {
            var targetId = root.normalizeFavKey(wanted[w]);
            var match = byDesktop[targetId];
            if (match && !usedPinned[targetId]) {
                usedPinned[targetId] = true;
                fallbackPinnedList.append(match);
            }
        }

        root.populateFooterApps(byDesktop);
    }

    function openCategory(catSlot, catName) {
        activeCategoryAppsList.clear();
        var apps = root.categoryAppsMap[catSlot] || [];
        for (var i = 0; i < apps.length; ++i) {
            activeCategoryAppsList.append(apps[i]);
        }
        root.selectedCategorySlot = catSlot;
        root.selectedCategoryName = catName;
    }

    function launchEntry(modelSlot, childIdx) {
        if (modelSlot >= 0 && modelSlot < root.modelRegistry.length) {
            var targetModel = root.modelRegistry[modelSlot];
            if (targetModel && typeof targetModel.trigger === "function") {
                targetModel.trigger(childIdx, "", null);
            }
        }
        root.expanded = false;
    }

    function extractActionList(targetModel, rowIdx) {
        if (!targetModel || typeof targetModel.index !== "function" || typeof targetModel.data !== "function") {
            return [];
        }
        var idx = targetModel.index(rowIdx, 0);
        // Probe Kicker ActionListRole across Plasma 6 versions safely
        for (var r = Qt.UserRole + 1; r <= Qt.UserRole + 24; ++r) {
            try {
                var val = targetModel.data(idx, r);
                if (val && typeof val.length === "number" && val.length > 0 && val[0] && typeof val[0] === "object"
                    && (val[0].text !== undefined || val[0].actionId !== undefined || val[0].type !== undefined)) {
                    return val;
                }
            } catch (e) {
                // ignore unreadable role
            }
        }
        return [];
    }

    function normalizeFavKey(idStr) {
        var s = String(idStr || "").trim();
        if (!s) return "";
        if (s.indexOf("/") !== -1) s = s.split("/").pop();
        if (s.indexOf(":") !== -1) s = s.split(":").pop();
        return s.toLowerCase();
    }

    function findMatchingFavoriteId(favId) {
        var fm = rootModel.favoritesModel;
        if (!fm || !favId) return "";
        var wantedNorm = root.normalizeFavKey(favId);
        if (!wantedNorm) return "";
        // 1. Check KAStatsFavoritesModel.favorites QStringList directly for exact internal ID
        try {
            var fList = fm.favorites;
            if (fList && typeof fList.length === "number") {
                for (var fi = 0; fi < fList.length; ++fi) {
                    var rawEntry = String(fList[fi] || "");
                    if (rawEntry === favId || root.normalizeFavKey(rawEntry) === wantedNorm) {
                        return rawEntry;
                    }
                }
            }
        } catch (e) {}
        // 2. Check isFavorite()
        try {
            if (typeof fm.isFavorite === "function" && fm.isFavorite(favId)) {
                return favId;
            }
            if (typeof fm.isFavorite === "function" && fm.isFavorite("applications:" + wantedNorm)) {
                return "applications:" + wantedNorm;
            }
        } catch (e) {}
        // 3. Scan FavoriteIdRole across rows
        if (typeof fm.count === "number" && typeof fm.index === "function" && typeof fm.data === "function") {
            for (var i = 0; i < fm.count; ++i) {
                try {
                    var idx = fm.index(i, 0);
                    var candidate = String(fm.data(idx, Qt.UserRole + 3) || "");
                    if (candidate && root.normalizeFavKey(candidate) === wantedNorm) {
                        return candidate;
                    }
                } catch (e) {}
            }
        }
        return "";
    }

    function openAppContextMenu(targetModel, rowIdx, directActions, anchorItem, mx, my, popupRoot, knownFavId, isFromFavoritesGrid) {
        if (!targetModel || rowIdx < 0 || !anchorItem || !popupRoot) return;
        root.powerMenuOpen = false;

        var rawActions = [];
        try {
            if (directActions && typeof directActions.length === "number" && directActions.length > 0) {
                rawActions = directActions;
            } else {
                rawActions = root.extractActionList(targetModel, rowIdx);
            }
        } catch (e) {
            rawActions = [];
        }

        // Resolve favoriteId from knownFavId, model FavoriteIdRole, or Kicker's own favorite action
        var favId = String(knownFavId || "");
        if (!favId && typeof targetModel.index === "function" && typeof targetModel.data === "function") {
            try {
                favId = String(targetModel.data(targetModel.index(rowIdx, 0), Qt.UserRole + 3) || "");
            } catch (e) {
                favId = "";
            }
        }

        var nativeFavAdd = null;
        var nativeFavRemove = null;
        var filteredActions = [];
        if (rawActions && typeof rawActions.length === "number") {
            for (var i = 0; i < rawActions.length; ++i) {
                var act = rawActions[i];
                if (!act) continue;
                var aidLower = String(act.actionId || "").toLowerCase();
                var txtLower = String(act.text || "").toLowerCase();
                var isFavAct = (aidLower.indexOf("favorite") !== -1)
                    || (txtLower.indexOf("favorite") !== -1)
                    || (txtLower.indexOf("favourite") !== -1);
                if (isFavAct) {
                    if (!favId && act.actionArgument && act.actionArgument.favoriteId) {
                        favId = String(act.actionArgument.favoriteId);
                    }
                    if (aidLower.indexOf("remove") !== -1 || txtLower.indexOf("remove") !== -1 || txtLower.indexOf("unpin") !== -1) {
                        nativeFavRemove = act;
                    } else {
                        nativeFavAdd = act;
                    }
                    continue;
                }
                filteredActions.push(act);
            }
        }

        var matchedFavId = root.findMatchingFavoriteId(favId);
        var isPinned = Boolean(isFromFavoritesGrid) || Boolean(matchedFavId) || Boolean(nativeFavRemove);
        if (!isPinned && !root.hasSharedFavorites && favId) {
            var normCheck = root.normalizeFavKey(favId);
            for (var fp = 0; fp < fallbackPinnedList.count; ++fp) {
                if (root.normalizeFavKey(fallbackPinnedList.get(fp).favoriteId || fallbackPinnedList.get(fp).desktopId) === normCheck) {
                    isPinned = true;
                    break;
                }
            }
        }

        var items = [
            {
                isSep: false,
                label: "Open",
                iconSource: "system-run",
                actionId: "",
                actionArg: null,
                customOp: "",
                favId: "",
                nativeAct: null,
                enabled: true,
                isOpen: true
            }
        ];

        // Explicit Pin / Unpin to App Launcher option
        if (isPinned) {
            items.push({
                isSep: false,
                label: "Unpin from App Launcher",
                iconSource: "window-unpin",
                actionId: "",
                actionArg: null,
                customOp: "unpin",
                favId: matchedFavId || favId,
                nativeAct: nativeFavRemove,
                enabled: true,
                isOpen: false
            });
        } else if (favId || nativeFavAdd) {
            items.push({
                isSep: false,
                label: "Pin to App Launcher",
                iconSource: "pin",
                actionId: "",
                actionArg: null,
                customOp: "pin",
                favId: favId,
                nativeAct: nativeFavAdd,
                enabled: true,
                isOpen: false
            });
        }

        if (filteredActions.length > 0) {
            items.push({ isSep: true, label: "", iconSource: "", actionId: "", actionArg: null, customOp: "", favId: "", nativeAct: null, enabled: false, isOpen: false });
            var prevWasSep = true;
            for (var k = 0; k < filteredActions.length; ++k) {
                var fAct = filteredActions[k];
                if (!fAct) continue;
                if (fAct.type === "separator") {
                    if (!prevWasSep) {
                        items.push({ isSep: true, label: "", iconSource: "", actionId: "", actionArg: null, customOp: "", favId: "", nativeAct: null, enabled: false, isOpen: false });
                        prevWasSep = true;
                    }
                    continue;
                }
                if (fAct.type === "title" || !fAct.text) {
                    continue;
                }
                if (fAct.subActions && fAct.subActions.length > 0 && !fAct.actionId) {
                    continue;
                }
                prevWasSep = false;
                items.push({
                    isSep: false,
                    label: String(fAct.text),
                    iconSource: fAct.icon ? fAct.icon : "",
                    actionId: fAct.actionId !== undefined ? String(fAct.actionId) : "",
                    actionArg: fAct.actionArgument !== undefined ? fAct.actionArgument : null,
                    customOp: "",
                    favId: "",
                    nativeAct: null,
                    enabled: fAct.enabled !== undefined ? Boolean(fAct.enabled) : true,
                    isOpen: false
                });
            }
            if (items.length > 0 && items[items.length - 1].isSep) {
                items.pop();
            }
        }

        var pt = anchorItem.mapToItem(popupRoot, mx, my);
        var menuW = 246;
        var estH = 16;
        for (var j = 0; j < items.length; ++j) {
            estH += items[j].isSep ? 11 : 34;
        }
        var clampedX = Math.max(12, Math.min(pt.x, popupRoot.width - menuW - 12));
        var clampedY = Math.max(12, Math.min(pt.y, popupRoot.height - estH - 12));

        root.appMenuModel = targetModel;
        root.appMenuRow = rowIdx;
        root.appMenuFromFavGrid = Boolean(isFromFavoritesGrid);
        root.appMenuRawItems = items;
        root.appMenuItems = items;
        root.appMenuX = clampedX;
        root.appMenuY = clampedY;
        root.appMenuOpen = true;
    }

    function executeAppMenuAction(itemIdx) {
        var itemObj = (itemIdx >= 0 && itemIdx < root.appMenuRawItems.length)
            ? root.appMenuRawItems[itemIdx] : null;
        if (!itemObj || !root.appMenuModel || root.appMenuRow < 0) {
            root.appMenuOpen = false;
            return;
        }
        var target = root.appMenuModel;
        var rowIdx = root.appMenuRow;
        var fromFavGrid = root.appMenuFromFavGrid;
        root.appMenuOpen = false;

        if (itemObj.isOpen) {
            target.trigger(rowIdx, "", null);
            root.expanded = false;
            return;
        }

        var fm = rootModel.favoritesModel;

        if (itemObj.customOp === "pin") {
            var addCandidates = [];
            var pushAdd = function(val) {
                var s = String(val || "").trim();
                if (s && addCandidates.indexOf(s) === -1) addCandidates.push(s);
            };
            if (itemObj.nativeAct && itemObj.nativeAct.actionArgument && itemObj.nativeAct.actionArgument.favoriteId) {
                pushAdd(itemObj.nativeAct.actionArgument.favoriteId);
            }
            pushAdd(itemObj.favId);
            var normPin = root.normalizeFavKey(itemObj.favId);
            if (normPin) {
                pushAdd("applications:" + normPin);
                pushAdd(normPin);
            }

            var beforePinCount = (fm && typeof fm.count === "number") ? fm.count : -1;
            if (fm && typeof fm.addFavorite === "function") {
                for (var pi = 0; pi < addCandidates.length; ++pi) {
                    try {
                        fm.addFavorite(addCandidates[pi]);
                        if (fm.count > beforePinCount || root.findMatchingFavoriteId(addCandidates[pi])) {
                            break;
                        }
                    } catch (e) {}
                }
            }
            if (fm && typeof fm.count === "number" && fm.count === beforePinCount && itemObj.nativeAct && itemObj.nativeAct.actionId) {
                try {
                    target.trigger(rowIdx, String(itemObj.nativeAct.actionId), itemObj.nativeAct.actionArgument !== undefined ? itemObj.nativeAct.actionArgument : null);
                } catch (e) {}
            }
            if (!root.hasSharedFavorites && normPin) {
                var cfgFavs = (Plasmoid.configuration.favorites || []).slice();
                var existsCfg = false;
                for (var ci = 0; ci < cfgFavs.length; ++ci) {
                    if (root.normalizeFavKey(cfgFavs[ci]) === normPin) {
                        existsCfg = true;
                        break;
                    }
                }
                if (!existsCfg) {
                    cfgFavs.unshift(normPin);
                    Plasmoid.configuration.favorites = cfgFavs;
                    root.rebuildAppModels();
                }
            }
            return;
        }

        if (itemObj.customOp === "unpin") {
            var remCandidates = [];
            var pushRem = function(val) {
                var s = String(val || "").trim();
                if (s && remCandidates.indexOf(s) === -1) remCandidates.push(s);
            };

            // 1. If unpinning directly from Pinned grid, grab the exact internal ID at rowIdx first
            if (fromFavGrid && fm) {
                try {
                    if (fm.favorites && rowIdx >= 0 && rowIdx < fm.favorites.length) {
                        pushRem(fm.favorites[rowIdx]);
                    }
                } catch (e) {}
                try {
                    if (typeof fm.index === "function" && typeof fm.data === "function") {
                        pushRem(fm.data(fm.index(rowIdx, 0), Qt.UserRole + 3));
                    }
                } catch (e) {}
            }
            if (itemObj.nativeAct && itemObj.nativeAct.actionArgument && itemObj.nativeAct.actionArgument.favoriteId) {
                pushRem(itemObj.nativeAct.actionArgument.favoriteId);
            }
            pushRem(root.findMatchingFavoriteId(itemObj.favId));
            pushRem(itemObj.favId);
            var normUnpin = root.normalizeFavKey(itemObj.favId);
            if (normUnpin) {
                pushRem("applications:" + normUnpin);
                pushRem(normUnpin);
            }

            var beforeRemCount = (fm && typeof fm.count === "number") ? fm.count : -1;
            // 2. Call removeFavorite directly on KAStatsFavoritesModel until count drops
            if (fm && typeof fm.removeFavorite === "function") {
                for (var ri = 0; ri < remCandidates.length; ++ri) {
                    try {
                        fm.removeFavorite(remCandidates[ri]);
                        if (fm.count < beforeRemCount) {
                            break;
                        }
                    } catch (e) {}
                }
            }
            // 3. Fallback: invoke Kicker's raw untouched action (with intact C++ favoriteModel pointer)
            if (fm && typeof fm.count === "number" && fm.count === beforeRemCount) {
                if (itemObj.nativeAct && itemObj.nativeAct.actionId) {
                    try {
                        target.trigger(rowIdx, String(itemObj.nativeAct.actionId), itemObj.nativeAct.actionArgument !== undefined ? itemObj.nativeAct.actionArgument : null);
                    } catch (e) {}
                }
            }
            if (fm && typeof fm.count === "number" && fm.count === beforeRemCount && remCandidates.length > 0) {
                try {
                    target.trigger(rowIdx, "_kicker_favorite_remove", { favoriteModel: fm, favoriteId: remCandidates[0] });
                } catch (e) {}
            }
            // 4. Also update fallbackPinnedList / Plasmoid.configuration.favorites
            if (!root.hasSharedFavorites) {
                var nextFavs = [];
                var existing = Plasmoid.configuration.favorites || [];
                for (var u = 0; u < existing.length; ++u) {
                    if (root.normalizeFavKey(existing[u]) !== normUnpin) {
                        nextFavs.push(existing[u]);
                    }
                }
                Plasmoid.configuration.favorites = nextFavs;
                for (var fi2 = fallbackPinnedList.count - 1; fi2 >= 0; --fi2) {
                    var fpItem = fallbackPinnedList.get(fi2);
                    if (root.normalizeFavKey(fpItem.favoriteId || fpItem.desktopId) === normUnpin) {
                        fallbackPinnedList.remove(fi2);
                    }
                }
            }
            return;
        }

        var aid = itemObj.actionId !== undefined ? String(itemObj.actionId) : "";
        var arg = itemObj.actionArg !== undefined ? itemObj.actionArg : null;
        var shouldClose = target.trigger(rowIdx, aid, arg);

        var lowerAid = aid.toLowerCase();
        if (shouldClose !== false && lowerAid.indexOf("favorite") === -1 && lowerAid.indexOf("pin") === -1) {
            root.expanded = false;
        }
    }

    Timer {
        id: refreshTimer
        interval: 350
        repeat: false
        onTriggered: root.rebuildAppModels()
    }

    Connections {
        target: rootModel
        function onRefreshed() { refreshTimer.restart(); }
        function onCountChanged() { refreshTimer.restart(); }
    }

    Connections {
        target: Plasmoid.configuration
        function onAlignLeftChanged() {
            execSource.run("/usr/local/bin/apexos-align " + (Plasmoid.configuration.alignLeft ? "left" : "center"));
        }
        function onAllAppsModeChanged() {
            root.selectedCategorySlot = -1;
            root.selectedCategoryName = "";
        }
    }

    onExpandedChanged: {
        if (expanded) {
            showAllApps = false;
            powerMenuOpen = false;
            appMenuOpen = false;
            selectedCategorySlot = -1;
            selectedCategoryName = "";
            searchQuery = "";
            homeFoldersSource.refresh();
            if (allAppsList.count === 0) {
                rebuildAppModels();
            }
            if (fullRepresentationItem && typeof fullRepresentationItem.prepareForOpen === "function") {
                fullRepresentationItem.prepareForOpen();
            }
        } else {
            appMenuOpen = false;
            powerMenuOpen = false;
            searchQuery = "";
            if (fullRepresentationItem && typeof fullRepresentationItem.clearSearch === "function") {
                fullRepresentationItem.clearSearch();
            }
        }
    }

    Component.onCompleted: {
        populateFooterApps({});
        homeFoldersSource.refresh();
        refreshTimer.start();
    }

    // =========================================================================
    // TASKBAR BUTTON: Full-height freestanding Goshawk emblem (borderless, glow-free)
    // =========================================================================
    compactRepresentation: MouseArea {
        id: startBtn
        Layout.preferredWidth: Math.round(height * 1.10)
        Layout.minimumWidth: height
        Layout.maximumWidth: Math.round(height * 1.20)
        implicitWidth: 50
        implicitHeight: 46
        hoverEnabled: true
        onClicked: root.expanded = !root.expanded

        readonly property string resolvedIcon: Plasmoid.configuration.icon || "/usr/share/icons/Goshawk/start-button.png"
        readonly property bool isImageFile: resolvedIcon.indexOf("/") === 0 || resolvedIcon.indexOf("file://") === 0
        readonly property int customBtnIconSize: Math.max(0, Math.min(48, Number(Plasmoid.configuration.buttonIconSize || 0)))

        Rectangle {
            anchors.fill: parent
            anchors.margins: 1
            radius: 6
            color: root.expanded
                ? root.pressedBg
                : (startBtn.containsMouse ? root.hoverBg : "transparent")

            Image {
                visible: startBtn.isImageFile
                anchors.centerIn: parent
                width: startBtn.customBtnIconSize > 0 ? startBtn.customBtnIconSize : Math.max(28, parent.width - 2)
                height: startBtn.customBtnIconSize > 0 ? startBtn.customBtnIconSize : Math.max(28, parent.height - 2)
                source: startBtn.isImageFile
                    ? (startBtn.resolvedIcon.indexOf("file://") === 0 ? startBtn.resolvedIcon : "file://" + startBtn.resolvedIcon)
                    : ""
                fillMode: Image.PreserveAspectFit
                smooth: true
                mipmap: true
                asynchronous: false
            }

            Kirigami.Icon {
                visible: !startBtn.isImageFile
                anchors.centerIn: parent
                width: startBtn.customBtnIconSize > 0 ? startBtn.customBtnIconSize : Math.max(28, Math.min(parent.width, parent.height) - 2)
                height: width
                roundToIconSize: false
                source: startBtn.isImageFile ? "" : startBtn.resolvedIcon
                smooth: true
            }
        }
    }

    // =========================================================================
    // FULL REPRESENTATION: 14px Rounded Goshawk App Launcher (auto-sizes cleanly to icons)
    // =========================================================================
    fullRepresentation: Item {
        id: startPopup
        focus: true

        readonly property int pinnedIconSize: Math.max(20, Math.min(64, Number(Plasmoid.configuration.pinnedIconSize || 34)))
        readonly property int pinnedIconSpacing: Math.max(0, Math.min(24, Number(Plasmoid.configuration.pinnedIconSpacing !== undefined ? Plasmoid.configuration.pinnedIconSpacing : 6)))
        readonly property int recentIconSize: Math.max(16, Math.min(56, Number(Plasmoid.configuration.recentIconSize || 28)))
        readonly property int recentIconSpacing: Math.max(0, Math.min(20, Number(Plasmoid.configuration.recentIconSpacing !== undefined ? Plasmoid.configuration.recentIconSpacing : 4)))
        readonly property int allAppsIconSize: Math.max(16, Math.min(56, Number(Plasmoid.configuration.allAppsIconSize || 26)))
        readonly property int allAppsIconSpacing: Math.max(0, Math.min(16, Number(Plasmoid.configuration.allAppsIconSpacing !== undefined ? Plasmoid.configuration.allAppsIconSpacing : 4)))
        readonly property int footerIconSize: Math.max(14, Math.min(36, Number(Plasmoid.configuration.footerIconSize || 20)))
        readonly property int footerIconSpacing: Math.max(0, Math.min(24, Number(Plasmoid.configuration.footerIconSpacing !== undefined ? Plasmoid.configuration.footerIconSpacing : 4)))
        readonly property int footerButtonHeight: Math.max(38, footerIconSize + 18)
        readonly property int footerBarHeight: Math.max(58, footerButtonHeight + 20)

        readonly property int pinnedCellHeight: pinnedIconSize + 38 + pinnedIconSpacing
        readonly property int homeCellHeight: Math.max(34, recentIconSize + 12) + recentIconSpacing

        readonly property int pinnedCount: root.hasSharedFavorites ? favoritesGrid.count : fallbackPinnedList.count
        readonly property int pinnedRows: pinnedCount > 0 ? Math.ceil(pinnedCount / 6) : 0
        readonly property int pinnedContentHeight: pinnedRows * pinnedCellHeight
        readonly property int homeRows: homeFoldersList.count > 0 ? Math.ceil(homeFoldersList.count / 3) : 0
        readonly property int homeContentHeight: Math.min(homeCellHeight * 3, homeRows * homeCellHeight)
        readonly property int screenAvailHeight: Screen.desktopAvailableHeight > 0
            ? Screen.desktopAvailableHeight
            : (Screen.height > 0 ? Screen.height : 1080)
        readonly property int maxPopupHeight: Math.max(420, screenAvailHeight - 96)
        readonly property bool isListViewActive: root.showAllApps || root.searchQuery.trim().length > 0
        readonly property int homePinnedPopupHeight: Math.min(
            maxPopupHeight,
            Math.max(240, 168 + footerBarHeight + homeContentHeight + pinnedContentHeight)
        )
        readonly property int dynamicPopupHeight: isListViewActive
            ? Math.min(maxPopupHeight, Math.max(homePinnedPopupHeight, 520))
            : homePinnedPopupHeight

        Layout.minimumWidth: 620
        Layout.preferredWidth: 640
        Layout.maximumWidth: 680
        Layout.minimumHeight: dynamicPopupHeight
        Layout.preferredHeight: dynamicPopupHeight
        Layout.maximumHeight: dynamicPopupHeight
        implicitWidth: 640
        implicitHeight: dynamicPopupHeight

        function clearSearch() {
            searchField.text = "";
            root.searchQuery = "";
            searchField.cursorPosition = 0;
        }

        function focusSearch() {
            if (!root.expanded) {
                return;
            }
            searchField.forceActiveFocus();
            searchField.cursorPosition = searchField.text.length;
        }

        function prepareForOpen() {
            clearSearch();
            focusSearch();
            focusRetryTimerFast.restart();
            focusRetryTimerSettle.restart();
        }

        Timer {
            id: focusRetryTimerFast
            interval: 30
            repeat: false
            onTriggered: startPopup.focusSearch()
        }

        Timer {
            id: focusRetryTimerSettle
            interval: 120
            repeat: false
            onTriggered: startPopup.focusSearch()
        }

        Connections {
            target: root
            function onExpandedChanged() {
                if (root.expanded) {
                    startPopup.prepareForOpen();
                } else {
                    focusRetryTimerFast.stop();
                    focusRetryTimerSettle.stop();
                    startPopup.clearSearch();
                    root.appMenuOpen = false;
                    root.powerMenuOpen = false;
                }
            }
        }

        Connections {
            target: startPopup.Window.window
            ignoreUnknownSignals: true
            function onActiveChanged() {
                if (startPopup.Window.active && root.expanded) {
                    startPopup.focusSearch();
                }
            }
            function onVisibleChanged() {
                if (startPopup.Window.window && startPopup.Window.window.visible && root.expanded) {
                    startPopup.prepareForOpen();
                } else if (startPopup.Window.window && !startPopup.Window.window.visible) {
                    focusRetryTimerFast.stop();
                    focusRetryTimerSettle.stop();
                    startPopup.clearSearch();
                }
            }
        }

        onVisibleChanged: {
            if (visible && root.expanded) {
                prepareForOpen();
            } else if (!visible) {
                focusRetryTimerFast.stop();
                focusRetryTimerSettle.stop();
                clearSearch();
                root.appMenuOpen = false;
                root.powerMenuOpen = false;
            }
        }

        Keys.onPressed: function(event) {
            if (event.key === Qt.Key_Escape) {
                if (root.appMenuOpen) {
                    root.appMenuOpen = false;
                } else if (root.powerMenuOpen) {
                    root.powerMenuOpen = false;
                } else if (searchField.text.length > 0) {
                    startPopup.clearSearch();
                    startPopup.focusSearch();
                } else {
                    root.expanded = false;
                }
                event.accepted = true;
                return;
            }
            if (!searchField.activeFocus
                && event.text.length > 0
                && !(event.modifiers & (Qt.ControlModifier | Qt.AltModifier | Qt.MetaModifier))
                && event.key !== Qt.Key_Return
                && event.key !== Qt.Key_Enter
                && event.key !== Qt.Key_Tab
                && event.key !== Qt.Key_Backtab
                && event.key !== Qt.Key_Backspace) {
                searchField.forceActiveFocus();
                searchField.text = searchField.text + event.text;
                searchField.cursorPosition = searchField.text.length;
                event.accepted = true;
            }
        }

        // Absorb stray right-clicks on empty launcher space so Plasma's applet menu only opens from the taskbar icon
        MouseArea {
            anchors.fill: parent
            acceptedButtons: Qt.RightButton
            z: -1
            onClicked: function(mouse) {
                root.appMenuOpen = false;
                root.powerMenuOpen = false;
                mouse.accepted = true;
            }
        }

        Item {
            anchors.fill: parent

            ColumnLayout {
                anchors.fill: parent
                spacing: 0

                // --- TOP CONTENT AREA ---
                ColumnLayout {
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.leftMargin: 24
                    Layout.rightMargin: 24
                    Layout.topMargin: 20
                    Layout.bottomMargin: 12
                    spacing: 14

                    // 2A. LIVE SEARCH RESULTS MODE
                    ListView {
                        id: searchListView
                        visible: root.searchQuery.trim().length > 0
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        clip: true
                        spacing: 4
                        model: runnerModel.count > 0 ? runnerModel.modelForRow(0) : null

                        delegate: Rectangle {
                            width: searchListView.width
                            height: 46
                            radius: 6
                            color: searchMouse.containsMouse ? root.hoverBg : "transparent"

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 10
                                anchors.rightMargin: 10
                                spacing: 12

                                Kirigami.Icon {
                                    source: model.decoration || "application-x-executable"
                                    Layout.preferredWidth: 28
                                    Layout.preferredHeight: 28
                                }

                                ColumnLayout {
                                    Layout.fillWidth: true
                                    spacing: 1
                                    QQC2.Label {
                                        text: model.display || ""
                                        color: root.textPrimary
                                        font.pixelSize: 13
                                        font.weight: Font.Medium
                                        elide: Text.ElideRight
                                        Layout.fillWidth: true
                                    }
                                    QQC2.Label {
                                        text: model.description || "Application"
                                        color: root.textSecondary
                                        font.pixelSize: 11
                                        elide: Text.ElideRight
                                        Layout.fillWidth: true
                                    }
                                }
                            }

                            MouseArea {
                                id: searchMouse
                                anchors.fill: parent
                                acceptedButtons: Qt.LeftButton | Qt.RightButton
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: function(mouse) {
                                    var m = runnerModel.modelForRow(0);
                                    if (!m) return;
                                    if (mouse.button === Qt.RightButton) {
                                        mouse.accepted = true;
                                        var dActs = (typeof model.actionList !== "undefined") ? model.actionList : null;
                                        var sFav = (typeof model.favoriteId !== "undefined") ? String(model.favoriteId) : "";
                                        root.openAppContextMenu(m, index, dActs, searchMouse, mouse.x, mouse.y, startPopup, sFav, false);
                                    } else {
                                        m.trigger(index, "", null);
                                        root.expanded = false;
                                    }
                                }
                            }
                        }
                    }

                    // 2B. HOME FOLDERS + PINNED (BOTTOM)
                    ColumnLayout {
                        visible: root.searchQuery.trim().length === 0 && !root.showAllApps
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        spacing: 10

                        RowLayout {
                            Layout.fillWidth: true
                            QQC2.Label {
                                text: "Home"
                                color: root.textPrimary
                                font.pixelSize: 14
                                font.weight: Font.DemiBold
                                Layout.fillWidth: true
                            }

                            Rectangle {
                                height: 26
                                width: openHomeRow.implicitWidth + 18
                                radius: 6
                                color: openHomeBtnMouse.containsMouse ? root.hoverBg : root.cardBg
                                border.width: 1
                                border.color: root.borderSubtle

                                RowLayout {
                                    id: openHomeRow
                                    anchors.centerIn: parent
                                    spacing: 4
                                    QQC2.Label {
                                        text: "Open Home"
                                        color: root.textPrimary
                                        font.pixelSize: 11
                                        font.weight: Font.Medium
                                    }
                                    QQC2.Label {
                                        text: "›"
                                        color: root.textSecondary
                                        font.pixelSize: 14
                                    }
                                }

                                MouseArea {
                                    id: openHomeBtnMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: root.openFolderPath(root.homeDirPath)
                                }
                            }
                        }

                        GridView {
                            id: homeGrid
                            Layout.fillWidth: true
                            Layout.preferredHeight: startPopup.homeContentHeight
                            cellWidth: Math.floor(width / 3)
                            cellHeight: startPopup.homeCellHeight
                            clip: true
                            interactive: contentHeight > height + 2
                            model: homeFoldersList
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar {
                                policy: homeGrid.contentHeight > homeGrid.height + 2
                                    ? QQC2.ScrollBar.AsNeeded
                                    : QQC2.ScrollBar.AlwaysOff
                            }

                            delegate: Item {
                                width: homeGrid.cellWidth
                                height: homeGrid.cellHeight

                                Rectangle {
                                    anchors.fill: parent
                                    anchors.margins: Math.max(1, Math.floor(startPopup.recentIconSpacing / 2))
                                    radius: 6
                                    color: homeFolderMouse.containsMouse ? root.hoverBg : "transparent"

                                    RowLayout {
                                        anchors.fill: parent
                                        anchors.leftMargin: 8
                                        anchors.rightMargin: 8
                                        spacing: 8

                                        Kirigami.Icon {
                                            source: model.folderIcon || "folder"
                                            Layout.preferredWidth: startPopup.recentIconSize
                                            Layout.preferredHeight: startPopup.recentIconSize
                                        }

                                        QQC2.Label {
                                            text: model.folderName
                                            color: root.textPrimary
                                            font.pixelSize: 12
                                            font.weight: Font.Medium
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }

                                    MouseArea {
                                        id: homeFolderMouse
                                        anchors.fill: parent
                                        acceptedButtons: Qt.LeftButton
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.openFolderPath(model.folderPath)
                                    }
                                }
                            }
                        }

                        RowLayout {
                            Layout.fillWidth: true
                            Layout.topMargin: 2
                            QQC2.Label {
                                text: "Pinned"
                                color: root.textPrimary
                                font.pixelSize: 14
                                font.weight: Font.DemiBold
                                Layout.fillWidth: true
                            }

                            Rectangle {
                                height: 26
                                width: allAppsRow.implicitWidth + 18
                                radius: 6
                                color: allAppsBtnMouse.containsMouse ? root.hoverBg : root.cardBg
                                border.width: 1
                                border.color: root.borderSubtle

                                RowLayout {
                                    id: allAppsRow
                                    anchors.centerIn: parent
                                    spacing: 4
                                    QQC2.Label {
                                        text: root.useCategoryGroups ? "App groups" : "All apps"
                                        color: root.textPrimary
                                        font.pixelSize: 11
                                        font.weight: Font.Medium
                                    }
                                    QQC2.Label {
                                        text: "›"
                                        color: root.textSecondary
                                        font.pixelSize: 14
                                    }
                                }

                                MouseArea {
                                    id: allAppsBtnMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        root.selectedCategorySlot = -1;
                                        root.selectedCategoryName = "";
                                        root.showAllApps = true;
                                    }
                                }
                            }
                        }

                        Item {
                            Layout.fillWidth: true
                            Layout.fillHeight: true

                            GridView {
                                id: favoritesGrid
                                anchors.fill: parent
                                visible: root.hasSharedFavorites
                                cellWidth: Math.floor(width / 6)
                                cellHeight: startPopup.pinnedCellHeight
                                clip: true
                                interactive: contentHeight > height + 2
                                model: rootModel.favoritesModel
                                QQC2.ScrollBar.vertical: QQC2.ScrollBar {
                                    policy: favoritesGrid.contentHeight > favoritesGrid.height + 2
                                        ? QQC2.ScrollBar.AsNeeded
                                        : QQC2.ScrollBar.AlwaysOff
                                }

                                delegate: Item {
                                    width: favoritesGrid.cellWidth
                                    height: favoritesGrid.cellHeight

                                    Rectangle {
                                        anchors.fill: parent
                                        anchors.margins: Math.max(1, Math.floor(startPopup.pinnedIconSpacing / 2))
                                        radius: 8
                                        color: favMouse.containsMouse ? root.hoverBg : "transparent"

                                        ColumnLayout {
                                            anchors.centerIn: parent
                                            width: parent.width - 8
                                            spacing: 6

                                            Kirigami.Icon {
                                                source: model.decoration || "application-x-executable"
                                                Layout.preferredWidth: startPopup.pinnedIconSize
                                                Layout.preferredHeight: startPopup.pinnedIconSize
                                                Layout.alignment: Qt.AlignHCenter
                                            }

                                            QQC2.Label {
                                                text: model.display || ""
                                                color: root.textPrimary
                                                font.pixelSize: 11
                                                horizontalAlignment: Text.AlignHCenter
                                                maximumLineCount: 2
                                                wrapMode: Text.WordWrap
                                                elide: Text.ElideRight
                                                Layout.fillWidth: true
                                            }
                                        }

                                        MouseArea {
                                            id: favMouse
                                            anchors.fill: parent
                                            acceptedButtons: Qt.LeftButton | Qt.RightButton
                                            hoverEnabled: true
                                            cursorShape: Qt.PointingHandCursor
                                            onClicked: function(mouse) {
                                                if (mouse.button === Qt.RightButton) {
                                                    mouse.accepted = true;
                                                    var fActs = (typeof model.actionList !== "undefined") ? model.actionList : null;
                                                    var fFav = (typeof model.favoriteId !== "undefined") ? String(model.favoriteId) : "";
                                                    root.openAppContextMenu(rootModel.favoritesModel, index, fActs, favMouse, mouse.x, mouse.y, startPopup, fFav, true);
                                                } else {
                                                    rootModel.favoritesModel.trigger(index, "", null);
                                                    root.expanded = false;
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            GridView {
                                id: fallbackPinnedGrid
                                anchors.fill: parent
                                visible: !root.hasSharedFavorites
                                cellWidth: Math.floor(width / 6)
                                cellHeight: startPopup.pinnedCellHeight
                                clip: true
                                interactive: contentHeight > height + 2
                                model: fallbackPinnedList
                                QQC2.ScrollBar.vertical: QQC2.ScrollBar {
                                    policy: fallbackPinnedGrid.contentHeight > fallbackPinnedGrid.height + 2
                                        ? QQC2.ScrollBar.AsNeeded
                                        : QQC2.ScrollBar.AlwaysOff
                                }

                                delegate: Item {
                                    width: fallbackPinnedGrid.cellWidth
                                    height: fallbackPinnedGrid.cellHeight

                                    Rectangle {
                                        anchors.fill: parent
                                        anchors.margins: Math.max(1, Math.floor(startPopup.pinnedIconSpacing / 2))
                                        radius: 8
                                        color: pinMouse.containsMouse ? root.hoverBg : "transparent"

                                        ColumnLayout {
                                            anchors.centerIn: parent
                                            width: parent.width - 8
                                            spacing: 6

                                            Kirigami.Icon {
                                                source: model.appIcon
                                                Layout.preferredWidth: startPopup.pinnedIconSize
                                                Layout.preferredHeight: startPopup.pinnedIconSize
                                                Layout.alignment: Qt.AlignHCenter
                                            }

                                            QQC2.Label {
                                                text: model.appName
                                                color: root.textPrimary
                                                font.pixelSize: 11
                                                horizontalAlignment: Text.AlignHCenter
                                                maximumLineCount: 2
                                                wrapMode: Text.WordWrap
                                                elide: Text.ElideRight
                                                Layout.fillWidth: true
                                            }
                                        }

                                        MouseArea {
                                            id: pinMouse
                                            anchors.fill: parent
                                            acceptedButtons: Qt.LeftButton | Qt.RightButton
                                            hoverEnabled: true
                                            cursorShape: Qt.PointingHandCursor
                                            onClicked: function(mouse) {
                                                if (mouse.button === Qt.RightButton) {
                                                    mouse.accepted = true;
                                                    var tm = (model.modelSlot >= 0 && model.modelSlot < root.modelRegistry.length)
                                                        ? root.modelRegistry[model.modelSlot] : null;
                                                    root.openAppContextMenu(tm, model.childIndex, null, pinMouse, mouse.x, mouse.y, startPopup, model.favoriteId || model.desktopId, true);
                                                } else {
                                                    root.launchEntry(model.modelSlot, model.childIndex);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // 2C. ALL APPS VIEW (ALPHABETICAL A-Z OR APP GROUPS)
                    ColumnLayout {
                        visible: root.searchQuery.trim().length === 0 && root.showAllApps
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        spacing: 12

                        RowLayout {
                            Layout.fillWidth: true
                            QQC2.Label {
                                text: {
                                    if (!root.useCategoryGroups) return "All apps";
                                    return root.selectedCategorySlot >= 0 ? root.selectedCategoryName : "App groups";
                                }
                                color: root.textPrimary
                                font.pixelSize: 14
                                font.weight: Font.DemiBold
                                Layout.fillWidth: true
                            }

                            Rectangle {
                                height: 26
                                width: backRow.implicitWidth + 18
                                radius: 6
                                color: backBtnMouse.containsMouse ? root.hoverBg : root.cardBg
                                border.width: 1
                                border.color: root.borderSubtle

                                RowLayout {
                                    id: backRow
                                    anchors.centerIn: parent
                                    spacing: 4
                                    QQC2.Label {
                                        text: "‹"
                                        color: root.textSecondary
                                        font.pixelSize: 14
                                    }
                                    QQC2.Label {
                                        text: (root.useCategoryGroups && root.selectedCategorySlot >= 0) ? "Groups" : "Back"
                                        color: root.textPrimary
                                        font.pixelSize: 11
                                        font.weight: Font.Medium
                                    }
                                }

                                MouseArea {
                                    id: backBtnMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        if (root.useCategoryGroups && root.selectedCategorySlot >= 0) {
                                            root.selectedCategorySlot = -1;
                                            root.selectedCategoryName = "";
                                        } else {
                                            root.showAllApps = false;
                                        }
                                    }
                                }
                            }
                        }

                        ListView {
                            id: allAppsView
                            visible: !root.useCategoryGroups
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            clip: true
                            spacing: startPopup.allAppsIconSpacing
                            model: allAppsList
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar { active: true }

                            section.property: "sectionLetter"
                            section.criteria: ViewSection.FullString
                            section.delegate: Item {
                                width: allAppsView.width - 12
                                height: 28

                                QQC2.Label {
                                    anchors.left: parent.left
                                    anchors.leftMargin: 12
                                    anchors.verticalCenter: parent.verticalCenter
                                    text: section
                                    color: root.accentBlue
                                    font.pixelSize: 12
                                    font.weight: Font.Bold
                                }
                            }

                            delegate: Rectangle {
                                width: allAppsView.width - 12
                                height: Math.max(36, startPopup.allAppsIconSize + 14)
                                radius: 6
                                color: azMouse.containsMouse ? root.hoverBg : "transparent"

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 12
                                    anchors.rightMargin: 10
                                    spacing: 12

                                    Kirigami.Icon {
                                        source: model.appIcon
                                        Layout.preferredWidth: startPopup.allAppsIconSize
                                        Layout.preferredHeight: startPopup.allAppsIconSize
                                    }

                                    QQC2.Label {
                                        text: model.appName
                                        color: root.textPrimary
                                        font.pixelSize: 12
                                        elide: Text.ElideRight
                                        Layout.fillWidth: true
                                    }
                                }

                                MouseArea {
                                    id: azMouse
                                    anchors.fill: parent
                                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: function(mouse) {
                                        if (mouse.button === Qt.RightButton) {
                                            mouse.accepted = true;
                                            var tm = (model.modelSlot >= 0 && model.modelSlot < root.modelRegistry.length)
                                                ? root.modelRegistry[model.modelSlot] : null;
                                            root.openAppContextMenu(tm, model.childIndex, null, azMouse, mouse.x, mouse.y, startPopup, model.favoriteId || model.desktopId, false);
                                        } else {
                                            root.launchEntry(model.modelSlot, model.childIndex);
                                        }
                                    }
                                }
                            }
                        }

                        ListView {
                            id: categoriesView
                            visible: root.useCategoryGroups && root.selectedCategorySlot < 0
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            clip: true
                            spacing: startPopup.allAppsIconSpacing
                            model: categoriesList
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar { active: true }

                            delegate: Rectangle {
                                width: categoriesView.width - 12
                                height: Math.max(42, startPopup.allAppsIconSize + 18)
                                radius: 8
                                color: catMouse.containsMouse ? root.hoverBg : "transparent"

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 12
                                    anchors.rightMargin: 12
                                    spacing: 12

                                    Kirigami.Icon {
                                        source: model.catIcon
                                        Layout.preferredWidth: startPopup.allAppsIconSize
                                        Layout.preferredHeight: startPopup.allAppsIconSize
                                    }

                                    QQC2.Label {
                                        text: model.catName
                                        color: root.textPrimary
                                        font.pixelSize: 13
                                        font.weight: Font.Medium
                                        elide: Text.ElideRight
                                        Layout.fillWidth: true
                                    }

                                    QQC2.Label {
                                        text: model.appCount + " apps"
                                        color: root.textSecondary
                                        font.pixelSize: 11
                                    }

                                    QQC2.Label {
                                        text: "›"
                                        color: root.textSecondary
                                        font.pixelSize: 16
                                    }
                                }

                                MouseArea {
                                    id: catMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: root.openCategory(model.catSlot, model.catName)
                                }
                            }
                        }

                        ListView {
                            id: categoryAppsView
                            visible: root.useCategoryGroups && root.selectedCategorySlot >= 0
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            clip: true
                            spacing: startPopup.allAppsIconSpacing
                            model: activeCategoryAppsList
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar { active: true }

                            delegate: Rectangle {
                                width: categoryAppsView.width - 12
                                height: Math.max(40, startPopup.allAppsIconSize + 16)
                                radius: 6
                                color: catAppMouse.containsMouse ? root.hoverBg : "transparent"

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 12
                                    anchors.rightMargin: 10
                                    spacing: 12

                                    Kirigami.Icon {
                                        source: model.appIcon
                                        Layout.preferredWidth: startPopup.allAppsIconSize
                                        Layout.preferredHeight: startPopup.allAppsIconSize
                                    }

                                    ColumnLayout {
                                        Layout.fillWidth: true
                                        spacing: 1
                                        QQC2.Label {
                                            text: model.appName
                                            color: root.textPrimary
                                            font.pixelSize: 12
                                            font.weight: Font.Medium
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                        QQC2.Label {
                                            visible: model.appDesc.length > 0
                                            text: model.appDesc
                                            color: root.textSecondary
                                            font.pixelSize: 10
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }
                                }

                                MouseArea {
                                    id: catAppMouse
                                    anchors.fill: parent
                                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: function(mouse) {
                                        if (mouse.button === Qt.RightButton) {
                                            mouse.accepted = true;
                                            var tm = (model.modelSlot >= 0 && model.modelSlot < root.modelRegistry.length)
                                                ? root.modelRegistry[model.modelSlot] : null;
                                            root.openAppContextMenu(tm, model.childIndex, null, catAppMouse, mouse.x, mouse.y, startPopup, model.favoriteId || model.desktopId, false);
                                        } else {
                                            root.launchEntry(model.modelSlot, model.childIndex);
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // 3. Search Pill (below Pinned items, directly above bottom bar)
                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 38
                        Layout.minimumHeight: 38
                        height: 38
                        radius: 19
                        color: root.cardBg
                        border.width: searchField.activeFocus ? 2 : 1
                        border.color: searchField.activeFocus ? root.accentBlue : root.borderSubtle

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 14
                            anchors.rightMargin: 12
                            spacing: 10

                            Kirigami.Icon {
                                source: "search"
                                Layout.preferredWidth: 16
                                Layout.preferredHeight: 16
                                color: root.textSecondary
                            }

                            QQC2.TextField {
                                id: searchField
                                focus: true
                                Layout.fillWidth: true
                                placeholderText: "Search for apps, settings, and documents"
                                placeholderTextColor: root.textSecondary
                                color: root.textPrimary
                                font.pixelSize: 13
                                background: null
                                onTextChanged: root.searchQuery = text
                                Keys.onEscapePressed: {
                                    if (root.appMenuOpen) {
                                        root.appMenuOpen = false;
                                    } else if (root.powerMenuOpen) {
                                        root.powerMenuOpen = false;
                                    } else if (text.length > 0) {
                                        startPopup.clearSearch();
                                        startPopup.focusSearch();
                                    } else {
                                        root.expanded = false;
                                    }
                                }
                                Keys.onReturnPressed: {
                                    if (searchListView.count > 0 && runnerModel.count > 0) {
                                        var m = runnerModel.modelForRow(0);
                                        if (m && m.count > 0) {
                                            m.trigger(0, "", null);
                                            root.expanded = false;
                                        }
                                    }
                                }
                            }

                            QQC2.ToolButton {
                                visible: searchField.text.length > 0
                                icon.name: "edit-clear"
                                implicitWidth: 24
                                implicitHeight: 24
                                onClicked: {
                                    startPopup.clearSearch();
                                    startPopup.focusSearch();
                                }
                            }
                        }
                    }
                }

                // --- BOTTOM POWER & QUICK APPS BAR ---
                Item {
                    Layout.fillWidth: true
                    Layout.preferredHeight: startPopup.footerBarHeight
                    Layout.minimumHeight: startPopup.footerBarHeight
                    height: startPopup.footerBarHeight

                    Rectangle {
                        anchors.fill: parent
                        radius: 13
                        color: root.footerBg
                    }
                    Rectangle {
                        anchors.top: parent.top
                        anchors.left: parent.left
                        anchors.right: parent.right
                        height: 14
                        color: root.footerBg
                    }

                    Rectangle {
                        anchors.top: parent.top
                        anchors.left: parent.left
                        anchors.right: parent.right
                        height: 1
                        color: root.borderSubtle
                    }

                    RowLayout {
                        anchors.fill: parent
                        anchors.leftMargin: 18
                        anchors.rightMargin: 18
                        spacing: Math.max(6, startPopup.footerIconSpacing + 4)

                        // Power Button (Left)
                        Rectangle {
                            Layout.preferredWidth: startPopup.footerButtonHeight
                            Layout.preferredHeight: startPopup.footerButtonHeight
                            radius: 6
                            color: (powerBtnMouse.containsMouse || root.powerMenuOpen) ? root.hoverBg : "transparent"

                            Kirigami.Icon {
                                anchors.centerIn: parent
                                width: Math.max(16, Math.round(startPopup.footerIconSize * 0.9))
                                height: width
                                source: "system-shutdown-symbolic"
                                color: root.textPrimary
                            }

                            MouseArea {
                                id: powerBtnMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.powerMenuOpen = !root.powerMenuOpen
                            }

                            QQC2.ToolTip.visible: powerBtnMouse.containsMouse
                            QQC2.ToolTip.text: "Power"
                            QQC2.ToolTip.delay: 400
                        }

                        // Subtle Vertical Divider
                        Rectangle {
                            Layout.preferredWidth: 1
                            Layout.preferredHeight: Math.max(22, startPopup.footerIconSize + 4)
                            color: root.borderSubtle
                        }

                        // Single-Row Quick Apps: Condor, Merlin, System Settings, Dolphin, Konsole
                        RowLayout {
                            Layout.fillWidth: true
                            Layout.preferredHeight: startPopup.footerButtonHeight
                            spacing: startPopup.footerIconSpacing

                            Repeater {
                                model: footerAppsList

                                delegate: Rectangle {
                                    Layout.fillWidth: true
                                    Layout.preferredWidth: footerBtnRow.implicitWidth + 14
                                    Layout.minimumWidth: Math.max(44, startPopup.footerIconSize + 16)
                                    Layout.preferredHeight: startPopup.footerButtonHeight
                                    radius: 6
                                    color: footerAppMouse.containsMouse ? root.hoverBg : "transparent"

                                    RowLayout {
                                        id: footerBtnRow
                                        anchors.centerIn: parent
                                        width: Math.min(implicitWidth, parent.width - 10)
                                        spacing: 6

                                        Kirigami.Icon {
                                            source: model.appIcon
                                            Layout.preferredWidth: startPopup.footerIconSize
                                            Layout.preferredHeight: startPopup.footerIconSize
                                        }

                                        QQC2.Label {
                                            text: model.appLabel
                                            color: root.textPrimary
                                            font.pixelSize: 11
                                            font.weight: Font.Medium
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }

                                    MouseArea {
                                        id: footerAppMouse
                                        anchors.fill: parent
                                        acceptedButtons: Qt.LeftButton | Qt.RightButton
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: function(mouse) {
                                            if (mouse.button === Qt.RightButton && model.modelSlot >= 0 && model.modelSlot < root.modelRegistry.length) {
                                                mouse.accepted = true;
                                                var tm = root.modelRegistry[model.modelSlot];
                                                root.openAppContextMenu(tm, model.childIndex, null, footerAppMouse, mouse.x, mouse.y, startPopup, model.favoriteId || model.desktopId, false);
                                            } else {
                                                root.launchFooterApp(model.modelSlot, model.childIndex, model.fallbackExec);
                                            }
                                        }
                                    }

                                    QQC2.ToolTip.visible: footerAppMouse.containsMouse
                                    QQC2.ToolTip.text: model.appLabel
                                    QQC2.ToolTip.delay: 500
                                }
                            }
                        }
                    }
                }
            }

            // Floating Power Flyout Menu (Left-anchored above Power button)
            Rectangle {
                visible: root.powerMenuOpen
                width: 170
                height: powerCol.implicitHeight + 12
                radius: 10
                color: root.flyoutBg
                border.width: 1
                border.color: root.borderSubtle
                anchors.left: parent.left
                anchors.leftMargin: 18
                anchors.bottom: parent.bottom
                anchors.bottomMargin: startPopup.footerBarHeight + 6
                z: 20

                ColumnLayout {
                    id: powerCol
                    anchors.fill: parent
                    anchors.margins: 6
                    spacing: 2

                    Repeater {
                        model: [
                            { label: "Lock", icon: "system-lock-screen-symbolic", action: "lock" },
                            { label: "Sleep", icon: "system-suspend-symbolic", action: "sleep" },
                            { label: "Restart", icon: "system-reboot-symbolic", action: "restart" },
                            { label: "Shut down", icon: "system-shutdown-symbolic", action: "shutdown" }
                        ]

                        delegate: Rectangle {
                            Layout.fillWidth: true
                            height: 34
                            radius: 6
                            color: pItemMouse.containsMouse ? root.hoverBg : "transparent"

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 10
                                anchors.rightMargin: 10
                                spacing: 10

                                Kirigami.Icon {
                                    source: modelData.icon
                                    Layout.preferredWidth: 16
                                    Layout.preferredHeight: 16
                                    color: root.textPrimary
                                }

                                QQC2.Label {
                                    text: modelData.label
                                    color: root.textPrimary
                                    font.pixelSize: 12
                                    Layout.fillWidth: true
                                }
                            }

                            MouseArea {
                                id: pItemMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: {
                                    root.powerMenuOpen = false;
                                    root.expanded = false;
                                    if (modelData.action === "lock") {
                                        if (typeof sessionMgmt.lock === "function") sessionMgmt.lock();
                                        else if (typeof sessionMgmt.requestLock === "function") sessionMgmt.requestLock();
                                        else execSource.run("loginctl lock-session");
                                    } else if (modelData.action === "sleep") {
                                        if (typeof sessionMgmt.suspend === "function") sessionMgmt.suspend();
                                        else if (typeof sessionMgmt.requestSuspend === "function") sessionMgmt.requestSuspend();
                                        else execSource.run("systemctl suspend");
                                    } else if (modelData.action === "restart") {
                                        if (typeof sessionMgmt.requestReboot === "function" && sessionMgmt.canReboot !== false) {
                                            sessionMgmt.requestReboot();
                                        } else {
                                            execSource.run("qdbus6 org.kde.Shutdown /Shutdown logoutAndReboot || systemctl reboot");
                                        }
                                    } else if (modelData.action === "shutdown") {
                                        if (typeof sessionMgmt.requestShutdown === "function" && sessionMgmt.canShutdown !== false) {
                                            sessionMgmt.requestShutdown();
                                        } else {
                                            execSource.run("qdbus6 org.kde.Shutdown /Shutdown logoutAndShutdown || systemctl poweroff");
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Click-outside dismissal backdrop for the per-app right-click menu
            MouseArea {
                visible: root.appMenuOpen
                anchors.fill: parent
                acceptedButtons: Qt.LeftButton | Qt.RightButton
                z: 49
                onClicked: function(mouse) {
                    root.appMenuOpen = false;
                    mouse.accepted = true;
                }
            }

            // Declarative Fluent Per-App Right-Click Context Menu Overlay
            Rectangle {
                id: appContextOverlay
                visible: root.appMenuOpen
                x: Math.max(12, Math.min(root.appMenuX, startPopup.width - width - 12))
                y: Math.max(12, Math.min(root.appMenuY, startPopup.height - height - 12))
                width: 246
                height: Math.min(startPopup.height - 24, ctxMenuCol.implicitHeight + 12)
                radius: 10
                color: root.flyoutBg
                border.width: 1
                border.color: root.borderSubtle
                z: 50
                clip: true

                MouseArea {
                    anchors.fill: parent
                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                    onClicked: function(mouse) { mouse.accepted = true; }
                }

                Flickable {
                    anchors.fill: parent
                    anchors.margins: 6
                    contentWidth: width
                    contentHeight: ctxMenuCol.implicitHeight
                    interactive: contentHeight > height
                    clip: true

                    ColumnLayout {
                        id: ctxMenuCol
                        width: parent.width
                        spacing: 2

                        Repeater {
                            model: root.appMenuItems

                            delegate: Item {
                                Layout.fillWidth: true
                                Layout.preferredHeight: modelData.isSep ? 9 : 34

                                Rectangle {
                                    visible: modelData.isSep
                                    anchors.verticalCenter: parent.verticalCenter
                                    anchors.left: parent.left
                                    anchors.right: parent.right
                                    anchors.leftMargin: 6
                                    anchors.rightMargin: 6
                                    height: 1
                                    color: root.borderSubtle
                                }

                                Rectangle {
                                    visible: !modelData.isSep
                                    anchors.fill: parent
                                    radius: 6
                                    color: (ctxRowMouse.containsMouse && modelData.enabled) ? root.hoverBg : "transparent"

                                    RowLayout {
                                        anchors.fill: parent
                                        anchors.leftMargin: 10
                                        anchors.rightMargin: 10
                                        spacing: 10

                                        Item {
                                            Layout.preferredWidth: 16
                                            Layout.preferredHeight: 16

                                            Kirigami.Icon {
                                                anchors.fill: parent
                                                visible: Boolean(modelData.iconSource)
                                                source: modelData.iconSource || ""
                                                color: root.textPrimary
                                                opacity: modelData.enabled ? 1.0 : 0.45
                                            }
                                        }

                                        QQC2.Label {
                                            text: modelData.label || ""
                                            color: modelData.enabled ? root.textPrimary : root.textSecondary
                                            font.pixelSize: 12
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }

                                    MouseArea {
                                        id: ctxRowMouse
                                        anchors.fill: parent
                                        enabled: modelData.enabled
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.executeAppMenuAction(index)
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
