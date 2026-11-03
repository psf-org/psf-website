#!/usr/bin/env bash
# Toggle the static maintenance page for all PSF sites. Usage: bash tools/maintenance.sh on|off|status
set -eu
F=/var/lib/psf/maintenance.on
case "${1:-status}" in
on) touch "$F";echo "maintenance ON";;
off) rm -f "$F";echo "maintenance OFF";;
status) [ -f "$F" ]&&echo "maintenance ON"||echo "maintenance OFF";;
*) echo "usage: $0 on|off|status";exit 1;;
esac
