import QtQuick
import QtQuick.Controls as QQC2
import QtQuick.Layouts
import org.kde.kirigami as Kirigami
import org.kde.kcmutils as KCM

KCM.SimpleKCM {
    id: configPage

    property alias cfg_icon: iconField.text
    property alias cfg_iconSize: iconSizeSpin.value
    property alias cfg_gridColumns: colsSpin.value
    property alias cfg_gridRows: rowsSpin.value
    property alias cfg_showCategories: showCatsCheck.checked

    Kirigami.FormLayout {
        QQC2.TextField {
            id: iconField
            Kirigami.FormData.label: i18n("Dock icon path or name:")
            Layout.fillWidth: true
        }

        QQC2.SpinBox {
            id: iconSizeSpin
            Kirigami.FormData.label: i18n("App icon size (px):")
            from: 44
            to: 88
            stepSize: 4
        }

        QQC2.SpinBox {
            id: colsSpin
            Kirigami.FormData.label: i18n("Columns per page:")
            from: 5
            to: 9
        }

        QQC2.SpinBox {
            id: rowsSpin
            Kirigami.FormData.label: i18n("Rows per page:")
            from: 3
            to: 6
        }

        QQC2.CheckBox {
            id: showCatsCheck
            Kirigami.FormData.label: i18n("Category filters:")
            text: i18n("Show quick category filter pills below search")
        }
    }
}
