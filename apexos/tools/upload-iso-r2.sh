#!/usr/bin/env bash
# ==============================================================================
# Goshawk OS One-Click Cloudflare R2 ISO Uploader
# ==============================================================================
# Uploads a freshly built Goshawk OS ISO (+ matching .sha256 & optional .torrent)
# straight to Cloudflare R2 using fast parallel S3 multipart uploads (>5 GB safe).
#
# Usage:
#   ./upload-iso-r2.sh                        # Auto-finds newest ISO & uploads
#   ./upload-iso-r2.sh /path/to/new.iso       # Uploads a specific ISO
#   ./upload-iso-r2.sh --yes                  # Non-interactive 1-click upload
#   ./upload-iso-r2.sh --install-desktop      # Adds a 1-click Desktop icon
#   ./upload-iso-r2.sh --reconfigure          # Re-enter Cloudflare R2 API keys
#
# Credentials are saved securely in ~/.config/apexos-r2.env (chmod 600) on first
# run — never hardcoded in the repository.
# ==============================================================================

set -euo pipefail

CONFIG_FILE="${APEXOS_R2_CONFIG:-${HOME}/.config/apexos-r2.env}"
SCRIPT_PATH="$(readlink -f "$0")"
SCRIPT_DIR="$(dirname "${SCRIPT_PATH}")"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

DEFAULT_PUBLIC_BASE="https://downloads.goshawk-os.com"
DEFAULT_REMOTE_NAME="GoshawkOS-1.0-x86_64.iso"

AUTO_YES=0
RECONFIGURE=0
INSTALL_DESKTOP=0
SKIP_TORRENT=0
KEEP_OPEN=0
TEST_ONLY=0
TARGET_ISO=""

# Colors
if [[ -t 1 ]]; then
  C_BLUE='\033[1;34m'
  C_CYAN='\033[1;36m'
  C_GREEN='\033[1;32m'
  C_YELLOW='\033[1;33m'
  C_RED='\033[1;31m'
  C_DIM='\033[2m'
  C_RESET='\033[0m'
else
  C_BLUE='' C_CYAN='' C_GREEN='' C_YELLOW='' C_RED='' C_DIM='' C_RESET=''
fi

info()  { printf "${C_CYAN}[Goshawk R2]${C_RESET} %s\n" "$*"; }
ok()    { printf "${C_GREEN}[   OK    ]${C_RESET} %s\n" "$*"; }
warn()  { printf "${C_YELLOW}[  WARN   ]${C_RESET} %s\n" "$*"; }
err()   { printf "${C_RED}[  ERROR  ]${C_RESET} %s\n" "$*" >&2; }

pause_if_needed() {
  if [[ "${KEEP_OPEN}" -eq 1 && -t 0 ]]; then
    echo ""
    read -r -p "Press Enter to close this window..." _ || true
  fi
}

trap 'rc=$?; if [[ $rc -ne 0 ]]; then err "Upload exited with error code $rc."; pause_if_needed; fi' EXIT

usage() {
  cat <<EOF
Goshawk OS One-Click Cloudflare R2 ISO Uploader

Usage:
  $(basename "$0") [OPTIONS] [ISO_FILE]

Options:
  -y, --yes               Skip confirmation prompt (true 1-click mode)
      --test              Test Cloudflare R2 credentials & bucket access (no upload)
      --reconfigure       Re-enter Cloudflare R2 credentials & bucket settings
      --install-desktop   Create a double-click / drag-and-drop Desktop launcher
      --no-torrent        Skip regenerating/uploading .torrent file
      --keep-open         Wait for Enter before closing (used by Desktop launcher)
  -h, --help              Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -y|--yes)           AUTO_YES=1; shift ;;
    --test)             TEST_ONLY=1; shift ;;
    --reconfigure)      RECONFIGURE=1; shift ;;
    --install-desktop)  INSTALL_DESKTOP=1; shift ;;
    --no-torrent)       SKIP_TORRENT=1; shift ;;
    --keep-open)        KEEP_OPEN=1; shift ;;
    -h|--help)          usage; exit 0 ;;
    -*)                 err "Unknown option: $1"; usage; exit 1 ;;
    *)                  TARGET_ISO="$1"; shift ;;
  esac
