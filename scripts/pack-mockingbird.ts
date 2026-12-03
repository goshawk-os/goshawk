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
  \${SUDO} install -d /usr/local/lib/mockingbird /usr/local/bin /usr/share/applications /usr/share/icons/hicolor/scalable/apps
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" /usr/local/lib/mockingbird/vm_engine.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" /usr/local/lib/mockingbird/mockingbird_app.py
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/local/lib/mockingbird/mockingbird.svg
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" /usr/local/bin/mockingbird
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/mockingbird.desktop" /usr/share/applications/mockingbird.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" /usr/share/icons/hicolor/scalable/apps/mockingbird.svg
  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications || true
  if [[ -n "\${SUDO_USER:-}" ]]; then
    su - "\${SUDO_USER}" -c 'command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true' || true
  else
    command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
  echo "Done! Launch 'Mockingbird' from your App Launcher or run: mockingbird"
  exit 0
fi

BIN_DIR="\${HOME}/.local/bin"
LIB_DIR="\${HOME}/.local/lib/mockingbird"
APP_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/applications"
ICON_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/hicolor/scalable/apps"

mkdir -p "\${BIN_DIR}" "\${LIB_DIR}" "\${APP_DIR}" "\${ICON_DIR}"
install -m 644 "\${SCRIPT_DIR}/lib/vm_engine.py" "\${LIB_DIR}/vm_engine.py"
install -m 755 "\${SCRIPT_DIR}/lib/mockingbird_app.py" "\${LIB_DIR}/mockingbird_app.py"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${LIB_DIR}/mockingbird.svg"
install -m 755 "\${SCRIPT_DIR}/bin/mockingbird" "\${BIN_DIR}/mockingbird"
install -m 644 "\${SCRIPT_DIR}/icons/mockingbird.svg" "\${ICON_DIR}/mockingbird.svg"

sed "s|Exec=/usr/local/bin/mockingbird|Exec=\${BIN_DIR}/mockingbird|g" "\${SCRIPT_DIR}/mockingbird.desktop" > "\${APP_DIR}/mockingbird.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${APP_DIR}" || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 >/dev/null 2>&1 || true

echo ""
echo "Mockingbird installed into \${BIN_DIR}/mockingbird!"
echo "Launch it from your application menu (search 'Mockingbird') or run:"
echo "  \${BIN_DIR}/mockingbird"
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

    fs.copyFileSync(
      path.join(airootfs, 'usr/local/bin/mockingbird'),
      path.join(pkgRoot, 'bin/mockingbird')
    );
    fs.chmodSync(path.join(pkgRoot, 'bin/mockingbird'), 0o755);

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
      path.join(airootfs, 'usr/share/applications/mockingbird.desktop'),
      path.join(pkgRoot, 'mockingbird.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/mockingbird.svg'),
      path.join(pkgRoot, 'icons/mockingbird.svg')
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
