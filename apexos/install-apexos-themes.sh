#!/usr/bin/env bash
# ==============================================================================
# Install Goshawk OS KDE Plasma 6 Themes, Icons, App Launcher & Built-in Apps
# Usage:
#   ./install-apexos-themes.sh                       # Install everything & apply current/default Dark
#   ./install-apexos-themes.sh --apply dark          # Install & apply Goshawk Dark
#   ./install-apexos-themes.sh --apply light         # Install & apply Goshawk Light (Soft Dove)
#   ./install-apexos-themes.sh --apply coast-dark    # Install & apply Goshawk Coast Dark
#   ./install-apexos-themes.sh --apply coast-light   # Install & apply Goshawk Coast Light
# ==============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

bash "${SCRIPT_DIR}/install-control-centre.sh"

if [[ "${1:-}" == "--apply" ]]; then
  case "${2:-}" in
    dark|light|coast-dark|coast-light)
      /usr/local/bin/apexos-theme-switch "${2}" --reset-layout
      ;;
    *)
      echo "Unknown theme '${2:-}'. Use 'dark', 'light', 'coast-dark', or 'coast-light'." >&2
      exit 1
      ;;
  esac
fi
