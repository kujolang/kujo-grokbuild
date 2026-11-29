# Kujo Cursor release hardening pass 2

Repository `kujolang/kujo-cursor`, branch `main`. Baseline `4851ee76273dc41250aeb096aa5fd1d327b6bf17`. Source integrity implementation `0d395be`. Receipt, protocol and release gate changes `a4d9e32`. The initial implementation and earlier audit remain available in [pass 1](repository-hardening.md).

## Baseline

The starting suite passed 26 tests. It covered clean setup, pinned downloads, runtime replacement, MCP requests, three canonical Ability bindings and receipt digests. Source bundles were checked on download. During execution, source readiness depended on the existence of the canonical entry files. The native desktop evidence ended at discovery followed by Cursor's MCP client-creation timeout.

## Finding ledger

| ID | Priority | Finding | Evidence and action | Status |
| --- | --- | --- | --- | --- |
| R2-01 | P0 | A changed cached dependency could still run and report the pinned source revision. | Precompute the extracted regular-file tree digest from the pinned archive. Verify contents on install, reuse planning, readiness and local dispatch. The integration test changes a non-entry dependency and checks denial plus recovery. | Fixed |
| R2-02 | P0 | An incomplete release manifest could pass when every remaining row was marked passed. | The Kujo gate requires the 11 release IDs. A fixture removes the native gate while marking all other rows passed and verifies failure. | Fixed |
| R2-03 | P1 | A broken receipt could stall pagination at an unusable cursor, and malformed content could become a generic worker failure. | Preserve the native directory cursor and terminal null, and return an item-specific format diagnostic. Tests advance beyond a malformed entry and check corruption handling. | Fixed |
| R2-04 | P1 | A receipt could be larger than the reader's limit, or leave callers without an execution reference when publication failed. | Check serialized size before publication and retain the invocation ID in the failure response. New envelopes also record a checkout identity digest. Existing envelope versions remain readable. | Fixed |
| R2-05 | P1 | Closing MCP input could leave pending workspace admission alive. | EOF cancels pending jobs and settles roots lookup. The regression closes stdio before answering the workspace query and checks that no tool response follows. | Fixed |
| R2-06 | P2 | Key reordering or Node upgrades could make a Kujo-owned CLI registration appear foreign. | Match its structural ownership and update the runtime path on explicit registration. The fixture proves round-trip behavior and preserves unrelated server entries. | Fixed |
| R2-07 | P0 | Native desktop connection remains blocked. | Cursor detected the server and timed out during its own client-creation step. The existing independent launcher proof remains valid. Signed-in follow-up is pending. | Open, existing finding |

## Review coverage

| Checklist phase | Scope and result |
| --- | --- |
| 0–2 | Re-read setup, Unix launch, manifests, CLI, Kujo worker, packaged fixtures, CI and existing gate evidence. Reused the source entry table across setup and host. |
| 3–6 | Measured startup, discovery, invocation, workspace receipt reads, and warm setup. The gateway still advertises six tool schemas. Ordinary discovery keeps the cheap structural presence check. |
| 7–9 | Checked cache replacement, malformed receipt behavior, process exit semantics, atomic receipt publication, MCP in-flight admission and CLI config edits. The existing host-owned path race and admitted-read cancellation limits still apply. |
| 10–13 | Preserved the six MCP method names, receipt envelope and setup formats. Added tree provenance and regression cases across the real installer and stdio. Release validation requires its full manifest. |
| 14–16 | Updated onboarding and recovery guidance. Preserved canonical contracts, generated catalogs, prior test evidence and the optional observer. Runtime and release scripts still have separate dependency scopes. |
| 17–18 | Verified regressions, pinned trees, reproducible packaging, local CI and the official CLI probe. Signed-in desktop execution remains pending user access. |

## Performance

Sequential local runs used the same Intel Mac, Node version, fixture, and preloaded pinned archives. Startup and invocation include process and system variability. Integrity verification intentionally reads the source trees before execution. The startup target remains open. [Before](../../benchmarks/release-pass2-before.json) · [After](../../benchmarks/release-pass2-after.json).

| Metric | Baseline | Pass 2 |
| --- | ---: | ---: |
| Startup handshake median | 145.99 ms | 193.49 ms |
| Warm discovery median | 53.50 ms | 71.92 ms |
| PatchBrief invocation median | 831.63 ms | 1179.40 ms |
| Receipt lookup median | 47.28 ms | 63.30 ms |
| Warm setup median | 610.56 ms | 672.99 ms |
| Advertised schema JSON | 2,340 bytes | 2,341 bytes |

## Security and compatibility

The new digests detect accidental cache modification and prevent execution with false dependency provenance. The cache and app still run under the trusted operator account. Active mutation between the final verification and use of a file remains outside that boundary. No external service credentials were used and no upstream repository changes were required.

Pinned archive URLs and checksums remain compatible. Existing intact caches pass the stronger check. Workspace configuration and prior receipt envelopes remain readable. The only tool schema adjustment expands the receipt pagination cursor to accept entries up to the filesystem filename bound. An existing CLI fallback remains usable after a deliberate registration refresh.

## Verification receipt

- Baseline and final `KUJO_CURSOR_OFFLINE_ARTIFACTS=<pinned assets> npm test`.
- `npm run format:check`, `kujo format --check scripts/release_gate.kujo`, and `git diff --check`.
- `python3 scripts/pin-source-trees.py <pinned assets>` reproduced the committed pin file.
- `node scripts/package.mjs` reproduced the archive and checksums. The test suite ran from the extracted package.
- `node tests/cursor-host.mjs <official CLI>` reproduced direct tool registration and removal.
- `npm run release:check` returned exit 1 with the outstanding gates. The missing-gate fixture proved a manifest with missing criteria also fails.

## Remaining work

P0 remains signed-in native desktop connection and execution, effectful approvals, and executable parity. P1 includes the startup budget, live factory workflows and cross-harness coexistence. The release check and [production readiness report](../PRODUCTION-READINESS.md) retain the full gate list.
