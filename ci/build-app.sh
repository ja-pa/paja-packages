#!/usr/bin/env bash
# Run as a non-root user on x86_64 Linux. Each invocation uses a fresh SDK.
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
app=${1:?expected mediawrt, pauseproxy or tbot-wrt}
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
cd "$work"
download() {
    curl -fsSL --retry 3 "$1" -o "$2"
    echo "$3  $2" | sha256sum -c -
}
download https://repo.turris.cz/archive/9.1.1/omnia/packages/sdk-omnia-x86-64.tar.zst sdk.tar.zst \
    d3e48600fcb1f53bea679c53b26158e2cd4357e6fa9e46c77627ce443275ba29
mkdir sdk
tar --zstd -xf sdk.tar.zst --strip-components=1 -C sdk
cd sdk
fetch_feed() {
    local name=$1 upstream=$2 revision=$3 dir="$work/$1"
    git init -q "$dir"
    git -C "$dir" fetch --quiet --depth=1 "https://github.com/openwrt/$upstream.git" "$revision"
    git -C "$dir" checkout -q --detach FETCH_HEAD
    test "$(git -C "$dir" rev-parse HEAD)" = "$revision"
    echo "src-link $name $dir" >> feeds.conf
}
: > feeds.conf
fetch_feed base openwrt 5204715d14207efa956553d9d7079f6fa1aaea40
fetch_feed packages packages 23abaa6f3b0fdfd76b570031107e5718476ff0c8

case "$app" in
    pauseproxy)
        rev=24d2074662472662eb3a540b535b0cab8f7d7460
        download "https://codeload.github.com/openwrt/packages/tar.gz/$rev" go-feed.tar.gz \
            ca2036bae3e5ea35c738348f506857011340b13de0cb35d08a7d9ddef2b18ac7
        mkdir go-feed
        tar -xzf go-feed.tar.gz --strip-components=1 -C go-feed "packages-$rev/lang/golang"
        echo "src-link golang $PWD/go-feed" >> feeds.conf
        export GO_INCLUDE_DIR="$PWD/go-feed/lang/golang/"
        download https://go.dev/dl/go1.27.1.linux-amd64.tar.gz bootstrap.tar.gz \
            63d339f0da5ab53635a56f2490a7984dfe12dfcff22ad749f63edaf590168445
        tar -xzf bootstrap.tar.gz
        recipes=(pauseproxy)
        packages=(pauseproxy)
        ;;
    tbot-wrt)
        fetch_feed luci luci 92685321ae7c2387e89f2ad9441e77359a81d7be
        recipes=(tbot-wrt luci-app-tbot-wrt)
        packages=(tbot-wrt tbot-wrt-admin luci-app-tbot-wrt)
        ;;
    mediawrt)
        recipes=(mediawrt)
        packages=(mediawrt)
        ;;
    *) echo "Unknown app: $app" >&2; exit 2 ;;
esac
# Expose only this job's recipes. This avoids selecting Salt's SDK backports.
mkdir local-feed
for recipe in "${recipes[@]}"; do
    source_dir=$recipe
    [[ $recipe != tbot-wrt ]] || source_dir=tbot
    ln -s "$repo/packages/$source_dir" "local-feed/$recipe"
done
echo "src-link paja $PWD/local-feed" >> feeds.conf
./scripts/feeds update -a
./scripts/feeds install -p base openssl zlib ca-certificates
ln -sfn /usr/bin/python3 staging_dir/host/bin/python
ln -sfn /usr/bin/python3 staging_dir/host/bin/python3
case "$app" in
    pauseproxy) ./scripts/feeds install -f -p golang golang golang1.27 golang-bootstrap ;;
    tbot-wrt) ./scripts/feeds install nlohmannjson curl nghttp2 libmicrohttpd luci-base ;;
    mediawrt)
        # Python's optional Bluetooth build dependency needs an unavailable kernel tree.
        sed -i 's/^PKG_BUILD_DEPENDS:=bluez /PKG_BUILD_DEPENDS:=/' feeds/packages/lang/python/python3/Makefile
        ;;
esac
./scripts/feeds install -f -p paja "${recipes[@]}"
sed -i '/^config PACKAGE_/,/^$/ s/^\([[:space:]]*default\) [my]$/\1 n/' Config-build.in
cat > .config <<EOF
CONFIG_TARGET_mvebu=y
CONFIG_TARGET_mvebu_cortexa9=y
CONFIG_TARGET_mvebu_cortexa9_DEVICE_cznic_turris-omnia=y
# CONFIG_ALL is not set
# CONFIG_ALL_KMODS is not set
# CONFIG_ALL_NONSHARED is not set
CONFIG_LIBCURL_OPENSSL=y
# CONFIG_LIBCURL_MBEDTLS is not set
# CONFIG_GOLANG_BUILD_BOOTSTRAP is not set
CONFIG_GOLANG_EXTERNAL_BOOTSTRAP_ROOT="$PWD/go"
EOF
printf 'CONFIG_PACKAGE_%s=m\n' "${packages[@]}" >> .config
make defconfig
for recipe in "${recipes[@]}"; do
    make -j"${JOBS:-4}" "package/feeds/paja/$recipe/compile" V=s
done
mkdir -p "$repo/out"
shopt -s nullglob
for package in "${packages[@]}"; do
    files=(bin/packages/*/paja/"${package}_"*.ipk)
    [[ ${#files[@]} == 1 ]] || { echo "Expected one IPK for $package" >&2; exit 1; }
    cp "${files[0]}" "$repo/out/"
done
