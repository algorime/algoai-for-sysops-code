#!/usr/bin/env bash
# Gets and renews the public certificate of the web front from Let's Encrypt (ALGOAI.md, change 18).
# algoai-tls-renew.timer runs it twice a day; lego contacts the CA only when a renewal is due, and
# algoai-web.mjs loads the new files by itself.
#   scripts/algoai-tls-renew.sh             renew when due, then check what the front serves
#   scripts/algoai-tls-renew.sh --notify    the same, and open a vault issue on a problem
# Settings (lego's own variables) come from ~/.config/algoai/tls.env.
set -uo pipefail

VAULT_REPO="${ALGOAI_VAULT_REPO:-algorime/algoai-for-sysops}"
HOST="${ALGOAI_WEB_HOST:-algoai.algorime.ai}"
LEGO="${ALGOAI_LEGO:-$HOME/.local/bin/lego}"
: "${LEGO_PATH:?}" "${LEGO_CERT_NAME:?}" "${AZURE_CLIENT_CERTIFICATE_PATH:?}"
umask 077

cert="$LEGO_PATH/certificates/$LEGO_CERT_NAME.crt"
day=86400
problems=()

# A single failure is retried at the next run. Renewals start with a third of the lifetime left,
# so 14 days left means that they have been failing for a while.
"$LEGO" run || echo "algoai-tls-renew: lego failed" >&2
openssl x509 -in "$cert" -noout -checkend $((14 * day)) >/dev/null 2>&1 ||
  problems+=("The certificate in \`$cert\` is missing or expires within 14 days: renewals are failing.")
openssl x509 -in "$AZURE_CLIENT_CERTIFICATE_PATH" -noout -checkend $((30 * day)) >/dev/null 2>&1 ||
  problems+=("The Azure DNS credential in \`$AZURE_CLIENT_CERTIFICATE_PATH\` is missing or expires within 30 days: without it no renewal works.")

# The front looks at the files every 10 seconds.
sleep "${ALGOAI_TLS_WAIT:-25}"
served="$(openssl s_client -connect "$HOST:443" -servername "$HOST" -verify_hostname "$HOST" \
  -verify_return_error </dev/null 2>/dev/null | openssl x509 -noout -fingerprint -sha256 2>/dev/null)"
[ -n "$served" ] && [ "$served" = "$(openssl x509 -in "$cert" -noout -fingerprint -sha256 2>/dev/null)" ] ||
  problems+=("\`https://$HOST\` does not serve the current certificate, or this host does not trust it.")

[ "${#problems[@]}" -gt 0 ] || { echo "algoai-tls-renew: certificate in order" >&2; exit 0; }
printf 'algoai-tls-renew: %s\n' "${problems[@]}" >&2
if [ "${1:-}" = "--notify" ]; then
  title="Fix the public certificate of $HOST"
  open="$(gh issue list -R "$VAULT_REPO" --state open --search "\"$title\" in:title" --json number --jq '.[].number')" || exit 2
  [ -n "$open" ] || gh issue create -R "$VAULT_REPO" --title "$title" --body "$(printf '%s\n' "The check on $(hostname) found:" "" "${problems[@]/#/- }" "" "Details: \`journalctl --user -u algoai-tls-renew\`; how it works: ALGOAI.md, change 18. Close this issue when \`scripts/algoai-tls-renew.sh\` ends without problems.")" >&2 || exit 2
fi
exit 1
