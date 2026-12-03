# Review layer core

This server-side package stores comments in project-local JSON. It does not modify content or run Git. Node 22.13 or newer is required for the experimental built-in SQLite module. Each document has a SQLite lock file: an immediate transaction serializes synchronous file updates and is released on process termination. Lock acquisition fails after 15 seconds. The lock database is coordination state, not the comment store. Windows behavior has not been validated.

Configure a project with an absolute `root`, a stable `project` identifier, and collection names mapped to root-relative directories. The optional `store` defaults to `src/content/.review` and must remain there or beneath it, outside collections. Threads live at `.review/<project>/<collection>/<document path>/<thread id>.json`; abandoned temporary files are removed by the next writer under that document lock. The CLI takes `list|ask|reply|resolve`, a JSON configuration path, collection, document path relative to the collection, and for writes an input JSON path. Output is JSON. The API exports the same operations and `sourceRevision`, a SHA-256 digest of the UTF-8 source string.

`ask` accepts `{ by, body, anchor }`; `reply` accepts `{ id, rev, by, body }`; `resolve` accepts `{ id, rev, by, status, note }`. `rev` is compared under the document lock. A reply reopens a thread. List results include `anchorState`: a changed source revision is conservatively `outdated`; no relocation is inferred.

An anchor is supplied by a trusted mapping adapter: `{ revision, block: { range, kind, text }, quote: { exact, offset }, raw? }`. Ranges are half-open UTF-16 offsets into the complete source. `quote.offset` is relative to rendered `block.text`; `raw` is `{ range, text }` and is checked against source separately. Component blocks require an explicit `invocation: { range }` association matching the block range. The core validates the recorded boundaries and text but does not prove a rendered-to-source mapping; callers must provide one proven by their renderer. Never infer a component prop association from unique text.

Run the focused checks from the repository root with `node --test packages/review-layer/test/*.test.mjs`. The suite uses synthetic content under this package only.

## Current limitations before integration

The adapter rejects symlinks observed during validation and opens regular files with `O_NOFOLLOW` where Node exposes it, then compares file identity. Node's portable filesystem API does not expose descriptor-relative `openat`/`renameat`, and SQLite independently opens its lock path. A concurrent process able to replace a parent directory between validation and I/O can therefore still escape the configured roots. Do not expose this adapter to untrusted filesystem writers. This needs a reviewed native/OS-specific confined filesystem adapter before C2; Windows confinement and recovery have not been tested.

The SQLite lock and filesystem work are synchronous. Lock contention can block the Node event loop for up to 15 seconds, so the C2 server must use a worker or a nonblocking, cross-process locking/storage adapter; changing to an asynchronous API alone does not make the synchronous database calls nonblocking. Thread JSON rename is the persistence commit point. A coordination cleanup failure after that point does not turn the committed operation into an error.

`listWithDiagnostics` returns the threads and document-scoped diagnostics for empty files. Invalid nonempty JSON is rejected with its filename. Each document's `.gitignore` excludes SQLite coordination files and interrupted temporary writes but not thread JSON.
