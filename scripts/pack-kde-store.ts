import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

interface ThemeSpec {
  id: string;
  key: 'DARK' | 'LIGHT' | 'COAST_DARK' | 'COAST_LIGHT';
  displayName: string;
  description: string;
  variant: 'goshawk' | 'coast';
  polarity: 'dark' | 'light';
  srcLookAndFeel: string;
  srcPlasmaStyle: string;
  dstPlasmaStyle: string;
  srcColorScheme: string;
  dstColorScheme: string;
  srcAurorae: string;
  dstAurorae: string;
  srcWallpaper: string;
  dstWallpaper: string;
  wallpaperName: string;
  wallpaperSuffix: string;
  iconTheme: string;
  iconStoreId: string;
  iconStoreName: string;
  buttonsOnLeft: string;
  buttonsOnRight: string;
  hasKvantum: boolean;
  kvantumName?: string;
}

const THEME_SPECS: ThemeSpec[] = [
  {
    id: 'com.goshawkos.dark',
    key: 'DARK',
    displayName: 'Goshawk Dark',
    description:
      'Refined frosted-glass Dark Plasma 6 Global Theme from Goshawk OS, with a floating translucent bottom dock, crisp typography, and atmospheric dark wallpaper.',
    variant: 'goshawk',
    polarity: 'dark',
    srcLookAndFeel: 'org.apexos.dark',
    srcPlasmaStyle: 'ApexOSDark',
    dstPlasmaStyle: 'GoshawkDark',
    srcColorScheme: 'ApexOSDark.colors',
    dstColorScheme: 'GoshawkDark.colors',
    srcAurorae: 'ApexOSDark',
    dstAurorae: 'GoshawkDark',
    srcWallpaper: 'ApexOSDark',
    dstWallpaper: 'GoshawkDark',
    wallpaperName: 'Goshawk Bloom Dark',
    wallpaperSuffix: '.jpg',
    iconTheme: 'Papirus-Dark',
    iconStoreId: '1166289',
    iconStoreName: 'Papirus Icon Theme',
    buttonsOnLeft: '',
    buttonsOnRight: 'IAX',
    hasKvantum: false,
  },
  {
    id: 'com.goshawkos.light',
    key: 'LIGHT',
    displayName: 'Goshawk Light',
    description:
      'Crisp translucent Light Plasma 6 Global Theme from Goshawk OS, pairing airy frosted glass surfaces with a centered floating taskbar and bright bloom wallpaper.',
    variant: 'goshawk',
    polarity: 'light',
    srcLookAndFeel: 'org.apexos.light',
    srcPlasmaStyle: 'ApexOSLight',
    dstPlasmaStyle: 'GoshawkLight',
    srcColorScheme: 'ApexOSLight.colors',
    dstColorScheme: 'GoshawkLight.colors',
    srcAurorae: 'ApexOSLight',
    dstAurorae: 'GoshawkLight',
    srcWallpaper: 'ApexOSLight',
    dstWallpaper: 'GoshawkLight',
    wallpaperName: 'Goshawk Bloom Light',
    wallpaperSuffix: '.jpg',
    iconTheme: 'Papirus-Light',
    iconStoreId: '1166289',
    iconStoreName: 'Papirus Icon Theme',
    buttonsOnLeft: '',
    buttonsOnRight: 'IAX',
    hasKvantum: false,
  },
  {
    id: 'com.goshawkos.coast-dark',
    key: 'COAST_DARK',
    displayName: 'Goshawk Coast Dark',
    description:
      'Liquid-glass Dark Plasma 6 Global Theme featuring a top Global Menu bar, left traffic-light window controls, WhiteSur icon styling, and a centered magnifying floating dock.',
    variant: 'coast',
    polarity: 'dark',
    srcLookAndFeel: 'org.apexos.coast-dark',
    srcPlasmaStyle: 'GoshawkCoastDark',
    dstPlasmaStyle: 'GoshawkCoastDark',
    srcColorScheme: 'GoshawkCoastDark.colors',
    dstColorScheme: 'GoshawkCoastDark.colors',
    srcAurorae: 'GoshawkCoastDark',
    dstAurorae: 'GoshawkCoastDark',
    srcWallpaper: 'GoshawkCoastDark',
    dstWallpaper: 'GoshawkCoastDark',
    wallpaperName: 'Goshawk Coast Dark',
    wallpaperSuffix: '.svg',
    iconTheme: 'WhiteSur-dark',
    iconStoreId: '1405756',
    iconStoreName: 'WhiteSur Icon Theme',
    buttonsOnLeft: 'XIA',
    buttonsOnRight: '',
    hasKvantum: true,
    kvantumName: 'GoshawkCoastDark',
  },
  {
    id: 'com.goshawkos.coast-light',
    key: 'COAST_LIGHT',
    displayName: 'Goshawk Coast Light',
    description:
      'Sunlit liquid-glass Light Plasma 6 Global Theme featuring a top Global Menu bar, left traffic-light window controls, WhiteSur icon styling, and a centered magnifying floating dock.',
    variant: 'coast',
    polarity: 'light',
    srcLookAndFeel: 'org.apexos.coast-light',
    srcPlasmaStyle: 'GoshawkCoastLight',
    dstPlasmaStyle: 'GoshawkCoastLight',
    srcColorScheme: 'GoshawkCoastLight.colors',
    dstColorScheme: 'GoshawkCoastLight.colors',
    srcAurorae: 'GoshawkCoastLight',
    dstAurorae: 'GoshawkCoastLight',
    srcWallpaper: 'GoshawkCoastLight',
    dstWallpaper: 'GoshawkCoastLight',
    wallpaperName: 'Goshawk Coast Light',
    wallpaperSuffix: '.svg',
    iconTheme: 'WhiteSur',
    iconStoreId: '1405756',
    iconStoreName: 'WhiteSur Icon Theme',
    buttonsOnLeft: 'XIA',
    buttonsOnRight: '',
    hasKvantum: true,
    kvantumName: 'GoshawkCoastLight',
  },
];

interface PlasmoidSpec {
  srcId: string;
  dstId: string;
  envKey: string;
  title: string;
  category: string;
  description: string;
  fallbackMetadataIcon: string;
  bundledIcons: string[];
  previewSource: string;
}

const PLASMOID_SPECS: PlasmoidSpec[] = [
  {
    srcId: 'org.apexos.startmenu',
    dstId: 'org.goshawk.startmenu',
    envKey: 'PLASMOID_STARTMENU_ID',
    title: 'Goshawk App Launcher',
    category: 'Application Launchers',
    description:
      'Modern centered or left-aligned Plasma 6 App Launcher with live search, synced favorites, per-app right-click menus, A-Z or category views, quick home folders, and power controls.',
    fallbackMetadataIcon: 'start-here-kde-symbolic',
    bundledIcons: [
      'start-button.png',
      'start-button-emblem.png',
      'start-button-grid.svg',
      'start-button-mono.svg',
      'start-button.svg',
    ],
    previewSource: 'org.apexos.dark',
  },
  {
    srcId: 'org.goshawk.docktasks',
    dstId: 'org.goshawk.docktasks',
    envKey: 'PLASMOID_DOCKTASKS_ID',
    title: 'Goshawk Magnifying Dock',
    category: 'Windows and Tasks',
    description:
      'Smooth magnifying icons-only dock and task manager for KDE Plasma 6 with configurable icon size, spacing, hover zoom scale, drag-and-drop pinning, and middle-click new instance.',
    fallbackMetadataIcon: 'preferences-system-windows',
    bundledIcons: [],
    previewSource: 'org.apexos.coast-dark',
  },
  {
    srcId: 'org.goshawk.coastmenu',
    dstId: 'org.goshawk.coastmenu',
    envKey: 'PLASMOID_COASTMENU_ID',
    title: 'Goshawk Coast System Menu',
    category: 'System Information',
    description:
      'macOS-inspired top-left System Menu for KDE Plasma 6 with auto-detected OS & kernel header, About This PC, System Settings, Discover, Recent Items, Quick Theme Switcher, Force Quit, and session controls.',
    fallbackMetadataIcon: 'start-here-kde-symbolic',
    bundledIcons: ['start-button-emblem.png', 'start-button.png'],
    previewSource: 'org.apexos.coast-dark',
  },
  {
    srcId: 'org.goshawk.launchpad',
    dstId: 'org.goshawk.launchpad',
    envKey: 'PLASMOID_LAUNCHPAD_ID',
    title: 'Goshawk App Grid',
    category: 'Application Launchers',
    description:
      'Full-screen paged application grid launcher for KDE Plasma 6 with live search, category filter pills, smooth icon hover zoom, and customizable rows and columns.',
    fallbackMetadataIcon: 'view-app-grid-symbolic',
    bundledIcons: ['launchpad-grid.svg'],
    previewSource: 'org.apexos.coast-light',
  },
  {
    srcId: 'org.goshawk.windowtitle',
    dstId: 'org.goshawk.windowtitle',
    envKey: 'PLASMOID_WINDOWTITLE_ID',
    title: 'Goshawk Active App Title',
    category: 'Windows and Tasks',
    description:
      'Minimal bold active application title widget for KDE Plasma 6 top global menu bars. Automatically normalizes app names and falls back cleanly when viewing the desktop.',
    fallbackMetadataIcon: 'preferences-system-windows',
    bundledIcons: [],
    previewSource: 'org.apexos.coast-dark',
  },
];

