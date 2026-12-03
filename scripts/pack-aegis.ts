import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';

function buildInstallerScript(): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# Aegis Browser — Standalone Installer & Self-Upgrader for Goshawk OS / Arch Linux
SCRIPT_DIR="$(cd "$(dirname "\${BASH_SOURCE[0]}")" && pwd)"
SYSTEM_MODE=0
UPGRADE_MODE=0

for arg in "$@"; do
  case "$arg" in
    --system) SYSTEM_MODE=1 ;;
    --upgrade) UPGRADE_MODE=1 ;;
  esac
done

if [[ "\${EUID}" -eq 0 ]]; then
  SYSTEM_MODE=1
fi

if [[ "\${SYSTEM_MODE}" -eq 1 ]]; then
  SUDO=""
  if [[ "\${EUID}" -ne 0 ]]; then
    SUDO="sudo"
  fi

  if [[ "\${UPGRADE_MODE}" -eq 0 ]] && ! command -v firefox >/dev/null 2>&1 && command -v pacman >/dev/null 2>&1; then
    echo "==> Installing Firefox runtime engine for Aegis..."
    \${SUDO} pacman -S --needed --noconfirm firefox || true
  fi

  echo "==> Installing Aegis Browser system-wide into /usr/local..."
  \${SUDO} install -d /usr/local/lib/aegis /usr/local/bin /usr/share/applications /usr/share/icons/hicolor/scalable/apps /etc/firefox/policies
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/aegis_core.py" /usr/local/lib/aegis/aegis_core.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/aegis_updater.py" /usr/local/lib/aegis/aegis_updater.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/lib/aegis_firewall_app.py" /usr/local/lib/aegis/aegis_firewall_app.py
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/aegis" /usr/local/bin/aegis
  \${SUDO} install -m 755 "\${SCRIPT_DIR}/bin/aegis-firewall" /usr/local/bin/aegis-firewall
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/aegis.desktop" /usr/share/applications/aegis.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/aegis-firewall.desktop" /usr/share/applications/aegis-firewall.desktop
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/aegis.svg" /usr/share/icons/hicolor/scalable/apps/aegis.svg
  \${SUDO} install -m 644 "\${SCRIPT_DIR}/policies.json" /etc/firefox/policies/policies.json

  for ic_dir in /usr/share/icons/Goshawk/scalable/apps /usr/share/icons/GoshawkCoast-WhiteSur/scalable/apps /usr/share/icons/GoshawkCoast-WhiteSur-dark/scalable/apps; do
    if [[ -d "\${ic_dir}" ]]; then
      \${SUDO} install -m 644 "\${SCRIPT_DIR}/icons/aegis.svg" "\${ic_dir}/aegis.svg"
    fi
  done

  command -v update-desktop-database >/dev/null 2>&1 && \${SUDO} update-desktop-database /usr/share/applications >/dev/null 2>&1 || true
  if [[ -n "\${SUDO_USER:-}" ]]; then
    su - "\${SUDO_USER}" -c '/usr/local/bin/aegis --sync-theme >/dev/null 2>&1 || true; command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true' || true
  else
    /usr/local/bin/aegis --sync-theme >/dev/null 2>&1 || true
    command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true
  fi
  echo "Done! Launch 'Aegis' from your App Launcher or run: aegis"
  exit 0
fi

BIN_DIR="\${HOME}/.local/bin"
LIB_DIR="\${HOME}/.local/lib/aegis"
APP_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/applications"
ICON_DIR="\${XDG_DATA_HOME:-\$HOME/.local/share}/icons/hicolor/scalable/apps"

mkdir -p "\${BIN_DIR}" "\${LIB_DIR}" "\${APP_DIR}" "\${ICON_DIR}"
install -m 755 "\${SCRIPT_DIR}/lib/aegis_core.py" "\${LIB_DIR}/aegis_core.py"
install -m 755 "\${SCRIPT_DIR}/lib/aegis_updater.py" "\${LIB_DIR}/aegis_updater.py"
install -m 755 "\${SCRIPT_DIR}/lib/aegis_firewall_app.py" "\${LIB_DIR}/aegis_firewall_app.py"
install -m 755 "\${SCRIPT_DIR}/bin/aegis" "\${BIN_DIR}/aegis"
sed "s|/usr/local/bin/aegis|\${BIN_DIR}/aegis|g" "\${SCRIPT_DIR}/bin/aegis-firewall" > "\${BIN_DIR}/aegis-firewall"
chmod 755 "\${BIN_DIR}/aegis-firewall"
install -m 644 "\${SCRIPT_DIR}/icons/aegis.svg" "\${ICON_DIR}/aegis.svg"

sed "s|/usr/local/bin/aegis|\${BIN_DIR}/aegis|g" "\${SCRIPT_DIR}/aegis.desktop" > "\${APP_DIR}/aegis.desktop"
sed "s|/usr/local/bin/aegis|\${BIN_DIR}/aegis|g" "\${SCRIPT_DIR}/aegis-firewall.desktop" > "\${APP_DIR}/aegis-firewall.desktop"

