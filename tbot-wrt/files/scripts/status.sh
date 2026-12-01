#!/bin/sh

set -eu

uptime_seconds=$(awk '{ printf "%d", $1 }' /proc/uptime)
days=$((uptime_seconds / 86400))
hours=$(((uptime_seconds % 86400) / 3600))
minutes=$(((uptime_seconds % 3600) / 60))

set -- $(awk '{ print $1, $2, $3 }' /proc/loadavg)
load_1=$1
load_5=$2
load_15=$3

set -- $(awk '
    /^MemTotal:/ { total = $2 }
    /^MemAvailable:/ { available = $2 }
    /^MemFree:/ { free = $2 }
    /^Buffers:/ { buffers = $2 }
    /^Cached:/ { cached = $2 }
    END {
        if (!available) {
            available = free + buffers + cached
        }
        printf "%d %d", (total - available) / 1024, total / 1024
    }
' /proc/meminfo)
used_mib=$1
total_mib=$2

printf '📊 System status\n'
printf 'Uptime: %d d %d h %d min\n' "$days" "$hours" "$minutes"
printf 'Load: %s, %s, %s\n' "$load_1" "$load_5" "$load_15"
printf 'RAM: %d / %d MiB\n' "$used_mib" "$total_mib"