const PACKAGE_VERSION = '1.0.0';
const AUTHOR_NAME = 'Goshawk OS';
const AUTHOR_EMAIL = 'hello@goshawk-os.com';
const WEBSITE_URL = 'https://goshawk-os.com';

const UNIVERSAL_DOCK_LAUNCHERS = [
  'applications:org.kde.dolphin.desktop',
  'preferred://browser',
  'applications:org.kde.discover.desktop',
  'applications:org.kde.konsole.desktop',
  'applications:systemsettings.desktop',
].join(',');

const UNIVERSAL_STARTMENU_FAVORITES = [
  'systemsettings.desktop',
  'org.kde.dolphin.desktop',
  'org.kde.discover.desktop',
  'org.kde.konsole.desktop',
  'org.kde.kate.desktop',
  'org.kde.okular.desktop',
  'org.kde.spectacle.desktop',
  'org.kde.gwenview.desktop',
  'org.kde.kcalc.desktop',
  'org.kde.ark.desktop',
  'org.kde.kdeconnect.app.desktop',
  'org.kde.kinfocenter.desktop',
].join(',');

function ensureDir(dirPath: string) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function copyDirRecursive(src: string, dst: string) {
  ensureDir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '__pycache__' || entry.name.endsWith('.pyc')) continue;
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, dstPath);
    } else if (entry.isSymbolicLink()) {
      const target = fs.readlinkSync(srcPath);
      fs.symlinkSync(target, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function tarGzDir(parentDir: string, folderName: string, outFile: string) {
  ensureDir(path.dirname(outFile));
  execFileSync('tar', ['-czf', outFile, '-C', parentDir, folderName], { stdio: 'pipe' });
}

async function zipFolderRoot(folderPath: string, outZipPath: string) {
  const zip = new JSZip();
  const skipCompressRe = /\.(png|jpe?g|webp|gz|tgz|zip)$/i;

  function walk(curDir: string, relPrefix: string) {
    for (const entry of fs.readdirSync(curDir, { withFileTypes: true })) {
      if (entry.name === '__pycache__' || entry.name.endsWith('.pyc')) continue;
      const full = path.join(curDir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
      } else {
        zip.file(rel, fs.readFileSync(full), {
          compression: skipCompressRe.test(rel) ? 'STORE' : 'DEFLATE',
          compressionOptions: skipCompressRe.test(rel) ? undefined : { level: 9 },
        });
      }
    }
  }

  walk(folderPath, '');
  const buf = await zip.generateAsync({
    type: 'nodebuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 9 },
  });
  ensureDir(path.dirname(outZipPath));
  fs.writeFileSync(outZipPath, buf);
}

function buildStandaloneDefaults(spec: ThemeSpec): string {
  const colorSchemeId = spec.dstColorScheme.replace(/\.colors$/, '');
  const animLine = spec.variant === 'coast' ? 'AnimationDurationFactor=0.65\n' : '';
  const cursorSizeLine = spec.variant === 'coast' ? 'cursorSize=24\n' : '';

  return `[kdeglobals][KDE]
widgetStyle=Breeze
SingleClick=false
${animLine}
[kdeglobals][General]
ColorScheme=${colorSchemeId}
accentColorFromWallpaper=false

[kdeglobals][Icons]
Theme=${spec.iconTheme}

[plasmarc][Theme]
name=${spec.dstPlasmaStyle}

[Wallpaper]
defaultWallpaperTheme=${spec.dstWallpaper}
defaultFileSuffix=${spec.wallpaperSuffix}
defaultWidth=3840
defaultHeight=2160

[kwinrc][org.kde.kdecoration2]
library=org.kde.kwin.aurorae
theme=__aurorae__svg__${spec.dstAurorae}
ButtonsOnLeft=${spec.buttonsOnLeft}
ButtonsOnRight=${spec.buttonsOnRight}
BorderSize=Normal
BorderSizeAuto=false

[kwinrc][Plugins]
blurEnabled=true
contrastEnabled=true

[kcminputrc][Mouse]
cursorTheme=breeze_cursors
${cursorSizeLine}
[ksplashrc][KSplash]
Theme=${spec.id}
Engine=KSplashQML
`;
}

function buildStandaloneLayoutJs(spec: ThemeSpec): string {
  if (spec.variant === 'goshawk') {
    return `// ${spec.displayName} — Standalone KDE Plasma 6 Floating Glass Taskbar Layout
var existing = panels();
for (var i = 0; i < existing.length; ++i) {
    existing[i].remove();
}

function hasWidgetType(id) {
    try {
        return knownWidgetTypes.indexOf(id) !== -1;
    } catch (e) {
        return false;
    }
}

// Apply matching Goshawk wallpaper package on all desktops
var allDesktops = desktops();
for (var d = 0; d < allDesktops.length; ++d) {
    var desktop = allDesktops[d];
    desktop.wallpaperPlugin = "org.kde.image";
    desktop.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    desktop.writeConfig("Image", "${spec.dstWallpaper}");
}

// Floating translucent bottom taskbar
var bar = new Panel();
bar.location = "bottom";
bar.alignment = "center";
bar.height = 52;
bar.floating = true;
try { bar.lengthMode = "fill"; } catch (e) {}
try { bar.opacity = "translucent"; } catch (e) {}

if (hasWidgetType("org.goshawk.startmenu")) {
    bar.addWidget("org.goshawk.startmenu");
} else if (hasWidgetType("org.apexos.startmenu")) {
    bar.addWidget("org.apexos.startmenu");
} else {
    var launcher = bar.addWidget("org.kde.plasma.kickoff");
    launcher.currentConfigGroup = ["General"];
    launcher.writeConfig("icon", "start-here-kde-symbolic");
}

bar.addWidget("org.kde.plasma.panelspacer");

var tasksPlugin = hasWidgetType("org.goshawk.docktasks")
    ? "org.goshawk.docktasks"
    : "org.kde.plasma.icontasks";
var tasks = bar.addWidget(tasksPlugin);
tasks.currentConfigGroup = ["General"];
tasks.writeConfig("iconSize", 38);
tasks.writeConfig("iconSpacing", 6);
tasks.writeConfig("hoverZoom", true);
tasks.writeConfig("hoverZoomScale", 122);
tasks.writeConfig("middleClickNewInstance", true);
tasks.writeConfig("launchers", "${UNIVERSAL_DOCK_LAUNCHERS}");

bar.addWidget("org.kde.plasma.panelspacer");
bar.addWidget("org.kde.plasma.systemtray");

var clock = bar.addWidget("org.kde.plasma.digitalclock");
clock.currentConfigGroup = ["Appearance"];
clock.writeConfig("showDate", "true");
clock.writeConfig("dateDisplayFormat", "BesideTime");

bar.addWidget("org.kde.plasma.showdesktop");
`;
  }

  return `// ${spec.displayName} — Standalone KDE Plasma 6 Top Global Menu Bar + Floating Glass Dock
var existing = panels();
for (var i = 0; i < existing.length; ++i) {
    existing[i].remove();
}

function hasWidgetType(id) {
    try {
        return knownWidgetTypes.indexOf(id) !== -1;
    } catch (e) {
        return false;
    }
}

// Apply matching Goshawk Coast wallpaper package on all desktops
var allDesktops = desktops();
for (var d = 0; d < allDesktops.length; ++d) {
    var desktop = allDesktops[d];
    desktop.wallpaperPlugin = "org.kde.image";
    desktop.currentConfigGroup = ["Wallpaper", "org.kde.image", "General"];
    desktop.writeConfig("Image", "${spec.dstWallpaper}");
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
    systemMenu.writeConfig("iconSize", 18);
    systemMenu.writeConfig("showSystemHeader", true);
    systemMenu.writeConfig("showRecentItems", true);
    systemMenu.writeConfig("showQuickThemes", true);
    systemMenu.writeConfig("showShortcuts", true);
} else {
    var systemMenuFb = topBar.addWidget("org.kde.plasma.kickoff");
    systemMenuFb.currentConfigGroup = ["General"];
    systemMenuFb.writeConfig("icon", "start-here-kde-symbolic");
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
    winTitle.writeConfig("textDefault", "Desktop");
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

// 2. Centered Floating Glass Bottom Dock (58px fit-content with magnification)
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
    appGrid.writeConfig("iconSize", 64);
    appGrid.writeConfig("gridColumns", 7);
    appGrid.writeConfig("gridRows", 4);
    appGrid.writeConfig("showCategories", true);
} else if (hasWidgetType("org.goshawk.startmenu")) {
    dock.addWidget("org.goshawk.startmenu");
} else if (hasWidgetType("org.apexos.startmenu")) {
    dock.addWidget("org.apexos.startmenu");
}

var tasksPlugin = hasWidgetType("org.goshawk.docktasks")
    ? "org.goshawk.docktasks"
    : "org.kde.plasma.icontasks";
var tasks = dock.addWidget(tasksPlugin);
tasks.currentConfigGroup = ["General"];
tasks.writeConfig("iconSize", 42);
tasks.writeConfig("iconSpacing", 8);
tasks.writeConfig("hoverZoom", true);
tasks.writeConfig("hoverZoomScale", 128);
tasks.writeConfig("middleClickNewInstance", true);
tasks.writeConfig("launchers", "${UNIVERSAL_DOCK_LAUNCHERS}");

var dockSep = dock.addWidget("org.kde.plasma.panelspacer");
dockSep.currentConfigGroup = ["General"];
dockSep.writeConfig("expanding", "false");
dockSep.writeConfig("length", "6");

dock.addWidget("org.kde.plasma.trash");
`;
}

function buildGlobalThemeMetadata(spec: ThemeSpec): Record<string, unknown> {
  return {
    KPackageStructure: 'Plasma/LookAndFeel',
    KPlugin: {
      Authors: [
        {
          Email: AUTHOR_EMAIL,
          Name: AUTHOR_NAME,
        },
      ],
      Category: '',
      Description: spec.description,
      Id: spec.id,
      License: 'GPL-3.0-or-later',
      Name: spec.displayName,
      Version: PACKAGE_VERSION,
      Website: WEBSITE_URL,
    },
    'X-KPackage-Dependencies': [`kns://icons.knsrc/api.kde-look.org/${spec.iconStoreId}`],
  };
}

function patchStandalonePlasmoid(stagedDir: string, iconsSrcDir: string, spec: PlasmoidSpec) {
  // 1. Bundle required icons into contents/images/
  if (spec.bundledIcons.length > 0) {
    const imgDir = path.join(stagedDir, 'contents', 'images');
    ensureDir(imgDir);
    for (const fileName of spec.bundledIcons) {
      const src = path.join(iconsSrcDir, fileName);
      if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(imgDir, fileName));
      }
    }
  }

  // 2. Normalize metadata.json for KDE Store Plasma 6 Applet compliance
  const metaPath = path.join(stagedDir, 'metadata.json');
  if (fs.existsSync(metaPath)) {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    meta.KPackageStructure = 'Plasma/Applet';
    meta['X-Plasma-API-Minimum-Version'] = '6.0';
    if (meta.KPlugin) {
      meta.KPlugin.Id = spec.dstId;
      meta.KPlugin.Name = spec.title;
      meta.KPlugin.Category = spec.category;
      meta.KPlugin.Description = spec.description;
      meta.KPlugin.Icon = spec.fallbackMetadataIcon;
      meta.KPlugin.License = 'GPL-3.0-or-later';
      meta.KPlugin.Version = PACKAGE_VERSION;
      meta.KPlugin.Website = WEBSITE_URL;
      meta.KPlugin.Authors = [{ Name: AUTHOR_NAME, Email: AUTHOR_EMAIL }];
    }
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
  }

  // 3. Patch main.xml defaults (remove Goshawk-only paths & Goshawk-only apps)
  const mainXmlPath = path.join(stagedDir, 'contents', 'config', 'main.xml');
  if (fs.existsSync(mainXmlPath)) {
    let xml = fs.readFileSync(mainXmlPath, 'utf8');
    xml = xml.replace(/<default>\/usr\/share\/icons\/Goshawk\/[^<]+<\/default>/g, '<default></default>');

    if (spec.dstId === 'org.goshawk.startmenu') {
      xml = xml.replace(
        /<default>condor\.desktop,[^<]+<\/default>/g,
        `<default>${UNIVERSAL_STARTMENU_FAVORITES}</default>`
      );
    } else if (spec.dstId === 'org.goshawk.docktasks') {
      xml = xml.replace(
        /<default>applications:org\.kde\.dolphin\.desktop,[^<]+<\/default>/g,
        `<default>${UNIVERSAL_DOCK_LAUNCHERS}</default>`
      );
    }
    fs.writeFileSync(mainXmlPath, xml, 'utf8');
  }

  // 4. Patch QML files per widget to be 100% distro-agnostic
  const mainQmlPath = path.join(stagedDir, 'contents', 'ui', 'main.qml');
  const configQmlPath = path.join(stagedDir, 'contents', 'ui', 'ConfigGeneral.qml');

  if (spec.dstId === 'org.goshawk.startmenu') {
    if (fs.existsSync(mainQmlPath)) {
      let qml = fs.readFileSync(mainQmlPath, 'utf8');
      qml = qml
        .replace(
          /Plasmoid\.configuration\.icon \|\| "\/usr\/share\/icons\/Goshawk\/start-button\.png"/g,
          '(Plasmoid.configuration.icon && Plasmoid.configuration.icon.length > 0 ? Plasmoid.configuration.icon : Qt.resolvedUrl("../images/start-button.png"))'
        )
        .replace(
          /\{\s*label:\s*"Condor",\s*desktopIds:\s*\["condor\.desktop"\],\s*fallbackIcon:\s*"condor",\s*fallbackExec:\s*"\/usr\/local\/bin\/condor"\s*\}/,
          `{
            label: "Discover",
            desktopIds: ["org.kde.discover.desktop", "discover.desktop"],
            fallbackIcon: "plasmadiscover",
            fallbackExec: "plasma-discover"
        }`
        )
        .replace(
          /\{\s*label:\s*"Merlin",\s*desktopIds:\s*\["merlin-assistant\.desktop",\s*"merlin\.desktop"\],\s*fallbackIcon:\s*"merlin-assistant",\s*fallbackExec:\s*"[^"]+"\s*\}/,
          `{
            label: "System Monitor",
            desktopIds: ["org.kde.plasma-systemmonitor.desktop", "plasma-systemmonitor.desktop"],
            fallbackIcon: "utilities-system-monitor",
            fallbackExec: "plasma-systemmonitor"
        }`
        )
        .replace(
          /execSource\.run\("\/usr\/local\/bin\/apexos-align " \+ \(Plasmoid\.configuration\.alignLeft \? "left" : "center"\)\);/g,
          'execSource.run("sh -c \'if [ -x /usr/local/bin/apexos-align ]; then /usr/local/bin/apexos-align " + (Plasmoid.configuration.alignLeft ? "left" : "center") + "; fi\'");'
        );
      fs.writeFileSync(mainQmlPath, qml, 'utf8');
    }
    if (fs.existsSync(configQmlPath)) {
      let qml = fs.readFileSync(configQmlPath, 'utf8');
      qml = qml
        .replace(/"\/usr\/share\/icons\/Goshawk\/start-button\.png"/g, 'Qt.resolvedUrl("../images/start-button.png").toString()')
        .replace(/"\/usr\/share\/icons\/Goshawk\/start-button-emblem\.png"/g, 'Qt.resolvedUrl("../images/start-button-emblem.png").toString()')
        .replace(/"\/usr\/share\/icons\/Goshawk\/start-button-grid\.svg"/g, 'Qt.resolvedUrl("../images/start-button-grid.svg").toString()')
        .replace(/"\/usr\/share\/icons\/Goshawk\/start-button-mono\.svg"/g, 'Qt.resolvedUrl("../images/start-button-mono.svg").toString()');
      fs.writeFileSync(configQmlPath, qml, 'utf8');
    }
  } else if (spec.dstId === 'org.goshawk.launchpad') {
    if (fs.existsSync(mainQmlPath)) {
      let qml = fs.readFileSync(mainQmlPath, 'utf8');
      qml = qml.replace(
        /Plasmoid\.configuration\.icon \|\| "\/usr\/share\/icons\/Goshawk\/launchpad-grid\.svg"/g,
        '(Plasmoid.configuration.icon && Plasmoid.configuration.icon.length > 0 ? Plasmoid.configuration.icon : Qt.resolvedUrl("../images/launchpad-grid.svg"))'
      );
      fs.writeFileSync(mainQmlPath, qml, 'utf8');
    }
  } else if (spec.dstId === 'org.goshawk.coastmenu') {
    if (fs.existsSync(mainQmlPath)) {
      let qml = fs.readFileSync(mainQmlPath, 'utf8');
      qml = qml
        .replace(
          /property string currentUser: "goshawk"\n\s*property string hostKernel: "Goshawk OS · Plasma 6"/,
          `property string currentUser: "user"
    property string distroName: "KDE Plasma"
    property string hostKernel: "Plasma 6"`
        )
        .replace(
          /readonly property string infoCmd: "sh -c 'printf \\"%s\\\\t%s\\\\n\\" \\"\$\{USER:-goshawk\}\\" \\"\$\(uname -r \| cut -d- -f1-2\)\\"'"/,
          `readonly property string infoCmd: "sh -c 'DISTRO=$(. /etc/os-release 2>/dev/null && printf \\"%s\\" \\"\${PRETTY_NAME:-\${NAME:-Linux}}\\" || printf Linux); printf \\"%s\\\\t%s\\\\t%s\\\\n\\" \\"\${USER:-user}\\" \\"$(uname -r | cut -d- -f1-2)\\" \\"$DISTRO\\"'"`
        )
        .replace(
          /if \(parts\.length >= 2 && parts\[1\]\.length > 0\) \{\s*root\.hostKernel = "Goshawk OS · Linux " \+ parts\[1\];\s*\}/,
          `if (parts.length >= 3 && parts[2].length > 0) {
                    root.distroName = parts[2];
                }
                if (parts.length >= 2 && parts[1].length > 0) {
                    root.hostKernel = "Linux " + parts[1] + " · Plasma 6";
                }`
        )
        .replace(/text: "Goshawk OS"/g, 'text: root.distroName')
        .replace(
          /Plasmoid\.configuration\.icon \|\| "\/usr\/share\/icons\/Goshawk\/start-button-emblem\.png"/g,
          '(Plasmoid.configuration.icon && Plasmoid.configuration.icon.length > 0 ? Plasmoid.configuration.icon : Qt.resolvedUrl("../images/start-button-emblem.png"))'
        )
        .replace(/iconName:\s*"goshawk-settings"/g, 'iconName: "preferences-system"')
        .replace(
          /label:\s*"Condor App Store…"\s*\n\s*iconName:\s*"condor"\s*\n\s*onTriggered:\s*root\.launchDetached\("\(\/usr\/local\/bin\/condor \|\| plasma-discover\)"\)/,
          `label: "Software Center…"
                    iconName: "plasmadiscover"
                    onTriggered: root.launchDetached("(command -v condor >/dev/null 2>&1 && condor || plasma-discover)")`
        )
        .replace(
          /label:\s*"Merlin Assistant…"\s*\n\s*iconName:\s*"merlin-assistant"\s*\n\s*onTriggered:\s*root\.launchDetached\("[^"]+"\)/,
          `label: "System Monitor…"
                    iconName: "utilities-system-monitor"
                    onTriggered: root.launchDetached("(plasma-systemmonitor || ksysguard)")`
        )
        .replace(
          /root\.launchDetached\("apexos-theme-switch coast-dark"\)/g,
          'root.launchDetached("(command -v apexos-theme-switch >/dev/null 2>&1 && apexos-theme-switch coast-dark || plasma-apply-lookandfeel -a com.goshawkos.coast-dark)")'
        )
        .replace(
          /root\.launchDetached\("apexos-theme-switch coast-light"\)/g,
          'root.launchDetached("(command -v apexos-theme-switch >/dev/null 2>&1 && apexos-theme-switch coast-light || plasma-apply-lookandfeel -a com.goshawkos.coast-light)")'
        )
        .replace(
          /root\.launchDetached\("apexos-theme-switch dark"\)/g,
          'root.launchDetached("(command -v apexos-theme-switch >/dev/null 2>&1 && apexos-theme-switch dark || plasma-apply-lookandfeel -a com.goshawkos.dark)")'
        )
        .replace(
          /root\.launchDetached\("apexos-theme-switch light"\)/g,
          'root.launchDetached("(command -v apexos-theme-switch >/dev/null 2>&1 && apexos-theme-switch light || plasma-apply-lookandfeel -a com.goshawkos.light)")'
        );
      fs.writeFileSync(mainQmlPath, qml, 'utf8');
    }
    if (fs.existsSync(configQmlPath)) {
      let qml = fs.readFileSync(configQmlPath, 'utf8');
      qml = qml
        .replace(/"Show live Goshawk OS header pill"/g, '"Show live OS & kernel header pill"')
        .replace(/"\/usr\/share\/icons\/Goshawk\/start-button-emblem\.png"/g, 'Qt.resolvedUrl("../images/start-button-emblem.png").toString()')
        .replace(/"\/usr\/share\/icons\/Goshawk\/start-button-tile\.png"/g, 'Qt.resolvedUrl("../images/start-button.png").toString()');
      fs.writeFileSync(configQmlPath, qml, 'utf8');
    }
  } else if (spec.dstId === 'org.goshawk.windowtitle') {
    if (fs.existsSync(mainQmlPath)) {
      let qml = fs.readFileSync(mainQmlPath, 'utf8');
      qml = qml
        .replace(/property string activeTitle: "Goshawk OS"/g, 'property string activeTitle: "Desktop"')
        .replace(
          /if \(lower === "org\.kde\.dolphin" \|\| lower === "dolphin"\) return "Dolphin";/,
          `if (lower === "org.kde.dolphin" || lower === "dolphin") return "Dolphin";
        if (lower === "org.kde.discover" || lower === "discover") return "Discover";
        if (lower === "org.kde.kate" || lower === "kate") return "Kate";
        if (lower === "org.kde.plasma-systemmonitor") return "System Monitor";
        if (lower === "firefox" || lower === "org.mozilla.firefox") return "Firefox";
        if (lower === "chromium" || lower === "google-chrome") return "Chrome";
        if (lower === "code" || lower === "code-oss") return "VS Code";`
        )
        .replace(/return name \|\| "Goshawk OS";/g, 'return name || "Desktop";')
        .replace(/root\.activeTitle = found \|\| "Goshawk OS";/g, 'root.activeTitle = found || "Desktop";');
      fs.writeFileSync(mainQmlPath, qml, 'utf8');
    }
  }
}

