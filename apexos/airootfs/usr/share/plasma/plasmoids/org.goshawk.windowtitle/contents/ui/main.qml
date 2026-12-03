import QtQuick
import QtQuick.Layouts
import org.kde.plasma.plasmoid
import org.kde.plasma.components as PlasmaComponents3
import org.kde.kirigami as Kirigami
import org.kde.taskmanager as TaskManager

PlasmoidItem {
    id: root

    preferredRepresentation: fullRepresentation

    property string activeTitle: "Goshawk OS"

    TaskManager.TasksModel {
        id: tasksModel
        sortMode: TaskManager.TasksModel.SortAlpha
        groupMode: TaskManager.TasksModel.GroupDisabled
        filterByVirtualDesktop: false
        filterByActivity: false
        filterByScreen: false

        onDataChanged: root.updateActiveTitle()
        onRowsInserted: root.updateActiveTitle()
        onRowsRemoved: root.updateActiveTitle()
        onModelReset: root.updateActiveTitle()
        onCountChanged: root.updateActiveTitle()
    }

    function cleanAppName(rawName, rawDisplay) {
        var name = (rawName || "").trim();
        var disp = (rawDisplay || "").trim();
        if (!name && disp) {
            var parts = disp.split(" — ");
            name = parts[parts.length - 1].trim();
        }
        var lower = name.toLowerCase();
        if (lower === "settings_app.py" || lower === "goshawk-settings" || lower === "system settings") return "System Settings";
        if (lower === "mockingbird_app.py" || lower === "mockingbird") return "Mockingbird";
        if (lower === "aegis-browser" || lower === "aegis") return "Aegis";
        if (lower === "aegis-firewall" || lower === "aegis_firewall_app.py") return "Aegis Firewall";
        if (lower === "brave-browser" || lower === "brave") return "Brave";
        if (lower === "org.kde.konsole" || lower === "konsole") return "Konsole";
        if (lower === "org.kde.dolphin" || lower === "dolphin") return "Dolphin";
        return name || "Goshawk OS";
    }

    function updateActiveTitle() {
        var found = "";
        var total = tasksModel.count;
        for (var i = 0; i < total; ++i) {
            var idx = tasksModel.index(i, 0);
            var isAct = tasksModel.data(idx, TaskManager.AbstractTasksModel.IsActive);
            if (isAct === true) {
                var appName = tasksModel.data(idx, TaskManager.AbstractTasksModel.AppName);
                var display = tasksModel.data(idx, Qt.DisplayRole);
                found = cleanAppName(appName, display);
                break;
            }
        }
        root.activeTitle = found || "Goshawk OS";
    }

    Component.onCompleted: updateActiveTitle()

    Timer {
        interval: 350
        running: true
        repeat: true
        onTriggered: root.updateActiveTitle()
    }

    fullRepresentation: Item {
        Layout.minimumWidth: Math.min(260, titleLabel.implicitWidth + 14)
        Layout.preferredWidth: Math.min(260, titleLabel.implicitWidth + 14)
        Layout.maximumWidth: 260
        Layout.fillHeight: true
        implicitWidth: Math.min(260, titleLabel.implicitWidth + 14)
        implicitHeight: 24

        PlasmaComponents3.Label {
            id: titleLabel
            anchors.verticalCenter: parent.verticalCenter
            anchors.left: parent.left
            anchors.leftMargin: 4
            anchors.right: parent.right
            anchors.rightMargin: 10
            text: root.activeTitle
            font.pixelSize: 13
            font.weight: Font.Bold
            color: Kirigami.Theme.textColor
            elide: Text.ElideRight
            maximumLineCount: 1
        }
    }
}
