import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Dialogs
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    id: configPage

    readonly property string defaultIcon: "/usr/share/icons/Goshawk/start-button.png"
    readonly property string emblemIcon: "/usr/share/icons/Goshawk/start-button-emblem.png"
    readonly property string gridIcon: "/usr/share/icons/Goshawk/start-button-grid.svg"
    readonly property string monoIcon: "/usr/share/icons/Goshawk/start-button-mono.svg"

    property alias cfg_alignLeft: leftAlignRadio.checked
    property string cfg_allAppsMode: "alphabetical"
    property string cfg_icon: defaultIcon
    property int cfg_buttonIconSize: 0
    property int cfg_pinnedIconSize: 34
    property int cfg_pinnedIconSpacing: 6
    property int cfg_recentIconSize: 28
    property int cfg_recentIconSpacing: 4
    property int cfg_allAppsIconSize: 26
    property int cfg_allAppsIconSpacing: 4
    property int cfg_footerIconSize: 20
    property int cfg_footerIconSpacing: 4

    property var nativeIconDialog: null

    function normalizeFileUrl(urlVal) {
        var s = String(urlVal || "").trim();
        if (s.indexOf("file://") === 0) {
            return decodeURIComponent(s.substring(7));
        }
        return s;
    }

    function openSystemIconDialog() {
        try {
            if (!nativeIconDialog) {
                nativeIconDialog = Qt.createQmlObject(
                    'import QtQuick; import org.kde.iconthemes as KIconThemes; KIconThemes.IconDialog {}',
                    configPage,
                    "GoshawkIconDialog"
                );
                nativeIconDialog.iconNameChanged.connect(function() {
                    if (nativeIconDialog.iconName && String(nativeIconDialog.iconName).length > 0) {
                        configPage.cfg_icon = String(nativeIconDialog.iconName);
                    }
                });
            }
            nativeIconDialog.open();
        } catch (e) {
            iconFileDialog.open();
        }
    }

    FileDialog {
        id: iconFileDialog
        title: "Choose App Launcher Icon"
        nameFilters: ["Image files (*.svg *.svgz *.png *.jpg *.jpeg *.webp)", "All files (*)"]
        onAccepted: {
            var chosen = configPage.normalizeFileUrl(selectedFile);
            if (chosen.length > 0) {
                configPage.cfg_icon = chosen;
            }
        }
    }

    Kirigami.FormLayout {
        anchors.left: parent.left
        anchors.right: parent.right

        // --- APP LAUNCHER ICON PICKER ---
        RowLayout {
            Kirigami.FormData.label: "Icon:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Button {
                id: iconButton
                implicitWidth: Kirigami.Units.iconSizes.large + Kirigami.Units.smallSpacing * 4
                implicitHeight: implicitWidth
                checkable: true
                checked: iconMenu.opened
                QQC2.ToolTip.text: "Change App Launcher icon"
                QQC2.ToolTip.visible: hovered

                onPressed: iconMenu.opened ? iconMenu.close() : iconMenu.open()

                Kirigami.Icon {
                    anchors.centerIn: parent
                    width: Kirigami.Units.iconSizes.large
                    height: width
                    source: configPage.cfg_icon || configPage.defaultIcon
                    smooth: true
                }

                QQC2.Menu {
                    id: iconMenu
                    y: parent.height

                    QQC2.MenuItem {
                        text: "Choose System Icon…"
                        icon.name: "preferences-desktop-icons"
                        onTriggered: configPage.openSystemIconDialog()
                    }
                    QQC2.MenuItem {
                        text: "Choose Image File…"
                        icon.name: "document-open"
                        onTriggered: iconFileDialog.open()
                    }
                    QQC2.MenuSeparator {}
                    QQC2.MenuItem {
                        text: "Reset to Default"
                        icon.name: "edit-undo"
                        enabled: configPage.cfg_icon !== configPage.defaultIcon
                        onTriggered: configPage.cfg_icon = configPage.defaultIcon
                    }
                }
            }

            ColumnLayout {
                spacing: Kirigami.Units.smallSpacing

                RowLayout {
                    spacing: Kirigami.Units.smallSpacing

                    QQC2.Button {
                        text: "Choose Icon…"
                        icon.name: "preferences-desktop-icons"
                        onClicked: configPage.openSystemIconDialog()
                    }
                    QQC2.Button {
                        text: "Browse File…"
                        icon.name: "document-open"
                        onClicked: iconFileDialog.open()
                    }
                    QQC2.Button {
                        text: "Reset"
                        icon.name: "edit-undo"
                        enabled: configPage.cfg_icon !== configPage.defaultIcon
                        onClicked: configPage.cfg_icon = configPage.defaultIcon
                    }
                }

                QQC2.TextField {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 260
                    placeholderText: "Icon name (e.g. start-here-kde) or image path"
                    text: configPage.cfg_icon
                    onTextEdited: configPage.cfg_icon = text.trim()
                }
            }
        }

        // --- BUILT-IN GOSHAWK OS ICON PRESETS ---
        RowLayout {
            Kirigami.FormData.label: "Presets:"
            spacing: Kirigami.Units.smallSpacing

            QQC2.Button {
                text: "Goshawk Wing"
                checkable: true
                checked: configPage.cfg_icon === configPage.defaultIcon
                icon.source: "file://" + configPage.defaultIcon
                icon.color: "transparent"
                icon.width: 22
                icon.height: 22
                onClicked: configPage.cfg_icon = configPage.defaultIcon
            }

            QQC2.Button {
                text: "Goshawk Gold"
                checkable: true
                checked: configPage.cfg_icon === configPage.emblemIcon
                icon.source: "file://" + configPage.emblemIcon
                icon.color: "transparent"
                icon.width: 22
                icon.height: 22
                onClicked: configPage.cfg_icon = configPage.emblemIcon
            }

            QQC2.Button {
                text: "Goshawk Mono"
                checkable: true
                checked: configPage.cfg_icon === configPage.monoIcon
                icon.source: "file://" + configPage.monoIcon
                icon.color: "transparent"
                icon.width: 22
                icon.height: 22
                onClicked: configPage.cfg_icon = configPage.monoIcon
            }

            QQC2.Button {
                text: "Classic Grid"
                checkable: true
                checked: configPage.cfg_icon === configPage.gridIcon
                icon.source: "file://" + configPage.gridIcon
                icon.color: "transparent"
                icon.width: 22
                icon.height: 22
                onClicked: configPage.cfg_icon = configPage.gridIcon
            }
        }

        Item {
            Kirigami.FormData.isSection: true
        }

        // --- ICON SIZE & SPACING ---
        RowLayout {
            Kirigami.FormData.label: "Button icon size:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 0
                to: 48
                stepSize: 2
                value: configPage.cfg_buttonIconSize
                onMoved: configPage.cfg_buttonIconSize = Math.round(value)
            }

            QQC2.SpinBox {
                from: 0
                to: 48
                stepSize: 2
                value: configPage.cfg_buttonIconSize
                textFromValue: function(value) { return value === 0 ? "Auto" : (value + " px"); }
                valueFromText: function(text) {
                    if (text.toLowerCase().indexOf("auto") !== -1) return 0;
                    return parseInt(text, 10) || 0;
                }
                onValueModified: configPage.cfg_buttonIconSize = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Pinned icon size:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 20
                to: 64
                stepSize: 2
                value: configPage.cfg_pinnedIconSize
                onMoved: configPage.cfg_pinnedIconSize = Math.round(value)
            }

            QQC2.SpinBox {
                from: 20
                to: 64
                stepSize: 2
                value: configPage.cfg_pinnedIconSize
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 34; }
                onValueModified: configPage.cfg_pinnedIconSize = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Pinned icon spacing:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 0
                to: 24
                stepSize: 1
                value: configPage.cfg_pinnedIconSpacing
                onMoved: configPage.cfg_pinnedIconSpacing = Math.round(value)
            }

            QQC2.SpinBox {
                from: 0
                to: 24
                stepSize: 1
                value: configPage.cfg_pinnedIconSpacing
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 0; }
                onValueModified: configPage.cfg_pinnedIconSpacing = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Home folder icon size:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 16
                to: 56
                stepSize: 2
                value: configPage.cfg_recentIconSize
                onMoved: configPage.cfg_recentIconSize = Math.round(value)
            }

            QQC2.SpinBox {
                from: 16
                to: 56
                stepSize: 2
                value: configPage.cfg_recentIconSize
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 28; }
                onValueModified: configPage.cfg_recentIconSize = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Home folder spacing:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 0
                to: 20
                stepSize: 1
                value: configPage.cfg_recentIconSpacing
                onMoved: configPage.cfg_recentIconSpacing = Math.round(value)
            }

            QQC2.SpinBox {
                from: 0
                to: 20
                stepSize: 1
                value: configPage.cfg_recentIconSpacing
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 0; }
                onValueModified: configPage.cfg_recentIconSpacing = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "All Apps icon size:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 16
                to: 56
                stepSize: 2
                value: configPage.cfg_allAppsIconSize
                onMoved: configPage.cfg_allAppsIconSize = Math.round(value)
            }

            QQC2.SpinBox {
                from: 16
                to: 56
                stepSize: 2
                value: configPage.cfg_allAppsIconSize
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 26; }
                onValueModified: configPage.cfg_allAppsIconSize = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "All Apps spacing:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 0
                to: 16
                stepSize: 1
                value: configPage.cfg_allAppsIconSpacing
                onMoved: configPage.cfg_allAppsIconSpacing = Math.round(value)
            }

            QQC2.SpinBox {
                from: 0
                to: 16
                stepSize: 1
                value: configPage.cfg_allAppsIconSpacing
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 0; }
                onValueModified: configPage.cfg_allAppsIconSpacing = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Bottom bar icon size:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 14
                to: 36
                stepSize: 2
                value: configPage.cfg_footerIconSize
                onMoved: configPage.cfg_footerIconSize = Math.round(value)
            }

            QQC2.SpinBox {
                from: 14
                to: 36
                stepSize: 2
                value: configPage.cfg_footerIconSize
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 20; }
                onValueModified: configPage.cfg_footerIconSize = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Bottom bar spacing:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 190
                from: 0
                to: 24
                stepSize: 1
                value: configPage.cfg_footerIconSpacing
                onMoved: configPage.cfg_footerIconSpacing = Math.round(value)
            }

            QQC2.SpinBox {
                from: 0
                to: 24
                stepSize: 1
                value: configPage.cfg_footerIconSpacing
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 0; }
                onValueModified: configPage.cfg_footerIconSpacing = value
            }
        }

        Item {
            Kirigami.FormData.isSection: true
        }

        // --- TASKBAR ALIGNMENT ---
        QQC2.ButtonGroup {
            id: alignGroup
        }

        QQC2.RadioButton {
            id: centerAlignRadio
            Kirigami.FormData.label: "App launcher position:"
            text: "Centered on taskbar"
            QQC2.ButtonGroup.group: alignGroup
            checked: !configPage.cfg_alignLeft
        }

        QQC2.RadioButton {
            id: leftAlignRadio
            text: "Left side of taskbar"
            QQC2.ButtonGroup.group: alignGroup
            checked: configPage.cfg_alignLeft
        }

        Item {
            Kirigami.FormData.isSection: true
        }

        // --- ALL APPS VIEW ---
        QQC2.ButtonGroup {
            id: allAppsGroup
        }

        QQC2.RadioButton {
            id: alphaModeRadio
            Kirigami.FormData.label: "All apps view:"
            text: "Alphabetical list (A–Z)"
            QQC2.ButtonGroup.group: allAppsGroup
            checked: configPage.cfg_allAppsMode !== "categories"
            onToggled: {
                if (checked) {
                    configPage.cfg_allAppsMode = "alphabetical";
                }
            }
        }

        QQC2.RadioButton {
            id: groupModeRadio
            text: "App groups (Categories)"
            QQC2.ButtonGroup.group: allAppsGroup
            checked: configPage.cfg_allAppsMode === "categories"
            onToggled: {
                if (checked) {
                    configPage.cfg_allAppsMode = "categories";
                }
            }
        }
    }
}
