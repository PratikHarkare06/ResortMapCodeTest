#!/usr/bin/env bash
# run.sh – single entrypoint for Azure Palms Resort Map
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ── Defaults ──────────────────────────────────────────────────────────────────
MAP_FILE="$SCRIPT_DIR/map.ascii"
BOOKINGS_FILE="$SCRIPT_DIR/bookings.json"
PORT=3000

# ── Argument parsing ──────────────────────────────────────────────────────────
while [[ $# -gt 0 ]]; do
  case "$1" in
    --map)      MAP_FILE="$(realpath "$2")";      shift 2 ;;
    --bookings) BOOKINGS_FILE="$(realpath "$2")"; shift 2 ;;
    --port)     PORT="$2";                        shift 2 ;;
    *)          echo "Unknown argument: $1" >&2;  exit 1  ;;
  esac
done

# ── Validate files ────────────────────────────────────────────────────────────
if [[ ! -f "$MAP_FILE" ]]; then
  echo "❌  Map file not found: $MAP_FILE" >&2
  exit 1
fi
if [[ ! -f "$BOOKINGS_FILE" ]]; then
  echo "❌  Bookings file not found: $BOOKINGS_FILE" >&2
  exit 1
fi

# ── Install dependencies if needed ────────────────────────────────────────────
if [[ ! -d "$SCRIPT_DIR/node_modules" ]]; then
  echo "📦  Installing dependencies…"
  npm install --prefix "$SCRIPT_DIR" --silent
fi

echo ""
echo "🌴  Starting Azure Palms Resort Map"
echo "   Map:      $MAP_FILE"
echo "   Bookings: $BOOKINGS_FILE"
echo "   Port:     $PORT"
echo ""

exec node "$SCRIPT_DIR/server.js" \
  --map "$MAP_FILE" \
  --bookings "$BOOKINGS_FILE" \
  --port "$PORT"
