# Kursal website

The static website for the [Kursal](https://github.com/kursionlabs/kursal)
programming language. It is built with [Krayon](https://github.com/kursionlabs/krayon).

## Build

Bootstrap Kursal and build Krayon in the adjacent repositories:

```sh
cd ../kursal && scripts/bootstrap.sh
cd ../krayon && mkdir -p bin && ../kursal/bin/kursal build krayon -o bin/krayon
cd ../kursal.dev && ../krayon/bin/krayon build .
```

Deploy the contents of `dist/` to any static host. Krayon builds into a
staging directory, then replaces `dist/` only after a successful build. A failed
render leaves the previous `dist/` intact.

## Structure

- `krayon.toml` — site paths and output settings
- `src/*.md` — content pages with TOML front matter
- `src/index.html` — homepage template
- `src/_includes/` — shared layouts
- `src/_data/site.toml` — shared site metadata
- `src/assets/` — CSS, JavaScript, and favicon

`src/assets/site.css` holds the whole look: the paper, ink and status colours
(blue for owed, green for used up, red for rejected), the light and dark
palettes, and the code styles. The theme follows the visitor's system setting
until they choose one with the toggle, and the choice is saved in the browser.
Krayon supplies syntax token classes for fenced `kursal` code, which the CSS
styles. The site uses Bricolage Grotesque for all text and IBM Plex Mono for
code, both under the SIL Open Font License. The files are served from
`src/assets/fonts/`, so pages load no third-party fonts.

## Scripts

- `scripts/check_site.py` builds every complete `kursal` program on the site
  with the compiler in `../kursal` (or `$KURSAL_REPO`) and checks that the
  output or error a page quotes is what the compiler prints. The Pages workflow
  runs it. `<!-- kursal-prelude ... -->` and `<!-- kursal-skip -->` steer it; see
  its docstring.
- `scripts/cap_cases.py` runs `kursal lower` on each caller program of the home
  page's capability demo and writes `src/assets/cap.js`, so the page shows what
  the compiler said, with its revision. It fails if a verdict, or the line the
  error points at, is not the expected one.

The guide and the Book target kursal `main`. `checkedRevision` in
`src/_data/site.toml` names the revision their examples were last checked at
(the workflow sets it); the quick start's release instructions are tested
separately against the release.

## Hosting on GitHub Pages

`.github/workflows/pages.yml` builds the site on every push to `main` and
deploys `dist/` to GitHub Pages. Pull requests get the build, and so the link
check, without a deploy. The job bootstraps kursal, builds Krayon, then builds
the site, which takes a few minutes.

To turn it on:

1. In the repository settings, set Pages to deploy from GitHub Actions.
2. The site links to its pages from the root (`/start/`), so serve it at the
   root of a domain, such as a custom domain for kursal.dev.
