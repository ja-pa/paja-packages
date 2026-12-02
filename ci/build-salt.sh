#!/usr/bin/env bash
# Use Salt's matched Rust host toolchain, SDK adjustments and dependency checks.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
build=$(mktemp -d)
trap 'rm -rf -- "$build"' EXIT
git -C "$build" init -q
git -C "$build" fetch -q --depth=1 https://github.com/ja-pa/saltstack-wrt.git 8946bf074c155bfb83fb5ea8965b6513cddd8d7a
git -C "$build" checkout -q --detach FETCH_HEAD
# Keep the builder's exact revisions and use GitHub's smart HTTP mirrors.
sed -i -e 's@https://openwrt.turris.cz/openwrt/openwrt.git@https://github.com/openwrt/openwrt.git@' \
       -e 's@https://openwrt.turris.cz/feed/packages.git@https://github.com/openwrt/packages.git@' \
       "$build/scripts/build-sdk-omnia.sh"
for recipe in python-salt python-looseversion python-importlib-metadata python-zipp; do
    # --delete also honors deletions of patches or package files in this feed.
    source_dir=$recipe
    [[ $recipe != python-salt ]] || source_dir=saltstack
    rsync -a --delete "$repo/packages/$source_dir/" "$build/openwrt/feed/$recipe/"
done
cp "$repo/ci/omnia-rust.mk" "$build/openwrt/feed/rust/Makefile"
mkdir -p "$repo/out"
output="$build/openwrt/output/omnia"
# The upstream container runs as UID 1000, which differs from the Actions runner.
chmod 755 "$build"
mkdir -p "$output"
chmod 1777 "$output"
bash "$build/build-omnia.sh" "${JOBS:-4}"
while IFS= read -r ipk; do
    cp "$output/$ipk" "$repo/out/"
done < "$output/install-local.txt"
