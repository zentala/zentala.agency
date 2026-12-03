# @internal/decide-board

Private development-only decision board. The package is UNLICENSED.

Import `@internal/decide-board/core` for parsing and projections and
`@internal/decide-board/astro` for the development answers integration. Pass a shared `DecisionReader`, a plan directory, or a provider for either to
`decideBoardIntegration`. Use the same reader or provider for the host board
and index. Providers are called only after HTTP protocol guards pass.

Import `@internal/decide-board/ui` for the Astro board. Pass `reader` (or `decide` and `answers`),
`Section`, `SectionHeader`, `Button`, `SiteIcon` and `localizeLink`. The host
owns the outer page, link mapping, and those presentation components. An
optional `endpoint` overrides `/__admin/answers`. The UI imports the package's
`@internal/decide-board/styles.css` automatically; it is also exported for
explicit consumption. The host supplies the outer section components and CSS custom properties for
surface, text, spacing and motion; the board's grid rules ship in its CSS. The supplied `SiteIcon`
provides checkbox-off, done, external-link, recommended and comments; the host
button supplies save, copy and add icons. No icon files are needed by the package.
Do not import server adapters from browser code or include this UI in production.

For a server-rendered total outside the board, mark its element
with `data-answered-total` and pass its unique HTML ID as `externalTotalId`.
The client refreshes the associated total with the summary after save.
A full write returns `{ ok, saved }`. For a short write the handler also
returns `persisted`, the current stored values for submitted IDs with a
saved answer. The form keeps edits that differ from those values. With a
count-only partial receipt, every draft stays available for retry.
