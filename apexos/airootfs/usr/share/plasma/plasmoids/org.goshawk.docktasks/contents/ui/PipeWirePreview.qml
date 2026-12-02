import QtQuick
import org.kde.pipewire as PipeWire
import org.kde.taskmanager as TaskManager

Item {
    id: pwRoot

    property string windowUuid: ""
    property bool streamActive: false
    readonly property bool hasFrame: screencastReq.nodeId > 0

    TaskManager.ScreencastingRequest {
        id: screencastReq
        uuid: pwRoot.streamActive ? pwRoot.windowUuid : ""
    }

    PipeWire.PipeWireSourceItem {
        id: pipeWireItem
        anchors.fill: parent
        visible: screencastReq.nodeId > 0
        nodeId: screencastReq.nodeId
    }
}
