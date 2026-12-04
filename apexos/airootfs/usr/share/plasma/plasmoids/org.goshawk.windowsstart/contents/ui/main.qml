import QtQuick
import QtQuick.Layouts
import QtQuick.Window
import QtQuick.Controls as QQC2
import org.kde.plasma.plasmoid
import org.kde.plasma.plasma5support as Plasma5Support
import org.kde.kirigami as Kirigami

PlasmoidItem {
    id: root

    activationTogglesExpanded: true
    preferredRepresentation: compactRepresentation

    property bool showAllApps: false
    property bool powerMenuOpen: false
    property bool appMenuOpen: false
    property real appMenuX: 0
    property real appMenuY: 0
    property string appMenuName: ""
    property string appMenuKind: ""
    property string appMenuPayload: ""
    property bool appMenuIsPinned: false
    property string searchQuery: ""

    property bool hasVm: false
    property string vmId: ""
    property string vmName: "Windows"
    property bool vmRunning: false
    property bool rdpReady: false
    property bool syncingApps: false
    property int syncPollRemaining: 0
    property var syncedApps: []
    property int lastAppCount: 0

    // Match Goshawk / Kestrel App Launcher palette identically
    readonly property bool isDark: Kirigami.Theme.backgroundColor.hslLightness < 0.5
    readonly property color footerBg: isDark ? Qt.rgba(0.03, 0.03, 0.05, 0.24) : Qt.rgba(0.73, 0.72, 0.69, 0.24)
    readonly property color cardBg: isDark ? Qt.rgba(1, 1, 1, 0.06) : Qt.rgba(0.85, 0.84, 0.82, 0.28)
    readonly property color hoverBg: isDark ? Qt.rgba(1, 1, 1, 0.11) : Qt.rgba(0.09, 0.10, 0.12, 0.09)
    readonly property color pressedBg: isDark ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(0.09, 0.10, 0.12, 0.15)
    readonly property color borderSubtle: isDark ? Qt.rgba(1, 1, 1, 0.15) : Qt.rgba(0.09, 0.10, 0.12, 0.14)
    readonly property color textPrimary: isDark ? "#FFFFFF" : "#181A1E"
    readonly property color textSecondary: isDark ? "#B8B8B8" : "#3E4249"
    readonly property color accentBlue: isDark ? "#60CDFF" : "#0067C0"
    readonly property color flyoutBg: isDark ? Qt.rgba(0.12, 0.13, 0.15, 0.95) : Qt.rgba(0.95, 0.95, 0.96, 0.96)
    readonly property color statusGreen: "#10B981"
    readonly property color statusAmber: "#F59E0B"
    readonly property color statusMuted: isDark ? "#64748B" : "#94A3B8"

    readonly property string helperPrefix: "sh -c 'H=/usr/local/lib/mockingbird/winstart_helper.py; [ -f \"$H\" ] || H=\"$HOME/.local/lib/mockingbird/winstart_helper.py\"; exec python3 \"$H\" \"$@\"' -- "

    readonly property var builtInTools: [
        {
            kind: "quick",
            name: "File Explorer",
            category: "Windows System",
            icon: "system-file-manager",
            program: "C:\\Windows\\explorer.exe",
            args: "",
            title: "Windows Explorer"
        },
        {
            kind: "quick",
            name: "Settings",
            category: "Windows System",
            icon: "configure",
            program: "C:\\Windows\\explorer.exe",
            args: "ms-settings:",
            title: "Windows Settings"
        },
        {
            kind: "quick",
            name: "PowerShell",
            category: "Windows System",
            icon: "utilities-terminal",
            program: "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
            args: "",
            title: "PowerShell"
        },
        {
            kind: "quick",
            name: "Control Panel",
            category: "Windows System",
            icon: "preferences-system",
            program: "C:\\Windows\\System32\\control.exe",
            args: "",
            title: "Control Panel"
        },
        {
            kind: "quick",
            name: "Task Manager",
            category: "Windows System",
            icon: "utilities-system-monitor",
            program: "C:\\Windows\\System32\\taskmgr.exe",
            args: "",
            title: "Task Manager"
        },
        {
            kind: "quick",
            name: "Notepad",
            category: "Windows System",
            icon: "accessories-text-editor",
            program: "C:\\Windows\\System32\\notepad.exe",
            args: "",
            title: "Notepad"
        },
        {
            kind: "action",
            name: "Run .exe…",
            category: "Launch Windows file",
            icon: "system-run",
            payload: "run-file"
        }
    ]

    ListModel { id: pinnedModel }
    ListModel { id: allAppsModel }
    ListModel { id: searchResultsModel }

    function utf8ToBase64(str) {
        var utf8 = unescape(encodeURIComponent(str));
        return Qt.btoa(utf8);
    }

    function iconForWindowsApp(name, category) {
        var n = String(name || "").toLowerCase();
        var c = String(category || "").toLowerCase();
        if (n.indexOf("edge") !== -1 || n.indexOf("chrome") !== -1 || n.indexOf("firefox") !== -1 || n.indexOf("brave") !== -1 || n.indexOf("browser") !== -1) {
            return "internet-web-browser";
        }
        if (n.indexOf("word") !== -1 || n.indexOf("writer") !== -1 || n.indexOf("notepad") !== -1) {
            return "accessories-text-editor";
        }
        if (n.indexOf("excel") !== -1 || n.indexOf("calc") !== -1) {
            return "x-office-spreadsheet";
        }
        if (n.indexOf("powerpoint") !== -1 || n.indexOf("impress") !== -1) {
            return "x-office-presentation";
        }
        if (n.indexOf("outlook") !== -1 || n.indexOf("mail") !== -1 || n.indexOf("thunderbird") !== -1) {
            return "mail-client";
        }
        if (n.indexOf("powershell") !== -1 || n.indexOf("terminal") !== -1 || n.indexOf("command prompt") !== -1 || n.indexOf("cmd") !== -1 || n.indexOf("git bash") !== -1) {
            return "utilities-terminal";
        }
        if (n.indexOf("explorer") !== -1 || n.indexOf("files") !== -1) {
            return "system-file-manager";
        }
        if (n.indexOf("settings") !== -1 || n.indexOf("control panel") !== -1) {
            return "configure";
        }
        if (n.indexOf("task manager") !== -1 || n.indexOf("monitor") !== -1) {
            return "utilities-system-monitor";
        }
        if (n.indexOf("steam") !== -1 || n.indexOf("xbox") !== -1 || n.indexOf("epic") !== -1 || c.indexOf("game") !== -1) {
            return "applications-games";
        }
        if (n.indexOf("spotify") !== -1 || n.indexOf("vlc") !== -1 || n.indexOf("media") !== -1 || n.indexOf("music") !== -1) {
            return "multimedia-player";
        }
        if (n.indexOf("photoshop") !== -1 || n.indexOf("paint") !== -1 || n.indexOf("gimp") !== -1 || n.indexOf("photo") !== -1) {
            return "applications-graphics";
        }
        if (n.indexOf("visual studio") !== -1 || n.indexOf("code") !== -1 || n.indexOf("python") !== -1 || n.indexOf("dev") !== -1) {
            return "applications-development";
        }
        if (n.indexOf("calculator") !== -1) {
            return "accessories-calculator";
        }
        return "application-x-executable";
    }

    function accentColorForName(name) {
        var palette = ["#0078D4", "#2563EB", "#0EA5E9", "#059669", "#7C3AED", "#D97706", "#DC2626", "#0891B2"];
        var s = String(name || "W");
        var h = 0;
        for (var i = 0; i < s.length; ++i) {
            h = ((h * 31) + s.charCodeAt(i)) % 997;
        }
        return palette[Math.abs(h) % palette.length];
    }

    function buildEntryCatalog() {
        var catalog = [];
        var byName = {};

        for (var t = 0; t < builtInTools.length; ++t) {
            var tool = builtInTools[t];
            var toolPayload = tool.kind === "action"
                ? tool.payload
                : JSON.stringify({
                    program: tool.program,
                    args: tool.args,
                    title: tool.title
                });
            var entry = {
                kind: tool.kind,
                name: tool.name,
                category: tool.category,
                icon: tool.icon,
                payloadJson: toolPayload,
                isBuiltIn: true
            };
            catalog.push(entry);
            byName[entry.name] = entry;
        }

        for (var i = 0; i < syncedApps.length; ++i) {
            var app = syncedApps[i];
            if (!app || !app.name) continue;
            var appName = String(app.name);
            if (byName[appName]) continue;
            var appCat = String(app.category || "Windows App");
            var appEntry = {
                kind: "app",
                name: appName,
                category: appCat,
                icon: iconForWindowsApp(appName, appCat),
                payloadJson: JSON.stringify(app),
                isBuiltIn: false
            };
            catalog.push(appEntry);
            byName[appName] = appEntry;
        }

        return { list: catalog, map: byName };
    }

    function getEffectivePinnedNames(catalogList) {
        if (Plasmoid.configuration.pinsCustomized) {
            var raw = Plasmoid.configuration.pinnedAppNames;
            var saved = [];
            if (raw && typeof raw.length === "number") {
                for (var r = 0; r < raw.length; ++r) {
                    var nm = String(raw[r] || "").trim();
                    if (nm && saved.indexOf(nm) === -1) {
                        saved.push(nm);
                    }
                }
            }
            return saved;
        }

        // Default first-run layout: built-in Windows tools + top synced apps (up to 18 tiles = 3 rows of 6)
        var defaults = [];
        for (var t = 0; t < builtInTools.length; ++t) {
            if (builtInTools[t].kind !== "action") {
                defaults.push(builtInTools[t].name);
            }
        }
        var addedSynced = 0;
        for (var i = 0; i < catalogList.length && addedSynced < 11; ++i) {
            var e = catalogList[i];
            if (!e.isBuiltIn && defaults.indexOf(e.name) === -1) {
                defaults.push(e.name);
                addedSynced += 1;
            }
        }
        defaults.push("Run .exe…");
        return defaults;
    }

    function isPinnedName(appName) {
        var cat = buildEntryCatalog();
        var pins = getEffectivePinnedNames(cat.list);
        return pins.indexOf(appName) !== -1;
    }

    function togglePinApp(appName) {
        if (!appName) return;
        var cat = buildEntryCatalog();
        var current = getEffectivePinnedNames(cat.list);
        var next = [];
        var existed = false;
        for (var i = 0; i < current.length; ++i) {
            if (current[i] === appName) {
                existed = true;
            } else {
                next.push(current[i]);
            }
        }
        if (!existed) {
            next.push(appName);
        }
        Plasmoid.configuration.pinsCustomized = true;
        Plasmoid.configuration.pinnedAppNames = next;
        rebuildModels();
    }

    function resetDefaultPins() {
        Plasmoid.configuration.pinsCustomized = false;
        Plasmoid.configuration.pinnedAppNames = [];
        rebuildModels();
    }

    function openAppContextMenu(name, kind, payloadJson, isPinned, anchorItem, localX, localY, containerItem) {
        if (!anchorItem || !containerItem) return;
        root.powerMenuOpen = false;
        root.appMenuName = name;
        root.appMenuKind = kind;
        root.appMenuPayload = payloadJson;
        root.appMenuIsPinned = isPinned;

        var pt = anchorItem.mapToItem(containerItem, localX, localY);
        var menuW = 200;
        var menuH = 122;
        root.appMenuX = Math.max(12, Math.min(pt.x, containerItem.width - menuW - 12));
        root.appMenuY = Math.max(12, Math.min(pt.y, containerItem.height - menuH - 64));
        root.appMenuOpen = true;
    }

    function rebuildModels() {
        pinnedModel.clear();
        allAppsModel.clear();

        var cat = buildEntryCatalog();
        var pinNames = getEffectivePinnedNames(cat.list);
        var pinLookup = {};
        for (var p = 0; p < pinNames.length; ++p) {
            pinLookup[pinNames[p]] = true;
            var pinnedEntry = cat.map[pinNames[p]];
            if (pinnedEntry) {
                pinnedModel.append({
                    kind: pinnedEntry.kind,
                    name: pinnedEntry.name,
                    category: pinnedEntry.category,
                    icon: pinnedEntry.icon,
                    payloadJson: pinnedEntry.payloadJson,
                    isUserPinned: true
                });
            }
        }

        // All Apps includes synced Windows apps + built-in Windows tools (sorted alphabetically)
        var sortedAll = cat.list.slice().sort(function(a, b) {
            return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
        });
        for (var a = 0; a < sortedAll.length; ++a) {
            var item = sortedAll[a];
            allAppsModel.append({
                kind: item.kind,
                name: item.name,
                category: item.category,
                icon: item.icon,
                payloadJson: item.payloadJson,
                isUserPinned: !!pinLookup[item.name]
            });
        }

        rebuildSearchResults();
    }

    function rebuildSearchResults() {
        searchResultsModel.clear();
        var q = searchQuery.trim().toLowerCase();
        if (q.length === 0) return;

        var cat = buildEntryCatalog();
        var pinNames = getEffectivePinnedNames(cat.list);
        var pinLookup = {};
        for (var p = 0; p < pinNames.length; ++p) {
            pinLookup[pinNames[p]] = true;
        }

        for (var i = 0; i < cat.list.length; ++i) {
            var entry = cat.list[i];
            if (entry.name.toLowerCase().indexOf(q) !== -1 || entry.category.toLowerCase().indexOf(q) !== -1) {
                searchResultsModel.append({
                    kind: entry.kind,
                    name: entry.name,
                    category: entry.category,
                    icon: entry.icon,
                    payloadJson: entry.payloadJson,
                    isUserPinned: !!pinLookup[entry.name]
                });
            }
        }
    }

    function launchEntry(kind, payloadJson) {
        root.appMenuOpen = false;
        root.powerMenuOpen = false;
        root.expanded = false;
        if (kind === "quick") {
            execSource.run(helperPrefix + "launch-quick " + utf8ToBase64(payloadJson));
        } else if (kind === "app") {
            execSource.run(helperPrefix + "launch-app " + utf8ToBase64(payloadJson));
        } else if (kind === "action") {
            execSource.run(helperPrefix + payloadJson);
        }
    }

    function runHelperAction(actionName, closePopup) {
        root.appMenuOpen = false;
        if (closePopup) {
            root.expanded = false;
        }
        execSource.run(helperPrefix + actionName);
    }

    function triggerSyncApps() {
        root.syncingApps = true;
        root.syncPollRemaining = 15;
        root.lastAppCount = root.syncedApps.length;
        execSource.run(helperPrefix + "sync");
        syncPollTimer.restart();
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
        id: statusSource
        engine: "executable"
        connectedSources: []
        readonly property string statusCmd: root.helperPrefix + "status"
        onNewData: function(sourceName, data) {
            var stdout = String((data && data["stdout"]) ? data["stdout"] : "").trim();
            disconnectSource(sourceName);
            if (!stdout) return;
            try {
                var parsed = JSON.parse(stdout);
                root.hasVm = !!parsed.has_vm;
                root.vmId = String(parsed.vm_id || "");
                root.vmName = String(parsed.vm_name || "Windows");
                root.vmRunning = !!parsed.running;
                root.rdpReady = !!parsed.rdp_ready;
                var newApps = Array.isArray(parsed.apps) ? parsed.apps : [];
                var changed = (newApps.length !== root.syncedApps.length);
                if (!changed && newApps.length > 0) {
                    changed = (JSON.stringify(newApps) !== JSON.stringify(root.syncedApps));
                }
                if (changed || allAppsModel.count === 0) {
                    root.syncedApps = newApps;
                    root.rebuildModels();
                }
                if (root.syncingApps && newApps.length > root.lastAppCount) {
                    root.syncingApps = false;
                    root.syncPollRemaining = 0;
                    syncPollTimer.stop();
                }
            } catch (e) {
                if (allAppsModel.count === 0) {
                    root.rebuildModels();
                }
            }
        }
        function refresh() {
            disconnectSource(statusCmd);
            connectSource(statusCmd);
        }
    }

    Timer {
        id: backgroundStatusTimer
        interval: root.expanded ? 5000 : 18000
        repeat: true
        running: true
        onTriggered: statusSource.refresh()
    }

    Timer {
        id: syncPollTimer
        interval: 2000
        repeat: true
        running: false
        onTriggered: {
            statusSource.refresh();
            root.syncPollRemaining -= 1;
            if (root.syncPollRemaining <= 0) {
                root.syncingApps = false;
                syncPollTimer.stop();
            }
        }
    }

    onSearchQueryChanged: rebuildSearchResults()

    onExpandedChanged: {
        if (expanded) {
            showAllApps = false;
            powerMenuOpen = false;
            appMenuOpen = false;
            searchQuery = "";
            statusSource.refresh();
            if (allAppsModel.count === 0) {
                rebuildModels();
            }
            if (fullRepresentationItem && typeof fullRepresentationItem.prepareForOpen === "function") {
                fullRepresentationItem.prepareForOpen();
            }
        } else {
            powerMenuOpen = false;
            appMenuOpen = false;
            searchQuery = "";
            if (fullRepresentationItem && typeof fullRepresentationItem.clearSearch === "function") {
                fullRepresentationItem.clearSearch();
            }
        }
    }

    Component.onCompleted: {
        rebuildModels();
        statusSource.refresh();
    }

    // =========================================================================
    // DOCK / PANEL BUTTON (matches Goshawk / Kestrel App Launcher button)
    // =========================================================================
    compactRepresentation: MouseArea {
        id: winBtn
        Layout.preferredWidth: Math.round(height * 1.10)
        Layout.minimumWidth: height
        Layout.maximumWidth: Math.round(height * 1.20)
        implicitWidth: 48
        implicitHeight: 44
        hoverEnabled: true
        onClicked: root.expanded = !root.expanded

        readonly property int customBtnIconSize: Math.max(0, Math.min(48, Number(Plasmoid.configuration.buttonIconSize || 0)))

        Rectangle {
            anchors.fill: parent
            anchors.margins: 1
            radius: 7
            color: root.expanded
                ? root.pressedBg
                : (winBtn.containsMouse ? root.hoverBg : "transparent")

            Kirigami.Icon {
                anchors.centerIn: parent
                width: winBtn.customBtnIconSize > 0
                    ? winBtn.customBtnIconSize
                    : Math.max(24, Math.min(parent.width, parent.height) - 6)
                height: width
                roundToIconSize: false
                source: "mockingbird-windows-start"
                fallback: Plasmoid.configuration.icon || "/usr/share/icons/Goshawk/scalable/apps/mockingbird-windows-start.svg"
                smooth: true
            }

            // Live Coherence / VM running indicator dot
            Rectangle {
                visible: root.vmRunning
                width: 8
                height: 8
                radius: 4
                anchors.right: parent.right
                anchors.bottom: parent.bottom
                anchors.rightMargin: 4
                anchors.bottomMargin: 4
                color: root.rdpReady ? root.statusGreen : root.statusAmber
                border.width: 1.5
                border.color: root.isDark ? "#0F172A" : "#FFFFFF"
            }
        }
    }

    // =========================================================================
    // FULL REPRESENTATION: Kestrel-Matched Windows 11-Style Start Menu Popup
    // =========================================================================
    fullRepresentation: Item {
        id: startPopup
        focus: true

        Layout.minimumWidth: 580
        Layout.preferredWidth: 620
        Layout.maximumWidth: 660
        Layout.minimumHeight: 540
        Layout.preferredHeight: 570
        Layout.maximumHeight: 620
        implicitWidth: 620
        implicitHeight: 570

        function clearSearch() {
            searchField.text = "";
            root.searchQuery = "";
            searchField.cursorPosition = 0;
        }

        function focusSearch() {
            if (!root.expanded) return;
            searchField.forceActiveFocus();
            searchField.cursorPosition = searchField.text.length;
        }

        function prepareForOpen() {
            clearSearch();
            focusSearch();
            focusRetryFast.restart();
            focusRetrySettle.restart();
        }

        Timer {
            id: focusRetryFast
            interval: 30
            repeat: false
            onTriggered: startPopup.focusSearch()
        }

        Timer {
            id: focusRetrySettle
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
                    focusRetryFast.stop();
                    focusRetrySettle.stop();
                    startPopup.clearSearch();
                    root.powerMenuOpen = false;
                    root.appMenuOpen = false;
                }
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
                } else if (root.showAllApps) {
                    root.showAllApps = false;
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

        // Absorb stray right-clicks inside the popup so Plasma's applet menu never steals right-click Pin/Unpin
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

                // --- MAIN CONTENT ---
                ColumnLayout {
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.leftMargin: 24
                    Layout.rightMargin: 24
                    Layout.topMargin: 20
                    Layout.bottomMargin: 12
                    spacing: 14

                    // 1. TOP SEARCH BAR (Windows 11 / Kestrel style)
                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 38
                        radius: 19
                        color: root.cardBg
                        border.width: searchField.activeFocus ? 1.5 : 1
                        border.color: searchField.activeFocus ? root.accentBlue : root.borderSubtle

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 14
                            anchors.rightMargin: 12
                            spacing: 8

                            Kirigami.Icon {
                                source: "search"
                                Layout.preferredWidth: 16
                                Layout.preferredHeight: 16
                                color: root.textSecondary
                            }

                            QQC2.TextField {
                                id: searchField
                                Layout.fillWidth: true
                                Layout.fillHeight: true
                                placeholderText: "Search Windows apps and tools…"
                                placeholderTextColor: root.textSecondary
                                color: root.textPrimary
                                font.pixelSize: 13
                                background: Item {}
                                leftPadding: 0
                                rightPadding: 0
                                verticalAlignment: Text.AlignVCenter
                                onTextChanged: root.searchQuery = text
                                Keys.onReturnPressed: {
                                    if (searchResultsModel.count > 0) {
                                        var first = searchResultsModel.get(0);
                                        root.launchEntry(first.kind, first.payloadJson);
                                    }
                                }
                                Keys.onEnterPressed: {
                                    if (searchResultsModel.count > 0) {
                                        var first = searchResultsModel.get(0);
                                        root.launchEntry(first.kind, first.payloadJson);
                                    }
                                }
                            }

                            QQC2.Label {
                                visible: searchField.text.length > 0
                                text: "✕"
                                color: root.textSecondary
                                font.pixelSize: 12
                                MouseArea {
                                    anchors.fill: parent
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        startPopup.clearSearch();
                                        startPopup.focusSearch();
                                    }
                                }
                            }
                        }
                    }

                    // 2A. LIVE SEARCH RESULTS
                    ColumnLayout {
                        visible: root.searchQuery.trim().length > 0
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        spacing: 8

                        QQC2.Label {
                            text: searchResultsModel.count > 0
                                ? ("Best matches (" + searchResultsModel.count + ")")
                                : "No matching Windows apps"
                            color: root.textSecondary
                            font.pixelSize: 12
                            font.weight: Font.DemiBold
                        }

                        ListView {
                            id: searchListView
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            clip: true
                            spacing: 4
                            model: searchResultsModel
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar { policy: QQC2.ScrollBar.AsNeeded }

                            delegate: Rectangle {
                                id: searchRow
                                width: searchListView.width
                                height: 48
                                radius: 8
                                color: (searchRowMouse.containsMouse || searchPinMouse.containsMouse) ? root.hoverBg : "transparent"

                                MouseArea {
                                    id: searchRowMouse
                                    anchors.fill: parent
                                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: function(mouse) {
                                        if (mouse.button === Qt.RightButton) {
                                            mouse.accepted = true;
                                            root.openAppContextMenu(
                                                model.name, model.kind, model.payloadJson, model.isUserPinned,
                                                searchRowMouse, mouse.x, mouse.y, startPopup
                                            );
                                        } else if (mouse.button === Qt.LeftButton) {
                                            root.launchEntry(model.kind, model.payloadJson);
                                        }
                                    }
                                }

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 10
                                    anchors.rightMargin: 10
                                    spacing: 12

                                    Rectangle {
                                        Layout.preferredWidth: 32
                                        Layout.preferredHeight: 32
                                        radius: 8
                                        color: model.icon === "application-x-executable"
                                            ? root.accentColorForName(model.name)
                                            : "transparent"

                                        Kirigami.Icon {
                                            visible: model.icon !== "application-x-executable"
                                            anchors.centerIn: parent
                                            width: 28
                                            height: 28
                                            source: model.icon
                                        }

                                        QQC2.Label {
                                            visible: model.icon === "application-x-executable"
                                            anchors.centerIn: parent
                                            text: String(model.name || "W").charAt(0).toUpperCase()
                                            color: "#FFFFFF"
                                            font.pixelSize: 14
                                            font.weight: Font.Bold
                                        }
                                    }

                                    ColumnLayout {
                                        Layout.fillWidth: true
                                        spacing: 1
                                        QQC2.Label {
                                            text: model.name
                                            color: root.textPrimary
                                            font.pixelSize: 13
                                            font.weight: Font.Medium
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                        QQC2.Label {
                                            text: model.category
                                            color: root.textSecondary
                                            font.pixelSize: 11
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }

                                    Rectangle {
                                        visible: searchRowMouse.containsMouse || searchPinMouse.containsMouse || model.isUserPinned
                                        height: 24
                                        width: searchPinLbl.implicitWidth + 16
                                        radius: 6
                                        color: searchPinMouse.containsMouse ? root.pressedBg : root.cardBg
                                        border.width: 1
                                        border.color: root.borderSubtle

                                        QQC2.Label {
                                            id: searchPinLbl
                                            anchors.centerIn: parent
                                            text: model.isUserPinned ? "Unpin" : "Pin"
                                            color: model.isUserPinned ? root.accentBlue : root.textPrimary
                                            font.pixelSize: 11
                                            font.weight: Font.Medium
                                        }

                                        MouseArea {
                                            id: searchPinMouse
                                            anchors.fill: parent
                                            hoverEnabled: true
                                            cursorShape: Qt.PointingHandCursor
                                            onClicked: root.togglePinApp(model.name)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // 2B. PINNED HOME VIEW (Windows 11 / Kestrel Grid)
                    ColumnLayout {
                        visible: root.searchQuery.trim().length === 0 && !root.showAllApps
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        spacing: 12

                        RowLayout {
                            Layout.fillWidth: true
                            QQC2.Label {
                                text: "Pinned"
                                color: root.textPrimary
                                font.pixelSize: 14
                                font.weight: Font.DemiBold
                                Layout.fillWidth: true
                            }

                            Rectangle {
                                height: 26
                                width: allAppsBtnRow.implicitWidth + 18
                                radius: 6
                                color: allAppsBtnMouse.containsMouse ? root.hoverBg : root.cardBg
                                border.width: 1
                                border.color: root.borderSubtle

                                RowLayout {
                                    id: allAppsBtnRow
                                    anchors.centerIn: parent
                                    spacing: 5
                                    QQC2.Label {
                                        text: "All apps (" + allAppsModel.count + ")"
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
                                    onClicked: root.showAllApps = true
                                }
                            }
                        }

                        // Empty state if user unpinned everything
                        ColumnLayout {
                            visible: pinnedModel.count === 0
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            spacing: 10

                            Item { Layout.fillHeight: true }
                            QQC2.Label {
                                Layout.alignment: Qt.AlignHCenter
                                text: "No pinned Windows apps"
                                color: root.textSecondary
                                font.pixelSize: 13
                                font.weight: Font.Medium
                            }
                            RowLayout {
                                Layout.alignment: Qt.AlignHCenter
                                spacing: 8

                                Rectangle {
                                    height: 30
                                    width: browseLbl.implicitWidth + 20
                                    radius: 7
                                    color: browseMouse.containsMouse ? root.pressedBg : root.cardBg
                                    border.width: 1
                                    border.color: root.borderSubtle
                                    QQC2.Label {
                                        id: browseLbl
                                        anchors.centerIn: parent
                                        text: "Browse All Apps"
                                        color: root.textPrimary
                                        font.pixelSize: 12
                                    }
                                    MouseArea {
                                        id: browseMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.showAllApps = true
                                    }
                                }

                                Rectangle {
                                    height: 30
                                    width: resetLbl.implicitWidth + 20
                                    radius: 7
                                    color: resetMouse.containsMouse ? root.pressedBg : root.cardBg
                                    border.width: 1
                                    border.color: root.borderSubtle
                                    QQC2.Label {
                                        id: resetLbl
                                        anchors.centerIn: parent
                                        text: "Restore Defaults"
                                        color: root.textPrimary
                                        font.pixelSize: 12
                                    }
                                    MouseArea {
                                        id: resetMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.resetDefaultPins()
                                    }
                                }
                            }
                            Item { Layout.fillHeight: true }
                        }

                        GridView {
                            id: pinnedGrid
                            visible: pinnedModel.count > 0
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            cellWidth: Math.floor(width / 6)
                            cellHeight: 82
                            clip: true
                            model: pinnedModel
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar {
                                policy: pinnedGrid.contentHeight > pinnedGrid.height + 2
                                    ? QQC2.ScrollBar.AsNeeded
                                    : QQC2.ScrollBar.AlwaysOff
                            }

                            delegate: Item {
                                width: pinnedGrid.cellWidth
                                height: pinnedGrid.cellHeight

                                Rectangle {
                                    anchors.fill: parent
                                    anchors.margins: 3
                                    radius: 8
                                    color: tileMouse.containsMouse ? root.hoverBg : "transparent"

                                    ColumnLayout {
                                        anchors.fill: parent
                                        anchors.margins: 6
                                        spacing: 6

                                        Item {
                                            Layout.alignment: Qt.AlignHCenter
                                            Layout.preferredWidth: 36
                                            Layout.preferredHeight: 36

                                            Rectangle {
                                                anchors.fill: parent
                                                radius: 9
                                                visible: model.icon === "application-x-executable"
                                                color: root.accentColorForName(model.name)

                                                QQC2.Label {
                                                    anchors.centerIn: parent
                                                    text: String(model.name || "W").charAt(0).toUpperCase()
                                                    color: "#FFFFFF"
                                                    font.pixelSize: 16
                                                    font.weight: Font.Bold
                                                }
                                            }

                                            Kirigami.Icon {
                                                visible: model.icon !== "application-x-executable"
                                                anchors.centerIn: parent
                                                width: 34
                                                height: 34
                                                source: model.icon
                                            }
                                        }

                                        QQC2.Label {
                                            Layout.fillWidth: true
                                            text: model.name
                                            color: root.textPrimary
                                            font.pixelSize: 11
                                            horizontalAlignment: Text.AlignHCenter
                                            maximumLineCount: 2
                                            wrapMode: Text.Wrap
                                            elide: Text.ElideRight
                                        }
                                    }

                                    MouseArea {
                                        id: tileMouse
                                        anchors.fill: parent
                                        acceptedButtons: Qt.LeftButton | Qt.RightButton
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: function(mouse) {
                                            if (mouse.button === Qt.RightButton) {
                                                mouse.accepted = true;
                                                root.openAppContextMenu(
                                                    model.name, model.kind, model.payloadJson, true,
                                                    tileMouse, mouse.x, mouse.y, startPopup
                                                );
                                            } else if (mouse.button === Qt.LeftButton) {
                                                root.launchEntry(model.kind, model.payloadJson);
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        // Sync / Coherence tip strip
                        Rectangle {
                            Layout.fillWidth: true
                            Layout.preferredHeight: 54
                            radius: 10
                            color: root.cardBg
                            border.width: 1
                            border.color: root.borderSubtle

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 14
                                anchors.rightMargin: 12
                                spacing: 10

                                ColumnLayout {
                                    Layout.fillWidth: true
                                    spacing: 2
                                    QQC2.Label {
                                        text: root.syncingApps
                                            ? "Syncing Windows Start Menu apps…"
                                            : (root.syncedApps.length > 0
                                                ? (root.syncedApps.length + " Windows apps synced for Coherence")
                                                : "Sync your Windows Start Menu apps")
                                        color: root.textPrimary
                                        font.pixelSize: 12
                                        font.weight: Font.DemiBold
                                        elide: Text.ElideRight
                                        Layout.fillWidth: true
                                    }
                                    QQC2.Label {
                                        text: "Right-click any app to Pin or Unpin · Click to launch seamlessly"
                                        color: root.textSecondary
                                        font.pixelSize: 11
                                        elide: Text.ElideRight
                                        Layout.fillWidth: true
                                    }
                                }

                                Rectangle {
                                    height: 28
                                    width: syncBtnLabel.implicitWidth + 20
                                    radius: 7
                                    color: syncBtnMouse.containsMouse ? root.pressedBg : root.hoverBg
                                    border.width: 1
                                    border.color: root.borderSubtle

                                    QQC2.Label {
                                        id: syncBtnLabel
                                        anchors.centerIn: parent
                                        text: root.syncingApps ? "Syncing…" : "Sync Apps"
                                        color: root.textPrimary
                                        font.pixelSize: 11
                                        font.weight: Font.DemiBold
                                    }

                                    MouseArea {
                                        id: syncBtnMouse
                                        anchors.fill: parent
                                        enabled: !root.syncingApps
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.triggerSyncApps()
                                    }
                                }
                            }
                        }
                    }

                    // 2C. ALL WINDOWS APPS VIEW
                    ColumnLayout {
                        visible: root.searchQuery.trim().length === 0 && root.showAllApps
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        spacing: 10

                        RowLayout {
                            Layout.fillWidth: true
                            spacing: 8

                            Rectangle {
                                height: 26
                                width: backBtnRow.implicitWidth + 16
                                radius: 6
                                color: backBtnMouse.containsMouse ? root.hoverBg : root.cardBg
                                border.width: 1
                                border.color: root.borderSubtle

                                RowLayout {
                                    id: backBtnRow
                                    anchors.centerIn: parent
                                    spacing: 4
                                    QQC2.Label {
                                        text: "‹"
                                        color: root.textSecondary
                                        font.pixelSize: 14
                                    }
                                    QQC2.Label {
                                        text: "Back"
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
                                    onClicked: root.showAllApps = false
                                }
                            }

                            QQC2.Label {
                                text: "All Windows Apps (" + allAppsModel.count + ")"
                                color: root.textPrimary
                                font.pixelSize: 14
                                font.weight: Font.DemiBold
                                Layout.fillWidth: true
                            }

                            Rectangle {
                                height: 26
                                width: allSyncLbl.implicitWidth + 18
                                radius: 6
                                color: allSyncMouse.containsMouse ? root.hoverBg : root.cardBg
                                border.width: 1
                                border.color: root.borderSubtle

                                QQC2.Label {
                                    id: allSyncLbl
                                    anchors.centerIn: parent
                                    text: root.syncingApps ? "Syncing…" : "Sync Apps"
                                    color: root.textPrimary
                                    font.pixelSize: 11
                                    font.weight: Font.Medium
                                }

                                MouseArea {
                                    id: allSyncMouse
                                    anchors.fill: parent
                                    enabled: !root.syncingApps
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: root.triggerSyncApps()
                                }
                            }
                        }

                        ListView {
                            id: allAppsListView
                            Layout.fillWidth: true
                            Layout.fillHeight: true
                            clip: true
                            spacing: 3
                            model: allAppsModel
                            QQC2.ScrollBar.vertical: QQC2.ScrollBar { policy: QQC2.ScrollBar.AsNeeded }

                            delegate: Rectangle {
                                id: allRow
                                width: allAppsListView.width
                                height: 44
                                radius: 7
                                color: (allRowMouse.containsMouse || allPinMouse.containsMouse) ? root.hoverBg : "transparent"

                                MouseArea {
                                    id: allRowMouse
                                    anchors.fill: parent
                                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: function(mouse) {
                                        if (mouse.button === Qt.RightButton) {
                                            mouse.accepted = true;
                                            root.openAppContextMenu(
                                                model.name, model.kind, model.payloadJson, model.isUserPinned,
                                                allRowMouse, mouse.x, mouse.y, startPopup
                                            );
                                        } else if (mouse.button === Qt.LeftButton) {
                                            root.launchEntry(model.kind, model.payloadJson);
                                        }
                                    }
                                }

                                RowLayout {
                                    anchors.fill: parent
                                    anchors.leftMargin: 10
                                    anchors.rightMargin: 10
                                    spacing: 12

                                    Rectangle {
                                        Layout.preferredWidth: 28
                                        Layout.preferredHeight: 28
                                        radius: 7
                                        color: model.icon === "application-x-executable"
                                            ? root.accentColorForName(model.name)
                                            : "transparent"

                                        Kirigami.Icon {
                                            visible: model.icon !== "application-x-executable"
                                            anchors.centerIn: parent
                                            width: 24
                                            height: 24
                                            source: model.icon
                                        }

                                        QQC2.Label {
                                            visible: model.icon === "application-x-executable"
                                            anchors.centerIn: parent
                                            text: String(model.name || "W").charAt(0).toUpperCase()
                                            color: "#FFFFFF"
                                            font.pixelSize: 13
                                            font.weight: Font.Bold
                                        }
                                    }

                                    ColumnLayout {
                                        Layout.fillWidth: true
                                        spacing: 1
                                        QQC2.Label {
                                            text: model.name
                                            color: root.textPrimary
                                            font.pixelSize: 13
                                            font.weight: Font.Medium
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                        QQC2.Label {
                                            text: model.category
                                            color: root.textSecondary
                                            font.pixelSize: 10
                                            elide: Text.ElideRight
                                            Layout.fillWidth: true
                                        }
                                    }

                                    // Direct 1-click Pin / Unpin button on every row
                                    Rectangle {
                                        visible: allRowMouse.containsMouse || allPinMouse.containsMouse || model.isUserPinned
                                        height: 24
                                        width: allPinLbl.implicitWidth + 16
                                        radius: 6
                                        color: allPinMouse.containsMouse ? root.pressedBg : root.cardBg
                                        border.width: 1
                                        border.color: root.borderSubtle

                                        QQC2.Label {
                                            id: allPinLbl
                                            anchors.centerIn: parent
                                            text: model.isUserPinned ? "Unpin" : "Pin"
                                            color: model.isUserPinned ? root.accentBlue : root.textPrimary
                                            font.pixelSize: 11
                                            font.weight: Font.Medium
                                        }

                                        MouseArea {
                                            id: allPinMouse
                                            anchors.fill: parent
                                            hoverEnabled: true
                                            cursorShape: Qt.PointingHandCursor
                                            onClicked: root.togglePinApp(model.name)
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                // --- FOOTER BAR (exact Kestrel translucent bottom bar) ---
                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 58
                    color: root.footerBg

                    Rectangle {
                        anchors.top: parent.top
                        anchors.left: parent.left
                        anchors.right: parent.right
                        height: 1
                        color: root.borderSubtle
                    }

                    RowLayout {
                        anchors.fill: parent
                        anchors.leftMargin: 20
                        anchors.rightMargin: 20
                        spacing: 8

                        // VM Identity & Status button (opens Mockingbird)
                        Rectangle {
                            height: 40
                            width: vmFooterRow.implicitWidth + 18
                            radius: 8
                            color: vmFooterMouse.containsMouse ? root.hoverBg : "transparent"

                            RowLayout {
                                id: vmFooterRow
                                anchors.centerIn: parent
                                spacing: 10

                                Kirigami.Icon {
                                    source: "mockingbird-windows-start"
                                    fallback: "/usr/share/icons/Goshawk/scalable/apps/mockingbird-windows-start.svg"
                                    Layout.preferredWidth: 22
                                    Layout.preferredHeight: 22
                                }

                                ColumnLayout {
                                    spacing: 1
                                    QQC2.Label {
                                        text: root.hasVm ? root.vmName : "No Windows VM"
                                        color: root.textPrimary
                                        font.pixelSize: 12
                                        font.weight: Font.DemiBold
                                    }
                                    RowLayout {
                                        spacing: 5
                                        Rectangle {
                                            width: 7
                                            height: 7
                                            radius: 3.5
                                            color: root.rdpReady
                                                ? root.statusGreen
                                                : (root.vmRunning ? root.statusAmber : root.statusMuted)
                                        }
                                        QQC2.Label {
                                            text: !root.hasVm
                                                ? "Open Mockingbird to install"
                                                : (root.rdpReady
                                                    ? "Coherence Ready"
                                                    : (root.vmRunning ? "VM Running" : "VM Stopped"))
                                            color: root.textSecondary
                                            font.pixelSize: 10
                                        }
                                    }
                                }
                            }

                            MouseArea {
                                id: vmFooterMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.runHelperAction("open-mockingbird", true)
                            }
                        }

                        Item { Layout.fillWidth: true }

                        // Quick footer buttons: Full Desktop, Mockingbird, Power flyout
                        Rectangle {
                            height: 36
                            width: deskLbl.implicitWidth + 18
                            radius: 8
                            color: deskMouse.containsMouse ? root.hoverBg : "transparent"

                            QQC2.Label {
                                id: deskLbl
                                anchors.centerIn: parent
                                text: "Full Desktop"
                                color: root.textPrimary
                                font.pixelSize: 12
                                font.weight: Font.Medium
                            }

                            MouseArea {
                                id: deskMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.runHelperAction("desktop", true)
                            }
                        }

                        Rectangle {
                            height: 36
                            width: mbLbl.implicitWidth + 18
                            radius: 8
                            color: mbMouse.containsMouse ? root.hoverBg : "transparent"

                            QQC2.Label {
                                id: mbLbl
                                anchors.centerIn: parent
                                text: "Mockingbird"
                                color: root.textPrimary
                                font.pixelSize: 12
                                font.weight: Font.Medium
                            }

                            MouseArea {
                                id: mbMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.runHelperAction("open-mockingbird", true)
                            }
                        }

                        // Power / VM Control button (opens Kestrel-style flyout)
                        Rectangle {
                            width: 36
                            height: 36
                            radius: 8
                            color: root.powerMenuOpen
                                ? root.pressedBg
                                : (powerBtnMouse.containsMouse ? root.hoverBg : "transparent")

                            Kirigami.Icon {
                                anchors.centerIn: parent
                                width: 18
                                height: 18
                                source: "system-shutdown"
                            }

                            MouseArea {
                                id: powerBtnMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: {
                                    root.appMenuOpen = false;
                                    root.powerMenuOpen = !root.powerMenuOpen;
                                }
                            }
                        }
                    }
                }
            }

            // --- APP RIGHT-CLICK CONTEXT MENU (matches Kestrel App Launcher) ---
            MouseArea {
                visible: root.appMenuOpen
                anchors.fill: parent
                acceptedButtons: Qt.LeftButton | Qt.RightButton
                z: 24
                onClicked: root.appMenuOpen = false
            }

            Rectangle {
                visible: root.appMenuOpen
                z: 25
                x: root.appMenuX
                y: root.appMenuY
                width: 200
                height: appMenuCol.implicitHeight + 14
                radius: 10
                color: root.flyoutBg
                border.width: 1
                border.color: root.borderSubtle

                ColumnLayout {
                    id: appMenuCol
                    anchors.fill: parent
                    anchors.margins: 7
                    spacing: 3

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 32
                        radius: 6
                        color: ctxOpenMouse.containsMouse ? root.hoverBg : "transparent"

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 10
                            anchors.rightMargin: 10
                            spacing: 9
                            Kirigami.Icon {
                                source: "media-playback-start"
                                Layout.preferredWidth: 15
                                Layout.preferredHeight: 15
                            }
                            QQC2.Label {
                                text: "Open"
                                color: root.textPrimary
                                font.pixelSize: 12
                                Layout.fillWidth: true
                            }
                        }

                        MouseArea {
                            id: ctxOpenMouse
                            anchors.fill: parent
                            hoverEnabled: true
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.launchEntry(root.appMenuKind, root.appMenuPayload)
                        }
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 32
                        radius: 6
                        color: ctxPinMouse.containsMouse ? root.hoverBg : "transparent"

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 10
                            anchors.rightMargin: 10
                            spacing: 9
                            Kirigami.Icon {
                                source: root.appMenuIsPinned ? "window-unpin" : "pin"
                                Layout.preferredWidth: 15
                                Layout.preferredHeight: 15
                            }
                            QQC2.Label {
                                text: root.appMenuIsPinned ? "Unpin from Start" : "Pin to Start"
                                color: root.textPrimary
                                font.pixelSize: 12
                                Layout.fillWidth: true
                            }
                        }

                        MouseArea {
                            id: ctxPinMouse
                            anchors.fill: parent
                            hoverEnabled: true
                            cursorShape: Qt.PointingHandCursor
                            onClicked: {
                                root.appMenuOpen = false;
                                root.togglePinApp(root.appMenuName);
                            }
                        }
                    }

                    Rectangle {
                        visible: Plasmoid.configuration.pinsCustomized
                        Layout.fillWidth: true
                        Layout.preferredHeight: 1
                        color: root.borderSubtle
                    }

                    Rectangle {
                        visible: Plasmoid.configuration.pinsCustomized
                        Layout.fillWidth: true
                        Layout.preferredHeight: 32
                        radius: 6
                        color: ctxResetMouse.containsMouse ? root.hoverBg : "transparent"

                        RowLayout {
                            anchors.fill: parent
                            anchors.leftMargin: 10
                            anchors.rightMargin: 10
                            spacing: 9
                            Kirigami.Icon {
                                source: "view-refresh"
                                Layout.preferredWidth: 15
                                Layout.preferredHeight: 15
                            }
                            QQC2.Label {
                                text: "Reset default pins"
                                color: root.textSecondary
                                font.pixelSize: 12
                                Layout.fillWidth: true
                            }
                        }

                        MouseArea {
                            id: ctxResetMouse
                            anchors.fill: parent
                            hoverEnabled: true
                            cursorShape: Qt.PointingHandCursor
                            onClicked: {
                                root.appMenuOpen = false;
                                root.resetDefaultPins();
                            }
                        }
                    }
                }
            }

            // --- POWER / COHERENCE FLYOUT MENU (matches Kestrel power flyout) ---
            MouseArea {
                visible: root.powerMenuOpen
                anchors.fill: parent
                acceptedButtons: Qt.LeftButton | Qt.RightButton
                z: 19
                onClicked: root.powerMenuOpen = false
            }

            Rectangle {
                visible: root.powerMenuOpen
                z: 20
                width: 210
                height: powerCol.implicitHeight + 14
                anchors.right: parent.right
                anchors.bottom: parent.bottom
                anchors.rightMargin: 18
                anchors.bottomMargin: 64
                radius: 10
                color: root.flyoutBg
                border.width: 1
                border.color: root.borderSubtle

                ColumnLayout {
                    id: powerCol
                    anchors.fill: parent
                    anchors.margins: 7
                    spacing: 3

                    Repeater {
                        model: [
                            { label: "Start Windows VM", icon: "media-playback-start", act: "start-vm", show: !root.vmRunning },
                            { label: "Open Full Desktop", icon: "video-display", act: "desktop", show: true },
                            { label: "Sync Start Menu Apps", icon: "view-refresh", act: "sync", show: true },
                            { label: "Exit Coherence Mode", icon: "window-close", act: "exit-coherence", show: root.vmRunning },
                            { label: "Shut Down Windows", icon: "system-shutdown", act: "shutdown-vm", show: root.vmRunning }
                        ]

                        delegate: Rectangle {
                            visible: modelData.show
                            Layout.fillWidth: true
                            Layout.preferredHeight: 34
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
                                    if (modelData.act === "sync") {
                                        root.triggerSyncApps();
                                    } else {
                                        root.runHelperAction(modelData.act, true);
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
