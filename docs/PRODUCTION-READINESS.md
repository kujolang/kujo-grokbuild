# Production readiness

**Release gate: blocked.** Kujo for Grok Build has a verified signed-in Grok Build Desktop review flow through project registration and a credential-free Grok Build TUI discovery check. See [Grok Build compatibility](GROK-BUILD.md) for the new host’s independent verification scope. Full parity, global plugin workspace binding, wider host qualification, and public distribution remain open.

| Gate | Result | Independent evidence or missing input |
| --- | --- | --- |
| Canonical runtime and product behavior | Passed within local test scope | PatchBrief, ChangeBucket, ShipCheck, MCP profiling, MCP manifest validation and a rejected executable Git filter have retained canonical evidence. A successful scan with a failed product gate is verified. |
| Install, reuse and removal | Passed on macOS x64 inside the verified scope | Clean private state pinned HTTPS setup, warm reuse, corrupt asset rejection, safe CLI config round-trip and workspace rebind. No concurrent multi-harness update trial. |
| Native plugin | Blocked | Grok Build Desktop 3.32.24 completed the project-scoped review and returned a receipt verified by terminal export. That run used the pre-rename plugin. A subsequent final-ID install reached Desktop MCP startup, but host filesystem errors and exhausted system disk space interrupted the test. Global binding and the wider matrix remain open. |
| Capability parity | Blocked | Inventory tracks 51/51 Hermes Abilities and 31 additional identifiers. 80 of 82 audited IDs resolve to standalone routes. 77 have successful local receipts, including 50 of the baseline IDs. Two are catalog-only. Use the parity manifest for product limitations. [Standalone Abilities](STANDALONE-ABILITIES.md) |
| Effectful approval, Jidoka and governance | Blocked | Local contract tests cover effectful terminal authorization, expiry, replay and input-change rejection using a fixture operator. Workcell completed a local Docker run through Colima under canonical policy. Native interactive approval and governed completion remain unqualified. |
| Ecosystem integration | Partial | 85 agents, 136 skills, 44 registered workflows and five factory setup paths are discoverable. Ten specialist projections are packaged. Live installation/execution across external services and factory teams remains open. |
| Performance | Partial | The latest local stdio startup median was 83.81 ms across eight launches, with three above 100 ms. Native startup overhead and isolated receipt-generation measurement remain open. |
| Compatibility | Partial | macOS x64 CLI and canonical local MCP tests. Models, other architectures, remote and cloud usage and live cross-harness coexistence remain open. |
| Demonstrations | Partial | Credential-free checkout failure and repair, local canonical receipts and real CLI registration. Visual/Lens, software factory, native interaction, and a live portable cross-harness handoff remain open. |
| Release distribution | Held | Package, checksums, provenance and submission draft prepared. Marketplace listing, screenshots, website integration, Kennel enrollment and public release require the unmet gates and authorization. |

## Required external validation

An authorized operator with an interactive Grok Build Desktop profile must run the native installation, root negotiation, tool permission, slash command, skill, subagent, hook and update/removal matrix. Full model, factory and hosted agent testing needs the corresponding explicitly authorized credentials, model budget and execution environment. The CLI probe alone cannot qualify native execution. Marketplace publication requires permission to change distribution visibility and submit.

[Local acceptance](../demos/local-evidence.json) · [Grok Build TUI](../demos/grok-cli-evidence.json) · [Desktop review](../demos/grok-build-host-evidence.json) · [Checkout fixture](../demos/checkout-evidence.json) · [Benchmark](../benchmarks/macos-x64.json).


The machine-readable [release gate manifest](../manifests/release-gates.json) drives `npm run release:check`. A failing result blocks promotion of the candidate. Package building and normal CI remain available for testing.

See the [hardening audit archive](audits/README.md) for prior verification and performance evidence.
