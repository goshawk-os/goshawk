import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

function buildInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Mockingbird — Zero-sudo user installer (or run with --system for /usr/local)
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"

if [[ "\${1:-}" == "--system" || "\${EUID}" -eq 0 ]]; then
  SUDO=""
  if [[ "\${EUID}" -ne 0 ]]; then
    SUDO="sudo"
  fi
  echo "==> Installing Mockingbird system-wide into /usr/local..."
  \${SUDO} install -d /usr/local/lib/mockingbird /usr/local/bin /usr/share/applications /usr/share/icons/hicolor/scalable/apps /usr/share/icons/hicolor/scalable/status /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/config /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" /usr/local/lib/mockingbird/vm_engine.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" /usr/local/lib/mockingbird/mockingbird_app.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/winstart_helper.py" /usr/local/lib/mockingbird/winstart_helper.py
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/local/lib/mockingbird/mockingbird.svg
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" /usr/local/bin/mockingbird
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird-windows-start" /usr/local/bin/mockingbird-windows-start
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird.desktop" /usr/share/applications/mockingbird.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird-windows-start.desktop" /usr/share/applications/mockingbird-windows-start.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird-windows-start.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" /usr/share/icons/hicolor/scalable/status/mockingbird-symbolic.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/metadata.json" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/metadata.json
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/config/main.xml" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/config/main.xml
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml" /usr/share/plasma/plasmoids/org.goshawk.windowsstart/contents/ui/main.qml
  for theme_dir in /usr/share/icons/Goshawk/scalable/apps /usr/share/icons/GoshawkCoast-WhiteSur/scalable/apps /usr/share/icons/GoshawkCoast-WhiteSur-dark/scalable/apps; do
    if [[ -d "\${theme_dir}" ]]; then
      \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${theme_dir}/mockingbird-windows-start.svg"
      \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" "\${theme_dir}/mockingbird-symbolic.svg"
    fi
  done
  command -v gtk-update-icon-cache >/dev/null 2>&1 && \${SUDO} gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
  command -v gtk-update-icon-cache >/dev/null 2>&1 && [[ -d /usr/share/icons/Goshawk ]] && \${SUDO} gtk-update-icon-cache -f -t /usr/share/icons/Goshawk >/dev/null 2>&1 || true
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications || true
  if [[ -n "\${SUDO_USER:-}" ]]; then
    su - "\${SUDO_USER}" -c 'command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true' || true
  else
    command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
  echo "Done! Native Plasma widget 'Windows Start Menu (Mockingbird)' installed."
  echo "Restart Mockingbird or right-click your dock -> Add Widgets -> Windows Start Menu (Mockingbird)."
  exit 0
fi

BIN_DIR="\${HOME}/.local/bin"
LIB_DIR="\${HOME}/.local/lib/mockingbird"
APP_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/applications"
ICON_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/hicolor/scalable/apps"
STATUS_ICON_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/hicolor/scalable/status"
PLASMOID_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/plasma/plasmoids/org.goshawk.windowsstart"

mkdir -p "\${BIN_DIR}" "\${LIB_DIR}" "\${APP_DIR}" "\${ICON_DIR}" "\${STATUS_ICON_DIR}" "\${PLASMOID_DIR}/contents/config" "\${PLASMOID_DIR}/contents/ui"
install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" "\${LIB_DIR}/vm_engine.py"
install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" "\${LIB_DIR}/mockingbird_app.py"
install -m 755 "\${SCRIPT_DIR}/lib/winstart_helper.py" "\${LIB_DIR}/winstart_helper.py"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${LIB_DIR}/mockingbird.svg"
install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" "\${BIN_DIR}/mockingbird"
sed "s|/usr/local/bin/mockingbird|\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/bin/mockingbird-windows-start" > "\${BIN_DIR}/mockingbird-windows-start"
chmod 755 "\${BIN_DIR}/mockingbird-windows-start"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${ICON_DIR}/mockingbird.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-windows-start.svg" "\${ICON_DIR}/mockingbird-windows-start.svg"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird-symbolic.svg" "\${STATUS_ICON_DIR}/mockingbird-symbolic.svg"
install -m 644 "\${SCRIPT_DIR}/plasmoid/metadata.json" "\${PLASMOID_DIR}/metadata.json"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/config/main.xml" "\${PLASMOID_DIR}/contents/config/main.xml"
install -m 644 "\${SCRIPT_DIR}/plasmoid/contents/ui/main.qml" "\${PLASMOID_DIR}/contents/ui/main.qml"

