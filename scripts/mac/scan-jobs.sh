#!/bin/bash
# McGill taraması, bu Mac'in kendi bağlantısından. launchd saatte bir çağırır;
# fetch-jobs.ts Toronto gününde yalnızca bir kez dener (429 dahil), gerisi hemen çıkar.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
export GIT_TERMINAL_PROMPT=0
[ "$(TZ=America/Toronto date +%H)" -ge 5 ] || exit 0
echo "--- $(date '+%F %T')"
git pull -q --rebase origin main
lock=$(shasum package-lock.json | cut -d' ' -f1)
if [ "$(cat node_modules/.lock-hash 2>/dev/null || true)" != "$lock" ]; then
  npm ci --silent && echo "$lock" > node_modules/.lock-hash
fi
node scripts/fetch-jobs.ts
if ! git diff --quiet -- data/jobs.json data/seen-jobs.json; then
  # Hatalı veri kalırsa sonraki pull'u da bozar; geri al ve çık.
  node scripts/validate.ts || { git checkout -- data/jobs.json data/seen-jobs.json; exit 1; }
  git commit -qm "İlan taraması: $(TZ=America/Toronto date +%F)" -- data/jobs.json data/seen-jobs.json
fi
# Önceki push başarısız kaldıysa onu da gönderir.
if [ -n "$(git log origin/main..HEAD --oneline)" ]; then git push -q origin HEAD:main; fi
