# dopafit.app

The public Dopafit site: the landing page, plus Terms, Privacy and Support. Plain HTML, CSS and
JavaScript. No dependencies to install; Node 20.11 or newer is enough.

| Command | What it does |
| --- | --- |
| `npm run dev` | Serves the source at http://127.0.0.1:8097/. Reload the browser to see an edit. |
| `npm run build` | Writes `dist/`, the folder that gets published. |
| `npm run preview` | Builds, then serves `dist/` the way dopafit.app does. |
| `npm test` | Checks the build: names, references, unused files, metadata, legal pages. |

Add `?motion=off` to the URL to see the page without animation.

## Where things are

| Path | Contents |
| --- | --- |
| `site.config.json` | Site URL, title, description, share text |
| `public/` | Published as is: `terms/`, `privacy/`, `support/`, `404.html`, `style.css`, `favicon.ico` |
| `src/index.html` | The page shell: styles, sections and scripts, in order |
| `src/landing.js` | Starts the page and connects the sections |
| `src/sections/<name>/` | One folder per section: its HTML, CSS, JS and media |
| `src/shared/` | Used by several sections: links, copy, base styles, typography, scrolling |
| `src/phone/` | The 3D phone, desktop and mobile |
| `src/mobile/` | The one-column page for screens up to 1100 px, built from the same sections |
| `src/vendor/` | Third-party code, and motion code adapted from supplied references |
| `tools/` | Build, local server, build tests |

Sections: intro, header, hero, exercises, tracking, orbit, places, reviews, integrations, calendar, faq, footer.

## Common edits

- **App Store link, footer links:** `src/shared/site-links.js`
- **Headings and section copy:** `src/shared/content.js` (it replaces the Figma text in the HTML)
- **FAQ:** questions in `src/sections/faq/faq.html`, answers in `faq-answers.js`, same order
- **Reviews:** `src/sections/reviews/reviews-data.js`

## Rules the build depends on

- Write an asset as its full path from `src/`: `/sections/intro/media/phone-poster.webp`. The build
  renames each file after its content, so it must be able to read the whole path. It stops on a missing
  file or a path put together in code.
- Keep the order in `src/index.html`. The sections stack in that order, and the scripts share globals.

## Publish

Publishing is a manual step by an AWS SSO admin, from `service-dopafit`:

```sh
npm run build   # here
LEGAL_DIR=<this repo>/dist LEGAL_BUCKET=… LEGAL_CLOUDFRONT_DISTRIBUTION_ID=… ./scripts/deploy-legal.sh
```

Try `dev.dopafit.app` first. Then publish `dopafit.app` from `main`. Build after every checkout: the script refuses
a `dist/` made from another commit or from uncommitted files.

To roll back, check out the earlier commit, build and publish the same way. Commits from before this page
(`970b012` and older) have no build: use `LEGAL_DIR=<this repo>` for those.
