# Kujo Cursor release hardening pass 3

Repository `kujolang/kujo-cursor`, branch `main`. Baseline `39e195b7c4f8e98b8157eca948d2fbaa7a7b76b1`. Operator lifecycle and dispatch changes `e77843f`. Source verification and packaged CI changes `2cf2456`. [Previous pass](release-hardening-pass-2.md).

## Baseline

The starting suite passed 29 checks. Pass 2 verified cache integrity, receipt recovery and local MCP cancellation. The desktop evidence still stopped at native registration followed by the Cursor IPC timeout. The release check remained blocked.

## Findings

| ID | Priority | Finding | Action and evidence | Status |
| --- | --- | --- | --- | --- |
| R3-01 | P0 | Execution could use a workspace binding or runtime snapshot read before a potentially slow source check. | Recheck workspace consent and the pinned runtime immediately before dispatch. The fixture proves that a changed or revoked binding fails revalidation. The observer also checks consent after resolving its runtime. | Fixed within the trusted local operator model |
| R3-02 | P1 | Local core plugin upgrades required moving the live copy before a replacement had been staged or verified. | Added a locked update command with a staged replacement and a retained previous folder. The fixture verifies the backup, refuses a foreign manifest, and checks lock contention. | Fixed for the core plugin |
| R3-03 | P2 | Repeating a workspace disable failed and left empty archive directories. | Return a successful no-op and remove the empty staging folder. Test a second disable and confirm receipt export still works. | Fixed |
| R3-04 | P1 | CI checked the archive listing and tested the repository checkout. | Extract and test the archive itself on both platforms. Include nested audit documents in link checks. | Fixed |
| R3-05 | P1 | Source verification issued an extra EOF read per file and hashed files serially within each tree. | Read the opened size, recheck metadata, and hash in batches of four with bounded buffers. Preserve path ordering, total byte limits and fail-closed digests. Existing cache modification regression tests still run. | Fixed |
| R3-06 | P0 | Native desktop connection still needs a signed-in Cursor test. | Retain the observed IPC timeout and independent launcher evidence. | Open, existing finding |

## Review coverage

| Checklist phase | Scope |
| --- | --- |
| 0–2 | Re-read setup, receipt and observer flows, product manifest, runtime and source admission, existing audits and CI. Extracted the component copy code so install and update share the same payload. |
| 3–6 | Measured handshake, discovery, invocation, receipt reads and warm setup. Kept the same six advertised schemas and payload shape. Added an optional benchmark runtime reuse mode where disk or network makes a fresh runtime install impractical. |
| 7–9 | Reviewed locks, staged swaps, revocation, runtime replacement, read bounds, receipts, and observer behavior. Backup remains recoverable outside the scanned directory if interrupted. |
| 10–13 | Preserved the MCP contract and workspace and receipt formats. Added the update command and an additive disable result field. Release CI exercises the actual archive. |
| 14–16 | Updated operator commands and diagnostics. Retained prior evidence and optional agent and observer packages. |
| 17–18 | Covered changed behavior with fixtures and packaged checks. Interactive host verification remains pending. |

## Performance

Both benchmark runs used the same Intel Mac, fixture, Node version and preloaded assets. An initial full cold runtime extraction hit the local disk limit. The matched rerun reused the same fingerprint-verified runtime for both candidates. The startup target remains below the measured startup time. Timings are descriptive and contain process and machine variability. [Baseline samples](../../benchmarks/release-pass3-before.json) · [Pass 3 samples](../../benchmarks/release-pass3-after.json).

| Measurement | Baseline | Pass 3 |
| --- | ---: | ---: |
| Startup handshake median | 180.87 ms | 148.05 ms |
| Warm discovery median | 57.09 ms | 49.64 ms |
| PatchBrief invocation median | 990.32 ms | 895.69 ms |
| Receipt lookup median | 43.70 ms | 43.06 ms |
| Warm setup median | 524.13 ms | 545.75 ms |
| Advertised tool schemas | 2,341 bytes | 2,341 bytes |

## Compatibility and limitations

Existing workspace and receipt formats, dependency pins, and MCP schemas are unchanged. Plugin update uses portable rename operations and a local lock. It is possible for an interrupted update to leave the installed path temporarily absent and the previous copy in a backup. No exception changes the external account or Cursor settings. As with pass 2, a same-operator process can still mutate files after the final check. No upstream changes were needed.

## Verification

- `KUJO_CURSOR_OFFLINE_ARTIFACTS=<pinned archives> npm test` at baseline and from the rebuilt archive. The first extracted run hit the local disk limit when copying a runtime fixture. The fixture now requests a copy-on-write clone where supported and still modifies only its own copy.
- `npm run format:check`, `kujo format --check scripts/release_gate.kujo`, and `git diff --check`.
- Deterministic package rebuild, `shasum -a 256 -c SHA256SUMS`, and the official Cursor CLI probe on the extracted candidate.
- `npm run release:check` remains nonzero as expected. Signed-in desktop execution, approvals, executable parity and remaining qualification requirements stay open.
