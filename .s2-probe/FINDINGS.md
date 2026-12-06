# S2 rendered-selection source positions

High priority, 5 points. The independent reviewer reproduced the original observations and found two false positives in the relocation experiment. This revision is ready for re-review by dm-agency. The Product Owner owns acceptance.

Run from the root of the S2 worktree on mITX with its current Node 22 installation. The script reads installed dependencies from the adjacent Agency main checkout and DevStage current. Pass an absolute path to the DevStage current checkout as the first argument to use another local copy.

```sh
timeout 35s node .s2-probe/probe.mjs
```

[Probe source](probe.mjs), [original observed output](observed.txt) and [revised observed output](observed-revised.txt). The original output is preserved byte for byte. Agency source was at 1089b8a, with Astro 5.11.0, Markdown Remark 6.3.2 and Astro MDX 4.3.0. DevStage current was at 5dcf165 on the local preview branch, with Astro 5.13.7 and Markdown Remark 6.3.6. Source and Markdown configuration for these DevStage measurements had no tracked local edits. No packages installed. All rendering and DOM selection ran in memory. The two real Markdown files use the installed Astro Markdown processors with each host's relevant options, including Agency's parked-links transform. The real Agency MDX article uses Astro's MDX Vite transform and Astro Container to render the existing Quote component. The fixture discards the component's virtual stylesheet import so the SSR module can run in memory. DOM selection uses jsdom Range and Selection. Live routes, browser input behavior and stylesheet effects were outside this probe.

## Measured positions

All ranges are half-open UTF-16 offsets from the start of the complete source file. Both Astro Markdown entry paths and Astro MDX blank out frontmatter with spaces, keeping line endings and code-unit length. Body extraction or UTF-8 indexing would drift.

| Case | DOM selection offset in block | Source result |
| --- | ---: | --- |
| Agency, `file-based-lease-for-parallel-agents.md`, first paragraph | 105 | Block [501,879), selection [606,618) |
| DevStage current, `understanding-devex.md`, smart quotes around “building a developer portal.” | 46 | Block [1975,2370), selection [2021,2051). Raw source uses straight quotes. |
| Agency MDX, `how-to-deal-with-resistance-when-implementing-dev-portal.mdx`, normal paragraph | 122 | Block [827,1495), selection [949,973) |
| Same MDX, `Quote` component, “technical challenge” | 57 in .quote-text | No DOM source stamp. HAST preserves the invocation [1497,1610) and the attribute [1504,1607). Raw source gives one candidate [1560,1579), which does not establish a general DOM-to-prop mapping. |
| Both Markdown hosts, synthetic blockquote with two instances of “same phrase” and more copies in other blocks | 10 and 29 in the inner paragraph | [44,55) and [63,74). Including the opening and closing smart quotes on the first gives [43,56), including straight source quotes. |
| Both hosts, synthetic selection across emphasis | 0 | Three text spans [137,144), [146,152), [154,159). The enclosing source [137,159) includes Markdown delimiters. |
| Both hosts, synthetic entity, ellipsis and escape in one leaf | 7 | Block [164,199) only under the conservative mapper. Raw and rendered code units differ. |
| Both hosts, synthetic CRLF, non-ASCII frontmatter and emoji before selection | 10 | [213,223), with the same start at UTF-8 byte 221. |

## Stale source

Both renderers gave the same results. The stored selection in the synthetic source was [38,49) with two identical phrases in distinct contexts. Inserting a paragraph shifted the original to [56,67) and its complete rendered paragraph still matched. Editing or deleting the original, or reusing its old coordinates in a different context, returned outdated. Two identical paragraphs after the shift returned outdated as ambiguous. The simulated submit path rejected every changed revision and requires a fresh selection. Existing threads use independent relocation and stay readable when outdated.

| Regression | Evidence in both engines | Result |
| --- | --- | --- |
| Two identical rendered paragraphs, one written with `&` and the other with `&amp;` | Two full rendered matches. The literal paragraph maps to [27,38), while the entity leaf yields block-only. | Outdated, ambiguous. The prototype counts both matches before attempting to map either one. |
| Original paragraph deleted, longer paragraph retains its surrounding words | One paragraph contains the entire old paragraph as a substring and that substring maps to source. Zero paragraphs have the same complete rendered text. | Outdated, missing full block context. |
| Entity paragraph is the only full rendered match | One full rendered match. The mapper yields block-only for the entity leaf. | Outdated, no exact source range. |

## Strategy supported by the evidence

1. Stamp positioned blocks in the dev-only render pass. Scope selection to the article and closest supported block. Include the document identity, render revision, block range, DOM-relative UTF-16 offset, exact visible quote and nearby visible text. Match the user-selected occurrence using the range and offset, and verify the reconstructed text against the rendered selection.
2. Reconstruct the text with the host's compiler options and only use parser-positioned leaves that agree with the DOM and full source. Keep a separate raw range and raw slice alongside the rendered quote. One-to-one smart quote substitutions were reversible in the samples. For decoded entities, escapes, sequences collapsed by typography, generated whitespace and syntax-highlighted markup, require a proven mapping per token or use a positioned block for comments. A selection across Markdown markup can support a comment through separate spans. Applying an edit across those spans needs explicit semantics. Cross-block selections were outside this probe.
3. For rich MDX, give the invocation an explicit dev-only block association before offering comments on the component as a whole. A unique source string can help a reviewer inspect the invocation. Rendered props, expressions, generated text, nested components and CSS-generated content make unrestricted raw search unsafe as an automatic locator. The test only establishes the result for this actual Quote component. No MDX host integration exists in DevStage current's observed blog collection.
4. For existing threads use pinned offsets when the revision matches. The tested changed-revision fallback requires exactly one paragraph with identical complete rendered DOM text and a source mapping for the selection at its saved offset within that paragraph. It counts every such paragraph first, including paragraphs that cannot be mapped. Context elsewhere in the paragraph can change while the quote remains intact, in which case this conservative fallback returns outdated. Its search is limited to paragraph text in the rendered article. It does not evaluate CSS visibility, do fuzzy matching or track identity across a deletion followed by an indistinguishable replacement. A retained-base diff could supply additional evidence and remains untested. For pending proposals, compare the raw range and base revision inside the serialized write.

The fixture changes no tracked app source and uses only synthetic mutations. It is an experiment against the current local source and renderers. Independent verification should rerun it in this worktree and inspect the same inputs before any review-core implementation is accepted.