sed "s|Exec=/usr/local/bin/mockingbird|Exec=\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/mockingbird.desktop" > "\${APP_DIR}/mockingbird.desktop"
sed "s|Exec=/usr/local/bin/mockingbird-windows-start|Exec=\${BIN_DIR}/mockingbird-windows-start|g" "\${SCRIPT_DIR}/mockingbird-windows-start.desktop" > "\${APP_DIR}/mockingbird-windows-start.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${APP_DIR}" || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true

echo ""
echo "Mockingbird & native Windows Start Menu Plasma widget installed!"
echo "Launch Mockingbird or right-click your dock -> Add Widgets -> Windows Start Menu (Mockingbird)."
`;
}

export function packMockingbird(rootDir = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const outTar = path.resolve(rootDir, 'public', 'mockingbird.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'mockingbird-pack-'));
  const pkgRoot = path.join(tmpRoot, 'mockingbird');

  try {
    fs.mkdirSync(path.join(pkgRoot, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'lib'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'icons'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'plasmoid/contents/config'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'plasmoid/contents/ui'), { recursive: true });

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/bin/mockingbird'),
      path.join(pkgRoot, 'bin/mockingbird')
    );
    fs.chmodSync(path.join(pkgRoot, 'bin/mockingbird'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/bin/mockingbird-windows-start'),
      path.join(pkgRoot, 'bin/mockingbird-windows-start')
    );
    fs.chmodSync(path.join(pkgRoot, 'bin/mockingbird-windows-start'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/lib/mockingbird/vm_engine.py'),
      path.join(pkgRoot, 'lib/vm_engine.py')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/local/lib/mockingbird/mockingbird_app.py'),
      path.join(pkgRoot, 'lib/mockingbird_app.py')
    );
    fs.chmodSync(path.join(pkgRoot, 'lib/mockingbird_app.py'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/lib/mockingbird/winstart_helper.py'),
      path.join(pkgRoot, 'lib/winstart_helper.py')
    );
    fs.chmodSync(path.join(pkgRoot, 'lib/winstart_helper.py'), 0o755);

    fs.copyFileSync(
      path.join(airootfs, 'usr/share/applications/mockingbird.desktop'),
      path.join(pkgRoot, 'mockingbird.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/applications/mockingbird-windows-start.desktop'),
      path.join(pkgRoot, 'mockingbird-windows-start.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/mockingbird.svg'),
      path.join(pkgRoot, 'icons/mockingbird.svg')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/mockingbird-windows-start.svg'),
      path.join(pkgRoot, 'icons/mockingbird-windows-start.svg')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/hicolor/scalable/status/mockingbird-symbolic.svg'),
      path.join(pkgRoot, 'icons/mockingbird-symbolic.svg')
    );

    const plasmoidSrc = path.join(airootfs, 'usr/share/plasma/plasmoids/org.goshawk.windowsstart');
    fs.copyFileSync(
      path.join(plasmoidSrc, 'metadata.json'),
      path.join(pkgRoot, 'plasmoid/metadata.json')
    );
    fs.copyFileSync(
      path.join(plasmoidSrc, 'contents/config/main.xml'),
      path.join(pkgRoot, 'plasmoid/contents/config/main.xml')
    );
    fs.copyFileSync(
      path.join(plasmoidSrc, 'contents/ui/main.qml'),
      path.join(pkgRoot, 'plasmoid/contents/ui/main.qml')
    );

    const instPath = path.join(pkgRoot, 'install-mockingbird.sh');
    fs.writeFileSync(instPath, buildInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'mockingbird'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[PackMockingbird] Built ${outTar} (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packMockingbird();
  process.exit(0);
}