done

install_desktop_launcher() {
  local desktop_dir
  desktop_dir="$(xdg-user-dir DESKTOP 2>/dev/null || echo "${HOME}/Desktop")"
  mkdir -p "${desktop_dir}"
  local desktop_file="${desktop_dir}/Upload-GoshawkOS-ISO-to-R2.desktop"
  local icon_path="/usr/share/icons/Goshawk/start-button.png"
  if [[ ! -f "${icon_path}" ]]; then
    icon_path="network-server"
  fi

  cat > "${desktop_file}" <<EOF
[Desktop Entry]
Version=1.0
Type=Application
Name=Upload Goshawk OS ISO to R2
Comment=One-click upload freshly built Goshawk OS ISO & SHA256 to Cloudflare R2
Exec="${SCRIPT_PATH}" --keep-open %f
Icon=${icon_path}
Terminal=true
Categories=System;Utility;
StartupNotify=true
EOF

  chmod +x "${desktop_file}"
  if command -v gio >/dev/null 2>&1; then
    gio set "${desktop_file}" metadata::trusted true 2>/dev/null || true
  fi

  ok "Created Desktop launcher: ${desktop_file}"
  echo "  • Double-click it to auto-detect and upload your newest ISO."
  echo "  • Or drag & drop any .iso file straight onto the icon."
}

if [[ "${INSTALL_DESKTOP}" -eq 1 ]]; then
  install_desktop_launcher
  exit 0
fi

# ------------------------------------------------------------------------------
# 1. Load or create ~/.config/apexos-r2.env
# ------------------------------------------------------------------------------
sanitize_field() {
  # Strip ANSI escape sequences, control characters, and leading/trailing whitespace
  printf '%s' "$1" \
    | sed -E $'s/\x1b\\[[0-9;?]*[A-Za-z~]//g' \
    | tr -d '\000-\037\177' \
    | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//'
}

