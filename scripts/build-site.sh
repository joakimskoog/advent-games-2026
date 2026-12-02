#!/bin/sh
# Builds the site into _site/:
#   index.html  -> _site/index.html     (the advent calendar)
#   days/NN/    -> _site/NN/index.html  (one game per day, NN = 01..24)
#   days/NN/cover.{webp,jpg,jpeg,png} -> _site/NN/  (optional picture behind the door)
#   days/NN/share.{webp,jpg,jpeg,png} -> _site/NN/  (optional link-preview picture)
#   _site/days.js lists the published days, their <title>s and covers for the calendar.
# A day with a build.sh is built by running it (after `npm ci` if it has a
# package-lock.json); it must write days/NN/index.html. A day without a build.sh
# publishes its committed index.html.
# Every published page gets link-preview tags (Open Graph, Twitter card) after its
# <title>, unless it already has og: tags. The preview picture is the folder's
# share.* or, failing that, its cover.*; a share.* next to the root index.html
# is the calendar's. Set SITE_URL when the site is served from another address.
# When BUILD_CACHE is set (CI sets it), days whose folder hasn't changed since
# the last deploy are copied from the cache instead of being rebuilt.
set -eu
cd "$(dirname "$0")/.."

cache=${BUILD_CACHE:-}
site_url=${SITE_URL:-https://joakimskoog.github.io/advent-games-2026/}
site_url=${site_url%/}/

# The text of an HTML file's first <title>, or of its <meta name="description">.
title_of() { sed -n 's:.*<title>\([^<]*\)</title>.*:\1:p' "$1" | head -n 1; }
description_of() { sed -n 's:.*<meta name="description" content="\([^"]*\)".*:\1:p' "$1" | head -n 1; }

# Copies the first $2.{webp,jpg,jpeg,png} in folder $1 into folder $3 and prints its file name.
copy_image() {
  for ext in webp jpg jpeg png; do
    if [ -f "$1/$2.$ext" ]; then cp "$1/$2.$ext" "$3/"; echo "$2.$ext"; return; fi
  done
}

# Adds link-preview tags after the <title> of HTML file $1, unless it has its own.
# $2 = page URL, $3 = picture URL (may be empty), $4 = Twitter card type,
# $5 = description (may be empty). Values must already be safe inside "quotes".
add_preview_tags() {
  if grep -q 'property="og:' "$1"; then return; fi
  tag_title=$(title_of "$1" | sed 's/"/\&quot;/g')
  tags="
<meta property=\"og:type\" content=\"website\">
<meta property=\"og:site_name\" content=\"$site_name\">
<meta property=\"og:title\" content=\"$tag_title\">
<meta property=\"og:url\" content=\"$2\">"
  if [ -n "$5" ]; then tags="$tags
<meta property=\"og:description\" content=\"$5\">"; fi
  if [ -n "$3" ]; then tags="$tags
<meta property=\"og:image\" content=\"$3\">
<meta property=\"og:image:alt\" content=\"Screenshot of $tag_title\">"; fi
  tags="$tags
<meta name=\"twitter:card\" content=\"$4\">"
  # BINMODE stops Windows gawk from dropping \r from CRLF files; other awks ignore it.
  TAGS=$tags awk -v BINMODE=3 '!done && (i = index($0, "</title>")) {
    $0 = substr($0, 1, i + 7) ENVIRON["TAGS"] substr($0, i + 8); done = 1
  } { print }' "$1" > "$1.tmp"
  mv "$1.tmp" "$1"
}

rm -rf _site
mkdir -p _site
cp index.html _site/
if [ -n "$cache" ]; then mkdir -p "$cache"; fi

site_name=$(title_of index.html | sed 's/"/\&quot;/g')
site_description=$(description_of index.html)
share=$(copy_image . share _site)
if [ -n "$share" ]; then
  add_preview_tags _site/index.html "$site_url" "$site_url$share" summary_large_image "$site_description"
else
  add_preview_tags _site/index.html "$site_url" '' summary "$site_description"
fi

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

  cover=$(copy_image "$dir" cover "_site/$day")
  share=$(copy_image "$dir" share "_site/$day")

  page="_site/$day/index.html"
  title=$(title_of "$page" | sed 's/[\\"]/\\&/g')
  manifest="$manifest  \"$day\": { \"title\": \"$title\", \"cover\": \"${cover:+$day/$cover}\" },
"

  description=$(description_of "$page")
  if [ -z "$description" ]; then
    description="Day ${day#0} of $site_name.${site_description:+ $site_description}"
  fi
  if [ -n "$share" ]; then
    add_preview_tags "$page" "$site_url$day/" "$site_url$day/$share" summary_large_image "$description"
  elif [ -n "$cover" ]; then
    add_preview_tags "$page" "$site_url$day/" "$site_url$day/$cover" summary "$description"
  else
    add_preview_tags "$page" "$site_url$day/" '' summary "$description"
  fi
done

printf 'window.ADVENT_DAYS = {\n%s};\n' "$manifest" > _site/days.js

# Drop cached builds that no current day uses, so the cache doesn't grow forever.
if [ -n "$cache" ]; then
  for f in "$cache"/*.html; do
    case "$used" in *" $f "*) ;; *) rm -f "$f" ;; esac
  done
fi
echo "Site ready in _site/"
