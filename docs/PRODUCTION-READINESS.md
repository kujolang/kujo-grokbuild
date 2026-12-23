# Production readiness

**Release gate: blocked.** Kujo for Grok Build has a verified signed-in Grok Build Desktop review flow through project registration and a credential-free Grok Build TUI discovery check. See [Grok Build compatibility](GROK-BUILD.md) for the new host’s independent verification scope. Standalone Ability parity passed. Global plugin workspace binding, wider host qualification, and public distribution remain open.

| Gate | Result | Independent evidence or missing input |
| --- | --- | --- |
| Canonical runtime and product behavior | Passed within local test scope | PatchBrief, ChangeBucket, ShipCheck, MCP profiling, MCP manifest validation and a rejected executable Git filter have retained canonical evidence. A successful scan with a failed product gate is verified. |
| Install, reuse and removal | Passed on macOS x64 inside the verified scope | Clean private state pinned HTTPS setup, warm reuse, corrupt asset rejection, safe CLI config round-trip and workspace rebind. No concurrent multi-harness update trial. |
| Native plugin | Blocked | The signed 3.32.24 Desktop build launched in a clean profile after installation and project MCP registration of the final plugin ID. UI automation timed out before an invocation or component activation could be confirmed. An earlier project-scoped receipt came from the pre-rename plugin. [Desktop preflight](../demos/grok-build-desktop-preflight.json) |
| Capability parity | Passed for standalone execution | All 80 standalone routes have successful local receipts, including all 51 Hermes baseline IDs. Two external service contracts are catalog-only. [Standalone Abilities](STANDALONE-ABILITIES.md) · [Foreman Workcell evidence](../demos/foreman-workcell-evidence.json) |
| Effectful approval, Jidoka and governance | Blocked | The public approval command passed decline, confirmation and replay rejection in a PTY. Tests cover expiry and changed inputs, and Workcell completed a real local Docker run through Colima. Native interactive approval and governed Desktop completion remain unqualified. [Terminal approval evidence](../demos/terminal-approval-evidence.json) |
| Ecosystem integration | Partial | 85 agents, 136 skills, 44 registered workflows and five factory setup paths are discoverable. Ten specialist projections are packaged. Live installation/execution across external services and factory teams remains open. |
| Startup budget | Passed for the measured launcher overhead | Across 24 paired warm launches, the integration added a median of 57.85 ms over a minimal Node stdio response. 23 of 24 pairs stayed below 100 ms. Grok Build UI startup and isolated receipt-generation time remain unmeasured. [Paired startup evidence](../benchmarks/grokbuild-startup-overhead-macos-x64.json) |
| Compatibility | Partial | macOS x64 CLI and canonical local MCP tests. Models, other architectures, remote and cloud usage and live cross-harness coexistence remain open. |
| Demonstrations | Partial | Credential-free checkout failure and repair, local canonical receipts and real CLI registration. Visual/Lens, software factory, native interaction, and a live portable cross-harness handoff remain open. |
| Release distribution | Held | Package, checksums, provenance and submission draft prepared. Marketplace listing, screenshots, website integration, Kennel enrollment and public release require the unmet gates and authorization. |

## Required external validation

An authorized operator with an interactive Grok Build Desktop profile must run the native installation, root negotiation, tool permission, slash command, skill, subagent, hook and update/removal matrix. Full model, factory and hosted agent testing needs the corresponding explicitly authorized credentials, model budget and execution environment. The CLI probe alone cannot qualify native execution. Marketplace publication requires permission to change distribution visibility and submit.

## Remaining acceptance work

| Gate | Missing verification |
| --- | --- |
| Native Desktop execution | Complete a final-ID invocation in the signed Desktop build and independently export the resulting receipt. |
| Effectful approvals | Verify the host's permission boundary and a governed Desktop workflow to completion. |
| Interactive host matrix | Exercise native commands, skills, specialists, lifecycle behavior and update/removal across supported builds and the targeted OS matrix. |
| Factory integration | Qualify all five factory setup, approval and execution paths. The local Software Factory offline doctor currently stops before readiness because its checkout lacks dependencies. |
| Cross-harness coexistence | CMD and OpenCode survived a Grok install, review and removal probe with unchanged configuration digests and successful receipts. Pi, Hermes, update isolation and portable handoff remain open. [Coexistence evidence](../demos/cross-harness-coexistence-evidence.json) |
| Flagship demonstrations | Retain native Desktop, Lens, factory, cross-harness and first-use walkthrough evidence. |
| Distribution authorization | GitHub release preparation is authorized. The repository is private, and public visibility and Marketplace submission remain separate decisions. |

[Local acceptance](../demos/local-evidence.json) · [Grok Build TUI](../demos/grok-cli-evidence.json) · [Desktop review](../demos/grok-build-host-evidence.json) · [Checkout fixture](../demos/checkout-evidence.json) · [Benchmark](../benchmarks/macos-x64.json).


The machine-readable [release gate manifest](../manifests/release-gates.json) drives `npm run release:check`. The maintainer authorized v0.1.1 as a GitHub-only developer source release with the same seven checks deferred as in v0.1.0. The production check continues to report those open checks. Package builds and CI continue to run independently.

See the [hardening audit archive](audits/README.md) for prior verification and performance evidence.
