#!/bin/sh

set -eu

leases_file=/tmp/dhcp.leases

if [ ! -r "$leases_file" ]; then
    echo "DHCP leases file is not available: $leases_file" >&2
    exit 1
fi

awk '
    NF >= 4 {
        count++
        addresses[count] = $3
        names[count] = ($4 == "*" ? "(unnamed)" : $4)
    }
    END {
        if (count == 0) {
            print "📋 No active DHCP leases."
            exit
        }

        printf "📋 Active DHCP leases: %d\n", count
        for (i = 1; i <= count; i++) {
            printf "%s — %s\n", addresses[i], names[i]
        }
    }
' "$leases_file"
