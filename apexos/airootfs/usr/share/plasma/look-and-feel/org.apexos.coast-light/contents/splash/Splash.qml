import QtQuick

Rectangle {
    id: root
    color: "#C6C4BE"

    property int stage

    onStageChanged: {
        if (stage == 1) {
            introAnimation.running = true;
        }
    }

    Rectangle {
        anchors.centerIn: parent
        width: Math.min(parent.width, parent.height) * 0.7
        height: width
        radius: width / 2
        color: "#D6D4CE"
        opacity: 0.75
    }

    Item {
        id: content
        anchors.centerIn: parent
        width: 320
        height: 210
        opacity: 0

        Column {
            anchors.centerIn: parent
            spacing: 20

            Image {
                anchors.horizontalCenter: parent.horizontalCenter
                source: "file:///usr/share/icons/Goshawk/start-button-emblem.png"
                sourceSize.width: 120
                sourceSize.height: 120
                fillMode: Image.PreserveAspectFit
                smooth: true
            }

            Text {
                anchors.horizontalCenter: parent.horizontalCenter
                text: "Goshawk OS"
                color: "#181A1E"
                font.pixelSize: 24
                font.weight: Font.DemiBold
                font.letterSpacing: 1.4
            }

            Rectangle {
                anchors.horizontalCenter: parent.horizontalCenter
                width: 220
                height: 4
                radius: 2
                color: "#ABA9A3"
                clip: true

                Rectangle {
                    height: parent.height
                    radius: 2
                    color: "#2B506E"
                    width: Math.min(parent.width, (parent.width / 6) * Math.max(1, root.stage))

                    Behavior on width {
                        NumberAnimation {
                            duration: 280
                            easing.type: Easing.OutCubic
                        }
                    }
                }
            }
        }
    }

    OpacityAnimator {
        id: introAnimation
        target: content
        from: 0
        to: 1
        duration: 450
        easing.type: Easing.OutCubic
    }
}