setup_config() {
  mkdir -p "$(dirname "${CONFIG_FILE}")"
  echo ""
  printf "${C_BLUE}================================================================${C_RESET}\n"
  printf "${C_BLUE}  Cloudflare R2 One-Time Setup (Saved to ~/.config/apexos-r2.env)${C_RESET}\n"
  printf "${C_BLUE}================================================================${C_RESET}\n"
  echo "  In Cloudflare Dashboard → R2 Object Storage → Manage R2 API Tokens:"
  echo "  Create an API Token with 'Object Read & Write' permission for your bucket."
  echo "  (Just press Enter on the last 2 prompts to keep the defaults.)"
  echo ""

  local account_id bucket jurisdiction access_key secret_key public_base remote_name
  read -e -r -p "Cloudflare Account ID (32-char hex): " account_id
  read -e -r -p "R2 Bucket Name (exact name in R2):   " bucket
  read -e -r -p "R2 Jurisdiction [default / eu] (Enter for default): " jurisdiction
  read -e -r -p "R2 Access Key ID (32-char hex):      " access_key
  read -r -s -p "R2 Secret Access Key (64-char hex, NOT Token Value): " secret_key
  echo ""
  read -e -r -p "Public R2 Base URL [${DEFAULT_PUBLIC_BASE}]: " public_base
  read -e -r -p "Published ISO Name [${DEFAULT_REMOTE_NAME}]: " remote_name

  account_id="$(sanitize_field "${account_id}")"
  bucket="$(sanitize_field "${bucket}")"
  jurisdiction="$(sanitize_field "${jurisdiction}" | tr '[:upper:]' '[:lower:]')"
  access_key="$(sanitize_field "${access_key}")"
  secret_key="$(sanitize_field "${secret_key}")"
  public_base="$(sanitize_field "${public_base}")"
  remote_name="$(sanitize_field "${remote_name}")"

  public_base="${public_base:-${DEFAULT_PUBLIC_BASE}}"
  public_base="${public_base%/}"
  remote_name="${remote_name:-${DEFAULT_REMOTE_NAME}}"

  if [[ -z "${account_id}" || -z "${bucket}" || -z "${access_key}" || -z "${secret_key}" ]]; then
    err "Account ID, Bucket Name, Access Key ID, and Secret Access Key are all required."
    exit 1
  fi

  if [[ ${#secret_key} -ne 64 ]]; then
    warn "Your Secret Access Key is ${#secret_key} characters (Cloudflare R2 S3 Secret Access Keys are normally 64 hex chars)."
    warn "Make sure you copied 'Secret Access Key' (bottom box) and NOT 'Token value' (top box)!"
  fi

  if [[ ! "${remote_name}" =~ ^[A-Za-z0-9._-]+\.iso$ ]]; then
    err "Invalid Published ISO Name: '${remote_name}' (must end in .iso with no spaces/special keys)."
    exit 1
  fi

  # Write safely with shell-escaped values and chmod 600
  umask 077
  {
    printf '# Goshawk OS Cloudflare R2 Uploader Credentials (chmod 600)\n'
    printf 'R2_ACCOUNT_ID=%q\n' "${account_id}"
    printf 'R2_BUCKET=%q\n' "${bucket}"
    printf 'R2_JURISDICTION=%q\n' "${jurisdiction}"
    printf 'R2_ACCESS_KEY_ID=%q\n' "${access_key}"
    printf 'R2_SECRET_ACCESS_KEY=%q\n' "${secret_key}"
    printf 'R2_PUBLIC_BASE_URL=%q\n' "${public_base}"
    printf 'R2_REMOTE_ISO_NAME=%q\n' "${remote_name}"
  } > "${CONFIG_FILE}"
  chmod 600 "${CONFIG_FILE}"

  ok "Saved credentials securely to ${CONFIG_FILE} (permissions 600)."
  echo ""
}

if [[ "${RECONFIGURE}" -eq 1 || ! -f "${CONFIG_FILE}" ]]; then
  setup_config
fi

# shellcheck disable=SC1090
source "${CONFIG_FILE}"

R2_ACCOUNT_ID="$(sanitize_field "${R2_ACCOUNT_ID:-}")"
R2_BUCKET="$(sanitize_field "${R2_BUCKET:-}")"
R2_JURISDICTION="$(sanitize_field "${R2_JURISDICTION:-}" | tr '[:upper:]' '[:lower:]')"
R2_ACCESS_KEY_ID="$(sanitize_field "${R2_ACCESS_KEY_ID:-}")"
R2_SECRET_ACCESS_KEY="$(sanitize_field "${R2_SECRET_ACCESS_KEY:-}")"
R2_PUBLIC_BASE_URL="$(sanitize_field "${R2_PUBLIC_BASE_URL:-${DEFAULT_PUBLIC_BASE}}")"
R2_PUBLIC_BASE_URL="${R2_PUBLIC_BASE_URL%/}"
R2_REMOTE_ISO_NAME="$(sanitize_field "${R2_REMOTE_ISO_NAME:-${DEFAULT_REMOTE_NAME}}")"
R2_REMOTE_ISO_NAME="${R2_REMOTE_ISO_NAME:-${DEFAULT_REMOTE_NAME}}"

if [[ "${R2_JURISDICTION}" == "eu" || "${R2_JURISDICTION}" == "fedramp" ]]; then
  R2_ENDPOINT="https://${R2_ACCOUNT_ID}.${R2_JURISDICTION}.r2.cloudflarestorage.com"
else
  R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
fi

if [[ -z "${R2_ACCOUNT_ID}" || -z "${R2_BUCKET}" || -z "${R2_ACCESS_KEY_ID}" || -z "${R2_SECRET_ACCESS_KEY}" ]]; then
  err "Incomplete R2 config in ${CONFIG_FILE}. Run with --reconfigure."
  exit 1
fi

if [[ ! "${R2_REMOTE_ISO_NAME}" =~ ^[A-Za-z0-9._-]+\.iso$ ]]; then
  warn "Saved Published ISO Name in ${CONFIG_FILE} was corrupted ('${R2_REMOTE_ISO_NAME}'). Resetting to ${DEFAULT_REMOTE_NAME}."
  R2_REMOTE_ISO_NAME="${DEFAULT_REMOTE_NAME}"
fi

# ------------------------------------------------------------------------------
# 2. Ensure uploader backend is available (prefer rclone, fallback to aws cli)
# ------------------------------------------------------------------------------
UPLOADER=""
if command -v rclone >/dev/null 2>&1; then
  UPLOADER="rclone"
elif command -v aws >/dev/null 2>&1; then
  UPLOADER="aws"
else
  warn "Neither 'rclone' nor 'aws' CLI is installed (required for 5 GB+ multipart uploads to R2)."
  if [[ "${AUTO_YES}" -eq 1 ]]; then
    install_ans="y"
  else
    read -r -p "Install rclone now? [Y/n]: " install_ans
  fi
  if [[ -z "${install_ans}" || "${install_ans}" =~ ^[Yy]$ ]]; then
    if command -v pacman >/dev/null 2>&1; then
      sudo pacman -S --needed --noconfirm rclone
    elif command -v apt-get >/dev/null 2>&1; then
      sudo apt-get update && sudo apt-get install -y rclone
    elif command -v dnf >/dev/null 2>&1; then
      sudo dnf install -y rclone
    else
      err "Please install rclone manually (https://rclone.org/install/) and re-run."
      exit 1
    fi
    UPLOADER="rclone"
  else
    err "Cannot upload without rclone or aws CLI."
    exit 1
  fi
fi

# ------------------------------------------------------------------------------
# 2b. Fast 1-second R2 Pre-Flight Auth & Bucket Check (shows exact S3 error)
# ------------------------------------------------------------------------------
preflight_r2_check() {
  info "Testing Cloudflare R2 connection to bucket '${R2_BUCKET}' (${R2_ENDPOINT})..."
  if [[ ${#R2_SECRET_ACCESS_KEY} -ne 64 ]]; then
    warn "Saved R2_SECRET_ACCESS_KEY length is ${#R2_SECRET_ACCESS_KEY} chars (expected 64 hex chars for R2 S3 Secret Access Key)."
  fi

  if [[ "${UPLOADER}" == "rclone" ]]; then
    local out=""
    if out=$(RCLONE_CONFIG_R2_TYPE="s3" \
      RCLONE_CONFIG_R2_PROVIDER="Cloudflare" \
      RCLONE_CONFIG_R2_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID}" \
      RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY}" \
      RCLONE_CONFIG_R2_ENDPOINT="${R2_ENDPOINT}" \
      RCLONE_CONFIG_R2_REGION="auto" \
      RCLONE_CONFIG_R2_NO_CHECK_BUCKET="true" \
      rclone lsf "r2:${R2_BUCKET}" --config /dev/null --max-depth 1 --retries 1 2>&1); then
      ok "Cloudflare R2 auth & bucket '${R2_BUCKET}' verified!"
      return 0
    else
      echo ""
      err "Cloudflare R2 pre-flight check FAILED:"
      printf '%s\n' "${out}" | sed 's/^/  /'
      echo ""
      echo "  Most common fixes:"
      echo "    • SignatureDoesNotMatch / InvalidAccessKeyId → Secret Access Key is wrong (must be the 64-char hex 'Secret Access Key', NOT 'Token value')."
      echo "    • AccessDenied → Token needs 'Object Read & Write' permission on bucket '${R2_BUCKET}' (or bucket name differs, or bucket is in EU jurisdiction)."
      echo "    • Re-run setup cleanly:  $(basename "$0") --reconfigure"
      return 1
    fi
  fi
  return 0
}

if [[ "${TEST_ONLY}" -eq 1 ]]; then
  preflight_r2_check
  exit $?
fi

# ------------------------------------------------------------------------------
# 3. Locate the fresh ISO (argument -> newest in build folders -> GUI picker)
# ------------------------------------------------------------------------------
find_newest_iso() {
  local search_dirs=(
    "${REPO_ROOT}/out"
    "${PWD}/out"
    "${PWD}"
    "${HOME}/goshawk-os/out"
    "${HOME}/GoshawkOS/out"
    "${HOME}/apexos/out"
    "${HOME}/ApexOS/out"
    "${HOME}/Downloads"
    "${HOME}/Desktop"
  )
  local candidates=()
  local dir f
  for dir in "${search_dirs[@]}"; do
    [[ -d "${dir}" ]] || continue
    while IFS= read -r -d '' f; do
      candidates+=("${f}")
    done < <(find "${dir}" -maxdepth 2 -type f \( -iname "*goshawk*.iso" -o -iname "*apexos*.iso" \) -print0 2>/dev/null || true)
  done

  # Fallback: any .iso in out/ folders if none matched *apexos*.iso
  if [[ ${#candidates[@]} -eq 0 ]]; then
    for dir in "${REPO_ROOT}/out" "${PWD}/out" "${PWD}"; do
      [[ -d "${dir}" ]] || continue
      while IFS= read -r -d '' f; do
        candidates+=("${f}")
      done < <(find "${dir}" -maxdepth 1 -type f -iname "*.iso" -print0 2>/dev/null || true)
    done
  fi

  if [[ ${#candidates[@]} -eq 0 ]]; then
    return 1
  fi

  # Pick the most recently modified ISO
  local newest="" newest_ts=0 ts
  for f in "${candidates[@]}"; do
    ts="$(stat -c '%Y' "${f}" 2>/dev/null || echo 0)"
    if (( ts > newest_ts )); then
      newest_ts="${ts}"
      newest="${f}"
    fi
  done
  printf '%s' "${newest}"
}

if [[ -z "${TARGET_ISO}" ]]; then
  TARGET_ISO="$(find_newest_iso || true)"
fi

if [[ -z "${TARGET_ISO}" ]]; then
  if [[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]]; then
    if command -v kdialog >/dev/null 2>&1; then
      TARGET_ISO="$(kdialog --title "Select Fresh Goshawk OS ISO to Upload" --getopenfilename "${REPO_ROOT}" "ISO Images (*.iso)" 2>/dev/null || true)"
    elif command -v zenity >/dev/null 2>&1; then
      TARGET_ISO="$(zenity --file-selection --title="Select Fresh Goshawk OS ISO to Upload" --file-filter="ISO Images | *.iso" 2>/dev/null || true)"
    fi
  fi
fi

if [[ -z "${TARGET_ISO}" || ! -f "${TARGET_ISO}" ]]; then
  err "No Goshawk OS .iso file found."
  echo "  Pass the ISO path directly:  $(basename "$0") /path/to/GoshawkOS.iso"
  exit 1
fi

TARGET_ISO="$(readlink -f "${TARGET_ISO}")"
ISO_BYTES="$(stat -c '%s' "${TARGET_ISO}")"
ISO_HUMAN="$(numfmt --to=iec-i --suffix=B "${ISO_BYTES}" 2>/dev/null || du -h "${TARGET_ISO}" | awk '{print $1}')"
ISO_MTIME="$(date -d "@$(stat -c '%Y' "${TARGET_ISO}")" '+%Y-%m-%d %H:%M:%S' 2>/dev/null || stat -c '%y' "${TARGET_ISO}")"

echo ""
printf "${C_BLUE}================================================================${C_RESET}\n"
printf "${C_BLUE}  Goshawk OS → Cloudflare R2 One-Click Upload${C_RESET}\n"
printf "${C_BLUE}================================================================${C_RESET}\n"
printf "  Local ISO:     ${C_CYAN}%s${C_RESET}\n" "${TARGET_ISO}"
printf "  Size / Built:  %s  (%s bytes)  •  %s\n" "${ISO_HUMAN}" "${ISO_BYTES}" "${ISO_MTIME}"
printf "  R2 Bucket:     %s  (%s)\n" "${R2_BUCKET}" "${R2_ENDPOINT}"
printf "  Remote Key:    ${C_GREEN}%s${C_RESET}\n" "${R2_REMOTE_ISO_NAME}"
printf "  Public URL:    %s/%s\n" "${R2_PUBLIC_BASE_URL}" "${R2_REMOTE_ISO_NAME}"
printf "  Engine:        %s (parallel multipart upload)\n" "${UPLOADER}"
printf "${C_BLUE}================================================================${C_RESET}\n"
echo ""

if [[ "${AUTO_YES}" -ne 1 ]]; then
  read -r -p "Upload this ISO and replace the live download on goshawk-os.com? [Y/n]: " confirm
  if [[ -n "${confirm}" && ! "${confirm}" =~ ^[Yy]$ ]]; then
    info "Upload cancelled."
    pause_if_needed
    exit 0
  fi
fi

# Verify R2 credentials & bucket in 1 second BEFORE hashing the 5 GB ISO
preflight_r2_check

# ------------------------------------------------------------------------------
# 4. Generate matching SHA-256 checksum & optional WebSeed .torrent
# ------------------------------------------------------------------------------
WORK_TMP="$(mktemp -d /tmp/apexos-r2-upload.XXXXXX)"
cleanup_tmp() { rm -rf "${WORK_TMP}"; }
trap 'rc=$?; cleanup_tmp; if [[ $rc -ne 0 ]]; then err "Upload exited with error code $rc."; pause_if_needed; fi' EXIT

info "Computing SHA-256 checksum (this takes ~10-20s for a 5 GB ISO)..."
ISO_SHA256="$(sha256sum "${TARGET_ISO}" | awk '{print $1}')"
SHA_FILE="${WORK_TMP}/${R2_REMOTE_ISO_NAME}.sha256"
printf '%s  %s\n' "${ISO_SHA256}" "${R2_REMOTE_ISO_NAME}" > "${SHA_FILE}"
ok "SHA-256: ${ISO_SHA256}"

TORRENT_FILE=""
if [[ "${SKIP_TORRENT}" -eq 0 ]] && command -v mktorrent >/dev/null 2>&1; then
  info "Generating fresh .torrent with Cloudflare R2 WebSeed..."
  # Create a symlink named identically to R2_REMOTE_ISO_NAME so torrent internal filename matches
  ln -s "${TARGET_ISO}" "${WORK_TMP}/${R2_REMOTE_ISO_NAME}"
  TORRENT_FILE="${WORK_TMP}/${R2_REMOTE_ISO_NAME}.torrent"
  mktorrent \
    -l 22 \
    -a "udp://tracker.opentrackr.org:1337/announce" \
    -a "udp://open.stealth.si:80/announce" \
    -a "udp://tracker.torrent.eu.org:451/announce" \
    -w "${R2_PUBLIC_BASE_URL}/${R2_REMOTE_ISO_NAME}" \
    -c "Goshawk OS Official Release (${ISO_SHA256:0:12})" \
    -o "${TORRENT_FILE}" \
    "${WORK_TMP}/${R2_REMOTE_ISO_NAME}" >/dev/null
  ok "Torrent created: ${R2_REMOTE_ISO_NAME}.torrent"
elif [[ "${SKIP_TORRENT}" -eq 0 ]]; then
  printf "${C_DIM}  (Tip: install 'mktorrent' if you also want the .torrent auto-refreshed on upload)${C_RESET}\n"
fi

# ------------------------------------------------------------------------------
# 5. Upload helper (rclone or aws cli)
# ------------------------------------------------------------------------------
upload_object() {
  local local_file="$1"
  local remote_key="$2"
  local content_type="$3"

  if [[ "${UPLOADER}" == "rclone" ]]; then
    if ! RCLONE_CONFIG_R2_TYPE="s3" \
      RCLONE_CONFIG_R2_PROVIDER="Cloudflare" \
      RCLONE_CONFIG_R2_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID}" \
      RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY}" \
      RCLONE_CONFIG_R2_ENDPOINT="${R2_ENDPOINT}" \
      RCLONE_CONFIG_R2_REGION="auto" \
      RCLONE_CONFIG_R2_NO_CHECK_BUCKET="true" \
      rclone copyto "${local_file}" "r2:${R2_BUCKET}/${remote_key}" \
        --config /dev/null \
        --no-traverse \
        --s3-chunk-size 64M \
        --s3-upload-concurrency 4 \
        --s3-upload-cutoff 64M \
        --header-upload "Content-Type: ${content_type}" \
        --header-upload "Cache-Control: public, max-age=300" \
        --retries 5 \
        --low-level-retries 10 \
        --progress; then
      echo ""
      err "Cloudflare R2 upload failed for '${R2_BUCKET}/${remote_key}'."
      echo "  If you saw '403 Forbidden', check these 3 items:"
      echo "    1. R2 Bucket Name '${R2_BUCKET}' matches your exact bucket name in Cloudflare R2."
      echo "    2. Your R2 API Token has 'Object Read & Write' permission for '${R2_BUCKET}'."
      echo "    3. Re-enter credentials cleanly with:  $(basename "$0") --reconfigure"
      return 1
    fi
  else
    AWS_ACCESS_KEY_ID="${R2_ACCESS_KEY_ID}" \
    AWS_SECRET_ACCESS_KEY="${R2_SECRET_ACCESS_KEY}" \
    AWS_DEFAULT_REGION="auto" \
    aws s3 cp "${local_file}" "s3://${R2_BUCKET}/${remote_key}" \
      --endpoint-url "${R2_ENDPOINT}" \
      --content-type "${content_type}" \
      --cache-control "public, max-age=300"
  fi
}

echo ""
info "Step 1/2: Uploading ISO (${ISO_HUMAN}) to R2..."
upload_object "${TARGET_ISO}" "${R2_REMOTE_ISO_NAME}" "application/octet-stream"
ok "ISO uploaded successfully!"

if [[ -n "${TORRENT_FILE}" && -f "${TORRENT_FILE}" ]]; then
  info "Uploading updated .torrent..."
  upload_object "${TORRENT_FILE}" "${R2_REMOTE_ISO_NAME}.torrent" "application/x-bittorrent"
  ok "Torrent uploaded!"
fi

info "Step 2/2: Uploading matching .sha256 checksum (published last so downloads stay atomic)..."
upload_object "${SHA_FILE}" "${R2_REMOTE_ISO_NAME}.sha256" "text/plain; charset=utf-8"
ok "Checksum uploaded!"

# ------------------------------------------------------------------------------
# 6. Live Verification against Public R2 Endpoint
# ------------------------------------------------------------------------------
echo ""
info "Verifying live public URLs on Cloudflare R2..."
if command -v curl >/dev/null 2>&1; then
  REMOTE_HEADERS="$(curl -fsSI "${R2_PUBLIC_BASE_URL}/${R2_REMOTE_ISO_NAME}" 2>/dev/null || true)"
  REMOTE_BYTES="$(printf '%s\n' "${REMOTE_HEADERS}" | awk -F': ' 'tolower($1)=="content-length"{gsub(/\r/,"",$2); print $2}' | tail -n 1)"
  REMOTE_SHA_LINE="$(curl -fsSL "${R2_PUBLIC_BASE_URL}/${R2_REMOTE_ISO_NAME}.sha256" 2>/dev/null || true)"
  REMOTE_SHA="$(printf '%s' "${REMOTE_SHA_LINE}" | awk '{print $1}')"

  if [[ "${REMOTE_BYTES}" == "${ISO_BYTES}" ]]; then
    ok "Live ISO size verified: ${REMOTE_BYTES} bytes (${ISO_HUMAN})"
  else
    warn "Public ISO Content-Length check returned '${REMOTE_BYTES:-empty}' (expected ${ISO_BYTES}). CDN edge cache may refresh in a moment."
  fi

  if [[ "${REMOTE_SHA}" == "${ISO_SHA256}" ]]; then
    ok "Live SHA-256 verified: ${REMOTE_SHA}"
  else
    warn "Public SHA-256 check returned '${REMOTE_SHA:-empty}' (expected ${ISO_SHA256})."
  fi
fi

echo ""
printf "${C_GREEN}================================================================${C_RESET}\n"
printf "${C_GREEN}  DONE! Fresh Goshawk OS ISO is live on Cloudflare R2.${C_RESET}\n"
printf "${C_GREEN}================================================================${C_RESET}\n"
echo "  Direct Download: https://goshawk-os.com/download/goshawk"
echo "  SHA-256 Verify:  https://goshawk-os.com/download/goshawk.sha256"
echo "  R2 Direct URL:   ${R2_PUBLIC_BASE_URL}/${R2_REMOTE_ISO_NAME}"
echo ""
pause_if_needed
