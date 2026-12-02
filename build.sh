#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

usage() {
    echo "Usage: $0 [all|mediawrt|pauseproxy|saltstack|tbot]"
    echo "Builds Turris Omnia IPKs in out/. With no argument, builds all projects."
}

if (( $# > 1 )); then usage >&2; exit 2; fi
case "${1:-all}" in
    -h|--help) usage; exit 0 ;;
    all) projects=(mediawrt pauseproxy saltstack-wrt tbot-wrt) ;;
    saltstack) projects=(saltstack-wrt) ;;
    tbot) projects=(tbot-wrt) ;;
    mediawrt|pauseproxy|saltstack-wrt|tbot-wrt) projects=("$1") ;;
    *) usage >&2; exit 2 ;;
esac
for project in "${projects[@]}"; do
    if [[ $project == saltstack-wrt ]]; then
        bash ci/build-salt.sh
    else
        bash ci/build-app.sh "$project"
    fi
done
