# Rhodesian Front deploy pipeline.
#
# Usage:
#   just                          # list available recipes
#   just test                     # run the test suite
#   just dev                      # start the dev server
#   just deploy                   # deploy + smoke test (uses $WORKER_URL)
#   just _smoke URL               # run a smoke test against any URL (private)
#
# Set WORKER_URL to your deployed worker URL before running `just deploy`.
# In CI, inject it as a secret/env var. For local testing, the dev server
# is at http://localhost:8787.

# Worker URL — set via env var or override at call site.
# Example: `just deploy WORKER_URL=https://rkv.my-subdomain.workers.dev`
url := env_var_or_default("WORKER_URL", "https://rkv.workers.dev")

# Default: list available recipes
default:
    @just --list

# Run the test suite
test:
    bun test

# Start the dev server (wrangler dev with hot reload)
dev:
    wrangler dev

# Deploy to Cloudflare and verify the Worker is alive with a simple smoke test.
# The smoke test curls the landing page and checks for HTTP 200.
deploy:
    wrangler deploy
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
    echo "==> PASS: Worker is alive"
