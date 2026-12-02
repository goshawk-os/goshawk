#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS Real Cloud Live VM Streamer (QEMU/KVM + noVNC over WebSockets)
# Run this on any Linux VPS with /dev/kvm (4 vCPU, 8 GB RAM recommended) to
# stream a 100% real booted Goshawk OS Live ISO session into goshawk-os.com.
#
# After starting, point a reverse proxy (Caddy/Nginx with TLS) at port 6080 and
# set APEXOS_LIVE_VM_URL in your goshawk-os.com .env:
#   APEXOS_LIVE_VM_URL=https://live.goshawk-os.com/vnc.html?autoconnect=1&resize=scale
# ==============================================================================
set -euo pipefail

ISO_URL="${APEXOS_ISO_URL:-https://goshawk-os.com/download/goshawk}"
ISO_PATH="${GOSHAWK_ISO_PATH:-${APEXOS_ISO_PATH:-/var/lib/goshawk-live/GoshawkOS-1.0-x86_64.iso}}"
RAM_MB="${APEXOS_VM_RAM_MB:-4096}"
CPUS="${APEXOS_VM_CPUS:-4}"
VNC_DISPLAY="${APEXOS_VNC_DISPLAY:-1}"          # TCP 5901
NOVNC_PORT="${APEXOS_NOVNC_PORT:-6080}"

for bin in qemu-system-x86_64 websockify curl; do
  if ! command -v "${bin}" >/dev/null 2>&1; then
    echo "Missing required package: ${bin}"
    echo "Install on Ubuntu/Debian: sudo apt update && sudo apt install -y qemu-system-x86 ovmf novnc websockify curl"
    echo "Install on Arch/Goshawk OS:   sudo pacman -S --needed qemu-desktop edk2-ovmf novnc websockify curl"
    exit 1
  fi
done

mkdir -p "$(dirname "${ISO_PATH}")"
if [[ ! -f "${ISO_PATH}" ]]; then
  echo "==> Downloading Goshawk OS Live ISO from ${ISO_URL}..."
  curl -fSL --progress-bar "${ISO_URL}" -o "${ISO_PATH}"
fi

OVMF_CODE=""
for cand in \
  /usr/share/OVMF/OVMF_CODE_4M.fd \
  /usr/share/OVMF/OVMF_CODE.fd \
  /usr/share/edk2/x64/OVMF_CODE.4m.fd \
  /usr/share/edk2-ovmf/x64/OVMF_CODE.fd; do
  if [[ -f "${cand}" ]]; then
    OVMF_CODE="${cand}"
    break
  fi
done

NOVNC_WEB=""
for cand in /usr/share/novnc /usr/share/webapps/novnc; do
  if [[ -d "${cand}" ]]; then
    NOVNC_WEB="${cand}"
    break
  fi
done

if [[ -z "${NOVNC_WEB}" ]]; then
  echo "Could not find noVNC web root (/usr/share/novnc). Install the 'novnc' package first."
  exit 1
fi

KVM_ARGS=(-cpu host -enable-kvm)
if [[ ! -w /dev/kvm ]]; then
  echo "Warning: /dev/kvm not writable — falling back to TCG software emulation (slow)."
  KVM_ARGS=(-cpu max)
fi

VNC_TCP_PORT=$((5900 + VNC_DISPLAY))
echo "==> Starting noVNC WebSocket bridge on :${NOVNC_PORT} -> 127.0.0.1:${VNC_TCP_PORT}..."
websockify --web="${NOVNC_WEB}" "${NOVNC_PORT}" "127.0.0.1:${VNC_TCP_PORT}" &
WS_PID=$!
trap 'kill "${WS_PID}" 2>/dev/null || true' EXIT

QEMU_CMD=(
  qemu-system-x86_64
  "${KVM_ARGS[@]}"
  -smp "${CPUS}"
  -m "${RAM_MB}"
  -machine q35
  -cdrom "${ISO_PATH}"
  -boot d
  -vga virtio
  -device virtio-net-pci,netdev=net0
  -netdev user,id=net0
  -usb -device usb-tablet
  -vnc "127.0.0.1:${VNC_DISPLAY}"
  -snapshot
)
if [[ -n "${OVMF_CODE}" ]]; then
  QEMU_CMD+=(-drive "if=pflash,format=raw,readonly=on,file=${OVMF_CODE}")
fi

echo "==> Booting real Goshawk OS Live Session (read-only ephemeral snapshot)..."
echo "    Open: http://127.0.0.1:${NOVNC_PORT}/vnc.html?autoconnect=1&resize=scale"
exec "${QEMU_CMD[@]}"
