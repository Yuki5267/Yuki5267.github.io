# Qi You — personal site

Static site for <https://yuki5267.github.io/>. No framework, no trackers, no runtime dependencies.
Everything you read on the site comes from **one file**: [`content/site.json`](content/site.json).

```
content/site.json   ← all facts and copy (edit this)
src/styles.css      ← the visual system
src/main.js         ← small enhancements (site works without it)
tools/build.mjs     ← renders the pages (Node 18+, zero dependencies)
tools/verify.mjs    ← link, alt-text and "must never appear" checks
assets/             ← generated CSS/JS copies, fonts, optimized images
index.html, print/, <case-slug>/   ← generated output, committed so GitHub Pages can serve it as-is
```

`.nojekyll` is present, so GitHub Pages serves the files as they are. The previous Jekyll "Orbit" résumé theme was removed
(its licence required a footer credit; nothing from it remains). The old version is preserved on branch `legacy-backup`.

## Edit → build → check

```bash
node tools/build.mjs      # regenerates every page into the repo root
node tools/verify.mjs     # must print "OK"
git diff                  # review, then commit
```

Preview locally with any static server, e.g. `npx serve .` or `python3 -m http.server`.

## Common changes

**Edit a job or degree** — `experience[]` / `education[]` in `content/site.json`. `details` is what shows when "Details" is opened on the
site; `resumeDetails` is the longer wording used on the printable `/print/` résumé.

**Edit or add a work case** — `work[]`. Each entry needs `slug` (becomes the URL `/<slug>/`), `title`, `kicker`, `summary`, `proof[]`
(short evidence lines shown on the homepage row), plus `context`, `role`, `actions[]`, `outcome`, `skills[]` for the case page.
Only state numbers you can support. Existing URLs: `/marketing-infrastructure/`, `/owned-media/`, `/tradeshow-expo/`, `/forum-events/`.

**Social links / contact** — `site.email` and `contact.elsewhere[]`. An item with `url` becomes a link; an item with `"copy": true` and no `url`
shows a copy button (used for Xiaohongshu because no profile URL has been verified). Instagram also appears in `interests.photography.instagram`.

**Add one future creative project** — append to `interests.games.items[]`:
`{ "title": "…", "desc": "…", "why": "…", "url": "https://…" }` (`url` and `note` are optional). Do not add a link you haven't opened.

**Hero photo** — replace the files in `assets/img/` and update `hero.photo` (`src`, `srcset`, `width`, `height`, `alt`, `objectPosition`).
The crop is done in CSS (`.hero-photo img` in `src/styles.css`); adjust `transform-origin` there to re-centre it.

**Photography gallery** — `interests.photography.gallery[]`. Each item has `"approved": false` by default. The public build skips every item that isn't approved. Set `"approved": true` for a photo only after the person in it has agreed to publication, and put web-optimized,
metadata-free copies in `assets/photography/` (point `thumb`/`full` there). Once at least one item is approved the build adds `/photography/`
(grid + keyboard-accessible lightbox) and the homepage preview links to it.
To review unapproved photos privately: put copies in `private/` (git-ignored), then `node tools/build.mjs --private --out /tmp/preview` and serve `/tmp/preview`. Never commit that output.

**Colours, type, spacing** — variables at the top of `src/styles.css` (`--paper`, `--ink`, `--cobalt`, `--tomato`, `--mist`).

## Rules this site follows

- Real text everywhere (no text baked into images); one `h1` per page; every image has `alt`, `width`, `height`.
- No analytics, cookies, third-party fonts or embeds. Fonts are self-hosted subsets of Archivo Black and DM Sans (SIL OFL; licences in `assets/fonts/`).
- Motion is transform/opacity only, runs once per browser session, and is disabled for `prefers-reduced-motion`.
- Location is shown only as "New York area".

## Deploying

Nothing here publishes itself. When you approve the branch, merge it to `master` (or whichever branch Settings → Pages points at) and Pages will serve it.
To go back: reset `master` to the `legacy-backup` branch's commit.
