#!/bin/sh
# Builds the site into _site/:
#   index.html  -> _site/index.html     (the advent calendar)
#   days/NN/    -> _site/NN/index.html  (one game per day, NN = 01..24)
#   days/NN/cover.{webp,jpg,jpeg,png} -> _site/NN/  (optional picture behind the door)
#   _site/days.js lists the published days, their <title>s and covers for the calendar.
# A day with a build.sh is built by running it (after `npm ci` if it has a
# package-lock.json); it must write days/NN/index.html. A day without a build.sh
# publishes its committed index.html.
# When BUILD_CACHE is set (CI sets it), days whose folder hasn't changed since
# the last deploy are copied from the cache instead of being rebuilt.
set -eu
cd "$(dirname "$0")/.."

cache=${BUILD_CACHE:-}
rm -rf _site
mkdir -p _site
cp index.html _site/
if [ -n "$cache" ]; then mkdir -p "$cache"; fi

used=' '
manifest=''
for dir in days/*/; do
  [ -d "$dir" ] || continue
  dir=${dir%/}
  day=$(basename "$dir")
  built="$dir/index.html"
  if [ -n "$cache" ]; then
    built="$cache/$(git rev-parse "HEAD:$dir").html"   # keyed by the folder's committed contents
    used="$used$built "
  fi

  if [ -n "$cache" ] && [ -f "$built" ]; then
    echo "Day $day unchanged, reusing previous build"
  else
    if [ -f "$dir/build.sh" ]; then
      echo "::group::Build day $day"
      if [ -f "$dir/package-lock.json" ]; then (cd "$dir" && npm ci --no-audit --no-fund); fi
      (cd "$dir" && sh build.sh)
      echo "::endgroup::"
    fi
    if [ ! -f "$dir/index.html" ]; then echo "Day $day has no index.html" >&2; exit 1; fi
    if [ -n "$cache" ]; then cp "$dir/index.html" "$built"; fi
  fi

  mkdir -p "_site/$day"
  cp "$built" "_site/$day/index.html"

  cover=''
  for ext in webp jpg jpeg png; do
    if [ -f "$dir/cover.$ext" ]; then
      cp "$dir/cover.$ext" "_site/$day/"
      cover="$day/cover.$ext"
      break
    fi
  done

  title=$(sed -n 's:.*<title>\([^<]*\)</title>.*:\1:p' "_site/$day/index.html" | head -n 1 | sed 's/[\\"]/\\&/g')
  manifest="$manifest  \"$day\": { \"title\": \"$title\", \"cover\": \"$cover\" },
"
done

printf 'window.ADVENT_DAYS = {\n%s};\n' "$manifest" > _site/days.js

# Drop cached builds that no current day uses, so the cache doesn't grow forever.
if [ -n "$cache" ]; then
  for f in "$cache"/*.html; do
    case "$used" in *" $f "*) ;; *) rm -f "$f" ;; esac
  done
fi
echo "Site ready in _site/"
