# Paja packages

An OpenWrt source feed for MediaWrt, PauseProxy, Salt and tbot. The GitHub Pages workflow builds a signed binary feed for **Turris Omnia running Turris OS 9.1.1** (`mvebu/cortexa9`, `arm_cortex-a9_vfpv3-d16`, IPK). For stock OpenWrt or another firmware release, use the source feed with the matching build tree or SDK.

| Feed recipe | Installable packages | Upstream project |
| --- | --- | --- |
| [packages/mediawrt/Makefile](packages/mediawrt/Makefile) | `mediawrt` | [MediaWrt 0.2.0](https://github.com/ja-pa/mediawrt/tree/22886d7d678b8124b404e50c63eb1b4dabe902f4) |
| [packages/pauseproxy/Makefile](packages/pauseproxy/Makefile) | `pauseproxy` | [PauseProxy-wrt](https://github.com/ja-pa/PauseProxy-wrt/tree/87dcd44a496dd211fdd663e95abbcc59cc34fe56/openwrt/feed) |
| [packages/saltstack/Makefile](packages/saltstack/Makefile) | `salt-minion`, `python3-salt`, `minion-opkg`, `minion-uci`, `minion-service`, `minion-openwrt`, `python3-looseversion` | [saltstack-wrt](https://github.com/ja-pa/saltstack-wrt/tree/8946bf074c155bfb83fb5ea8965b6513cddd8d7a/openwrt/feed) |
| [packages/tbot/Makefile](packages/tbot/Makefile) | `tbot-wrt`, `tbot-wrt-admin`, `luci-app-tbot-wrt` | [tbot-wrt](https://github.com/ja-pa/tbot-wrt/tree/8ab7c2e887fe842de0d1da981e67f5419dadb5d5/openwrt/feed) |

## Install on Turris Omnia

After the first successful Pages deployment, check the router's firmware and package architecture. Run these commands on the router as root.

```sh
cat /etc/turris-version
opkg print-architecture
```

For 9.1.1 with `arm_cortex-a9_vfpv3-d16`, download the feed key and verify that its fingerprint is `b3490f39e9ce4f24`.

```sh
base=https://ja-pa.github.io/paja-packages
wget -O /tmp/paja-feed.pub "$base/feed.pub" && usign -F -p /tmp/paja-feed.pub
```

Once the fingerprint matches, register the key and add the feed. Keep the official Turris feeds enabled for system dependencies.

```sh
opkg-key add /tmp/paja-feed.pub
line='src/gz paja_omnia https://ja-pa.github.io/paja-packages/turrisos/9.1.1/omnia'
grep -qxF "$line" /etc/opkg/customfeeds.conf || printf '%s\n' "$line" >> /etc/opkg/customfeeds.conf
opkg update
opkg list | grep '^mediawrt '
```

Install the application you want. For example, `opkg install luci-app-tbot-wrt` pulls in the bot and its admin backend. `opkg install minion-openwrt` installs the Salt minion with the OpenWrt providers.

For MediaWrt, run `opkg install mediawrt`, set `media` and `state_dir` in `/etc/mediawrt/config.json` to directories on your media disk, then run:

```sh
mediawrt --config /etc/mediawrt/config.json --check
mediawrt --config /etc/mediawrt/config.json
```

The example binds to loopback. Set `listen` in the configuration for LAN access.

## Use the source feed

In an OpenWrt build tree or SDK, copy `feeds.conf.default` to `feeds.conf` if you do not already have a custom feed configuration. Add this line to `feeds.conf`:

```text
src-git paja https://github.com/ja-pa/paja-packages.git;main
```

Keep the standard `packages` feed and the `luci` feed for the LuCI frontend. For example, to build MediaWrt:

```sh
./scripts/feeds update -a
./scripts/feeds install -p paja mediawrt
make menuconfig    # Multimedia -> mediawrt -> M
make package/feeds/paja/mediawrt/compile V=s
```

Select individual recipes from this feed. Salt carries Python host-build backports for the 9.1.1 SDK. PauseProxy needs Go 1.26 or newer. The Omnia build script selects a pinned Go feed and bootstrap compiler for that target.

## Publish from GitHub Actions

1. Under **Settings → Pages → Build and deployment**, select **GitHub Actions**.
2. On a trusted machine with OpenWrt `usign`, generate a persistent signing key outside the checkout. Back up the private key and share the public fingerprint with router administrators.

   ```sh
   umask 077
   usign -G -s paja.sec -p paja.pub -c 'Paja package feed'
   usign -F -p paja.pub
   ```

3. In **Settings → Secrets and variables → Actions**, set the repository secret `FEED_PRIVATE_KEY` to the complete contents of `paja.sec`. Set the repository variable `FEED_PUBLIC_KEY` to the complete contents of `paja.pub`. Preserve the two lines in each file.
4. Push to the default branch or run **Build Omnia feed** manually on that branch. The build jobs produce IPKs. The index job checks the expected package set and architecture, records SHA-256 hashes, signs the index and verifies it against the public key. Pages deploys after these checks pass. Pull requests build and index without signing credentials.

The deployed [feed homepage](https://ja-pa.github.io/paja-packages/) links to the public key and package index. The index is also served as `Packages.gz` for opkg. Reuse the signing key for subsequent releases so existing routers can verify updates.

## Maintain the feed

Each recipe directory under `packages/` contains an OpenWrt Makefile and its installation files or patches. Update the source pin and hash when upgrading an application, or bump `PKG_RELEASE` when changing its packaging. Salt builds with its pinned upstream Omnia SDK helper and this repository's recipes. Only the local runtime packages enter the published feed.

To reproduce the CI build on x86-64 Ubuntu 24.04, install the prerequisites listed in [the workflow](.github/workflows/feed.yml) and Docker for the Salt builder. Run `./build.sh` as a regular user to build all four projects, or select one with a command such as `./build.sh pauseproxy`. Use `./build.sh --help` for the project names. The IPKs land in `out/`. Run `python3 ci/index.py out site` with a fresh staging directory to generate the repository. When adding a package, include its build output in `ci/index.py` and the matching build job.
