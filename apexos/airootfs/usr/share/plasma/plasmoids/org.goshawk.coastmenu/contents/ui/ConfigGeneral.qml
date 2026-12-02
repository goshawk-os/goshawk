import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    property alias cfg_icon: iconField.text
    property alias cfg_iconSize: iconSizeSpin.value
    property alias cfg_showSystemHeader: showHeaderCheck.checked
    property alias cfg_showRecentItems: showRecentCheck.checked
    property alias cfg_showQuickThemes: showThemesCheck.checked
    property alias cfg_showShortcuts: showShortcutsCheck.checked

    Kirigami.FormLayout {
        QQC2.TextField {
            id: iconField
            Kirigami.FormData.label: "Menu bar icon:"
            Layout.fillWidth: true
            placeholderText: "/usr/share/icons/Goshawk/start-button-emblem.png"
        }

        RowLayout {
            Kirigami.FormData.label: "Icon presets:"
            spacing: 6

            QQC2.Button {
                text: "Goshawk Emblem"
                onClicked: iconField.text = "/usr/share/icons/Goshawk/start-button-emblem.png"
            }
            QQC2.Button {
                text: "Goshawk Wing"
                onClicked: iconField.text = "/usr/share/icons/Goshawk/start-button-tile.png"
            }
            QQC2.Button {
                text: "System Emblem"
                onClicked: iconField.text = "start-here-kde-symbolic"
            }
        }

        QQC2.SpinBox {
            id: iconSizeSpin
            Kirigami.FormData.label: "Icon size (px):"
            from: 14
            to: 28
            stepSize: 1
        }

        QQC2.CheckBox {
            id: showHeaderCheck
            Kirigami.FormData.label: "Menu sections:"
            text: "Show live Goshawk OS header pill"
        }

        QQC2.CheckBox {
            id: showRecentCheck
            text: "Show Recent Items & Quick Folders submenu"
        }

        QQC2.CheckBox {
            id: showThemesCheck
            text: "Show Quick Theme & Layout switcher submenu"
        }

        QQC2.CheckBox {
            id: showShortcutsCheck
            text: "Show keyboard shortcut hints"
        }
    }
}
