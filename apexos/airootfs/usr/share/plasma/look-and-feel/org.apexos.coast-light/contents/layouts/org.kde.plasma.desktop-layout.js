// Goshawk Coast Light — macOS-inspired Top Global Menu Bar + Magnifying Floating Glass Dock + Goshawk App Grid
var existing = panels();
for (var i = 0; i < existing.length; ++i) {
    existing[i].remove();
}

function hasWidgetType(id) {
    try {
        return knownWidgetTypes.indexOf(id) !== -1;
    } catch (e) {
        return true;
    }
}

// 1. Top Global Menu Bar (26px full-width translucent glass)
var topBar = new Panel();
topBar.location = "top";
topBar.height = 26;
topBar.floating = false;
try { topBar.lengthMode = "fill"; } catch (e) {}
try { topBar.opacity = "translucent"; } catch (e) {}

if (hasWidgetType("org.goshawk.coastmenu")) {
    var systemMenu = topBar.addWidget("org.goshawk.coastmenu");
    systemMenu.currentConfigGroup = ["General"];
    systemMenu.writeConfig("icon", "/usr/share/icons/Goshawk/start-button-emblem.png");
    systemMenu.writeConfig("iconSize", 18);
    systemMenu.writeConfig("showSystemHeader", true);
    systemMenu.writeConfig("showRecentItems", true);
    systemMenu.writeConfig("showQuickThemes", true);
    systemMenu.writeConfig("showShortcuts", true);
} else {
    var systemMenuFb = topBar.addWidget("org.kde.plasma.kickoff");
    systemMenuFb.currentConfigGroup = ["General"];
    systemMenuFb.writeConfig("icon", "/usr/share/icons/Goshawk/start-button-emblem.png");
}

var spacerLead = topBar.addWidget("org.kde.plasma.panelspacer");
spacerLead.currentConfigGroup = ["General"];
spacerLead.writeConfig("expanding", "false");
spacerLead.writeConfig("length", "10");

if (hasWidgetType("org.goshawk.windowtitle")) {
    topBar.addWidget("org.goshawk.windowtitle");
} else if (hasWidgetType("org.kde.windowtitle.Fork")) {
    var winTitle = topBar.addWidget("org.kde.windowtitle.Fork");
    winTitle.currentConfigGroup = ["General"];
    winTitle.writeConfig("customText", "true");
    winTitle.writeConfig("showIcon", "false");
    winTitle.writeConfig("boldFont", "true");
    winTitle.writeConfig("spacing", "6");
    winTitle.writeConfig("textDefault", "Goshawk OS");
} else if (hasWidgetType("org.kde.windowtitle")) {
    var winTitleFb = topBar.addWidget("org.kde.windowtitle");
    winTitleFb.currentConfigGroup = ["General"];
    winTitleFb.writeConfig("showIcon", "false");
}

topBar.addWidget("org.kde.plasma.appmenu");
topBar.addWidget("org.kde.plasma.panelspacer");
topBar.addWidget("org.kde.plasma.systemtray");

var clock = topBar.addWidget("org.kde.plasma.digitalclock");
clock.currentConfigGroup = ["Appearance"];
clock.writeConfig("showDate", "true");
clock.writeConfig("dateDisplayFormat", "BesideTime");
clock.writeConfig("dateFormat", "custom");
clock.writeConfig("customDateFormat", "ddd d MMM");
clock.writeConfig("use24hFormat", "2");

// 2. Centered Floating Glass Bottom Dock (58px floating fit-content with magnification)
var dock = new Panel();
dock.location = "bottom";
dock.alignment = "center";
dock.height = 58;
dock.floating = true;
try { dock.lengthMode = "fit"; } catch (e) {}
try { dock.opacity = "translucent"; } catch (e) {}

if (hasWidgetType("org.goshawk.launchpad")) {
    var appGrid = dock.addWidget("org.goshawk.launchpad");
    appGrid.currentConfigGroup = ["General"];
    appGrid.writeConfig("icon", "/usr/share/icons/Goshawk/launchpad-grid.svg");
    appGrid.writeConfig("iconSize", 64);
    appGrid.writeConfig("gridColumns", 7);
    appGrid.writeConfig("gridRows", 4);
    appGrid.writeConfig("showCategories", true);
} else if (hasWidgetType("org.apexos.startmenu")) {
    var fallbackLauncher = dock.addWidget("org.apexos.startmenu");
    fallbackLauncher.currentConfigGroup = ["General"];
    fallbackLauncher.writeConfig("icon", "/usr/share/icons/Goshawk/launchpad-grid.svg");
}

var tasks = dock.addWidget(hasWidgetType("org.goshawk.docktasks") ? "org.goshawk.docktasks" : "org.kde.plasma.icontasks");
tasks.currentConfigGroup = ["General"];
tasks.writeConfig("iconSize", 42);
tasks.writeConfig("iconSpacing", 8);
tasks.writeConfig("hoverZoom", true);
tasks.writeConfig("hoverZoomScale", 128);
tasks.writeConfig("middleClickNewInstance", true);
tasks.writeConfig("launchers", "applications:org.kde.dolphin.desktop,applications:brave-browser.desktop,applications:condor.desktop,applications:merlin-assistant.desktop,applications:lyrebird.desktop,applications:vulture.desktop,applications:steam.desktop,applications:org.kde.konsole.desktop,applications:goshawk-settings.desktop");

var dockSep = dock.addWidget("org.kde.plasma.panelspacer");
dockSep.currentConfigGroup = ["General"];
dockSep.writeConfig("expanding", "false");
dockSep.writeConfig("length", "6");

dock.addWidget("org.kde.plasma.trash");