function buildKdeStoreIdsEnv(): string {
  return `# KDE Store (store.kde.org / Pling) Product IDs for Goshawk & Goshawk Coast Global Themes
#
# HOW TO USE:
# 1. Upload the sub-packages from folders 02 through 06 to https://store.kde.org first.
# 2. Each published product URL looks like: https://store.kde.org/p/2145678/
#    Copy the numeric ID (e.g. 2145678) into the matching variable below.
# 3. Run:  bash link-kde-store-dependencies.sh
#    This injects X-KPackage-Dependencies into all 4 Global Themes and repacks 01-global-themes/*.tar.gz
#    so KDE Plasma 6 "Get New Global Themes" automatically downloads every component in 1 click!

# --- Upstream Icon Packs (already pre-filled with official store.kde.org IDs) ---
ICONS_PAPIRUS_ID="1166289"
ICONS_WHITESUR_ID="1405756"

# --- 02. Plasma Styles (Category: Plasma 6 Themes / Plasma Style) ---
PLASMA_STYLE_DARK_ID=""
PLASMA_STYLE_LIGHT_ID=""
PLASMA_STYLE_COAST_DARK_ID=""
PLASMA_STYLE_COAST_LIGHT_ID=""

# --- 03. Color Schemes (Category: Plasma Color Schemes) ---
COLOR_SCHEME_DARK_ID=""
COLOR_SCHEME_LIGHT_ID=""
COLOR_SCHEME_COAST_DARK_ID=""
COLOR_SCHEME_COAST_LIGHT_ID=""

# --- 04. Aurorae Window Decorations (Category: Aurorae Themes) ---
AURORAE_DARK_ID=""
AURORAE_LIGHT_ID=""
AURORAE_COAST_DARK_ID=""
AURORAE_COAST_LIGHT_ID=""

# --- 05. Wallpapers (Category: Wallpapers -> Plasma Wallpapers) ---
WALLPAPER_DARK_ID=""
WALLPAPER_LIGHT_ID=""
WALLPAPER_COAST_DARK_ID=""
WALLPAPER_COAST_LIGHT_ID=""

# --- 06. Plasma 6 Widgets / Plasmoids (Category: Plasma 6 Applets) ---
PLASMOID_STARTMENU_ID=""
PLASMOID_DOCKTASKS_ID=""
PLASMOID_COASTMENU_ID=""
PLASMOID_LAUNCHPAD_ID=""
PLASMOID_WINDOWTITLE_ID=""
`;
}

function buildLinkDependenciesScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="\${SCRIPT_DIR}/kde-store-ids.env"

if [[ ! -f "\$ENV_FILE" ]]; then
  echo "Error: kde-store-ids.env not found next to this script." >&2
  exit 1
fi

# shellcheck disable=SC1090
source "\$ENV_FILE"

if ! command -v python3 >/dev/null 2>&1; then
  echo "Error: python3 is required to update metadata.json safely." >&2
  exit 1
fi

repack_theme() {
  local theme_id="\$1"
  shift
  local archive="\${SCRIPT_DIR}/01-global-themes/\${theme_id}.tar.gz"
  if [[ ! -f "\$archive" ]]; then
    echo "Warning: missing \${archive}, skipping."
    return
  fi

  local tmpdir
  tmpdir="$(mktemp -d)"
  tar -xzf "\$archive" -C "\$tmpdir"

  local meta="\${tmpdir}/\${theme_id}/metadata.json"
  python3 - "\$meta" "\$@" <<'PYEOF'
import json, sys

meta_path = sys.argv[1]
deps = [arg for arg in sys.argv[2:] if arg]

with open(meta_path, "r", encoding="utf-8") as f:
    data = json.load(f)

data["X-KPackage-Dependencies"] = deps

with open(meta_path, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
    f.write("\\n")
PYEOF

  tar -czf "\$archive" -C "\$tmpdir" "\$theme_id"
  rm -rf "\$tmpdir"
  echo "  ✓ Updated \${theme_id}.tar.gz (\${#} KNewStuff dependencies linked)"
}

add_dep() {
  local knsrc="\$1"
  local id="\$2"
  if [[ -n "\$id" ]]; then
    printf 'kns://%s/api.kde-look.org/%s' "\$knsrc" "\$id"
  fi
}

echo "==> Injecting KDE Store KNewStuff dependencies into 01-global-themes/*.tar.gz..."

# 1. Goshawk Dark
DARK_DEPS=()
for d in \\
  "\$(add_dep icons.knsrc "\${ICONS_PAPIRUS_ID:-}")" \\
  "\$(add_dep plasma-themes.knsrc "\${PLASMA_STYLE_DARK_ID:-}")" \\
  "\$(add_dep colorschemes.knsrc "\${COLOR_SCHEME_DARK_ID:-}")" \\
  "\$(add_dep aurorae.knsrc "\${AURORAE_DARK_ID:-}")" \\
  "\$(add_dep wallpaper.knsrc "\${WALLPAPER_DARK_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_STARTMENU_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_DOCKTASKS_ID:-}")"; do
  [[ -n "\$d" ]] && DARK_DEPS+=("\$d")
done
repack_theme "com.goshawkos.dark" "\${DARK_DEPS[@]}"

# 2. Goshawk Light
LIGHT_DEPS=()
for d in \\
  "\$(add_dep icons.knsrc "\${ICONS_PAPIRUS_ID:-}")" \\
  "\$(add_dep plasma-themes.knsrc "\${PLASMA_STYLE_LIGHT_ID:-}")" \\
  "\$(add_dep colorschemes.knsrc "\${COLOR_SCHEME_LIGHT_ID:-}")" \\
  "\$(add_dep aurorae.knsrc "\${AURORAE_LIGHT_ID:-}")" \\
  "\$(add_dep wallpaper.knsrc "\${WALLPAPER_LIGHT_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_STARTMENU_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_DOCKTASKS_ID:-}")"; do
  [[ -n "\$d" ]] && LIGHT_DEPS+=("\$d")
done
repack_theme "com.goshawkos.light" "\${LIGHT_DEPS[@]}"

# 3. Goshawk Coast Dark
COAST_DARK_DEPS=()
for d in \\
  "\$(add_dep icons.knsrc "\${ICONS_WHITESUR_ID:-}")" \\
  "\$(add_dep plasma-themes.knsrc "\${PLASMA_STYLE_COAST_DARK_ID:-}")" \\
  "\$(add_dep colorschemes.knsrc "\${COLOR_SCHEME_COAST_DARK_ID:-}")" \\
  "\$(add_dep aurorae.knsrc "\${AURORAE_COAST_DARK_ID:-}")" \\
  "\$(add_dep wallpaper.knsrc "\${WALLPAPER_COAST_DARK_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_COASTMENU_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_LAUNCHPAD_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_DOCKTASKS_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_WINDOWTITLE_ID:-}")"; do
  [[ -n "\$d" ]] && COAST_DARK_DEPS+=("\$d")
done
repack_theme "com.goshawkos.coast-dark" "\${COAST_DARK_DEPS[@]}"

# 4. Goshawk Coast Light
COAST_LIGHT_DEPS=()
for d in \\
  "\$(add_dep icons.knsrc "\${ICONS_WHITESUR_ID:-}")" \\
  "\$(add_dep plasma-themes.knsrc "\${PLASMA_STYLE_COAST_LIGHT_ID:-}")" \\
  "\$(add_dep colorschemes.knsrc "\${COLOR_SCHEME_COAST_LIGHT_ID:-}")" \\
  "\$(add_dep aurorae.knsrc "\${AURORAE_COAST_LIGHT_ID:-}")" \\
  "\$(add_dep wallpaper.knsrc "\${WALLPAPER_COAST_LIGHT_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_COASTMENU_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_LAUNCHPAD_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_DOCKTASKS_ID:-}")" \\
  "\$(add_dep plasmoids.knsrc "\${PLASMOID_WINDOWTITLE_ID:-}")"; do
  [[ -n "\$d" ]] && COAST_LIGHT_DEPS+=("\$d")
done
repack_theme "com.goshawkos.coast-light" "\${COAST_LIGHT_DEPS[@]}"

echo ""
echo "Done! Your 4 Global Theme archives in 01-global-themes/ are ready to upload to store.kde.org."
`;
}

function buildLocalTestInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Installs all 4 standalone Goshawk & Goshawk Coast Global Themes and their sub-packages
# strictly into ~/.local/share/ (zero sudo required) so you can test them on ANY KDE Plasma 6 distro
# before uploading to store.kde.org.
#
# Usage:
#   bash install-local-test.sh                 # install everything without switching active theme
#   bash install-local-test.sh coast-dark      # install & apply Goshawk Coast Dark
#   bash install-local-test.sh coast-light     # install & apply Goshawk Coast Light
#   bash install-local-test.sh dark            # install & apply Goshawk Dark
#   bash install-local-test.sh light           # install & apply Goshawk Light

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
DATA_HOME="\${XDG_DATA_HOME:-\$HOME/.local/share}"
CONFIG_HOME="\${XDG_CONFIG_HOME:-\$HOME/.config}"

mkdir -p \\
  "\${DATA_HOME}/plasma/look-and-feel" \\
  "\${DATA_HOME}/plasma/desktoptheme" \\
  "\${DATA_HOME}/color-schemes" \\
  "\${DATA_HOME}/aurorae/themes" \\
  "\${DATA_HOME}/wallpapers" \\
  "\${DATA_HOME}/plasma/plasmoids" \\
  "\${CONFIG_HOME}/Kvantum"

echo "==> Installing Color Schemes into \${DATA_HOME}/color-schemes..."
cp -f "\${SCRIPT_DIR}/03-color-schemes/"*.colors "\${DATA_HOME}/color-schemes/"

echo "==> Installing Plasma Styles into \${DATA_HOME}/plasma/desktoptheme..."
for f in "\${SCRIPT_DIR}/02-plasma-styles/"*.tar.gz; do
  tar -xzf "\$f" -C "\${DATA_HOME}/plasma/desktoptheme/"
done

echo "==> Installing Aurorae Window Decorations into \${DATA_HOME}/aurorae/themes..."
for f in "\${SCRIPT_DIR}/04-window-decorations/"*.tar.gz; do
  tar -xzf "\$f" -C "\${DATA_HOME}/aurorae/themes/"
done

echo "==> Installing Wallpapers into \${DATA_HOME}/wallpapers..."
for f in "\${SCRIPT_DIR}/05-wallpapers/"*.tar.gz; do
  tar -xzf "\$f" -C "\${DATA_HOME}/wallpapers/"
done

echo "==> Installing Optional Kvantum Glass Themes into \${CONFIG_HOME}/Kvantum..."
for f in "\${SCRIPT_DIR}/07-kvantum/"*.tar.gz; do
  tar -xzf "\$f" -C "\${CONFIG_HOME}/Kvantum/"
done

echo "==> Installing Standalone Plasma 6 Widgets (.plasmoid)..."
for f in "\${SCRIPT_DIR}/06-plasmoids/"*.plasmoid; do
  if command -v kpackagetool6 >/dev/null 2>&1; then
    kpackagetool6 -t Plasma/Applet -u "\$f" 2>/dev/null || kpackagetool6 -t Plasma/Applet -i "\$f"
  else
    pkg_id="$(basename "\$f" .plasmoid)"
    rm -rf "\${DATA_HOME}/plasma/plasmoids/\${pkg_id}"
    mkdir -p "\${DATA_HOME}/plasma/plasmoids/\${pkg_id}"
    python3 -m zipfile -e "\$f" "\${DATA_HOME}/plasma/plasmoids/\${pkg_id}"
  fi
done

echo "==> Installing Global Themes into \${DATA_HOME}/plasma/look-and-feel..."
for f in "\${SCRIPT_DIR}/01-global-themes/"*.tar.gz; do
  tar -xzf "\$f" -C "\${DATA_HOME}/plasma/look-and-feel/"
done

APPLY_TARGET="\${1:-}"
if [[ -n "\$APPLY_TARGET" ]]; then
  case "\$APPLY_TARGET" in
    dark|goshawk-dark) THEME_ID="com.goshawkos.dark" ;;
    light|goshawk-light) THEME_ID="com.goshawkos.light" ;;
    coast-dark|goshawk-coast-dark) THEME_ID="com.goshawkos.coast-dark" ;;
    coast-light|goshawk-coast-light) THEME_ID="com.goshawkos.coast-light" ;;
    *)
      echo "Unknown theme '\$APPLY_TARGET'. Valid options: dark, light, coast-dark, coast-light" >&2
      exit 1
      ;;
  esac
  if command -v plasma-apply-lookandfeel >/dev/null 2>&1; then
    echo "==> Applying Global Theme \${THEME_ID} (including desktop layout)..."
    plasma-apply-lookandfeel -a "\$THEME_ID" --resetLayout
  else
    echo "Installed! Open System Settings -> Colors & Themes -> Global Theme and select \${THEME_ID}."
  fi
else
  echo ""
  echo "All 4 Goshawk Global Themes are installed locally in ~/.local/share/!"
  echo "Open System Settings -> Colors & Themes -> Global Theme, and make sure to check"
  echo "'Desktop and window layout' when applying to test the panel/dock layouts."
fi
`;
}

function buildWidgetsLocalTestScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Installs all 5 standalone Goshawk Plasma 6 Widgets (.plasmoid) into ~/.local/share/plasma/plasmoids/
# with zero sudo required, so you can test them on any KDE Plasma 6 desktop before uploading to store.kde.org.

SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
DATA_HOME="\${XDG_DATA_HOME:-\$HOME/.local/share}"
mkdir -p "\${DATA_HOME}/plasma/plasmoids"

echo "==> Installing all 5 Goshawk Plasma 6 Widgets..."
for f in "\${SCRIPT_DIR}/plasmoids/"*.plasmoid; do
  name="$(basename "\$f")"
  if command -v kpackagetool6 >/dev/null 2>&1; then
    kpackagetool6 -t Plasma/Applet -u "\$f" 2>/dev/null || kpackagetool6 -t Plasma/Applet -i "\$f"
  else
    pkg_id="$(basename "\$f" .plasmoid)"
    rm -rf "\${DATA_HOME}/plasma/plasmoids/\${pkg_id}"
    mkdir -p "\${DATA_HOME}/plasma/plasmoids/\${pkg_id}"
    python3 -m zipfile -e "\$f" "\${DATA_HOME}/plasma/plasmoids/\${pkg_id}"
  fi
  echo "  ✓ Installed \${name}"
