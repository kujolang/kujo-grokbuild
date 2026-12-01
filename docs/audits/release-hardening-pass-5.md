# Kujo Cursor release hardening pass 5

The audit covered `kujolang/kujo-cursor` on `main` from `8a5a08a63135287df5aac561166b30ed4f7eccba` through implementation commit `baa48fca63ecd04ab31a2e7a4b1c1e9475e19592`. The baseline passed 34 offline tests on macOS. The prior archive also passed hosted Ubuntu and macOS CI. [Baseline CI run](https://github.com/kujolang/kujo-grokbuild/actions/runs/46287714739).

| ID | Priority | Finding | Fix and evidence |
| --- | --- | --- | --- |
| R5-01 | P1 | When the MCP client notified a roots change, requests awaiting admission could use the previous checkout. | Invalidate pending root queries, drop late replies and recheck the roots generation before dispatch. A stdio regression sends an outdated reply and verifies that the old call is rejected and the next call reports the bound workspace. |
| R5-02 | P2 | The first-run demo always selected PatchBrief, so it failed in a valid custom profile that selected ChangeBucket. | Use the gateway’s ready Ability IDs and retain PatchBrief preference. Integration coverage checks the ChangeBucket receipt and the typed failure in an empty custom profile. |
| R5-03 | P1 | A nonempty file was enough to satisfy either of the two passed release gates. The CLI probe also checked tool names by substring. | Validate the local execution summaries against current dependency pins and require the actual CLI ready state, six-tool inventory and removal. Fixtures reject stale revisions, omitted executions and a replaced tool. |

## Scope and compatibility

| Checklist phases | Evidence reviewed |
| --- | --- |
| 0–2 | Clean starting tree, prior audit, current host transport, Kujo gateway, profile configuration, setup and release scripts. |
| 3–6 | Gateway handshake, discovery, invocation, receipts, warm installation, idle sampling and advertised schema size. Source and executable verifiers retain existing budgets. |
| 7–9 | Stale MCP replies, workspace rebinding, cancellation, transport shutdown, profile errors, concurrent calls and release evidence mismatch. Work already dispatched can complete and retain a receipt. |
| 10–13 | Six existing tool input schemas, profile and receipt contracts, dependency pins, unit and package regressions. The release checks run in CI through the archive test suite. |
| 14–16 | Quickstart, host boundaries, release gate descriptions, no added provider or dependency, and one bounded readiness field. |
| 17–18 | macOS offline verification, official credential-free CLI registration probe and canonical Spec, Eval and ShipCheck checks. |

`kujo_status` adds `ready_ability_ids` alongside the existing count. An MCP roots change can produce `workspace_roots_changed` before dispatch. A demo with no ready local Ability returns `demo_ability_unavailable` and exits nonzero. The configuration and receipt formats, advertised tool schemas, dependency pins and environment variables retain their existing contracts.

The release script checks the structure and pin alignment of the two passed gate artifacts. It does not authenticate summaries as original receipts or treat a successful ShipCheck invocation as release approval. The gate evidence retains the fixture’s failed ShipCheck product verdict. The [original MCP roots contract](https://modelcontextprotocol.io/specification/2025-11-25/client/roots) supports the notification tested here. The desktop host’s emission of that notification remains unverified.

## Performance

Both sequential samples used the same macOS x64 machine, Node v26.12.1, reused pinned runtime and local archives. The code changes start after the handshake. Other local verification was running during the samples, so the timing differences do not establish an improvement or regression. The startup target remains open. [Baseline samples](../../benchmarks/release-pass5-before.json) · [Hardened samples](../../benchmarks/release-pass5-after.json).

| Measurement | Baseline | Pass 5 |
| --- | ---: | ---: |
| Handshake median | 645.55 ms | 488.67 ms |
| Warm discovery median | 91.53 ms | 93.27 ms |
| PatchBrief invocation median | 1,806.85 ms | 1,749.17 ms |
| Receipt lookup median | 81.16 ms | 83.38 ms |
| Warm setup median | 3,021.14 ms | 2,404.22 ms |
| Resident memory at idle | 41,584 KiB | 41,636 KiB |
| Advertised schema JSON | 2,341 bytes | 2,341 bytes |

Neither process accumulated measurable CPU time over the three-second idle interval.

## Verification

- Offline baseline 34/34 and hardened working tree 36/36 on macOS.
- Official Cursor CLI `2026.11.22-e9042b2` reproduced the retained credential-free transcript.
- Canonical Spec validated. Eval passed 4/4 and its manifest verified eight artifacts. ShipCheck reported a passing metadata gate with three warnings and zero errors.
- The production gate still reports nine blocked requirements. Signed-in native desktop execution, effectful approvals, executable parity, startup overhead and authorization remain tracked in [production readiness](../PRODUCTION-READINESS.md).

No upstream repository changes were required.
