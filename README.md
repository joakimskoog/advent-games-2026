# advent-games-2026
A new game every day until Christmas Eve, played at
https://joakimskoog.github.io/advent-games-2026/.

## Layout

| Path | What it is |
|---|---|
| `index.html` | The advent calendar landing page |
| `days/NN/` | The game for day NN (two digits, `01`–`24`) |
| `scripts/build-site.sh` | Builds the calendar and every day into `_site/` |
| `.github/workflows/deploy.yml` | Builds every push and pull request; deploys `main` to GitHub Pages |

## Requirements

Node.js 22 or newer and a POSIX shell. On Windows, use Git Bash, or call Git's
shell from PowerShell: `& "C:\Program Files\Git\bin\sh.exe" <script>`.

## Run a game locally

Each game is built on its own inside its folder. For a game with a `build.sh`:

```sh
cd days/NN
npm ci             # when the folder has a package-lock.json
sh build.sh        # writes index.html; open it in a browser
```

Check the game's own docs in its folder for anything extra.

## Build the whole site

```sh
sh scripts/build-site.sh
```

Then open `_site/index.html` (not the `index.html` at the root, which is the
unbuilt template). Doors with a game open; the others stay shut.

## Add a day

Create `days/NN/` with either:

- a `build.sh` that writes `days/NN/index.html` (`npm ci` runs first when the
  folder has a `package-lock.json`), or
- a hand-written, committed `index.html`.

The door uses the game's `<title>` as its label and opens once the folder is
on `main`. To show a screenshot behind the door, add `cover.webp` (or `.jpg` /
`.png`) to the folder: portrait 4:5, around 480×600, with the interesting part
toward the right, because the open door covers the left third. Without a cover,
the door shows the title on warm light.

Shared links to a day show a preview with the game's title and its cover. For
a bigger preview, add `share.jpg` (or `.png` / `.webp`): landscape, 1200×630;
JPEG or PNG works in more apps than WebP. The preview text is the game's
`<meta name="description">` when it has one. A game that writes its own `og:`
tags keeps them. A `share.*` next to the root `index.html` is the calendar's
preview picture. The build writes these tags, so they only exist in `_site/`.

Keep each game self-contained in its folder: CI only rebuilds a day when
something in that folder changes.
