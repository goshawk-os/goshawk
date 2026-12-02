import QtQuick
import QtQuick.Layouts
import QtQuick.Window
import QtQuick.Controls as QQC2
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.plasma.plasma5support as Plasma5Support
import org.kde.kirigami as Kirigami
import org.kde.plasma.private.kicker as Kicker

PlasmoidItem {
    id: root

    // Render the dock tile directly in the panel so Plasma never opens a small popup dialog;
    // clicking or activating opens the true full-screen Kicker.DashboardWindow below.
    preferredRepresentation: fullRepresentation
    activationTogglesExpanded: false

    property string searchQuery: ""
    property string selectedCategory: "All"
    property int currentPage: 0
    property var modelRegistry: []
    property var allCollectedApps: []
    property var categoryNames: ["All"]
    property var filteredApps: []

    property bool ctxOpen: false
    property real ctxX: 0
    property real ctxY: 0
    property int ctxModelSlot: -1
    property int ctxChildIndex: -1
    property string ctxAppName: ""
    property string ctxDesktopId: ""

    readonly property bool isDark: Kirigami.Theme.backgroundColor.hslLightness < 0.5
    readonly property color searchGlassBg: isDark ? Qt.rgba(1, 1, 1, 0.14) : Qt.rgba(1, 1, 1, 0.72)
    readonly property color pillBg: isDark ? Qt.rgba(1, 1, 1, 0.10) : Qt.rgba(0.11, 0.11, 0.12, 0.08)
    readonly property color pillHoverBg: isDark ? Qt.rgba(1, 1, 1, 0.20) : Qt.rgba(0.11, 0.11, 0.12, 0.15)
    readonly property color borderGlass: isDark ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0.11, 0.11, 0.12, 0.16)
    readonly property color textPrimary: isDark ? "#FFFFFF" : "#1D1D1F"
    readonly property color textSecondary: isDark ? "#D0D3DE" : "#4A4C55"
    readonly property color accentBlue: isDark ? "#0A84FF" : "#007AFF"

    readonly property int gridCols: Math.max(5, Math.min(9, Math.round(Number(Plasmoid.configuration.gridColumns) || 7)))
    readonly property int gridRows: Math.max(3, Math.min(6, Math.round(Number(Plasmoid.configuration.gridRows) || 4)))
    readonly property int iconPx: Math.max(44, Math.min(96, Math.round(Number(Plasmoid.configuration.iconSize) || 72)))
    readonly property int pageSize: gridCols * gridRows
    readonly property int totalPages: Math.max(1, Math.ceil(filteredApps.length / pageSize))

    function toggleLaunchpad() {
        if (!dashWindow.visible) {
            root.searchQuery = "";
            root.selectedCategory = "All";
            root.currentPage = 0;
            root.ctxOpen = false;
            if (root.allCollectedApps.length === 0) {
                root.rebuildApps();
            } else {
                root.applyFilter(true);
            }
        }
        dashWindow.toggle();
    }

    Connections {
        target: Plasmoid
        function onActivated() {
            root.toggleLaunchpad();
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

    ListModel {
        id: pageAppsModel
    }

    function collectAppsRecursive(modelObj, categoryName, seenIds, collected) {
        if (!modelObj || typeof modelObj.count !== "number" || modelObj.count <= 0) {
            return;
        }
        var slot = root.modelRegistry.length;
        root.modelRegistry.push(modelObj);

        for (var j = 0; j < modelObj.count; ++j) {
            var idx = modelObj.index(j, 0);
            var subModel = (typeof modelObj.modelForRow === "function") ? modelObj.modelForRow(j) : null;
            if (subModel && typeof subModel.count === "number" && subModel.count > 0) {
                collectAppsRecursive(subModel, categoryName, seenIds, collected);
                continue;
            }
            var name = String(modelObj.data(idx, Qt.DisplayRole) || "").trim();
            if (!name) continue;
            var icon = String(modelObj.data(idx, Qt.DecorationRole) || "application-x-executable");
            var desc = String(modelObj.data(idx, Qt.UserRole + 1) || "");
            var rawFavId = String(modelObj.data(idx, Qt.UserRole + 3) || "");
            var desktopId = rawFavId.split("/").pop().split(":").pop();
            var dedupKey = (desktopId || name).toLowerCase();

            if (!seenIds[dedupKey]) {
                seenIds[dedupKey] = true;
                collected.push({
                    appName: name,
                    appIcon: icon,
                    appDesc: desc,
                    modelSlot: slot,
                    childIndex: j,
                    desktopId: desktopId,
                    categoryName: categoryName || "Utilities"
                });
            }
        }
    }

    function rebuildApps() {
        root.modelRegistry = [];
        var seenIds = {};
        var collected = [];
        var cats = ["All"];
        var seenCats = { "All": true };

        for (var i = 0; i < rootModel.count; ++i) {
            var idx = rootModel.index(i, 0);
            var catName = String(rootModel.data(idx, Qt.DisplayRole) || "").trim();
            var grpModel = rootModel.modelForRow(i);
            if (!grpModel || typeof grpModel.count !== "number" || grpModel.count <= 0) {
                continue;
            }
            var beforeLen = collected.length;
            collectAppsRecursive(grpModel, catName, seenIds, collected);
            if (collected.length > beforeLen && catName.length > 0 && !seenCats[catName]) {
                seenCats[catName] = true;
                cats.push(catName);
            }
        }

        collected.sort(function(a, b) {
            return a.appName.toLowerCase().localeCompare(b.appName.toLowerCase());
        });

        root.allCollectedApps = collected;
        root.categoryNames = cats;
        root.applyFilter(true);
    }

    function applyFilter(resetPage) {
        var q = String(root.searchQuery || "").trim().toLowerCase();
        var cat = String(root.selectedCategory || "All");
        var out = [];

        for (var i = 0; i < root.allCollectedApps.length; ++i) {
            var a = root.allCollectedApps[i];
            if (cat !== "All" && a.categoryName !== cat) {
                continue;
            }
            if (q.length > 0) {
                var matchName = a.appName.toLowerCase().indexOf(q) !== -1;
                var matchDesc = a.appDesc.toLowerCase().indexOf(q) !== -1;
                var matchCat = a.categoryName.toLowerCase().indexOf(q) !== -1;
                if (!matchName && !matchDesc && !matchCat) {
                    continue;
                }
            }
            out.push(a);
        }

        root.filteredApps = out;
        var pages = Math.max(1, Math.ceil(out.length / root.pageSize));
        if (resetPage || root.currentPage >= pages) {
            root.currentPage = 0;
        }
        root.syncPageModel();
    }

    function syncPageModel() {
        pageAppsModel.clear();
        var start = root.currentPage * root.pageSize;
        var end = Math.min(root.filteredApps.length, start + root.pageSize);
        for (var i = start; i < end; ++i) {
            pageAppsModel.append(root.filteredApps[i]);
        }
    }

    function goToPage(pageIndex) {
        var clamped = Math.max(0, Math.min(root.totalPages - 1, Math.round(pageIndex)));
        if (clamped !== root.currentPage) {
            root.currentPage = clamped;
            root.ctxOpen = false;
            root.syncPageModel();
        }
    }

    function launchApp(modelSlot, childIndex) {
        root.ctxOpen = false;
        if (modelSlot >= 0 && modelSlot < root.modelRegistry.length) {
            var m = root.modelRegistry[modelSlot];
            if (m && typeof m.trigger === "function") {
                m.trigger(childIndex, "", null);
            }
        }
        if (dashWindow.visible) {
            dashWindow.toggle();
        }
    }

    function pinToDock(desktopId) {
        if (!desktopId || desktopId.length === 0) return;
        var safeId = String(desktopId).replace(/[^a-zA-Z0-9._-]/g, "");
        if (!safeId) return;
        var cmd = "qdbus6 org.kde.plasmashell /PlasmaShell org.kde.PlasmaShell.evaluateScript \""
            + "var ps = panels(); for (var i = 0; i < ps.length; ++i) { var ids = ps[i].widgetIds; "
            + "for (var j = 0; j < ids.length; ++j) { var w = ps[i].widgetById(ids[j]); "
            + "if (w && (w.type === 'org.goshawk.docktasks' || w.type === 'org.kde.plasma.icontasks')) { "
            + "w.currentConfigGroup = ['General']; var cur = String(w.readConfig('launchers', '')); "
            + "var entry = 'applications:" + safeId + "'; if (cur.indexOf(entry) === -1) { "
            + "w.writeConfig('launchers', cur.length > 0 ? (cur + ',' + entry) : entry); } } } }\"";
        execSource.run(cmd);
        root.ctxOpen = false;
    }

    Timer {
        id: rebuildDebounce
        interval: 220
        repeat: false
        onTriggered: root.rebuildApps()
    }

    Connections {
        target: rootModel
        function onCountChanged() { rebuildDebounce.restart(); }
        function onRefreshed() { rebuildDebounce.restart(); }
    }

    Component.onCompleted: {
        rebuildDebounce.restart();
    }

    // Dock Icon Button (Crisp 3x3 colorful App Grid tile)
    fullRepresentation: Item {
        id: dockBtn
        Layout.minimumWidth: 34
        Layout.minimumHeight: 34
        Layout.preferredWidth: Plasmoid.formFactor === PlasmaCore.Types.Vertical ? Layout.minimumWidth : Math.max(40, Math.round(height))
        Layout.preferredHeight: Plasmoid.formFactor === PlasmaCore.Types.Vertical ? Math.max(40, Math.round(width)) : Layout.minimumHeight
        Layout.fillHeight: Plasmoid.formFactor !== PlasmaCore.Types.Vertical
        Layout.fillWidth: Plasmoid.formFactor === PlasmaCore.Types.Vertical

        readonly property string iconSource: Plasmoid.configuration.icon || "/usr/share/icons/Goshawk/launchpad-grid.svg"

        scale: compactMouse.pressed ? 0.90 : (compactMouse.containsMouse ? 1.12 : 1.0)
        Behavior on scale {
            NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
        }

        Image {
            anchors.centerIn: parent
            width: Math.max(26, Math.round(Math.min(parent.width, parent.height) * 0.88))
            height: width
            source: dockBtn.iconSource.indexOf("/") === 0 ? ("file://" + dockBtn.iconSource) : ""
            visible: dockBtn.iconSource.indexOf("/") === 0
            smooth: true
            mipmap: true
            fillMode: Image.PreserveAspectFit
        }

        Kirigami.Icon {
            anchors.centerIn: parent
            width: Math.max(26, Math.round(Math.min(parent.width, parent.height) * 0.88))
            height: width
            source: dockBtn.iconSource.indexOf("/") === 0 ? "" : dockBtn.iconSource
            visible: dockBtn.iconSource.indexOf("/") !== 0
        }

        PlasmaCore.ToolTipArea {
            anchors.fill: parent
            mainText: i18n("Applications")
            subText: i18n("Open Full-Screen Goshawk App Grid")

            MouseArea {
                id: compactMouse
                anchors.fill: parent
                hoverEnabled: true
                cursorShape: Qt.PointingHandCursor
                onClicked: root.toggleLaunchpad()
            }
        }
    }

    // True Full-Screen macOS Launchpad Overlay with Native KWin Blur
    Kicker.DashboardWindow {
        id: dashWindow

        backgroundColor: root.isDark ? Qt.rgba(0.05, 0.06, 0.09, 0.66) : Qt.rgba(0.88, 0.90, 0.94, 0.60)
        keyEventProxy: searchInput

        onVisibleChanged: {
            if (visible) {
                searchInput.text = "";
                searchInput.forceActiveFocus();
            } else {
                root.ctxOpen = false;
            }
        }

        onKeyEscapePressed: {
            if (root.ctxOpen) {
                root.ctxOpen = false;
            } else if (root.searchQuery.length > 0) {
                root.searchQuery = "";
                searchInput.text = "";
                root.applyFilter(true);
            } else if (dashWindow.visible) {
                dashWindow.toggle();
            }
        }

        mainItem: FocusScope {
            id: fullScope
            anchors.fill: parent
            focus: true

            Keys.onEscapePressed: {
                if (root.ctxOpen) {
                    root.ctxOpen = false;
                } else if (root.searchQuery.length > 0) {
                    root.searchQuery = "";
                    searchInput.text = "";
                    root.applyFilter(true);
                } else if (dashWindow.visible) {
                    dashWindow.toggle();
                }
            }

            Keys.onLeftPressed: {
                if (!searchInput.activeFocus || searchInput.text.length === 0) {
                    root.goToPage(root.currentPage - 1);
                }
            }

            Keys.onRightPressed: {
                if (!searchInput.activeFocus || searchInput.text.length === 0) {
                    root.goToPage(root.currentPage + 1);
                }
            }

            // Click anywhere on empty backdrop closes full-screen Launchpad (macOS behavior)
            MouseArea {
                anchors.fill: parent
                onClicked: {
                    if (root.ctxOpen) {
                        root.ctxOpen = false;
                    } else if (dashWindow.visible) {
                        dashWindow.toggle();
                    }
                }
                onWheel: function(wheel) {
                    if (wheel.angleDelta.y < -20 || wheel.angleDelta.x < -20) {
                        root.goToPage(root.currentPage + 1);
                    } else if (wheel.angleDelta.y > 20 || wheel.angleDelta.x > 20) {
                        root.goToPage(root.currentPage - 1);
                    }
                }
            }

            ColumnLayout {
                anchors.fill: parent
                anchors.topMargin: 44
                anchors.bottomMargin: 36
                anchors.leftMargin: Math.max(48, Math.round(parent.width * 0.07))
                anchors.rightMargin: Math.max(48, Math.round(parent.width * 0.07))
                spacing: 22

                // 1. Centered Glass Capsule Search Bar (Launchpad style)
                Item {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 42

                    Rectangle {
                        anchors.centerIn: parent
                        width: Math.min(parent.width, 360)
                        height: 38
                        radius: 19
                        color: root.searchGlassBg
                        border.width: searchInput.activeFocus ? 2 : 1
                        border.color: searchInput.activeFocus ? root.accentBlue : root.borderGlass

                        MouseArea {
                            anchors.fill: parent
                            onClicked: searchInput.forceActiveFocus()
                        }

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

                            TextInput {
                                id: searchInput
                                Layout.fillWidth: true
                                color: root.textPrimary
                                font.pixelSize: 14
                                selectByMouse: true
                                clip: true
                                verticalAlignment: TextInput.AlignVCenter
                                onTextChanged: {
                                    root.searchQuery = text;
                                    root.applyFilter(true);
                                }
                                Keys.onReturnPressed: {
                                    if (root.filteredApps.length > 0) {
                                        var first = root.filteredApps[0];
                                        root.launchApp(first.modelSlot, first.childIndex);
                                    }
                                }
                                Keys.onEnterPressed: {
                                    if (root.filteredApps.length > 0) {
                                        var first = root.filteredApps[0];
                                        root.launchApp(first.modelSlot, first.childIndex);
                                    }
                                }

                                Text {
                                    anchors.fill: parent
                                    verticalAlignment: Text.AlignVCenter
                                    text: i18n("Search")
                                    color: root.textSecondary
                                    font.pixelSize: 14
                                    visible: searchInput.text.length === 0
                                }
                            }

                            Rectangle {
                                visible: searchInput.text.length > 0
                                width: 20
                                height: 20
                                radius: 10
                                color: root.pillHoverBg
                                Text {
                                    anchors.centerIn: parent
                                    text: "×"
                                    color: root.textPrimary
                                    font.pixelSize: 13
                                    font.bold: true
                                }
                                MouseArea {
                                    anchors.fill: parent
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        searchInput.text = "";
                                        searchInput.forceActiveFocus();
                                    }
                                }
                            }
                        }
                    }
                }

                // 2. Clean Centered Category Filter Strip
                Flickable {
                    visible: Plasmoid.configuration.showCategories !== false && root.categoryNames.length > 1
                    Layout.fillWidth: true
                    Layout.preferredHeight: 32
                    contentWidth: catRow.implicitWidth
                    contentHeight: 32
                    clip: true

                    Row {
                        id: catRow
                        x: Math.max(0, Math.round((parent.width - width) / 2))
                        spacing: 8

                        Repeater {
                            model: root.categoryNames

                            delegate: Rectangle {
                                required property string modelData
                                readonly property bool activeCat: root.selectedCategory === modelData
                                height: 28
                                width: Math.round(catText.implicitWidth + 24)
                                radius: 14
                                color: activeCat ? root.accentBlue : (catMouse.containsMouse ? root.pillHoverBg : root.pillBg)
                                border.width: activeCat ? 0 : 1
                                border.color: root.borderGlass

                                Text {
                                    id: catText
                                    anchors.centerIn: parent
                                    text: modelData
                                    font.pixelSize: 12
                                    font.weight: activeCat ? Font.DemiBold : Font.Medium
                                    color: activeCat ? "#FFFFFF" : root.textPrimary
                                }

                                MouseArea {
                                    id: catMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: {
                                        root.selectedCategory = modelData;
                                        root.applyFilter(true);
                                    }
                                }
                            }
                        }
                    }
                }

                // 3. Full-Screen Paged Launchpad Application Grid
                Item {
                    id: gridHost
                    Layout.fillWidth: true
                    Layout.fillHeight: true

                    GridView {
                        id: appGrid
                        anchors.centerIn: parent
                        width: Math.min(parent.width, 1360)
                        height: parent.height
                        clip: true
                        interactive: false
                        model: pageAppsModel
                        cellWidth: Math.max(116, Math.floor(width / root.gridCols))
                        cellHeight: Math.max(116, Math.floor(height / root.gridRows))

                        delegate: Item {
                            width: appGrid.cellWidth
                            height: appGrid.cellHeight

                            Item {
                                id: appTile
                                anchors.centerIn: parent
                                width: Math.min(parent.width - 12, root.iconPx + 58)
                                height: Math.min(parent.height - 10, root.iconPx + 48)

                                scale: tileMouse.pressed ? 0.92 : (tileMouse.containsMouse ? 1.09 : 1.0)
                                Behavior on scale {
                                    NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
                                }

                                Rectangle {
                                    anchors.fill: parent
                                    radius: 16
                                    color: tileMouse.containsMouse ? root.pillBg : "transparent"
                                }

                                Column {
                                    anchors.centerIn: parent
                                    width: parent.width - 8
                                    spacing: 8

                                    Kirigami.Icon {
                                        anchors.horizontalCenter: parent.horizontalCenter
                                        width: root.iconPx
                                        height: root.iconPx
                                        source: model.appIcon
                                        smooth: true
                                    }

                                    Text {
                                        width: parent.width
                                        horizontalAlignment: Text.AlignHCenter
                                        text: model.appName
                                        color: root.textPrimary
                                        font.pixelSize: 13
                                        font.weight: Font.Medium
                                        elide: Text.ElideRight
                                        maximumLineCount: 2
                                        wrapMode: Text.Wrap
                                        lineHeight: 1.15
                                        style: root.isDark ? Text.Raised : Text.Normal
                                        styleColor: Qt.rgba(0, 0, 0, 0.55)
                                    }
                                }

                                MouseArea {
                                    id: tileMouse
                                    anchors.fill: parent
                                    hoverEnabled: true
                                    acceptedButtons: Qt.LeftButton | Qt.RightButton
                                    cursorShape: Qt.PointingHandCursor
                                    onClicked: function(mouse) {
                                        if (mouse.button === Qt.RightButton) {
                                            var pt = appTile.mapToItem(fullScope, mouse.x, mouse.y);
                                            root.ctxX = Math.max(16, Math.min(fullScope.width - 208, pt.x));
                                            root.ctxY = Math.max(16, Math.min(fullScope.height - 104, pt.y));
                                            root.ctxModelSlot = model.modelSlot;
                                            root.ctxChildIndex = model.childIndex;
                                            root.ctxAppName = model.appName;
                                            root.ctxDesktopId = model.desktopId;
                                            root.ctxOpen = true;
                                        } else {
                                            root.launchApp(model.modelSlot, model.childIndex);
                                        }
                                    }
                                }
                            }
                        }
                    }

                    Text {
                        anchors.centerIn: parent
                        visible: pageAppsModel.count === 0
                        text: root.searchQuery.length > 0
                            ? i18n("No applications matching \"%1\"", root.searchQuery)
                            : i18n("Loading applications…")
                        color: root.textSecondary
                        font.pixelSize: 16
                    }
                }

                // 4. Pagination Dots & Page Arrows (Bottom)
                Item {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 30

                    Row {
                        anchors.centerIn: parent
                        spacing: 14

                        Rectangle {
                            visible: root.totalPages > 1
                            width: 28
                            height: 28
                            radius: 14
                            color: prevMouse.containsMouse ? root.pillHoverBg : root.pillBg
                            opacity: root.currentPage > 0 ? 1.0 : 0.35
                            Text {
                                anchors.centerIn: parent
                                text: "‹"
                                color: root.textPrimary
                                font.pixelSize: 17
                            }
                            MouseArea {
                                id: prevMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.goToPage(root.currentPage - 1)
                            }
                        }

                        Row {
                            anchors.verticalCenter: parent.verticalCenter
                            spacing: 10

                            Repeater {
                                model: root.totalPages

                                delegate: Rectangle {
                                    required property int index
                                    readonly property bool isCur: index === root.currentPage
                                    width: isCur ? 22 : 9
                                    height: 9
                                    radius: 5
                                    color: isCur ? root.textPrimary : root.textSecondary
                                    opacity: isCur ? 0.96 : 0.45
                                    Behavior on width {
                                        NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
                                    }
                                    MouseArea {
                                        anchors.fill: parent
                                        anchors.margins: -5
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: root.goToPage(index)
                                    }
                                }
                            }
                        }

                        Rectangle {
                            visible: root.totalPages > 1
                            width: 28
                            height: 28
                            radius: 14
                            color: nextMouse.containsMouse ? root.pillHoverBg : root.pillBg
                            opacity: root.currentPage < root.totalPages - 1 ? 1.0 : 0.35
                            Text {
                                anchors.centerIn: parent
                                text: "›"
                                color: root.textPrimary
                                font.pixelSize: 17
                            }
                            MouseArea {
                                id: nextMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.goToPage(root.currentPage + 1)
                            }
                        }
                    }
                }
            }

            // Right-Click App Context Menu
            Rectangle {
                visible: root.ctxOpen
                x: root.ctxX
                y: root.ctxY
                z: 99
                width: 192
                height: ctxCol.implicitHeight + 12
                radius: 10
                color: root.isDark ? Qt.rgba(0.14, 0.15, 0.18, 0.96) : Qt.rgba(0.97, 0.97, 0.99, 0.97)
                border.width: 1
                border.color: root.borderGlass

                Column {
                    id: ctxCol
                    anchors.left: parent.left
                    anchors.right: parent.right
                    anchors.top: parent.top
                    anchors.margins: 6
                    spacing: 2

                    Rectangle {
                        width: parent.width
                        height: 30
                        radius: 6
                        color: openCtxMouse.containsMouse ? root.accentBlue : "transparent"
                        Text {
                            anchors.verticalCenter: parent.verticalCenter
                            anchors.left: parent.left
                            anchors.leftMargin: 10
                            text: i18n("Open %1", root.ctxAppName)
                            width: parent.width - 20
                            elide: Text.ElideRight
                            font.pixelSize: 12
                            color: openCtxMouse.containsMouse ? "#FFFFFF" : root.textPrimary
                        }
                        MouseArea {
                            id: openCtxMouse
                            anchors.fill: parent
                            hoverEnabled: true
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.launchApp(root.ctxModelSlot, root.ctxChildIndex)
                        }
                    }

                    Rectangle {
                        visible: root.ctxDesktopId.length > 0
                        width: parent.width
                        height: 30
                        radius: 6
                        color: pinCtxMouse.containsMouse ? root.accentBlue : "transparent"
                        Text {
                            anchors.verticalCenter: parent.verticalCenter
                            anchors.left: parent.left
                            anchors.leftMargin: 10
                            text: i18n("Pin to Dock")
                            font.pixelSize: 12
                            color: pinCtxMouse.containsMouse ? "#FFFFFF" : root.textPrimary
                        }
                        MouseArea {
                            id: pinCtxMouse
                            anchors.fill: parent
                            hoverEnabled: true
                            cursorShape: Qt.PointingHandCursor
                            onClicked: root.pinToDock(root.ctxDesktopId)
                        }
                    }
                }
            }
        }
    }
}
