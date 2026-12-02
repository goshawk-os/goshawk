import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    id: configPage

    property int cfg_iconSize: 38
    property int cfg_iconSpacing: 6
    property bool cfg_hoverZoom: true
    property int cfg_hoverZoomScale: 116
    property bool cfg_middleClickNewInstance: true
    property bool cfg_showOnlyCurrentDesktop: false
    property bool cfg_showOnlyCurrentScreen: false

    Kirigami.FormLayout {
        anchors.left: parent.left
        anchors.right: parent.right

        RowLayout {
            Kirigami.FormData.label: "Icon size:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                id: iconSizeSlider
                Layout.minimumWidth: 200
                from: 20
                to: 84
                stepSize: 2
                value: configPage.cfg_iconSize
                onMoved: configPage.cfg_iconSize = Math.round(value)
            }

            QQC2.SpinBox {
                from: 20
                to: 84
                stepSize: 2
                value: configPage.cfg_iconSize
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 38; }
                onValueModified: configPage.cfg_iconSize = value
            }
        }

        RowLayout {
            Kirigami.FormData.label: "Icon spacing:"
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                id: iconSpacingSlider
                Layout.minimumWidth: 200
                from: 0
                to: 28
                stepSize: 1
                value: configPage.cfg_iconSpacing
                onMoved: configPage.cfg_iconSpacing = Math.round(value)
            }

            QQC2.SpinBox {
                from: 0
                to: 28
                stepSize: 1
                value: configPage.cfg_iconSpacing
                textFromValue: function(value) { return value + " px"; }
                valueFromText: function(text) { return parseInt(text, 10) || 0; }
                onValueModified: configPage.cfg_iconSpacing = value
            }
        }

        QQC2.CheckBox {
            Kirigami.FormData.label: "Hover zoom:"
            text: "Magnify icons slightly on hover"
            checked: configPage.cfg_hoverZoom
            onToggled: configPage.cfg_hoverZoom = checked
        }

        RowLayout {
            Kirigami.FormData.label: "Zoom strength:"
            enabled: configPage.cfg_hoverZoom
            spacing: Kirigami.Units.smallSpacing * 2

            QQC2.Slider {
                Layout.minimumWidth: 200
                from: 104
                to: 136
                stepSize: 2
                value: configPage.cfg_hoverZoomScale
                onMoved: configPage.cfg_hoverZoomScale = Math.round(value)
            }

            QQC2.Label {
                text: configPage.cfg_hoverZoomScale + "%"
                Layout.minimumWidth: 44
            }
        }

        Item {
            Kirigami.FormData.isSection: true
        }

        QQC2.CheckBox {
            Kirigami.FormData.label: "Behavior:"
            text: "Middle-click opens a new window"
            checked: configPage.cfg_middleClickNewInstance
            onToggled: configPage.cfg_middleClickNewInstance = checked
        }

        QQC2.CheckBox {
            text: "Show only windows from current virtual desktop"
            checked: configPage.cfg_showOnlyCurrentDesktop
            onToggled: configPage.cfg_showOnlyCurrentDesktop = checked
        }

        QQC2.CheckBox {
            text: "Show only windows from current screen"
            checked: configPage.cfg_showOnlyCurrentScreen
            onToggled: configPage.cfg_showOnlyCurrentScreen = checked
        }
    }
}
