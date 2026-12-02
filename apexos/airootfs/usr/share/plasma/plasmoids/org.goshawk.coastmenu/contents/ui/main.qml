import QtQuick
import QtQuick.Layouts
import QtQuick.Window
import QtQuick.Controls as QQC2
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasma5support as Plasma5Support
import org.kde.kirigami as Kirigami
import org.kde.plasma.private.kicker as Kicker
import org.kde.plasma.private.sessions as Sessions

PlasmoidItem {
    id: root

    activationTogglesExpanded: true
    preferredRepresentation: compactRepresentation

    property string currentUser: "goshawk"
    property string hostKernel: "Goshawk OS · Plasma 6"
    property bool recentOpen: false
    property bool themesOpen: false
    property var recentAppsList: []

    readonly property bool isDark: Kirigami.Theme.backgroundColor.hslLightness < 0.5
    readonly property color textPrimary: isDark ? "#F5F5F7" : "#1D1D1F"
    readonly property color textSecondary: isDark ? "#A1A4B0" : "#6E6E73"
    readonly property color accentBlue: isDark ? "#0A84FF" : "#007AFF"
    readonly property color sepColor: isDark ? Qt.rgba(1, 1, 1, 0.11) : Qt.rgba(0, 0, 0, 0.10)
    readonly property color cardTint: isDark ? Qt.rgba(1, 1, 1, 0.06) : Qt.rgba(0, 0, 0, 0.045)
    readonly property color activeBtnBg: isDark ? Qt.rgba(1, 1, 1, 0.18) : Qt.rgba(0, 0, 0, 0.12)
    readonly property color hoverBtnBg: isDark ? Qt.rgba(1, 1, 1, 0.12) : Qt.rgba(0, 0, 0, 0.08)

    readonly property int iconPx: Math.max(14, Math.min(28, Math.round(Number(Plasmoid.configuration.iconSize) || 18)))
    readonly property bool showHeader: Plasmoid.configuration.showSystemHeader !== false
    readonly property bool showRecent: Plasmoid.configuration.showRecentItems !== false
    readonly property bool showThemes: Plasmoid.configuration.showQuickThemes !== false
    readonly property bool showShortcuts: Plasmoid.configuration.showShortcuts !== false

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
        id: sysInfoSource
        engine: "executable"
        connectedSources: []
        readonly property string infoCmd: "sh -c 'printf \"%s\\t%s\\n\" \"${USER:-goshawk}\" \"$(uname -r | cut -d- -f1-2)\"'"
        onNewData: function(sourceName, data) {
            var out = String((data && data["stdout"]) ? data["stdout"] : "").trim();
            disconnectSource(sourceName);
            if (out.length > 0) {
                var parts = out.split("\t");
                if (parts.length >= 1 && parts[0].length > 0) {
                    root.currentUser = parts[0];
                }
                if (parts.length >= 2 && parts[1].length > 0) {
                    root.hostKernel = "Goshawk OS · Linux " + parts[1];
                }
            }
        }
        function refresh() {
            disconnectSource(infoCmd);
            connectSource(infoCmd);
        }
    }

    Kicker.RootModel {
        id: recentRootModel
        autoPopulate: true
        flat: false
        sorted: false
        showSeparators: false
        showAllApps: false
        showRecentApps: true
        showRecentDocs: false
        showPowerSession: false
        appletInterface: root
    }

    function refreshRecentApps() {
        var items = [];
        try {
            for (var i = 0; i < recentRootModel.count; ++i) {
                var sub = recentRootModel.modelForRow(i);
                if (!sub || typeof sub.count !== "number" || sub.count <= 0) continue;
                for (var j = 0; j < Math.min(sub.count, 5); ++j) {
                    var idx = sub.index(j, 0);
                    var nm = String(sub.data(idx, Qt.DisplayRole) || "").trim();
                    if (!nm) continue;
                    var ic = String(sub.data(idx, Qt.DecorationRole) || "application-x-executable");
                    items.push({
                        name: nm,
                        icon: ic,
                        modelObj: sub,
                        row: j
                    });
                }
                if (items.length > 0) break;
            }
        } catch (e) {}
        root.recentAppsList = items;
    }

    function launchDetached(cmd) {
        root.expanded = false;
        execSource.run("sh -c 'nohup " + cmd + " >/dev/null 2>&1 &'");
    }

    function runSessionAction(action) {
        root.expanded = false;
        if (action === "lock") {
            if (typeof sessionMgmt.lock === "function") sessionMgmt.lock();
            else if (typeof sessionMgmt.requestLock === "function") sessionMgmt.requestLock();
            else execSource.run("loginctl lock-session");
        } else if (action === "sleep") {
            if (typeof sessionMgmt.suspend === "function") sessionMgmt.suspend();
            else if (typeof sessionMgmt.requestSuspend === "function") sessionMgmt.requestSuspend();
            else execSource.run("systemctl suspend");
        } else if (action === "restart") {
            if (typeof sessionMgmt.requestReboot === "function" && sessionMgmt.canReboot !== false) {
                sessionMgmt.requestReboot();
            } else {
                execSource.run("qdbus6 org.kde.Shutdown /Shutdown logoutAndReboot || systemctl reboot");
            }
        } else if (action === "shutdown") {
            if (typeof sessionMgmt.requestShutdown === "function" && sessionMgmt.canShutdown !== false) {
                sessionMgmt.requestShutdown();
            } else {
                execSource.run("qdbus6 org.kde.Shutdown /Shutdown logoutAndShutdown || systemctl poweroff");
            }
        } else if (action === "logout") {
            if (typeof sessionMgmt.requestLogout === "function" && sessionMgmt.canLogout !== false) {
                sessionMgmt.requestLogout();
            } else {
                execSource.run("qdbus6 org.kde.Shutdown /Shutdown logout || loginctl terminate-user \"$USER\"");
            }
        }
    }

    onExpandedChanged: {
        if (expanded) {
            recentOpen = false;
            themesOpen = false;
            refreshRecentApps();
            sysInfoSource.refresh();
        }
    }

    Component.onCompleted: {
        sysInfoSource.refresh();
    }

    compactRepresentation: Item {
        id: compactItem
        implicitWidth: Math.max(30, root.iconPx + 14)
        implicitHeight: Math.max(22, root.iconPx + 4)
        Layout.minimumWidth: Math.max(30, root.iconPx + 14)
        Layout.preferredWidth: Math.max(32, root.iconPx + 16)
        Layout.maximumWidth: Math.max(40, root.iconPx + 22)
        Layout.fillHeight: true

        Rectangle {
            anchors.fill: parent
            anchors.margins: 2
            radius: 5
            color: root.expanded ? root.activeBtnBg : (compactArea.containsMouse ? root.hoverBtnBg : "transparent")
            Behavior on color { ColorAnimation { duration: 100 } }
        }

        Kirigami.Icon {
            anchors.centerIn: parent
            width: root.iconPx
            height: root.iconPx
            source: Plasmoid.configuration.icon || "/usr/share/icons/Goshawk/start-button-emblem.png"
            smooth: true
        }

        MouseArea {
            id: compactArea
            anchors.fill: parent
            hoverEnabled: true
            cursorShape: Qt.PointingHandCursor
            onClicked: root.expanded = !root.expanded
        }
    }

    fullRepresentation: FocusScope {
        id: menuRoot
        focus: true

        readonly property int maxPopupH: Math.max(360, Math.round((Screen.desktopAvailableHeight || 760) - 72))
        readonly property int naturalH: Math.ceil(menuCol.implicitHeight + 16)
        readonly property int popupH: Math.min(maxPopupH, naturalH)

        implicitWidth: 274
        implicitHeight: popupH
        Layout.minimumWidth: 264
        Layout.preferredWidth: 274
        Layout.maximumWidth: 310
        Layout.minimumHeight: popupH
        Layout.preferredHeight: popupH
        Layout.maximumHeight: maxPopupH

        Keys.onEscapePressed: root.expanded = false

        component MenuRow: Rectangle {
            id: rowItem
            property string label: ""
            property string shortcut: ""
            property string iconName: ""
            property bool hasSubmenu: false
            property bool submenuExpanded: false
            property bool subtle: false
            signal triggered()

            Layout.fillWidth: true
            Layout.minimumHeight: subtle ? 24 : 26
            Layout.preferredHeight: subtle ? 24 : 26
            implicitHeight: subtle ? 24 : 26
            radius: 6
            color: rowMouse.containsMouse ? root.accentBlue : "transparent"

            RowLayout {
                anchors.fill: parent
                anchors.leftMargin: subtle ? 12 : 10
                anchors.rightMargin: 10
                spacing: 8

                Kirigami.Icon {
                    visible: rowItem.iconName.length > 0
                    Layout.preferredWidth: subtle ? 14 : 15
                    Layout.preferredHeight: subtle ? 14 : 15
                    source: rowItem.iconName
                    isMask: false
                }

                QQC2.Label {
                    Layout.fillWidth: true
                    text: rowItem.label
                    elide: Text.ElideRight
                    font.pixelSize: subtle ? 12 : 13
                    font.weight: Font.Medium
                    color: rowMouse.containsMouse ? "#FFFFFF" : root.textPrimary
                }

                QQC2.Label {
                    visible: root.showShortcuts && rowItem.shortcut.length > 0 && !rowItem.hasSubmenu
                    text: rowItem.shortcut
                    font.pixelSize: 11
                    color: rowMouse.containsMouse ? Qt.rgba(1, 1, 1, 0.85) : root.textSecondary
                }

                QQC2.Label {
                    visible: rowItem.hasSubmenu
                    text: rowItem.submenuExpanded ? "▾" : "▸"
                    font.pixelSize: 11
                    color: rowMouse.containsMouse ? "#FFFFFF" : root.textSecondary
                }
            }

            MouseArea {
                id: rowMouse
                anchors.fill: parent
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: rowItem.triggered()
            }
        }

        component MenuDivider: Rectangle {
            Layout.fillWidth: true
            Layout.leftMargin: 10
            Layout.rightMargin: 10
            Layout.topMargin: 2
            Layout.bottomMargin: 2
            Layout.minimumHeight: 1
            Layout.preferredHeight: 1
            implicitHeight: 1
            color: root.sepColor
        }

        Flickable {
            id: menuFlick
            anchors.fill: parent
            anchors.margins: 6
            contentWidth: width
            contentHeight: menuCol.implicitHeight
            clip: true
            boundsBehavior: Flickable.StopAtBounds
            interactive: contentHeight > height

            ColumnLayout {
                id: menuCol
                width: menuFlick.width
                spacing: 1

                // Compact Live System Header Pill (click to open About This PC)
                Rectangle {
                    visible: root.showHeader
                    Layout.fillWidth: true
                    Layout.bottomMargin: 3
                    Layout.minimumHeight: 40
                    Layout.preferredHeight: 40
                    implicitHeight: 40
                    radius: 8
                    color: headerMouse.containsMouse ? root.hoverBtnBg : root.cardTint
                    border.width: 1
                    border.color: root.sepColor

                    RowLayout {
                        anchors.fill: parent
                        anchors.leftMargin: 10
                        anchors.rightMargin: 10
                        spacing: 9

                        Kirigami.Icon {
                            Layout.preferredWidth: 22
                            Layout.preferredHeight: 22
                            source: Plasmoid.configuration.icon || "/usr/share/icons/Goshawk/start-button-emblem.png"
                        }

                        ColumnLayout {
                            Layout.fillWidth: true
                            spacing: 0

                            QQC2.Label {
                                text: "Goshawk OS"
                                font.pixelSize: 13
                                font.weight: Font.DemiBold
                                color: root.textPrimary
                                elide: Text.ElideRight
                                Layout.fillWidth: true
                            }
                            QQC2.Label {
                                text: root.hostKernel
                                font.pixelSize: 11
                                color: root.textSecondary
                                elide: Text.ElideRight
                                Layout.fillWidth: true
                            }
                        }
                    }

                    MouseArea {
                        id: headerMouse
                        anchors.fill: parent
                        hoverEnabled: true
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.launchDetached("(/usr/local/bin/goshawk-settings --page about || kinfocenter || systemsettings kcm_about-distro)")
                    }
                }

                MenuRow {
                    label: "About This PC"
                    iconName: "help-about"
                    onTriggered: root.launchDetached("(/usr/local/bin/goshawk-settings --page about || kinfocenter || systemsettings kcm_about-distro)")
                }

                MenuDivider {}

                MenuRow {
                    label: "System Settings…"
                    iconName: "goshawk-settings"
                    shortcut: "Meta+I"
                    onTriggered: root.launchDetached("(/usr/local/bin/goshawk-settings || systemsettings)")
                }

                MenuRow {
                    label: "Condor App Store…"
                    iconName: "condor"
                    onTriggered: root.launchDetached("(/usr/local/bin/condor || plasma-discover)")
                }

                MenuRow {
                    label: "Merlin Assistant…"
                    iconName: "merlin-assistant"
                    onTriggered: root.launchDetached("env PATH=/usr/local/libexec/goshawk-brave-x11:/usr/local/sbin:/usr/local/bin:/usr/bin /usr/local/bin/merlin-assistant")
                }

                MenuDivider { visible: root.showRecent || root.showThemes }

                // Expandable Recent Items & Quick Folders
                MenuRow {
                    visible: root.showRecent
                    label: "Recent Items"
                    iconName: "document-open-recent"
                    hasSubmenu: true
                    submenuExpanded: root.recentOpen
                    onTriggered: {
                        root.themesOpen = false;
                        root.recentOpen = !root.recentOpen;
                        if (root.recentOpen) root.refreshRecentApps();
                    }
                }

                Rectangle {
                    visible: root.showRecent && root.recentOpen
                    Layout.fillWidth: true
                    Layout.leftMargin: 6
                    Layout.rightMargin: 6
                    Layout.topMargin: 2
                    Layout.bottomMargin: 2
                    Layout.minimumHeight: Math.ceil(recentSubCol.implicitHeight + 8)
                    Layout.preferredHeight: Math.ceil(recentSubCol.implicitHeight + 8)
                    implicitHeight: Math.ceil(recentSubCol.implicitHeight + 8)
                    radius: 7
                    color: root.cardTint
                    border.width: 1
                    border.color: root.sepColor

                    ColumnLayout {
                        id: recentSubCol
                        anchors.fill: parent
                        anchors.margins: 4
                        spacing: 1

                        Repeater {
                            model: root.recentAppsList
                            delegate: MenuRow {
                                required property var modelData
                                subtle: true
                                label: modelData.name
                                iconName: modelData.icon
                                onTriggered: {
                                    root.expanded = false;
                                    try {
                                        if (modelData.modelObj && typeof modelData.modelObj.trigger === "function") {
                                            modelData.modelObj.trigger(modelData.row, "", null);
                                        }
                                    } catch (e) {}
                                }
                            }
                        }

                        MenuRow {
                            subtle: true
                            label: "Home Folder"
                            iconName: "user-home"
                            onTriggered: root.launchDetached("(/usr/local/bin/goshawk-finder \"$HOME\" || dolphin \"$HOME\")")
                        }
                        MenuRow {
                            subtle: true
                            label: "Downloads"
                            iconName: "folder-downloads"
                            onTriggered: root.launchDetached("(/usr/local/bin/goshawk-finder \"$HOME/Downloads\" || dolphin \"$HOME/Downloads\")")
                        }
                        MenuRow {
                            subtle: true
                            label: "Konsole Terminal"
                            iconName: "utilities-terminal"
                            onTriggered: root.launchDetached("konsole")
                        }
                    }
                }

                // Expandable Quick Appearance & Layout Switcher
                MenuRow {
                    visible: root.showThemes
                    label: "Appearance & Layout"
                    iconName: "preferences-desktop-theme"
                    hasSubmenu: true
                    submenuExpanded: root.themesOpen
                    onTriggered: {
                        root.recentOpen = false;
                        root.themesOpen = !root.themesOpen;
                    }
                }

                Rectangle {
                    visible: root.showThemes && root.themesOpen
                    Layout.fillWidth: true
                    Layout.leftMargin: 6
                    Layout.rightMargin: 6
                    Layout.topMargin: 2
                    Layout.bottomMargin: 2
                    Layout.minimumHeight: Math.ceil(themesSubCol.implicitHeight + 8)
                    Layout.preferredHeight: Math.ceil(themesSubCol.implicitHeight + 8)
                    implicitHeight: Math.ceil(themesSubCol.implicitHeight + 8)
                    radius: 7
                    color: root.cardTint
                    border.width: 1
                    border.color: root.sepColor

                    ColumnLayout {
                        id: themesSubCol
                        anchors.fill: parent
                        anchors.margins: 4
                        spacing: 1

                        MenuRow {
                            subtle: true
                            label: "Coast Dark"
                            iconName: "weather-clear-night"
                            onTriggered: root.launchDetached("apexos-theme-switch coast-dark")
                        }
                        MenuRow {
                            subtle: true
                            label: "Coast Light"
                            iconName: "weather-clear"
                            onTriggered: root.launchDetached("apexos-theme-switch coast-light")
                        }
                        MenuRow {
                            subtle: true
                            label: "Goshawk Dark"
                            iconName: "preferences-desktop-color"
                            onTriggered: root.launchDetached("apexos-theme-switch dark")
                        }
                        MenuRow {
                            subtle: true
                            label: "Goshawk Light"
                            iconName: "preferences-desktop-color"
                            onTriggered: root.launchDetached("apexos-theme-switch light")
                        }
                        MenuRow {
                            subtle: true
                            label: "Wallpaper Settings…"
                            iconName: "preferences-desktop-wallpaper"
                            onTriggered: root.launchDetached("(/usr/local/bin/goshawk-settings --page wallpaper || systemsettings kcm_wallpaper)")
                        }
                    }
                }

                MenuDivider {}

                MenuRow {
                    label: "Spotlight Search…"
                    iconName: "system-search"
                    shortcut: "Alt+Space"
                    onTriggered: {
                        root.expanded = false;
                        execSource.run("qdbus6 org.kde.krunner /App display || krunner");
                    }
                }

                MenuRow {
                    label: "Mission Overview"
                    iconName: "view-grid"
                    shortcut: "Meta+W"
                    onTriggered: {
                        root.expanded = false;
                        execSource.run("qdbus6 org.kde.kglobalaccel /component/kwin invokeShortcut Overview");
                    }
                }

                MenuRow {
                    label: "Force Quit…"
                    iconName: "process-stop"
                    shortcut: "Ctrl+Esc"
                    onTriggered: root.launchDetached("(plasma-systemmonitor --page-name Applications || plasma-systemmonitor)")
                }

                MenuDivider {}

                MenuRow {
                    label: "Sleep"
                    iconName: "system-suspend"
                    onTriggered: root.runSessionAction("sleep")
                }

                MenuRow {
                    label: "Restart…"
                    iconName: "system-reboot"
                    onTriggered: root.runSessionAction("restart")
                }

                MenuRow {
                    label: "Shut Down…"
                    iconName: "system-shutdown"
                    onTriggered: root.runSessionAction("shutdown")
                }

                MenuDivider {}

                MenuRow {
                    label: "Lock Screen"
                    iconName: "system-lock-screen"
                    shortcut: "Meta+L"
                    onTriggered: root.runSessionAction("lock")
                }

                MenuRow {
                    label: "Log Out " + root.currentUser + "…"
                    iconName: "system-log-out"
                    shortcut: "Ctrl+Alt+Del"
                    onTriggered: root.runSessionAction("logout")
                }
            }
        }
    }
}
