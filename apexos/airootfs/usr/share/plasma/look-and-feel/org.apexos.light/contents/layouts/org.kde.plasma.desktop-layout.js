// Goshawk OS Light — 48px Centered/Left Taskbar Layout with Uniform Icon Scale
var plasma = getApiVersion(1);

var layout = {
    "desktops": [
        {
            "applets": [],
            "config": {
                "/": {
                    "ItemGeometriesHorizontal": "",
                    "formfactor": "0",
                    "immutability": "1",
                    "lastScreen": "0",
                    "wallpaperplugin": "org.kde.image"
                },
                "/Wallpaper/org.kde.image/General": {
                    "Image": "/usr/share/wallpapers/ApexOSLight/contents/images/3840x2160.jpg"
                }
            },
            "wallpaperPlugin": "org.kde.image"
        }
    ],
    "panels": [
        {
            "alignment": "center",
            "applets": [
                {
                    "config": {
                        "/General": {
                            "expanding": true,
                            "length": 0
                        }
                    },
                    "plugin": "org.kde.plasma.panelspacer"
                },
                {
                    "config": {
                        "/": {
                            "globalShortcut": "Alt+F1"
                        },
                        "/General": {
                            "alignLeft": false,
                            "allAppsMode": "alphabetical",
                            "icon": "/usr/share/icons/Goshawk/start-button.png"
                        }
                    },
                    "plugin": "org.apexos.startmenu"
                },
                {
                    "config": {
                        "/General": {
                            "hoverZoom": true,
                            "hoverZoomScale": 114,
                            "iconSize": 36,
                            "iconSpacing": 6,
                            "launchers": [
                                "applications:org.kde.dolphin.desktop",
                                "applications:brave-browser.desktop",
                                "applications:condor.desktop",
                                "applications:merlin-assistant.desktop",
                                "applications:systemsettings.desktop",
                                "applications:steam.desktop",
                                "applications:vlc.desktop",
                                "applications:org.kde.konsole.desktop"
                            ],
                            "middleClickNewInstance": true,
                            "showOnlyCurrentDesktop": false,
                            "showOnlyCurrentScreen": false
                        }
                    },
                    "plugin": "org.goshawk.docktasks"
                },
                {
                    "config": {
                        "/General": {
                            "expanding": true
                        }
                    },
                    "plugin": "org.kde.plasma.panelspacer"
                },
                {
                    "plugin": "org.kde.plasma.systemtray"
                },
                {
                    "config": {
                        "/Appearance": {
                            "dateDisplayFormat": "BelowTime",
                            "dateFormat": "shortDate",
                            "showDate": true,
                            "showSeconds": "Never"
                        }
                    },
                    "plugin": "org.kde.plasma.digitalclock"
                },
                {
                    "plugin": "org.kde.plasma.showdesktop"
                }
            ],
            "floating": false,
            "height": 2.66,
            "hiding": "normal",
            "location": "bottom",
            "opacity": "translucent",
            "screen": 0
        }
    ],
    "serializationFormatVersion": "1"
};

plasma.loadSerializedLayout(layout);
