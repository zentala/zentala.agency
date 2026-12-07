# @internal/offline-reader

Renders every article of one or more Astro content folders, drafts included, into
one self-contained HTML file: inline CSS, no scripts, no images, no network
requests. Open it on a phone, save it, and read the drafts offline.

## Use

```bash
npx offline-reader --out public/offline/czytnik.html --source zentala.agency=src/content/blog
```

Several sites in one file, with a collection where `published` defaults to false:

```bash
npx offline-reader --out reader.html \
  --source zentala.agency=../zentala.agency/src/content/blog \
  --source DevStage=current/src/content/blog --unpublished-by-default DevStage
```

A post counts as a draft when it has `draft: true` or `published: false`; with
`--unpublished-by-default <label>` also when it lacks `published: true`. Files
starting with `_` are skipped, as Astro skips them. MDX loses its imports and
components; a component with a `text` prop becomes a blockquote.

From code: `import { buildReader } from '@internal/offline-reader'` with
`{ sources: [{ label, dir, unpublishedByDefault }], out, title }`.

## Keep drafts private

The output contains unpublished posts. Write it to a path the repository ignores
and never into a folder that a public deployment publishes.
