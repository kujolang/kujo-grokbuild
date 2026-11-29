# Kujo Cursor repository hardening

Repository `kujolang/kujo-cursor`, branch `main`. Starting code `494bb3a7d2af3775401d491cdf771fea4c5eb953`. Hardened implementation `f19879b` and release gate `7cbf5f4`. The native Cursor package delegates to the pinned Kujo runtime, canonical Ability registry, and canonical PatchBrief, ChangeBucket, and ShipCheck. Existing checkouts and dependency pins were read for verification.

## Baseline

The clean starting tree passed 22 tests with the preloaded pinned archives. The isolation fixture proved local execution for the three review bindings. The release candidate had CLI schema evidence, with native desktop execution unqualified. The public gateway exposed the six schemas in 2,340 JSON bytes. The benchmark comparison below repeats the same fixture and methodology on the same Mac using preloaded archives.

## Findings and fixes

| Priority | Finding | Verified change |
| --- | --- | --- |
| P0 | Workspace consent was keyed by path. Replacing the checkout or .git directory could preserve an old binding. | The operator binding now includes both directory identities. Explicit setup is required for previous bindings and replacements at the same path. The regression fixture checks both denial and restoration of the original checkout. |
| P0 | The gateway retained the previously hashed runtime path for the lifetime of the MCP connection. A replacement at that path could remain eligible. | Check the verified binary identity on calls and reverify when it changes. The test swaps an isolated binary and checks that the replacement is rejected. |
| P0 | Parallel tool calls and immediate requests could reuse an outstanding JSON-RPC ID. | Reject overlapping IDs without resolving the original request. Test that the valid call still receives its result. |
| P0 | Wire-size checks counted the inner tool string. The framed response may be larger after escaping. | Apply the response budget to the escaped tool text and pause input consumption under stdout backpressure. |
| P1 | Operators had to locate receipt files manually to get full verified evidence. | Add the local receipt export command. The tests verify exact bytes, historical access after disable, and rejection of a damaged envelope. |
| P1 | Routine discovery reads workflow details regardless of the selected operation. | Load a compact generated discovery projection. Exact Inspect retains the full committed operation contract. The package test checks projection equality against the source catalog. |
| P1 | The documented production gate had no executable entry point. | Add `npm run release:check`. It checks the committed evidence paths and returns nonzero with named blockers. |
| P2 | README lacked the ecosystem badges and a clear first-run and evidence workflow. | Add monochrome badges, copy-ready local setup and export commands, and scope each capability to its actual evidence. |

## Audit coverage

| Phases | Reviewed |
| --- | --- |
| 0–2 | Structure, CLI and schema entry points, dependencies, full baseline and setup/gateway logic. |
| 3–6 | Per-call runtime hashing and stat checks, catalog parse footprint, worker bounds, late schema loading, wire limits, and model-visible tool enumeration. |
| 7–9 | Runtime changes, configuration migration, path identity, process admission, audit persistence, concurrent request IDs and transport backpressure. Already admitted reads can still finish after cancellation. |
| 10–13 | Existing MCP interfaces, pinned supply chain inputs, deployment configuration, packaged regression fixtures and Linux/macOS CI. |
| 14–16 | README, commands, install and evidence documentation, release check feedback, and scope of existing artifacts. Historic fixture evidence and test drivers remain required. |
| 17–18 | Implemented the verified fixes and repeated package, contract, host smoke and performance checks. |

## Performance

| Measurement | Baseline | Hardened |
| --- | ---: | ---: |
| Discovery JSON read | 270,164 bytes | 116,332 bytes |
| Warm discovery median | 53.24 ms | 44.91 ms |
| Local handshake median | 132.65 ms | 129.13 ms |
| PatchBrief invocation median | 785.00 ms | 708.60 ms |
| Idle resident memory | 41,220 KiB | 41,328 KiB |
| Advertised schema bytes | 2,340 | 2,340 |

These small-sample wall times include system variability. The reduced discovery file size is deterministic. The measured handshake remains above the 100 ms target. [Before samples](../../benchmarks/hardening-before.json) · [After samples](../../benchmarks/hardening-after.json)

## Compatibility and release

The wire method and tool names remain compatible. The setup file advances to v2 and requires explicit rebind. The receipt format remains unchanged, with original bytes available via the new CLI command. Runtime checks narrow which changed binaries can execute. Dependency and provider requirements remain as documented.

The signed official Cursor desktop 3.32.10 workbench opened with a local plugin copy and disposable profile. The signed-out smoke did not establish native registration or execution. The CLI direct-registration probe remains separate. No Kujo dependency repository changes were required. [Desktop evidence](../../demos/cursor-desktop-smoke.json)

| Remaining priority | Open gate |
| --- | --- |
| P0 | Signed-in native host registration, workspace roots, tool permissions and a canonical invocation. |
| P0 | Effectful canonical approvals, expiry, one-use consumption and executable capability parity. |
| P1 | Full compatibility and cross-harness matrix, live factory paths and flagship demonstrations. |
| P1 | Startup budget and signed-host cost measurements. |
| P1 | Distribution authorization after the production gates pass. |

## Verification receipt

- `npm run format:check` and `kujo format --check scripts/release_gate.kujo`.
- `KUJO_CURSOR_OFFLINE_ARTIFACTS=<pinned archives> npm test` from the clean extracted package.
- `node scripts/package.mjs` twice and `shasum -a 256 -c SHA256SUMS` from inside the dist directory.
- `node tests/cursor-host.mjs <official CLI binary>` from the extracted package.
- `npm run release:check` returns exit 1 with the unmet gates. The package suite independently checks the expected exit code and JSON result.