done

echo ""
echo "Done! Right-click your Plasma 6 Panel or Desktop -> 'Add or Manage Widgets...' -> search 'Goshawk'"
echo "to add any of the 5 widgets. Restart plasmashell (kquitapp6 plasmashell && kstart plasmashell) if an"
echo "already-placed widget does not refresh immediately."
`;
}

function buildWidgetsUploadGuide(): string {
  return `# Goshawk Plasma 6 Widgets — KDE Store (store.kde.org) Upload Guide

All 5 Goshawk Plasma 6 widgets in \`plasmoids/\` have been rebuilt as **100% standalone, distro-agnostic \`.plasmoid\` packages** compliant with **KDE Plasma 6** (\`KPackageStructure: "Plasma/Applet"\`, \`X-Plasma-API-Minimum-Version: "6.0"\`).

Every hardcoded Goshawk OS file path, icon path, and Goshawk-only app reference has been replaced with bundled relative assets (\`contents/images/\`), auto-detected distro/kernel metadata (\`/etc/os-release\`), and standard KDE Plasma 6 apps (Dolphin, Discover, System Settings, System Monitor, Konsole).

---

## Step 0 (Optional): Test Locally First (No \`sudo\`)

On any KDE Plasma 6 desktop:
\`\`\`bash
bash install-widgets-test.sh
\`\`\`
Then right-click any panel -> **Add or Manage Widgets…** -> search **Goshawk**.

---

## Upload Each Widget to https://store.kde.org

Sign in at **https://store.kde.org** -> click **Add Product**:
- **Category:** \`Plasma 6 Applets\`
- **License:** \`GPL-3.0-or-later\`
- **Version:** \`1.0.0\`
- Attach the matching screenshot from \`previews/\` as the product thumbnail!

---

### 1. Goshawk App Launcher
- **File:** \`plasmoids/org.goshawk.startmenu.plasmoid\`
- **Preview:** \`previews/org.goshawk.startmenu-preview.png\`
- **Title:** \`Goshawk App Launcher\`
- **Description:**
  > Modern centered or left-aligned Plasma 6 App Launcher from Goshawk OS featuring instant live search, synced favorites, per-app right-click actions, A-Z or category app views, quick Home folders, customizable bundled launcher icons, and power controls. Works out of the box on any KDE Plasma 6 distro.

### 2. Goshawk Magnifying Dock
- **File:** \`plasmoids/org.goshawk.docktasks.plasmoid\`
- **Preview:** \`previews/org.goshawk.docktasks-preview.png\`
- **Title:** \`Goshawk Magnifying Dock\`
- **Description:**
  > Smooth magnifying icons-only dock and task manager for KDE Plasma 6. Features fluid hover magnification, configurable icon size and spacing, drag-and-drop pinning and reordering, running indicators, and middle-click new instance.

### 3. Goshawk Coast System Menu
- **File:** \`plasmoids/org.goshawk.coastmenu.plasmoid\`
- **Preview:** \`previews/org.goshawk.coastmenu-preview.png\`
- **Title:** \`Goshawk Coast System Menu\`
- **Description:**
  > macOS-inspired top-left System Menu applet for KDE Plasma 6 global menu bars. Auto-detects your Linux distribution and kernel version, and provides quick access to About This PC, System Settings, Discover, System Monitor, Recent Items, Quick Global Theme Switcher, Force Quit, and Lock/Sleep/Restart/Shut Down controls.

### 4. Goshawk App Grid
- **File:** \`plasmoids/org.goshawk.launchpad.plasmoid\`
- **Preview:** \`previews/org.goshawk.launchpad-preview.png\`
- **Title:** \`Goshawk App Grid\`
- **Description:**
  > Full-screen paged application grid launcher for KDE Plasma 6 with instant search, category filter pills, smooth icon hover zoom, bundled grid icon, and configurable rows, columns, and icon size.

### 5. Goshawk Active App Title
- **File:** \`plasmoids/org.goshawk.windowtitle.plasmoid\`
- **Preview:** \`previews/org.goshawk.windowtitle-preview.png\`
- **Title:** \`Goshawk Active App Title\`
- **Description:**
  > Clean, bold active application title widget designed to sit beside Plasma 6's Global Menu in a top menu bar. Automatically normalizes common desktop application names and falls back cleanly to "Desktop" when no window is focused.

---

## Linking Widgets Into Your Global Themes (Optional)

After uploading these 5 widgets, copy each product's numeric ID from its \`store.kde.org/p/<ID>/\` URL into \`kde-store-ids.env\` inside \`goshawk-kde-store-pack.tar.gz\` (\`PLASMOID_*_ID\`) and run \`bash link-kde-store-dependencies.sh\` so Plasma 6 automatically downloads the matching widgets whenever someone installs any Goshawk Global Theme!
`;
}

