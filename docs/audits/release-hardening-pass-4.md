# Kujo Cursor release hardening pass 4

Repository `kujolang/kujo-cursor`, branch `main`. Starting commit `06657d555a7fe9eb47b32177249ca81d20e33b03`. Runtime and archive verification `cd03104`. Release output, receipts and transport `407377a`. [Previous pass](release-hardening-pass-3.md).

## Baseline

The starting suite passed 28 checks on this Mac. The runtime replacement test and its parent failed because the runtime copy hit the local disk limit, despite the clone request. The previous commit's macOS and Linux CI passed. The native desktop IPC timeout and signed-in execution gate remained open.

## Findings and fixes

| ID | Priority | Finding | Change and verification |
| --- | --- | --- | --- |
| R4-01 | P0 | A new checkout bound to a previously used path could receive historical MCP receipts for the previous checkout. | Compare the stored checkout identity digest for MCP reads and revalidate the binding before dispatch. The fixture replaces .git, confirms exact lookup and listing scope, and verifies that authorized local export still reads the historical receipt. |
| R4-02 | P0 | Runtime candidate hashing could read files with a different length. Offline setup copied an archive before checking its expected size. | Verify the exact byte length, digest and stable opened-file identity. Check offline archive length before its staged copy. Test exact bytes, wrong lengths, wrong digests, linked inputs and edited runtime replacement. |
| R4-03 | P1 | Package builds wrote directly to release paths and followed a linked output directory. Concurrent builds could interleave provenance with another archive. | Require a real dist directory, reject invalid version paths, hold a build lock and publish checksums after staging. Tests prove linked output stays untouched and a held lock is respected. |
| R4-04 | P1 | Losing the MCP stdout reader could terminate Node with an unhandled write error. | Close input and cancel pending admission when stdout reports a broken pipe. The regression closes the output reader and verifies a clean exit. |
| R4-05 | P2 | The runtime replacement regression depended on allocating a full binary copy. | Pin a tiny executable in a disposable plugin fixture. It forwards the first verified call to real Kujo. Replace only that fixture and verify that runtime admission fails. |

## Review coverage

| Checklist phases | Applied scope |
| --- | --- |
| 0–2 | Reviewed the local capability runtime, release layout, dependencies, fixture setup and previous host evidence. The baseline exercised actual packaged behavior. |
| 3–6 | Compared startup, discovery, invocation, receipt lookup and warm setup. Retained six tool schemas and compact MCP results. Runtime hashing streams bounded measured bytes. |
| 7–9 | Checked stream close, receipt scoping, typed failures, staged packaging, lock contention and shutdown. |
| 10–13 | Preserved public commands and schema shapes. Added runtime length pins derived from checksum-verified archives and tests for packaging boundaries. |
| 14–16 | Updated provenance, evidence and release instructions. Prior compatibility fixtures and host evidence still support current gates. |
| 17–18 | Rebuilt and tested the archive, verified committed pins and ran Cursor CLI registration. Signed-in desktop testing remains pending. |

## Compatibility and security

The runtime version, archive checksums, receipt envelope and MCP tool schema shapes remain unchanged. New pins record runtime length. Historical MCP receipts retain path-only behavior when the old envelope has no checkout digest. Local export retains full workspace history for the operator. Artifacts use staged per-file publication. Consumers verify checksums to detect any interrupted multi-file publication. No upstream repository changes were needed.

## Performance

Sequential samples used the same fixture, Node, verified reused runtime and local pinned archives. The changed host verifier begins after the handshake. Handshake differences indicate system variation, so the wall-time changes are descriptive. The startup budget remains open. [Baseline](../../benchmarks/release-pass4-before.json) · [Pass 4](../../benchmarks/release-pass4-after.json).

| Measurement | Baseline | Pass 4 |
| --- | ---: | ---: |
| Startup handshake median | 311.68 ms | 241.81 ms |
| First discover call | 611.87 ms | 407.94 ms |
| Warm discovery median | 93.26 ms | 87.21 ms |
| PatchBrief invocation median | 1801.56 ms | 1507.67 ms |
| Receipt lookup median | 84.89 ms | 79.06 ms |
| Warm setup median | 1496.71 ms | 1137.96 ms |
| Advertised schema JSON | 2,341 bytes | 2,341 bytes |

## Verification

- Baseline and final `KUJO_CURSOR_OFFLINE_ARTIFACTS=<pinned archives> npm test`.
- `python3 scripts/pin-source-trees.py <pinned archives>` reproduced the committed manifest.
- `npm run format:check`, `kujo format --check scripts/release_gate.kujo`, and `git diff --check`.
- Reproducible `node scripts/package.mjs`, checksum verification and full test run from the extracted candidate.
- `node tests/cursor-host.mjs <official Cursor CLI>` reproduced the CLI transcript.
- `npm run release:check` correctly left the release gate blocked.

## Remaining work

Signed-in desktop execution and the existing Cursor IPC timeout are P0. Effectful approvals, executable parity and the remaining host matrix also remain open. Startup and release authorization stay tracked in [production readiness](../PRODUCTION-READINESS.md).
