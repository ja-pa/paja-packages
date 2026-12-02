#!/bin/sh

set -e

leases_file=/tmp/dhcp.leases
jshn_library=/usr/share/libubox/jshn.sh

if [ ! -r "$leases_file" ]; then
    echo "DHCP leases file is not available: $leases_file" >&2
    exit 1
fi
if [ ! -r "$jshn_library" ]; then
    echo "Missing library $jshn_library" >&2
    exit 1
fi

. "$jshn_library"

clients_file=$(mktemp)
trap 'rm -f "$clients_file"' EXIT HUP INT TERM

collect_wifi_clients() {
    access_points=$(ubus list 'hostapd.*') || {
        echo "Failed to load hostapd objects from ubus" >&2
        return 1
    }

    for access_point in $access_points; do
        clients_json=$(ubus call "$access_point" get_clients) || {
            echo "Failed to load clients from $access_point" >&2
            return 1
        }

        json_init
        json_load "$clients_json"
        if ! json_select clients >/dev/null 2>&1; then
            continue
        fi

        json_get_keys client_keys
        _json_get_var clients_table JSON_CUR
        for client_key in $client_keys; do
            _json_get_var mac_address "N_${clients_table}_${client_key}"
            [ -n "$mac_address" ] || mac_address=$client_key

            json_select "$client_key"
            assoc=
            authorized=
            signal=
            json_get_var assoc assoc || true
            json_get_var authorized authorized || true
            json_get_var signal signal || true
            json_select ..

            if [ "$assoc" = "1" ] && [ "$authorized" = "1" ]; then
                printf '%s\t%s\n' "$mac_address" "$signal"
            fi
        done
        json_select ..
    done
}

collect_wifi_clients > "$clients_file"

awk '
    FILENAME == ARGV[1] {
        field_count = split($0, fields, /[[:space:]]+/)
        if (field_count >= 4) {
            hostname[tolower(fields[2])] = fields[4]
        }
        next
    }
    {
        split($0, fields, "\t")
        mac = tolower(fields[1])
        gsub(/_/, ":", mac)
        signal = fields[2]
        if (!(mac in position)) {
            position[mac] = ++count
            order[count] = mac
            strongest[mac] = signal
        } else if (signal != "" &&
                   (strongest[mac] == "" || signal > strongest[mac])) {
            strongest[mac] = signal
        }
    }
    END {
        if (count == 0) {
            print "📶 No devices connected to Wi-Fi."
            exit
        }

        printf "📶 Connected Wi-Fi devices: %d\n", count
        for (i = 1; i <= count; i++) {
            mac = order[i]
            name = hostname[mac]
            if (name == "" || name == "*") {
                name = mac
            }

            signal = strongest[mac]
            if (signal == "") {
                printf "%s — signal unavailable\n", name
                continue
            }

            clamped = signal
            if (clamped < -90) clamped = -90
            if (clamped > -30) clamped = -30
            percent = int(((clamped + 90) * 100 + 30) / 60)
            printf "%s — %d %% (%d dBm)\n", name, percent, signal
        }
    }
' "$leases_file" "$clients_file"