"\${BIN_DIR}/aegis" --sync-theme >/dev/null 2>&1 || true
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "\${APP_DIR}" >/dev/null 2>&1 || true
command -v kbuildsycoca6 >/dev/null 2>&1 && kbuildsycoca6 --noincremental >/dev/null 2>&1 || true

echo ""
echo "Aegis Browser installed into \${BIN_DIR}/aegis!"
echo "For system-wide Firefox policies (built-in uBlock Origin & privacy search engines), install with sudo:"
echo "  sudo bash \${SCRIPT_DIR}/install-aegis.sh --system"
`;
}

export async function packAegisWindows(rootDir = process.cwd()): Promise<string> {
  const winSrc = path.resolve(rootDir, 'aegis-windows');
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const outZip = path.resolve(rootDir, 'public', 'aegis-windows.zip');

  const zip = new JSZip();
  const files = [
    'Aegis.cmd',
    'Aegis-Incognito.cmd',
    'Aegis-Settings.cmd',
    'aegis-core.ps1',
    'aegis-settings.ps1',
    'README.txt',
  ];

  for (const name of files) {
    const full = path.join(winSrc, name);
    if (!fs.existsSync(full)) continue;
    let content = fs.readFileSync(full, 'utf8');
    // Normalize Windows CRLF and prepend UTF-8 BOM for .ps1 so Windows PowerShell 5.1 always parses UTF-8 cleanly
    content = content.replace(/\r?\n/g, '\r\n');
    const payload = name.endsWith('.ps1')
      ? Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(content, 'utf8')])
      : Buffer.from(content, 'utf8');
    zip.file(`Aegis-Windows/${name}`, payload, {
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });
  }

  const iconPath = path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/aegis.svg');
  if (fs.existsSync(iconPath)) {
    zip.file('Aegis-Windows/aegis.svg', fs.readFileSync(iconPath));
  }
  const policiesPath = path.join(airootfs, 'etc/firefox/policies/policies.json');
  if (fs.existsSync(policiesPath)) {
    zip.file('Aegis-Windows/policies.json', fs.readFileSync(policiesPath));
  }

  fs.mkdirSync(path.dirname(outZip), { recursive: true });
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(outZip, buf);
  const kb = (buf.length / 1024).toFixed(1);
  console.log(`[PackAegis] Built ${outZip} (${kb} KB)`);
  return outZip;
}

export function packAegis(rootDir = process.cwd()): string {
  const airootfs = path.resolve(rootDir, 'apexos', 'airootfs');
  const outTar = path.resolve(rootDir, 'public', 'aegis.tar.gz');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'aegis-pack-'));
  const pkgRoot = path.join(tmpRoot, 'aegis');

  try {
    fs.mkdirSync(path.join(pkgRoot, 'bin'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'lib'), { recursive: true });
    fs.mkdirSync(path.join(pkgRoot, 'icons'), { recursive: true });

    for (const b of ['aegis', 'aegis-firewall']) {
      fs.copyFileSync(path.join(airootfs, 'usr/local/bin', b), path.join(pkgRoot, 'bin', b));
      fs.chmodSync(path.join(pkgRoot, 'bin', b), 0o755);
    }

    for (const py of ['aegis_core.py', 'aegis_updater.py', 'aegis_firewall_app.py']) {
      fs.copyFileSync(path.join(airootfs, 'usr/local/lib/aegis', py), path.join(pkgRoot, 'lib', py));
      fs.chmodSync(path.join(pkgRoot, 'lib', py), 0o755);
    }

    fs.copyFileSync(
      path.join(airootfs, 'usr/share/applications/aegis.desktop'),
      path.join(pkgRoot, 'aegis.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/applications/aegis-firewall.desktop'),
      path.join(pkgRoot, 'aegis-firewall.desktop')
    );
    fs.copyFileSync(
      path.join(airootfs, 'usr/share/icons/Goshawk/scalable/apps/aegis.svg'),
      path.join(pkgRoot, 'icons/aegis.svg')
    );
    fs.copyFileSync(
      path.join(airootfs, 'etc/firefox/policies/policies.json'),
      path.join(pkgRoot, 'policies.json')
    );

    const instPath = path.join(pkgRoot, 'install-aegis.sh');
    fs.writeFileSync(instPath, buildInstallerScript(), 'utf8');
    fs.chmodSync(instPath, 0o755);

    fs.mkdirSync(path.dirname(outTar), { recursive: true });
    execFileSync('tar', ['-czf', outTar, '-C', tmpRoot, 'aegis'], { stdio: 'pipe' });
    const kb = (fs.statSync(outTar).size / 1024).toFixed(1);
    console.log(`[PackAegis] Built ${outTar} (${kb} KB)`);
    return outTar;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  packAegis();
  packAegisWindows()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[PackAegis] Windows packaging failed:', err);
      process.exit(1);
    });
}
