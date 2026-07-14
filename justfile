# Rhodesian Front deploy pipeline.
#
# Usage:
#   just                          # list available recipes
#   just test                     # run the test suite
#   just build                    # bundle static site into public/
#   just dev                      # start the Pages dev server
#   just deploy                   # build + deploy to Pages + smoke test
#   just _smoke URL               # run a smoke test against any URL (private)
#
# Set DEPLOYED_URL to your Pages URL before running `just deploy`.
# In CI, inject it as a secret/env var. For local testing, the dev server
# is at http://localhost:8787.

# Deployed URL — set via env var or override at call site.
# Example: `just deploy DEPLOYED_URL=https://rkv.pages.dev`
url := env_var_or_default("DEPLOYED_URL", "https://rkv.pages.dev")

# Default: list available recipes
default:
    @just --list

# Run the test suite
test:
    bun test

# Bundle the static site into public/ (no Cloudflare call)
build:
    bun run scripts/build.ts

# Start the Pages dev server — `wrangler pages dev` runs Functions locally
# so /api/auth/* and the LS webhook route are reachable alongside the static
# HTML/CSS/JS from public/.
dev:
    wrangler pages dev public/

# Build static site, deploy to Cloudflare Pages, then smoke-test.
# Runs `wrangler pages deploy public/ --project-name rkv --branch main`.
deploy:
    bun run scripts/build.ts
    wrangler pages deploy public/ --project-name rkv --branch main
    @just _smoke "{{url}}"

# Private: smoke test — curls the landing page and exits 0 on 200, 1 otherwise.
# Used by `deploy` and callable directly for local testing, e.g.:
#   just _smoke http://localhost:8787
[private]
_smoke url:
    #!/usr/bin/env bash
    set -euo pipefail
    echo "==> Smoke test: {{url}}/"
    STATUS=$(curl -sS --max-time 30 -o /dev/null -w "%{http_code}" "{{url}}/")
    echo "    HTTP $STATUS"
    if [ "$STATUS" != "200" ]; then
        echo "==> FAIL: smoke test returned HTTP $STATUS"
        exit 1
    fi
    echo "==> PASS: site is alive"
