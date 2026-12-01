#!/bin/sh
set -eu
cd "$(dirname "$0")"

case "${1:-release}" in
  dev|release) mode=${1:-release} ;;
  *) echo "usage: sh build.sh [dev|release]" >&2; exit 2 ;;
esac

exec node tools/build.mjs "$mode"
