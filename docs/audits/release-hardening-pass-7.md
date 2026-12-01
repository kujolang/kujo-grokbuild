# Kujo for Grok Build release hardening pass 7

Reviewed `kujolang/kujo-cursor` on `main` from `90fbd747ac78c3eeb161934b33de0db7a138b0ef` through implementation commit `2ecb65d8ede20848c735695504ff4c0f1b87cbf3`. The checkout started clean. The plugin exposes a six-tool local MCP gateway backed by Kujo 1.10.0 and the pinned canonical Ability pack for PatchBrief, ChangeBucket, and ShipCheck.

The original 39 tests passed on macOS 26.6.2 x86_64 with Node 26.12.1. The baseline format check passed. The production release check exited 1 with nine blocked gates. No host sign-in or paid inference was used.

## Findings and fixes

| ID | Priority | Finding and evidence | Fix and regression coverage | Status |
| --- | --- | --- | --- | --- |
| R7-01 | P0 | Host admission checked directory identity, while Git separately chose a working tree. An empty `.git` directory could be bound. A redirected working tree could pass host identity checks. | Setup and dispatch ask Git for its actual top-level path in a restricted environment. Invalid setup fails, and a drifted binding returns `repository_root_mismatch` before invoking an Ability. Tests cover both conditions and successful execution after restoring configuration. | Fixed |
| R7-02 | P0 | A path-only receipt could appear in an MCP session for a replacement checkout because legacy envelopes skipped checkout identity comparison. | Require the current checkout digest for MCP lookup and listing. Test a valid legacy envelope with intact digests. The terminal still exports its original bytes. | Fixed |
| R7-03 | P0 | Registration accepted malformed UTF-8 and could write a configuration beyond its own read budget. A subsequent update or removal could then fail. Plugin update also read the manifest separately from its initial size and file-type check. | Read bounded owned files without following the final symlink, and recheck the opened file after reading. Reject malformed UTF-8. Near 1 MiB, compact formatting preserves unrelated settings when they fit. When the merge cannot fit, leave the original bytes intact. Tests cover invalid bytes, oversized merges, and compact install/remove. Workspace setup also checks its serialized file before publication. | Fixed |
| R7-04 | P1 | A malformed message sharing the pending roots ID could settle negotiation ahead of a valid response. | Accept only result-only root arrays and error-only JSON-RPC errors as responses. Tests exercise malformed messages followed by valid roots and a genuine error. | Fixed |
| R7-05 | P1 | A runtime that exited successfully with invalid result shape could lose the invocation ID or reach the MCP handler as an ambiguous response. Runtime identity was rechecked before execution, while other Kujo entry points could dispatch after asynchronous checks without the same recheck. | Validate worker UTF-8 and result shape, preserving the invocation ID on `worker_invalid_result`. Recheck runtime identity before inspection, metadata dispatch, and receipt export. The hook's empty-object result remains valid. Tests cover four wrong result shapes and run the existing replaced-runtime fixture. | Fixed |
| R7-06 | P1 | The source verifier held one directory handle per recursion level. Cache integrity verification could hit file-descriptor limits on a deep tree. | Traverse pending directories iteratively and close each iterator before descending. At most one directory iterator per tree stays open. Existing verified-package and modified-source tests exercise the same digest and admission rules. | Fixed |
| R7-07 | P1 | Status and Doctor constructed readiness records for 369 catalog rows even though only three had local bindings. | Skip construction for non-local rows and skip the readiness loop when execution is unavailable. The same canonical readiness calculation and ordering serve the remaining rows. Exact before/after Status output matched. | Fixed |

## Coverage

| Skill phases | What was checked |
| --- | --- |
| 0–2 | Clean Git baseline, native manifest and launcher, bootstrap, workspace bindings, host and Kujo paths, release checks, dependency pins, generated catalog, and existing audit records. |
| 3–6 | Warm Status benchmark, source scan resources, tool schema budget, paged progressive discovery, compact receipt summaries, replay and cancellation semantics. |
| 7–9 | Git checkout drift, stable configuration snapshots, scoped receipts, malformed roots, worker result validation, output limits, install locks, atomic publication, and cancellation behavior. |
| 10–13 | MCP schemas, CLI registration and removal, package identity, version pins, reproducible archives, existing CI matrix, and behavior-based regressions. |
| 14–16 | Setup, configuration, evidence, threat model, testing, plugins, agent guidance, generated manifests, and retained historical demo evidence. No removal was justified. |
| 17–18 | Implemented and tested changes locally, ran the isolated official CLI probe, verified the release artifact, and checked the existing release policies. |

## Performance

Nine alternating warm MCP Status calls per revision and workload used matching pinned runtime bytes and the same disposable environment. The bound fixture used the Ship profile and retained pinned sources. The unbound fixture had no private workspace state. Values include host, worker, and validation wall time.

| Workload | Baseline median and range | Candidate median and range |
| --- | --- | --- |
| Bound | 202.70 ms (188.42–242.56) | 168.13 ms (147.20–245.21) |
| Unbound | 119.54 ms (97.67–136.04) | 74.57 ms (63.43–84.94) |

The unbound sample medians differ by 44.97 ms. Bound ranges overlap. The sample describes this machine only. The advertised tool list stayed at 2,341 bytes. Status result JSON stayed at 482 bytes for the bound fixture and 347 bytes for the unbound fixture. No new package or runtime dependencies were introduced. Native startup, worker RSS, and model-token usage were unmeasured in this pass.

## Compatibility and release limits

Plugin and tool IDs, schemas, profile semantics, canonical definitions, dependency pins, environment variables, and stored envelope and workspace formats remain compatible. Legacy receipt access moves to terminal export when the current checkout identity cannot be proved. Setup refuses invalid Git roots, and dispatch refuses redirected roots. Host configuration must fit the existing reader limits. The installer may compact otherwise valid JSON. No migrations or cross-repository modifications are required.

P0 release work remains for global Desktop workspace binding and effectful approvals. Project registration remains the verified Desktop path. Broader host qualification, executable parity, factory verification, and startup budget remain open. Git root checks reduce misbinding before dispatch. They leave the documented trusted-operator filesystem race between final admission and execution. [Production readiness](../PRODUCTION-READINESS.md) · [Threat model](../THREAT-MODEL.md).

## Verification receipt

- `npm run format:check`, `kujo format --check scripts/release_gate.kujo`, and `git diff --check` passed.
- Baseline `npm test` passed 39 tests. Candidate `KUJO_CURSOR_OFFLINE_ARTIFACTS=<verified source archives> npm test` passed 43 tests with the matching local runtime. This run exercised the actual canonical pack.
- `node tests/cursor-host.mjs "$HOME/.local/bin/cursor-agent" <report>` passed for the official legacy CLI 2026.11.22-e9042b2, including ready registration, six tools, and removal.
- `../spec/scripts/spec validate docs/cursor-release.spec.yml --json` passed. `kujo run ../eval/main.kujo run docs/release-eval.json --output-dir <run> --artifact-checksums --json` passed four checks. `kujo run ../eval/main.kujo verify-manifest --output-dir <run> --json` verified eight files. `shipcheck scan --dir "$PWD" --format json` passed its metadata gate with three warnings and zero errors.
- `npm run release:check` still reports nine blocked gates. No production release or new signed-in Desktop test was run.
- `npm run lint` passed the package and static checks. The committed archive rebuilt byte-identically, verified with `shasum -a 256 -c SHA256SUMS`, and passed all 43 tests after extraction with the verified offline source archives.