function buildUploadGuide(): string {
  return `# Goshawk & Goshawk Coast — KDE Store (store.kde.org) Release Guide

This kit contains all 4 Goshawk OS themes rebuilt as **100% standalone, distro-agnostic KDE Plasma 6 Global Themes** and sub-packages. Every hardcoded Goshawk OS path has been removed or bundled locally so they work out of the box on Arch, Fedora, EndeavourOS, CachyOS, Kubuntu, openSUSE, and Manjaro via **System Settings -> Global Theme -> Get New...**

---

## Step 0 (Optional): Test Locally First (No \`sudo\`)

On any KDE Plasma 6 desktop:
\`\`\`bash
bash install-local-test.sh coast-dark
\`\`\`
Or open **System Settings -> Colors & Themes -> Global Theme** and select **Goshawk Dark**, **Goshawk Light**, **Goshawk Coast Dark**, or **Goshawk Coast Light** (tick **Desktop and window layout**).

---

## Step 1: Upload Sub-Packages to https://store.kde.org

Sign in at **https://store.kde.org** -> click **Add Product** (License: \`GPL-3.0-or-later\`). Attach the matching PNG from \`previews/\` as the product thumbnail!

### 1. Plasma Styles (\`02-plasma-styles/\`)
Category: **Plasma 6 Themes** (Plasma Style)
- \`GoshawkDark-PlasmaStyle.tar.gz\` -> Title: **Goshawk Dark Plasma Style**
- \`GoshawkLight-PlasmaStyle.tar.gz\` -> Title: **Goshawk Light Plasma Style**
- \`GoshawkCoastDark-PlasmaStyle.tar.gz\` -> Title: **Goshawk Coast Dark Plasma Style**
- \`GoshawkCoastLight-PlasmaStyle.tar.gz\` -> Title: **Goshawk Coast Light Plasma Style**

### 2. Color Schemes (\`03-color-schemes/\`)
Category: **Plasma Color Schemes**
- \`GoshawkDark.colors\` -> Title: **Goshawk Dark Color Scheme**
- \`GoshawkLight.colors\` -> Title: **Goshawk Light Color Scheme**
- \`GoshawkCoastDark.colors\` -> Title: **Goshawk Coast Dark Color Scheme**
- \`GoshawkCoastLight.colors\` -> Title: **Goshawk Coast Light Color Scheme**

### 3. Window Decorations (\`04-window-decorations/\`)
Category: **Aurorae Themes**
- \`GoshawkDark-Aurorae.tar.gz\` -> Title: **Goshawk Dark Window Decoration**
- \`GoshawkLight-Aurorae.tar.gz\` -> Title: **Goshawk Light Window Decoration**
- \`GoshawkCoastDark-Aurorae.tar.gz\` -> Title: **Goshawk Coast Dark Window Decoration**
- \`GoshawkCoastLight-Aurorae.tar.gz\` -> Title: **Goshawk Coast Light Window Decoration**

### 4. Wallpapers (\`05-wallpapers/\`)
Category: **Wallpapers -> Plasma Wallpapers**
- \`GoshawkDark-Wallpaper.tar.gz\` -> Title: **Goshawk Bloom Dark Wallpaper**
- \`GoshawkLight-Wallpaper.tar.gz\` -> Title: **Goshawk Bloom Light Wallpaper**
- \`GoshawkCoastDark-Wallpaper.tar.gz\` -> Title: **Goshawk Coast Dark Wallpaper**
- \`GoshawkCoastLight-Wallpaper.tar.gz\` -> Title: **Goshawk Coast Light Wallpaper**

### 5. Plasma 6 Widgets (\`06-plasmoids/\`)
Category: **Plasma 6 Applets**
- \`org.goshawk.startmenu.plasmoid\` -> Title: **Goshawk App Launcher**
- \`org.goshawk.docktasks.plasmoid\` -> Title: **Goshawk Magnifying Dock**
- \`org.goshawk.coastmenu.plasmoid\` -> Title: **Goshawk Coast System Menu**
- \`org.goshawk.launchpad.plasmoid\` -> Title: **Goshawk App Grid**
- \`org.goshawk.windowtitle.plasmoid\` -> Title: **Goshawk Active App Title**

### 6. Optional Kvantum Translucent Glass Themes (\`07-kvantum/\`)
Category: **Kvantum**
- \`GoshawkCoastDark-Kvantum.tar.gz\` -> Title: **Goshawk Coast Dark Kvantum**
- \`GoshawkCoastLight-Kvantum.tar.gz\` -> Title: **Goshawk Coast Light Kvantum**

---

## Step 2: Link All Sub-Package IDs Into the 4 Global Themes (1 Command!)

1. Open \`kde-store-ids.env\` in a text editor.
2. Paste the numeric Product ID from each \`store.kde.org/p/<ID>/\` URL into its matching variable.
   *(Papirus Icons \`1166289\` and WhiteSur Icons \`1405756\` are already pre-filled!)*
3. Run:
   \`\`\`bash
   bash link-kde-store-dependencies.sh
   \`\`\`

---

## Step 3: Upload the 4 Global Themes (\`01-global-themes/\`)

Category: **Global Themes (Plasma 6)**
- \`com.goshawkos.dark.tar.gz\` -> Title: **Goshawk Dark**
- \`com.goshawkos.light.tar.gz\` -> Title: **Goshawk Light**
- \`com.goshawkos.coast-dark.tar.gz\` -> Title: **Goshawk Coast Dark**
- \`com.goshawkos.coast-light.tar.gz\` -> Title: **Goshawk Coast Light**
`;
}

