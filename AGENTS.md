# AGENTS.md

Guidance for working in this repository.

## Working agreement

- Do not assume missing product requirements. Ask the user whenever an
  unresolved choice materially affects the result.
- Apply critical, evidence-based judgment rather than agreeing by convenience.

## What this is

The personal portfolio of Baltazar Parra (`https://baltz.dev`), served as a
static Astro site. The aesthetic is minimal, dark, editorial, and kinetic, built
on one idea: the full stop. The Smile closes the wordmark as its full stop, every
title ends when a round dot lands, and the last dot grows until it takes the page.
A single WebGL context paints the 3D Smile, the heat portrait and the sky.

The former Vite/React application was retired. The repository root contains
the only site implementation and deployment target.

## Commands

Package manager: **pnpm** (see `pnpm-lock.yaml`). Use Node.js 22.12 or newer.

- `pnpm dev` / `pnpm start` — local Astro server on port 3100.
- `pnpm lint` — ESLint with no warnings allowed.
- `pnpm check` — Astro and TypeScript checks.
- `pnpm build` — generates tokens, checks the site, and builds `dist/`.
- `pnpm artifact:check` — validates the static artifact and SEO assets.
- `pnpm launch:check` — lint, build, and artifact validation.
- `pnpm verify:browser` — browser checks that pass or fail: layouts, keyboard,
  Spotify loading and every fallback. Needs Playwright (`PLAYWRIGHT_MODULE`) and a
  running `pnpm preview`.
- `pnpm preview` — serves `dist/` on port 4100.

There is no unit-test runner.

## Architecture

Entry route: `src/pages/index.astro`. It uses `src/layouts/BaseLayout.astro`
for document metadata and composes the page sections in this order: Hero,
Work (statement, portrait, credits), Writing, Caipora, Clouds, Elsewhere, Footer.

### Source areas

- `src/data/site.ts` — editable content, links, labels, and project metadata.
- `src/components/` — `Title` (words split at build time, ending in the round
  `Dot`), `Wordmark` (hero and footer), `Arrow` (Phosphor icon).
- `src/lib/motion/home.js` — entry. Loads `wordmark.js` (the opening, the only
  motion the first screen needs) and then `scenes.js` (everything scroll-driven).
- `src/lib/visual/stage.js` — the only WebGL context and the only frame loop.
  Surfaces are painted off screen and handed over as bitmaps. `smile.js`,
  `heatPortrait.js` and `clouds.js` paint through it; `forest.js` is plain 2D.
- `src/styles/global.css` — font, reset, accessibility defaults, 404.
- `src/styles/home.css` — the page’s layout and responsive rules.
- `src/generated/` — generated design-token files; do not edit manually.
- `scripts/` — token/OG generators and launch verification.

### Assets

`public/` contains the quantized Smile geometry (`/smile-lite.bin`), portrait
WebP, the Caipora sprite, Archivo (Latin subset, width and weight axes), favicon,
OG image, robots, and sitemap. `scripts/og-smile.png` is the Smile as rendered by
the site, used only by `pnpm og:generate`. Clouds uses only the Spotify embed,
requested when it is about one and a half screens away.

### Fallbacks

- No JavaScript: everything is readable; the player becomes a link.
- Script fails to load: an inline guard in `BaseLayout.astro` removes the `js`
  class after 8 s, and the page reads as above with the player in place.
- No WebGL, lost context or missing geometry: the `flat` class swaps in the SVG
  Smile, the plain photo and a CSS sky.

## Performance and accessibility

- Keep pointer-specific interactions behind `(hover: hover) and (pointer:
  fine)`; touch remains scroll-reactive where meaningful.
- Use passive listeners and `requestAnimationFrame` scheduling for continuous
  input or scroll work.
- Reuse WebGL resources; avoid allocating vectors, textures, or DOM nodes per
  frame.
- Motion pleno é uma decisão de produto: não adicionar branch de
  `prefers-reduced-motion`. Preserve, porém, os fallbacks de capacidade para
  touch, WebGL indisponível, erro de asset e JavaScript ausente.
- Preserve semantic markup, visible focus states, the skip link, image alt
  text, and external-link safety attributes.

## Build and deployment

`astro.config.ts` produces a static site in `dist/`. Vercel uses `pnpm build`
and publishes `dist/`; the same artifact is suitable for any static host.

Do not hand-edit `dist/`; rebuild it. The GitHub Actions workflow runs lint,
type checks, artifact validation, and Lighthouse budgets for root site changes.
