#!/bin/bash
# Taramayı kurar: ayrı bir kopya + saatlik launchd görevi. Kaldırmak için: scripts/mac/install.sh --remove
# Ayrı kopya, çünkü launchd Masaüstü klasörüne erişemez ve çalışma kopyasıyla çakışmamalı.
set -euo pipefail
LABEL=dailybrief.jobs
DIR="$HOME/Library/Application Support/dailybrief"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
LOG="$HOME/Library/Logs/dailybrief-jobs.log"
SRC="$(cd "$(dirname "$0")/../.." && pwd)"
launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
if [ "${1:-}" = "--remove" ]; then rm -f "$PLIST"; echo "Kaldırıldı. Kopya duruyor: $DIR"; exit 0; fi
[ -d "$DIR/.git" ] || git clone -q "$(git -C "$SRC" remote get-url origin)" "$DIR"
git -C "$DIR" config user.name "$(git -C "$SRC" config user.name)"
git -C "$DIR" config user.email "$(git -C "$SRC" config user.email)"
git -C "$DIR" pull -q --rebase origin main
cat > "$PLIST" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$DIR/scripts/mac/scan-jobs.sh</string></array>
  <key>StartInterval</key><integer>3600</integer>
  <key>RunAtLoad</key><true/>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict></plist>
P
plutil -lint -s "$PLIST"
launchctl bootstrap "gui/$UID" "$PLIST"
echo "Kuruldu. Günlük: $LOG"