export async function packKdeStore(rootDir = process.cwd()): Promise<{
  themePackPath: string;
  widgetsPackPath: string;
}> {
  const apexosShare = path.resolve(rootDir, 'apexos', 'airootfs', 'usr', 'share');
  const iconsSrcDir = path.join(apexosShare, 'icons', 'Goshawk');
  const outArchivePath = path.resolve(rootDir, 'public', 'goshawk-kde-store-pack.tar.gz');
  const outWidgetsArchivePath = path.resolve(rootDir, 'public', 'goshawk-kde-store-widgets.tar.gz');

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'goshawk-kde-store-'));
  const packRoot = path.join(tmpRoot, 'goshawk-kde-store-pack');
  const widgetsRoot = path.join(tmpRoot, 'goshawk-kde-store-widgets');
  const stageRoot = path.join(tmpRoot, '_stage');

  try {
    const dirs = {
      globalThemes: path.join(packRoot, '01-global-themes'),
      plasmaStyles: path.join(packRoot, '02-plasma-styles'),
      colorSchemes: path.join(packRoot, '03-color-schemes'),
      aurorae: path.join(packRoot, '04-window-decorations'),
      wallpapers: path.join(packRoot, '05-wallpapers'),
      plasmoids: path.join(packRoot, '06-plasmoids'),
      kvantum: path.join(packRoot, '07-kvantum'),
      previews: path.join(packRoot, 'previews'),
    };
    Object.values(dirs).forEach(ensureDir);
    ensureDir(path.join(widgetsRoot, 'plasmoids'));
    ensureDir(path.join(widgetsRoot, 'previews'));
    ensureDir(stageRoot);

    for (const spec of THEME_SPECS) {
      // 1. Color Scheme (.colors)
      const srcColorPath = path.join(apexosShare, 'color-schemes', spec.srcColorScheme);
      const dstColorPath = path.join(dirs.colorSchemes, spec.dstColorScheme);
      let colorContent = fs.readFileSync(srcColorPath, 'utf8');
      const dstSchemeId = spec.dstColorScheme.replace(/\.colors$/, '');
      colorContent = colorContent.replace(/^ColorScheme=.*$/m, `ColorScheme=${dstSchemeId}`);
      colorContent = colorContent.replace(/^Name=.*$/m, `Name=${spec.displayName}`);
      fs.writeFileSync(dstColorPath, colorContent, 'utf8');

      // 2. Plasma Style (.tar.gz)
      const srcStyleDir = path.join(apexosShare, 'plasma', 'desktoptheme', spec.srcPlasmaStyle);
      const stagedStyleParent = path.join(stageRoot, 'plasma-styles');
      const stagedStyleDir = path.join(stagedStyleParent, spec.dstPlasmaStyle);
      copyDirRecursive(srcStyleDir, stagedStyleDir);
      const styleMetaPath = path.join(stagedStyleDir, 'metadata.json');
      if (fs.existsSync(styleMetaPath)) {
        const meta = JSON.parse(fs.readFileSync(styleMetaPath, 'utf8'));
        if (meta.KPlugin) {
          meta.KPlugin.Id = spec.dstPlasmaStyle;
          meta.KPlugin.Name = spec.displayName;
          meta.KPlugin.Version = PACKAGE_VERSION;
          meta.KPlugin.License = 'GPL-3.0-or-later';
          meta.KPlugin.Website = WEBSITE_URL;
          meta.KPlugin.Authors = [{ Name: AUTHOR_NAME, Email: AUTHOR_EMAIL }];
        }
        fs.writeFileSync(styleMetaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8');
      }
      tarGzDir(
        stagedStyleParent,
        spec.dstPlasmaStyle,
        path.join(dirs.plasmaStyles, `${spec.dstPlasmaStyle}-PlasmaStyle.tar.gz`)
      );

      // 3. Aurorae Window Decoration (.tar.gz)
      const srcAuroraeDir = path.join(apexosShare, 'aurorae', 'themes', spec.srcAurorae);
      const stagedAuroraeParent = path.join(stageRoot, 'aurorae');
      const stagedAuroraeDir = path.join(stagedAuroraeParent, spec.dstAurorae);
      copyDirRecursive(srcAuroraeDir, stagedAuroraeDir);
      if (spec.srcAurorae !== spec.dstAurorae) {
        const oldRc = path.join(stagedAuroraeDir, `${spec.srcAurorae}rc`);
        const newRc = path.join(stagedAuroraeDir, `${spec.dstAurorae}rc`);
        if (fs.existsSync(oldRc)) {
          fs.renameSync(oldRc, newRc);
        }
      }
      const auroraeMetaPath = path.join(stagedAuroraeDir, 'metadata.desktop');
      if (fs.existsSync(auroraeMetaPath)) {
        let desktop = fs.readFileSync(auroraeMetaPath, 'utf8');
        desktop = desktop
          .replace(/^Name=.*$/m, `Name=${spec.displayName}`)
          .replace(/^X-KDE-PluginInfo-Name=.*$/m, `X-KDE-PluginInfo-Name=${spec.dstAurorae}`)
          .replace(/^X-KDE-PluginInfo-Author=.*$/m, `X-KDE-PluginInfo-Author=${AUTHOR_NAME}`)
          .replace(/^X-KDE-PluginInfo-Email=.*$/m, `X-KDE-PluginInfo-Email=${AUTHOR_EMAIL}`)
          .replace(/^X-KDE-PluginInfo-Version=.*$/m, `X-KDE-PluginInfo-Version=${PACKAGE_VERSION}`)
          .replace(/^X-KDE-PluginInfo-Website=.*$/m, `X-KDE-PluginInfo-Website=${WEBSITE_URL}`)
          .replace(/^X-KDE-PluginInfo-License=.*$/m, 'X-KDE-PluginInfo-License=GPL-3.0-or-later');
        fs.writeFileSync(auroraeMetaPath, desktop, 'utf8');
      }
      tarGzDir(
        stagedAuroraeParent,
        spec.dstAurorae,
        path.join(dirs.aurorae, `${spec.dstAurorae}-Aurorae.tar.gz`)
      );

      // 4. Wallpaper Package (.tar.gz)
      const srcWallDir = path.join(apexosShare, 'wallpapers', spec.srcWallpaper);
      const stagedWallParent = path.join(stageRoot, 'wallpapers');
      const stagedWallDir = path.join(stagedWallParent, spec.dstWallpaper);
      copyDirRecursive(srcWallDir, stagedWallDir);
      const wallMeta = {
        KPlugin: {
          Authors: [{ Email: AUTHOR_EMAIL, Name: AUTHOR_NAME }],
          Id: spec.dstWallpaper,
          License: 'GPL-3.0-or-later',
          Name: spec.wallpaperName,
          Version: PACKAGE_VERSION,
          Website: WEBSITE_URL,
        },
      };
      fs.writeFileSync(
        path.join(stagedWallDir, 'metadata.json'),
        JSON.stringify(wallMeta, null, 2) + '\n',
        'utf8'
      );
      tarGzDir(
        stagedWallParent,
        spec.dstWallpaper,
        path.join(dirs.wallpapers, `${spec.dstWallpaper}-Wallpaper.tar.gz`)
      );

      // 5. Optional Kvantum Theme (.tar.gz)
      if (spec.hasKvantum && spec.kvantumName) {
        const srcKvantumDir = path.join(apexosShare, 'Kvantum', spec.kvantumName);
        if (fs.existsSync(srcKvantumDir)) {
          const stagedKvParent = path.join(stageRoot, 'kvantum');
          const stagedKvDir = path.join(stagedKvParent, spec.kvantumName);
          copyDirRecursive(srcKvantumDir, stagedKvDir);
          tarGzDir(
            stagedKvParent,
            spec.kvantumName,
            path.join(dirs.kvantum, `${spec.kvantumName}-Kvantum.tar.gz`)
          );
        }
      }

      // 6. Standalone Global Theme (.tar.gz)
      const srcLnfDir = path.join(apexosShare, 'plasma', 'look-and-feel', spec.srcLookAndFeel);
      const stagedLnfParent = path.join(stageRoot, 'look-and-feel');
      const stagedLnfDir = path.join(stagedLnfParent, spec.id);
      copyDirRecursive(srcLnfDir, stagedLnfDir);

      fs.writeFileSync(
        path.join(stagedLnfDir, 'metadata.json'),
        JSON.stringify(buildGlobalThemeMetadata(spec), null, 2) + '\n',
        'utf8'
      );

      fs.writeFileSync(
        path.join(stagedLnfDir, 'contents', 'defaults'),
        buildStandaloneDefaults(spec),
        'utf8'
      );

      const layoutsDir = path.join(stagedLnfDir, 'contents', 'layouts');
      ensureDir(layoutsDir);
      fs.writeFileSync(
        path.join(layoutsDir, 'org.kde.plasma.desktop-layout.js'),
        buildStandaloneLayoutJs(spec),
        'utf8'
      );

      const splashDir = path.join(stagedLnfDir, 'contents', 'splash');
      const splashImagesDir = path.join(splashDir, 'images');
      ensureDir(splashImagesDir);
      const emblemSrc = path.join(iconsSrcDir, 'start-button-emblem.png');
      if (fs.existsSync(emblemSrc)) {
        fs.copyFileSync(emblemSrc, path.join(splashImagesDir, 'goshawk-emblem.png'));
      }
      const splashQmlPath = path.join(splashDir, 'Splash.qml');
      if (fs.existsSync(splashQmlPath)) {
        let splashQml = fs.readFileSync(splashQmlPath, 'utf8');
        splashQml = splashQml.replace(
          /file:\/\/\/usr\/share\/icons\/Goshawk\/start-button-emblem\.png/g,
          'images/goshawk-emblem.png'
        );
        fs.writeFileSync(splashQmlPath, splashQml, 'utf8');
      }

      const lnfPreviewsDir = path.join(stagedLnfDir, 'contents', 'previews');
      ensureDir(lnfPreviewsDir);
      const previewPng = path.join(lnfPreviewsDir, 'preview.png');
      const fullscreenPng = path.join(lnfPreviewsDir, 'fullscreenpreview.png');
      if (fs.existsSync(previewPng) && !fs.existsSync(fullscreenPng)) {
        fs.copyFileSync(previewPng, fullscreenPng);
      }
      if (fs.existsSync(fullscreenPng)) {
        fs.copyFileSync(fullscreenPng, path.join(dirs.previews, `${spec.dstPlasmaStyle}-preview.png`));
      } else if (fs.existsSync(previewPng)) {
        fs.copyFileSync(previewPng, path.join(dirs.previews, `${spec.dstPlasmaStyle}-preview.png`));
      }

      tarGzDir(
        stagedLnfParent,
        spec.id,
        path.join(dirs.globalThemes, `${spec.id}.tar.gz`)
      );
    }

    // 7. Standalone Plasma 6 Widgets (.plasmoid zip archives) -> included in BOTH packs!
    for (const pSpec of PLASMOID_SPECS) {
      const srcPlasmoid = path.join(apexosShare, 'plasma', 'plasmoids', pSpec.srcId);
      if (!fs.existsSync(srcPlasmoid)) continue;
      const stagedPlasmoid = path.join(stageRoot, 'plasmoids', pSpec.dstId);
      copyDirRecursive(srcPlasmoid, stagedPlasmoid);
      patchStandalonePlasmoid(stagedPlasmoid, iconsSrcDir, pSpec);

      const themePlasmoidZip = path.join(dirs.plasmoids, `${pSpec.dstId}.plasmoid`);
      await zipFolderRoot(stagedPlasmoid, themePlasmoidZip);

      // Copy into dedicated Widgets release kit too
      fs.copyFileSync(themePlasmoidZip, path.join(widgetsRoot, 'plasmoids', `${pSpec.dstId}.plasmoid`));

      // Attach preview thumbnail for KDE Store listing
      const previewBase = path.join(
        apexosShare,
        'plasma',
        'look-and-feel',
        pSpec.previewSource,
        'contents',
        'previews'
      );
      const candidatePreview = fs.existsSync(path.join(previewBase, 'fullscreenpreview.png'))
        ? path.join(previewBase, 'fullscreenpreview.png')
        : path.join(previewBase, 'preview.png');
      if (fs.existsSync(candidatePreview)) {
        fs.copyFileSync(
          candidatePreview,
          path.join(widgetsRoot, 'previews', `${pSpec.dstId}-preview.png`)
        );
      }
    }

    // 8. Helper files & scripts for Global Themes pack
    fs.writeFileSync(path.join(packRoot, 'kde-store-ids.env'), buildKdeStoreIdsEnv(), 'utf8');

    const linkScriptPath = path.join(packRoot, 'link-kde-store-dependencies.sh');
    fs.writeFileSync(linkScriptPath, buildLinkDependenciesScript(), 'utf8');
    fs.chmodSync(linkScriptPath, 0o755);

    const testInstallPath = path.join(packRoot, 'install-local-test.sh');
    fs.writeFileSync(testInstallPath, buildLocalTestInstallerScript(), 'utf8');
    fs.chmodSync(testInstallPath, 0o755);

    fs.writeFileSync(path.join(packRoot, 'UPLOAD-GUIDE.md'), buildUploadGuide(), 'utf8');

    // 9. Helper files & scripts for Standalone Widgets pack
    const widgetsTestPath = path.join(widgetsRoot, 'install-widgets-test.sh');
    fs.writeFileSync(widgetsTestPath, buildWidgetsLocalTestScript(), 'utf8');
    fs.chmodSync(widgetsTestPath, 0o755);

    fs.writeFileSync(path.join(widgetsRoot, 'WIDGETS-UPLOAD-GUIDE.md'), buildWidgetsUploadGuide(), 'utf8');

    // 10. Pack both archives into public/
    tarGzDir(tmpRoot, 'goshawk-kde-store-pack', outArchivePath);
    const themeMb = (fs.statSync(outArchivePath).size / (1024 * 1024)).toFixed(2);
    console.log(`[PackKDEStore] Built ${outArchivePath} (${themeMb} MB)`);

    tarGzDir(tmpRoot, 'goshawk-kde-store-widgets', outWidgetsArchivePath);
    const widgetsKb = (fs.statSync(outWidgetsArchivePath).size / 1024).toFixed(1);
    console.log(`[PackKDEStore] Built ${outWidgetsArchivePath} (${widgetsKb} KB)`);

    return {
      themePackPath: outArchivePath,
      widgetsPackPath: outWidgetsArchivePath,
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packKdeStore()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[PackKDEStore] Failed:', err);
      process.exit(1);
    });
}
