import QtQuick
import QtQuick.Layouts
import QtQuick.Controls as QQC2
import QtQuick.Window
import org.kde.plasma.plasmoid
import org.kde.plasma.core as PlasmaCore
import org.kde.kirigami as Kirigami
import org.kde.taskmanager as TaskManager

PlasmoidItem {
    id: root

    preferredRepresentation: fullRepresentation

    readonly property bool isVertical: Plasmoid.formFactor === PlasmaCore.Types.Vertical
    readonly property int iconSize: Math.max(20, Math.min(84, Plasmoid.configuration.iconSize))
    readonly property int iconSpacing: Math.max(0, Math.min(28, Plasmoid.configuration.iconSpacing))
    readonly property bool hoverZoom: Plasmoid.configuration.hoverZoom
    readonly property real hoverScale: hoverZoom ? (Math.max(100, Math.min(140, Plasmoid.configuration.hoverZoomScale)) / 100.0) : 1.0
    readonly property int desiredTileSize: iconSize + 6
    readonly property int availableCrossSize: isVertical
        ? (root.width > 0 ? Math.floor(root.width) : desiredTileSize)
        : (root.height > 0 ? Math.floor(root.height) : desiredTileSize)
    readonly property int tileHeight: Math.min(desiredTileSize, availableCrossSize)
    readonly property int tileWidth: isVertical
        ? Math.min(desiredTileSize, availableCrossSize)
        : Math.min(desiredTileSize, availableCrossSize + 2)
    readonly property int renderedIconSize: Math.max(22, Math.min(iconSize, Math.min(tileWidth, tileHeight) - 5))

    readonly property bool isDark: Kirigami.Theme.backgroundColor.hslLightness < 0.5
    readonly property color activePillBg: isDark ? Qt.rgba(0.22, 0.74, 0.97, 0.30) : Qt.rgba(0.04, 0.52, 1.0, 0.22)
    readonly property color activeBorderColor: isDark ? "#38BDF8" : "#0A84FF"
    readonly property color runningPillBg: isDark ? Qt.rgba(1, 1, 1, 0.22) : Qt.rgba(0.06, 0.09, 0.16, 0.14)
    readonly property color runningHoverPillBg: isDark ? Qt.rgba(1, 1, 1, 0.30) : Qt.rgba(0.06, 0.09, 0.16, 0.22)
    readonly property color runningBorderColor: isDark ? Qt.rgba(1, 1, 1, 0.54) : Qt.rgba(0.06, 0.09, 0.16, 0.36)
    readonly property color minimizedBorderColor: isDark ? Qt.rgba(0.98, 0.75, 0.14, 0.65) : Qt.rgba(0.85, 0.47, 0.02, 0.55)
    readonly property color hoverPillBg: isDark ? Qt.rgba(1, 1, 1, 0.12) : Qt.rgba(0, 0, 0, 0.08)
    readonly property color dotActiveColor: isDark ? "#38BDF8" : "#0A84FF"
    readonly property color dotRunningColor: isDark ? "#34D399" : "#059669"
    readonly property color dotMinimizedColor: isDark ? "#FBBF24" : "#D97706"
    readonly property color dotAttentionColor: "#FF9F0A"
    readonly property color attentionBorderColor: "#FF9F0A"
    readonly property color dotRimColor: isDark ? Qt.rgba(0, 0, 0, 0.55) : Qt.rgba(1, 1, 1, 0.75)
    readonly property color menuTextPrimary: Kirigami.Theme.textColor
    readonly property color menuTextSecondary: Kirigami.Theme.disabledTextColor
    readonly property color menuHoverBg: isDark ? Qt.rgba(1, 1, 1, 0.11) : Qt.rgba(0, 0, 0, 0.08)
    readonly property color menuSepColor: isDark ? Qt.rgba(1, 1, 1, 0.14) : Qt.rgba(0, 0, 0, 0.12)
    readonly property color previewCardBg: isDark ? Qt.rgba(1, 1, 1, 0.07) : Qt.rgba(0, 0, 0, 0.04)
    readonly property color previewCardHoverBg: isDark ? Qt.rgba(1, 1, 1, 0.14) : Qt.rgba(0, 0, 0, 0.09)
    readonly property color previewCardBorder: isDark ? Qt.rgba(1, 1, 1, 0.16) : Qt.rgba(0, 0, 0, 0.14)
    readonly property color previewThumbBg: isDark ? Qt.rgba(0.05, 0.07, 0.11, 0.88) : Qt.rgba(0.91, 0.93, 0.96, 0.92)
    readonly property color closeBtnIdleBg: isDark ? Qt.rgba(1, 1, 1, 0.10) : Qt.rgba(0, 0, 0, 0.08)

    Layout.fillWidth: isVertical
    Layout.fillHeight: !isVertical
    Layout.minimumWidth: isVertical ? 28 : taskGrid.implicitWidth
    Layout.preferredWidth: isVertical ? desiredTileSize : taskGrid.implicitWidth
    Layout.maximumWidth: isVertical ? desiredTileSize : taskGrid.implicitWidth
    Layout.minimumHeight: isVertical ? taskGrid.implicitHeight : 28
    Layout.preferredHeight: isVertical ? taskGrid.implicitHeight : desiredTileSize
    Layout.maximumHeight: isVertical ? taskGrid.implicitHeight : desiredTileSize

    implicitWidth: isVertical ? desiredTileSize : taskGrid.implicitWidth
    implicitHeight: isVertical ? taskGrid.implicitHeight : desiredTileSize

    property bool syncingLaunchers: false
    property int dragSourceIndex: -1

    property var menuEntries: []
    property int menuTargetRow: -1
    property var menuLauncherUrl: ""

    // Live hover preview state
    property var previewEntries: []
    property string previewAppName: ""
    property var activeToolTipArea: null

    TaskManager.ActivityInfo {
        id: activityInfo
    }

    TaskManager.VirtualDesktopInfo {
        id: virtualDesktopInfo
    }

    TaskManager.TasksModel {
        id: tasksModel
        sortMode: TaskManager.TasksModel.SortManual
        groupMode: TaskManager.TasksModel.GroupApplications
        separateLaunchers: false
        launchInPlace: true
        hideActivatedLaunchers: true
        taskReorderingEnabled: true
        activity: activityInfo.currentActivity
        virtualDesktop: virtualDesktopInfo.currentDesktop
        screenGeometry: Plasmoid.containment && Plasmoid.containment.screenGeometry ? Plasmoid.containment.screenGeometry : Qt.rect(0, 0, 0, 0)
        filterByActivity: true
        filterByVirtualDesktop: Plasmoid.configuration.showOnlyCurrentDesktop
        filterByScreen: Plasmoid.configuration.showOnlyCurrentScreen

        onLauncherListChanged: {
            if (root.syncingLaunchers) return;
            var currentCfg = Plasmoid.configuration.launchers || [];
            var nextList = tasksModel.launcherList || [];
            if (currentCfg.join(",") !== nextList.join(",")) {
                root.syncingLaunchers = true;
                Plasmoid.configuration.launchers = nextList;
                root.syncingLaunchers = false;
            }
        }
    }

    Connections {
        target: Plasmoid.configuration
        function onLaunchersChanged() {
            if (root.syncingLaunchers) return;
            var cfgList = Plasmoid.configuration.launchers || [];
            var modelList = tasksModel.launcherList || [];
            if (cfgList.join(",") !== modelList.join(",")) {
                root.syncingLaunchers = true;
                tasksModel.launcherList = cfgList;
                root.syncingLaunchers = false;
            }
        }
    }

    Component.onCompleted: {
        root.syncingLaunchers = true;
        tasksModel.launcherList = Plasmoid.configuration.launchers || [];
        root.syncingLaunchers = false;
    }

    function hideActivePreview() {
        if (root.activeToolTipArea) {
            try {
                root.activeToolTipArea.hideImmediately();
            } catch (e) {}
        }
    }

    function updatePreviewForTask(rowIdx, itemRef) {
        if (!itemRef || !itemRef.isRunningProp) {
            root.previewEntries = [];
            root.previewAppName = "";
            return;
        }

        root.activeToolTipArea = itemRef;
        root.previewAppName = itemRef.appTitleProp || "Application";

        var entries = [];
        var parentWinIds = itemRef.winIdListProp || [];

        if (itemRef.isGroupProp && itemRef.childCountProp > 0) {
            for (var c = 0; c < itemRef.childCountProp; ++c) {
                var cIdx = tasksModel.makeModelIndex(rowIdx, c);
                var cTitle = String(tasksModel.data(cIdx, Qt.DisplayRole) || (root.previewAppName + " #" + (c + 1)));
                var cIcon = tasksModel.data(cIdx, Qt.DecorationRole) || itemRef.appIconProp;
                var cWinIds = null;
                try {
                    cWinIds = tasksModel.data(cIdx, TaskManager.AbstractTasksModel.WinIdList);
                } catch (e) {}
                var cUuid = "";
                if (cWinIds && cWinIds.length > 0) {
                    cUuid = String(cWinIds[0]);
                } else if (parentWinIds && c < parentWinIds.length) {
                    cUuid = String(parentWinIds[c]);
                }
                var cActive = false;
                var cMin = false;
                try {
                    cActive = Boolean(tasksModel.data(cIdx, TaskManager.AbstractTasksModel.IsActive));
                    cMin = Boolean(tasksModel.data(cIdx, TaskManager.AbstractTasksModel.IsMinimized));
                } catch (e2) {}

                entries.push({
                    row: rowIdx,
                    childRow: c,
                    title: cTitle,
                    iconSource: cIcon,
                    uuid: cUuid,
                    isActive: cActive,
                    isMinimized: cMin
                });
            }
        } else {
            var singleUuid = (parentWinIds && parentWinIds.length > 0) ? String(parentWinIds[0]) : "";
            var singleTitle = itemRef.displayTitleProp || itemRef.appTitleProp || "Application";
            entries.push({
                row: rowIdx,
                childRow: -1,
                title: singleTitle,
                iconSource: itemRef.appIconProp,
                uuid: singleUuid,
                isActive: itemRef.isActiveProp,
                isMinimized: itemRef.isMinimizedProp
            });
        }

        root.previewEntries = entries;
    }

    function activatePreviewEntry(entry) {
        if (!entry) return;
        var idx = entry.childRow >= 0
            ? tasksModel.makeModelIndex(entry.row, entry.childRow)
            : tasksModel.makeModelIndex(entry.row);
        tasksModel.requestActivate(idx);
        root.hideActivePreview();
    }

    function closePreviewEntry(entryIndex) {
        if (entryIndex < 0 || entryIndex >= root.previewEntries.length) return;
        var entry = root.previewEntries[entryIndex];
        var idx = entry.childRow >= 0
            ? tasksModel.makeModelIndex(entry.row, entry.childRow)
            : tasksModel.makeModelIndex(entry.row);
        tasksModel.requestClose(idx);

        var remaining = [];
        for (var i = 0; i < root.previewEntries.length; ++i) {
            if (i !== entryIndex) {
                var src = root.previewEntries[i];
                remaining.push({
                    row: src.row,
                    childRow: (entry.childRow >= 0 && src.childRow > entry.childRow) ? (src.childRow - 1) : src.childRow,
                    title: src.title,
                    iconSource: src.iconSource,
                    uuid: src.uuid,
                    isActive: src.isActive,
                    isMinimized: src.isMinimized
                });
            }
        }
        root.previewEntries = remaining;
        if (remaining.length === 0) {
            root.hideActivePreview();
        }
    }

    // Shared interactive live window preview host used by PlasmaCore.ToolTipArea.mainItem
    Item {
        id: toolTipPreviewHost
        visible: false

        readonly property int cardWidth: 232
        readonly property int cardHeight: 168
        readonly property int maxVisibleWidth: 960

        implicitWidth: Math.min(maxVisibleWidth, Math.max(cardWidth + 12, previewRow.implicitWidth + 12))
        implicitHeight: previewRow.implicitHeight + 12
        width: implicitWidth
        height: implicitHeight

        Flickable {
            id: previewFlick
            anchors.fill: parent
            anchors.margins: 6
            clip: true
            contentWidth: previewRow.implicitWidth
            contentHeight: previewRow.implicitHeight
            interactive: contentWidth > width
            boundsBehavior: Flickable.StopAtBounds

            Row {
                id: previewRow
                spacing: 8

                Repeater {
                    model: root.previewEntries

                    delegate: Rectangle {
                        id: previewCard
                        width: toolTipPreviewHost.cardWidth
                        height: toolTipPreviewHost.cardHeight
                        radius: 10
                        color: cardHover.hovered ? root.previewCardHoverBg : root.previewCardBg
                        border.width: modelData.isActive ? 2 : 1
                        border.color: modelData.isActive
                            ? root.activeBorderColor
                            : (cardHover.hovered ? root.runningBorderColor : root.previewCardBorder)

                        Behavior on color { ColorAnimation { duration: 110 } }
                        Behavior on border.color { ColorAnimation { duration: 110 } }

                        HoverHandler {
                            id: cardHover
                        }

                        MouseArea {
                            anchors.fill: parent
                            acceptedButtons: Qt.LeftButton | Qt.MiddleButton
                            cursorShape: Qt.PointingHandCursor
                            onClicked: function(mouse) {
                                if (mouse.button === Qt.MiddleButton) {
                                    root.closePreviewEntry(index);
                                } else {
                                    root.activatePreviewEntry(modelData);
                                }
                            }
                        }

                        ColumnLayout {
                            anchors.fill: parent
                            anchors.margins: 8
                            spacing: 6

                            // Card Header: App icon + Window title + Close (×) button
                            RowLayout {
                                Layout.fillWidth: true
                                Layout.preferredHeight: 24
                                spacing: 6

                                Kirigami.Icon {
                                    source: modelData.iconSource || "application-x-executable"
                                    Layout.preferredWidth: 16
                                    Layout.preferredHeight: 16
                                }

                                QQC2.Label {
                                    text: modelData.title || root.previewAppName
                                    color: root.menuTextPrimary
                                    font.pixelSize: 12
                                    font.weight: modelData.isActive ? Font.DemiBold : Font.Medium
                                    elide: Text.ElideRight
                                    Layout.fillWidth: true
                                }

                                // Interactive Close (×) Button
                                Rectangle {
                                    id: closeBtn
                                    Layout.preferredWidth: 22
                                    Layout.preferredHeight: 22
                                    radius: 6
                                    color: closeMouse.containsMouse ? "#EF4444" : root.closeBtnIdleBg
                                    Behavior on color { ColorAnimation { duration: 100 } }

                                    QQC2.Label {
                                        anchors.centerIn: parent
                                        text: "✕"
                                        font.pixelSize: 11
                                        font.weight: Font.Bold
                                        color: closeMouse.containsMouse ? "#FFFFFF" : root.menuTextPrimary
                                    }

                                    MouseArea {
                                        id: closeMouse
                                        anchors.fill: parent
                                        hoverEnabled: true
                                        cursorShape: Qt.PointingHandCursor
                                        onClicked: function(mouse) {
                                            mouse.accepted = true;
                                            root.closePreviewEntry(index);
                                        }
                                    }
                                }
                            }

                            // Live PipeWire Window Preview Viewport (with icon fallback)
                            Rectangle {
                                id: thumbViewport
                                Layout.fillWidth: true
                                Layout.fillHeight: true
                                radius: 7
                                clip: true
                                color: root.previewThumbBg
                                border.width: 1
                                border.color: root.previewCardBorder

                                Loader {
                                    id: pwLoader
                                    anchors.fill: parent
                                    anchors.margins: 1
                                    active: toolTipPreviewHost.visible
                                        && Boolean(modelData.uuid)
                                        && String(modelData.uuid).indexOf("-") !== -1
                                    source: "PipeWirePreview.qml"
                                    onLoaded: {
                                        if (item) {
                                            item.windowUuid = Qt.binding(function() { return String(modelData.uuid || ""); });
                                            item.streamActive = Qt.binding(function() { return toolTipPreviewHost.visible; });
                                        }
                                    }
                                }

                                // Fallback when window is minimized or stream is initializing / X11
                                Column {
                                    anchors.centerIn: parent
                                    spacing: 6
                                    visible: !pwLoader.item || !pwLoader.item.hasFrame

                                    Kirigami.Icon {
                                        anchors.horizontalCenter: parent.horizontalCenter
                                        width: 44
                                        height: 44
                                        source: modelData.iconSource || "application-x-executable"
                                        opacity: modelData.isMinimized ? 0.72 : 0.95
                                    }

                                    QQC2.Label {
                                        anchors.horizontalCenter: parent.horizontalCenter
                                        text: modelData.isMinimized ? "Minimized" : (modelData.isActive ? "Active Window" : "Background Window")
                                        color: root.menuTextSecondary
                                        font.pixelSize: 10
                                        font.weight: Font.Medium
                                    }
                                }

                                // Subtle status pill in bottom-left corner of live preview
                                Rectangle {
                                    visible: modelData.isActive || modelData.isMinimized
                                    anchors.left: parent.left
                                    anchors.bottom: parent.bottom
                                    anchors.margins: 5
                                    height: 16
                                    width: statusBadgeLabel.implicitWidth + 10
                                    radius: 4
                                    color: modelData.isActive
                                        ? Qt.rgba(0.06, 0.52, 0.92, 0.85)
                                        : Qt.rgba(0.85, 0.47, 0.02, 0.85)

                                    QQC2.Label {
                                        id: statusBadgeLabel
                                        anchors.centerIn: parent
                                        text: modelData.isActive ? "Active" : "Minimized"
                                        color: "#FFFFFF"
                                        font.pixelSize: 9
                                        font.weight: Font.DemiBold
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    PlasmaCore.Dialog {
        id: taskPopupDialog
        visible: false
        type: PlasmaCore.Dialog.PopupMenu
        hideOnWindowDeactivate: true
        location: Plasmoid.location
        backgroundHints: PlasmaCore.Dialog.StandardBackground
        floating: 6

        mainItem: Item {
            id: menuRootItem
            focus: true
            width: 248
            height: menuCol.implicitHeight + 12
            implicitWidth: 248
            implicitHeight: menuCol.implicitHeight + 12

            Keys.onEscapePressed: taskPopupDialog.visible = false

            ColumnLayout {
                id: menuCol
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.top: parent.top
                anchors.margins: 6
                spacing: 2

                Repeater {
                    model: root.menuEntries

                    delegate: Item {
                        Layout.fillWidth: true
                        Layout.preferredHeight: modelData.isSep ? 9 : (modelData.isHeader ? 26 : 32)

                        Rectangle {
                            visible: Boolean(modelData.isSep)
                            anchors.verticalCenter: parent.verticalCenter
                            anchors.left: parent.left
                            anchors.right: parent.right
                            anchors.leftMargin: 6
                            anchors.rightMargin: 6
                            height: 1
                            color: root.menuSepColor
                        }

                        QQC2.Label {
                            visible: Boolean(modelData.isHeader)
                            anchors.fill: parent
                            anchors.leftMargin: 10
                            anchors.rightMargin: 10
                            verticalAlignment: Text.AlignVCenter
                            text: modelData.label || ""
                            color: root.menuTextSecondary
                            font.pixelSize: 11
                            font.weight: Font.DemiBold
                            elide: Text.ElideRight
                        }

                        Rectangle {
                            visible: !modelData.isSep && !modelData.isHeader
                            anchors.fill: parent
                            radius: 6
                            color: itemMouse.containsMouse ? root.menuHoverBg : "transparent"

                            RowLayout {
                                anchors.fill: parent
                                anchors.leftMargin: 10
                                anchors.rightMargin: 10
                                spacing: 10

                                Kirigami.Icon {
                                    visible: Boolean(modelData.iconSource)
                                    source: modelData.iconSource || ""
                                    Layout.preferredWidth: 16
                                    Layout.preferredHeight: 16
                                }

                                QQC2.Label {
                                    text: modelData.label || ""
                                    color: root.menuTextPrimary
                                    font.pixelSize: 12
                                    elide: Text.ElideRight
                                    Layout.fillWidth: true
                                }
                            }

                            MouseArea {
                                id: itemMouse
                                anchors.fill: parent
                                hoverEnabled: true
                                cursorShape: Qt.PointingHandCursor
                                onClicked: root.executeMenuEntry(index)
                            }
                        }
                    }
                }
            }
        }
    }

    function executeMenuEntry(entryIndex) {
        if (entryIndex < 0 || entryIndex >= root.menuEntries.length) return;
        var entry = root.menuEntries[entryIndex];
        var rowIdx = root.menuTargetRow;
        var lUrl = root.menuLauncherUrl;
        taskPopupDialog.visible = false;

        if (!entry || entry.isSep || entry.isHeader) return;

        if (entry.op === "activateChild") {
            tasksModel.requestActivate(tasksModel.makeModelIndex(rowIdx, entry.childRow));
        } else if (entry.op === "open") {
            tasksModel.requestActivate(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "newInstance") {
            tasksModel.requestNewInstance(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "pin") {
            if (lUrl) tasksModel.requestAddLauncher(lUrl);
        } else if (entry.op === "unpin") {
            if (lUrl) tasksModel.requestRemoveLauncher(lUrl);
        } else if (entry.op === "moveLeft") {
            if (rowIdx > 0) tasksModel.move(rowIdx, rowIdx - 1);
        } else if (entry.op === "moveRight") {
            if (rowIdx < tasksModel.count - 1) tasksModel.move(rowIdx, rowIdx + 1);
        } else if (entry.op === "minimize") {
            tasksModel.requestToggleMinimized(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "close") {
            tasksModel.requestClose(tasksModel.makeModelIndex(rowIdx));
        } else if (entry.op === "configure") {
            var act = Plasmoid.internalAction("configure");
            if (act) act.trigger();
        }
    }

    function openMenuForTask(rowIdx, itemRef) {
        root.hideActivePreview();

        if (taskPopupDialog.visible && root.menuTargetRow === rowIdx && taskPopupDialog.visualParent === itemRef) {
            taskPopupDialog.visible = false;
            return;
        }
        taskPopupDialog.visible = false;

        root.menuTargetRow = rowIdx;
        root.menuLauncherUrl = itemRef.resolvedLauncherUrl;

        var appTitle = itemRef.appTitleProp || String(tasksModel.data(tasksModel.makeModelIndex(rowIdx), Qt.DisplayRole) || "Application");
        var entries = [{ isHeader: true, isSep: false, label: appTitle }];

        var children = itemRef.groupChildrenList || [];
        if (children.length > 0) {
            for (var c = 0; c < children.length; ++c) {
                entries.push({
                    isHeader: false,
                    isSep: false,
                    label: children[c].title,
                    iconSource: itemRef.appIconProp,
                    op: "activateChild",
                    childRow: children[c].childRow
                });
            }
            entries.push({ isSep: true, isHeader: false });
        }

        var isWin = itemRef.isWindowProp || itemRef.isGroupProp;
        var isGrp = itemRef.isGroupProp;
        var isMin = itemRef.isMinimizedProp;
        var canNew = itemRef.canNewInstanceProp;
        var hasPin = itemRef.hasLauncherProp;
        var hasUrl = Boolean(itemRef.resolvedLauncherUrl) && String(itemRef.resolvedLauncherUrl).length > 0;

        if (canNew || !isWin) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: isWin ? "New Window" : "Open",
                iconSource: isWin ? "window-new" : "system-run",
                op: isWin ? "newInstance" : "open"
            });
        }

        if (hasUrl) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: hasPin ? "Unpin from Dock" : "Pin to Dock",
                iconSource: hasPin ? "window-unpin" : "pin",
                op: hasPin ? "unpin" : "pin"
            });
        }

        if (rowIdx > 0) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: root.isVertical ? "Move Up" : "Move Left",
                iconSource: root.isVertical ? "arrow-up" : "arrow-left",
                op: "moveLeft"
            });
        }

        if (rowIdx < tasksModel.count - 1) {
            entries.push({
                isHeader: false,
                isSep: false,
                label: root.isVertical ? "Move Down" : "Move Right",
                iconSource: root.isVertical ? "arrow-down" : "arrow-right",
                op: "moveRight"
            });
        }

        if (isWin) {
            entries.push({ isSep: true, isHeader: false });
            if (!isGrp) {
                entries.push({
                    isHeader: false,
                    isSep: false,
                    label: isMin ? "Restore" : "Minimize",
                    iconSource: "window-minimize",
                    op: "minimize"
                });
            }
            entries.push({
                isHeader: false,
                isSep: false,
                label: isGrp ? "Close All Windows" : "Close",
                iconSource: "window-close",
                op: "close"
            });
        }

        entries.push({ isSep: true, isHeader: false });
        entries.push({
            isHeader: false,
            isSep: false,
            label: "Icon Size & Settings…",
            iconSource: "configure",
            op: "configure"
        });

        root.menuEntries = entries;
        taskPopupDialog.visualParent = itemRef;
        taskPopupDialog.visible = true;
        menuRootItem.forceActiveFocus();
    }

    // Drop external .desktop files onto the dock to pin them
    DropArea {
        anchors.fill: parent
        onDropped: function(drop) {
            if (drop.hasUrls) {
                for (var i = 0; i < drop.urls.length; ++i) {
                    var u = String(drop.urls[i]);
                    if (u.indexOf(".desktop") !== -1) {
                        tasksModel.requestAddLauncher(drop.urls[i]);
                    }
                }
                drop.acceptProposedAction();
            }
        }
    }

    GridLayout {
        id: taskGrid
        anchors.centerIn: parent
        flow: root.isVertical ? GridLayout.TopToBottom : GridLayout.LeftToRight
        rowSpacing: root.iconSpacing
        columnSpacing: root.iconSpacing

        Repeater {
            id: taskRepeater
            model: tasksModel

            delegate: PlasmaCore.ToolTipArea {
                id: taskTile

                readonly property int taskIndex: index
                readonly property string appTitleProp: String(model.AppName || model.display || "Application")
                readonly property string displayTitleProp: String(model.display || model.AppName || "Application")
                readonly property var appIconProp: model.decoration || "application-x-executable"
                readonly property var resolvedLauncherUrl: model.LauncherUrlWithoutIcon || model.LauncherUrl || ""
                readonly property bool hasLauncherProp: Boolean(model.HasLauncher || model.IsLauncher)
                readonly property bool isWindowProp: Boolean(model.IsWindow)
                readonly property bool isGroupProp: Boolean(model.IsGroupParent)
                readonly property int childCountProp: Number(model.ChildCount || 0)
                readonly property var winIdListProp: model.WinIdList || []
                readonly property int winIdCountProp: (winIdListProp && winIdListProp.length !== undefined) ? Number(winIdListProp.length) : 0
                readonly property int openWindowCountProp: Math.max(childCountProp, winIdCountProp)
                readonly property bool isStartupProp: Boolean(model.IsStartup)
                readonly property bool isActiveProp: Boolean(model.IsActive)
                readonly property bool isMinimizedProp: Boolean(model.IsMinimized)
                readonly property bool isAttentionProp: Boolean(model.IsDemandingAttention)
                readonly property bool isRunningProp: isWindowProp || isGroupProp || openWindowCountProp > 0 || isStartupProp || isActiveProp || isMinimizedProp || (model.IsLauncher === false)
                readonly property bool canNewInstanceProp: Boolean(model.CanLaunchNewInstance)

                readonly property var groupChildrenList: {
                    if (!isGroupProp || childCountProp <= 0) return [];
                    var list = [];
                    for (var c = 0; c < childCountProp; ++c) {
                        var cIdx = tasksModel.makeModelIndex(index, c);
                        var t = String(tasksModel.data(cIdx, Qt.DisplayRole) || "Window " + (c + 1));
                        list.push({
                            childRow: c,
                            title: t
                        });
                    }
                    return list;
                }

                // ToolTipArea wraps the entire task tile so hover reaches live previews cleanly
                location: Plasmoid.location
                interactive: taskTile.isRunningProp
                mainItem: taskTile.isRunningProp ? toolTipPreviewHost : null
                mainText: taskTile.isRunningProp ? "" : taskTile.appTitleProp
                subText: ""
                icon: taskTile.isRunningProp ? "" : taskTile.appIconProp
                active: !taskPopupDialog.visible && root.dragSourceIndex < 0

                onContainsMouseChanged: {
                    if (containsMouse && taskTile.isRunningProp && !taskPopupDialog.visible) {
                        root.updatePreviewForTask(taskTile.taskIndex, taskTile);
                    }
                }

                Layout.preferredWidth: root.tileWidth
                Layout.preferredHeight: root.tileHeight
                implicitWidth: root.tileWidth
                implicitHeight: root.tileHeight

                function publishGeometry() {
                    if (!isWindowProp && !isGroupProp) return;
                    try {
                        var win = taskTile.Window.window;
                        if (!win) return;
                        var pt = taskTile.mapToItem(null, 0, 0);
                        var rect = Qt.rect(Math.round(win.x + pt.x), Math.round(win.y + pt.y), Math.round(width), Math.round(height));
                        tasksModel.requestPublishDelegateGeometry(tasksModel.makeModelIndex(index), rect, taskTile);
                    } catch (e) {}
                }

                Component.onCompleted: publishGeometry()
                onXChanged: publishGeometry()
                onYChanged: publishGeometry()
                onWidthChanged: publishGeometry()
                onHeightChanged: publishGeometry()

                Rectangle {
                    id: tilePill
                    anchors.fill: parent
                    radius: Math.max(8, Math.round(Math.min(root.tileWidth, root.tileHeight) * 0.22))
                    color: tileMouse.containsMouse ? root.hoverPillBg : "transparent"
                    border.width: 0
                    Behavior on color { ColorAnimation { duration: 120 } }
                }

                Kirigami.Icon {
                    id: appIcon
                    anchors.centerIn: parent
                    anchors.verticalCenterOffset: -2
                    width: root.renderedIconSize
                    height: root.renderedIconSize
                    source: model.decoration || "application-x-executable"
                    opacity: taskTile.isMinimizedProp ? 0.80 : 1.0
                    scale: tileMouse.pressed
                        ? 0.92
                        : (tileMouse.containsMouse ? root.hoverScale : 1.0)

                    Behavior on scale {
                        NumberAnimation { duration: 130; easing.type: Easing.OutCubic }
                    }
                    Behavior on opacity {
                        NumberAnimation { duration: 130 }
                    }
                }

                // Clean indicator line underneath open apps (focused, background, minimized, attention)
                Row {
                    z: 10
                    anchors.horizontalCenter: parent.horizontalCenter
                    anchors.bottom: parent.bottom
                    anchors.bottomMargin: 0
                    spacing: 3
                    visible: taskTile.isRunningProp || taskTile.isAttentionProp

                    Rectangle {
                        width: taskTile.isActiveProp ? 22 : (taskTile.isAttentionProp ? 18 : (taskTile.isMinimizedProp ? 10 : 14))
                        height: 3
                        radius: 2
                        color: taskTile.isAttentionProp
                            ? root.dotAttentionColor
                            : (taskTile.isActiveProp
                                ? root.dotActiveColor
                                : (taskTile.isMinimizedProp ? root.dotMinimizedColor : root.dotRunningColor))
                        Behavior on width { NumberAnimation { duration: 140; easing.type: Easing.OutCubic } }
                        Behavior on color { ColorAnimation { duration: 140 } }
                    }

                    Rectangle {
                        visible: taskTile.openWindowCountProp > 1
                        width: 4
                        height: 3
                        radius: 2
                        color: taskTile.isActiveProp ? root.dotActiveColor : root.dotRunningColor
                    }
                }

                DropArea {
                    anchors.fill: parent
                    keys: ["goshawk-task-reorder"]
                    onEntered: function(drag) {
                        if (root.dragSourceIndex >= 0 && root.dragSourceIndex !== taskTile.taskIndex) {
                            tasksModel.move(root.dragSourceIndex, taskTile.taskIndex);
                            root.dragSourceIndex = taskTile.taskIndex;
                        }
                    }
                }

                Item {
                    id: dragProxy
                    Drag.active: tileMouse.drag.active
                    Drag.keys: ["goshawk-task-reorder"]
                    Drag.hotSpot.x: width / 2
                    Drag.hotSpot.y: height / 2
                }

                MouseArea {
                    id: tileMouse
                    anchors.fill: parent
                    hoverEnabled: true
                    acceptedButtons: Qt.LeftButton | Qt.MiddleButton | Qt.RightButton
                    cursorShape: Qt.PointingHandCursor
                    drag.target: dragProxy
                    drag.axis: root.isVertical ? Drag.YAxis : Drag.XAxis
                    drag.threshold: 10

                    onEntered: {
                        if (taskTile.isRunningProp && !taskPopupDialog.visible) {
                            root.updatePreviewForTask(taskTile.taskIndex, taskTile);
                        }
                    }

                    onPressed: function(mouse) {
                        taskTile.hideImmediately();
                        if (mouse.button === Qt.LeftButton) {
                            root.dragSourceIndex = taskTile.taskIndex;
                        }
                    }
                    onReleased: {
                        root.dragSourceIndex = -1;
                    }

                    onClicked: function(mouse) {
                        taskTile.hideImmediately();
                        var idx = tasksModel.makeModelIndex(taskTile.taskIndex);
                        if (mouse.button === Qt.RightButton) {
                            root.openMenuForTask(taskTile.taskIndex, taskTile);
                            return;
                        }
                        if (mouse.button === Qt.MiddleButton) {
                            if (Plasmoid.configuration.middleClickNewInstance) {
                                if (taskTile.isWindowProp || taskTile.isGroupProp) {
                                    tasksModel.requestNewInstance(idx);
                                } else {
                                    tasksModel.requestActivate(idx);
                                }
                            }
                            return;
                        }
                        // Left click
                        if (taskTile.isGroupProp && taskTile.childCountProp > 1) {
                            root.openMenuForTask(taskTile.taskIndex, taskTile);
                        } else if (taskTile.isWindowProp && taskTile.isActiveProp) {
                            tasksModel.requestToggleMinimized(idx);
                        } else {
                            tasksModel.requestActivate(idx);
                        }
                    }
                }
            }
        }
    }
}
