#!/usr/bin/env bash
set -euo pipefail
site=${1:?expected staging directory}
feed=$site/turrisos/9.1.1/omnia
: "${FEED_PRIVATE_KEY:?set the Actions secret FEED_PRIVATE_KEY}"
: "${FEED_PUBLIC_KEY:?set the Actions variable FEED_PUBLIC_KEY}"
key=$(mktemp)
trap 'rm -f -- "$key"' EXIT
printf '%s\n' "$FEED_PRIVATE_KEY" > "$key"
unset FEED_PRIVATE_KEY
printf '%s\n' "$FEED_PUBLIC_KEY" > "$site/feed.pub"
usign -S -s "$key" -m "$feed/Packages" -x "$feed/Packages.sig"
usign -V -p "$site/feed.pub" -m "$feed/Packages" -x "$feed/Packages.sig"
fingerprint=$(usign -F -p "$site/feed.pub")
cat > "$site/index.html" <<EOF
<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Paja packages</title>
<h1>Paja packages for Turris Omnia</h1>
<p>Turris OS 9.1.1 · mvebu/cortexa9 · opkg</p>
<p><a href="https://github.com/ja-pa/paja-packages#install-on-turris-omnia">Installation instructions</a>
· <a href="turrisos/9.1.1/omnia/Packages">Package index</a>
· <a href="feed.pub">Public key</a> (<code>$fingerprint</code>)</p>
</html>
EOF
