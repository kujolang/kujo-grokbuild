# Kujo Cursor release hardening pass 6

Audited `kujolang/kujo-cursor` on `main` from `fa590641d0684eac405713b513a25806f3c3b3c2` through implementation commit `99ad7888895c62909036d21abc90912fd56f678e`. The target is the local Cursor integration backed by the pinned Kujo runtime and canonical Ability repository-review pack. The baseline passed all 36 local offline tests. Both platform jobs in the previous hosted run ultimately passed. [Baseline CI](https://github.com/kujolang/kujo-grokbuild/actions/runs/46288758190).

| Finding | Priority | Evidence and resolution |
| --- | --- | --- |
| Canonical failures without a receipt could crash the worker. | P0 | The pinned runtime returned an integer from `has_key`. Comparing it to a boolean let the worker access a missing receipt field. Reproduced against the baseline using an existing preflight audit record. The fixed worker returns `ability_audit_failed` and the invocation ID, preserves the existing audit record, and produces no receipt. |
| Moving or deleting a checkout prevented operators from disabling the old binding or exporting its receipts. | P0 | Both commands required a live Git directory before resolving retained state. Operator commands now resolve the stored canonical path, prefer it if the path has become an alias for another checkout, and preserve the existing receipts. The fixture confirms the old binding remains disabled after the original checkout returns. |
| Concurrent observation hooks could exceed the store limit. | P0 | Each worker counted entries before publishing independently. An advisory lock now covers the count and publication, with a 250 ms acquisition deadline. Four fixture hook processes contend for one remaining slot. An additional event at capacity leaves 10,000 entries. The adapter also requires an absolute workspace root, rejects malformed UTF-8, and rechecks its verified runtime before spawning the worker. [Cursor hook input contract](https://cursor.com/docs/hooks). |
| Inspection reported different readiness fields depending on whether the canonical adapter was available. | P2 | Live local inspection now exposes the same `availability.ready` accessor as fallback inspection. Regressions check ready, profile-disabled, and integrity-failed cases. Discovery labels its lightweight check as `entry_presence`; it still avoids hashing source trees. |

## Review coverage

| Checklist phases | Scope |
| --- | --- |
| 0–2 | Clean baseline, plugin and shell entry points, host routing, setup, private state, and Kujo worker contracts. |
| 3–6 | Six schemas, targeted discovery, inspection payload, evidence output, observer latency, and replay guidance. Development and release workflows stay credential-free. |
| 7–9 | Canonical preflight rejection, retired checkout state, path aliasing, source integrity, hook admission, locking and atomic publication. |
| 10–13 | Additive API changes, stable release and dependency pins, intact receipt/configuration schemas, and repeatable archive integration coverage. |
| 14–16 | Evidence, uninstall, user guide, lifecycle, and release docs. Reviewed generated manifests and the optional host overlays. No removals justified. |
| 17–18 | Reproduced the baseline worker failure, verified typed recovery with canonical dependencies, and ran offline checks and the credential-free host probe. |

## Performance and compatibility

On macOS x64 with Node v26.12.1, ten alternating calls per version spawned the observer for an opted-in disposable checkout. Each used a fresh session identifier, the same pinned runtime and workspace, and the same small observation directory. All 20 events were retained. Baseline median was 412.49 ms (396.33–495.35 ms) and revised median was 409.19 ms (400.86–456.05 ms). The overlapping ranges establish no latency improvement. Native Cursor startup overhead was outside this measurement.

Advertised schema JSON stayed at 2,341 bytes. Parsed JSON for a targeted PatchBrief discovery increased from 436 to 471 bytes and local inspection increased from 2,274 to 2,652 bytes. These additions describe readiness on demand. The six input schemas, profile selection, dependency pins, receipt and config formats, and environment variables retain their existing contracts. The advisory lock file is outside the observation directory and uses the runtime's existing private-file lock primitive. Hook timeout or lock contention can omit an observation.

## Verification

- `KUJO_CURSOR_OFFLINE_ARTIFACTS=<pinned archives> npm test` on baseline and candidate. The baseline passed 36 tests and the candidate passed 38, including the two new test cases and expanded cap and readiness assertions.
- `npm run format:check`, `kujo format --check scripts/release_gate.kujo`, and `git diff --check`.
- `../spec/scripts/spec validate docs/cursor-release.spec.yml --json` validated. Eval ran `docs/release-eval.json` with `--artifact-checksums`; four checks passed and `verify-manifest --output-dir <run>` verified eight files. `shipcheck scan --dir "$PWD" --format json` passed its metadata gate with three warnings and zero errors.
- `node scripts/package.mjs` twice, `shasum -a 256 -c SHA256SUMS`, and the offline tests from the extracted archive. The official `tests/cursor-host.mjs` probe exercises CLI registration, inventory, and removal.
- `npm run release:check` still reports nine blocked gates. Signed-in desktop execution and effectful approvals remain P0. Executable parity, broader host and lifecycle verification, and the startup budget remain open. [Production readiness](../PRODUCTION-READINESS.md).

No upstream changes were required.
