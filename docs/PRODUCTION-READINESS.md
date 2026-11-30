# Production readiness

**Release gate: blocked.** Kujo for Grok Build has a verified signed-in Grok Build Desktop review flow through project registration and a credential-free Grok Build TUI discovery check. See [Grok Build compatibility](GROK-BUILD.md) for the new host’s independent verification scope. Full parity, global plugin workspace binding, wider host qualification, and public distribution remain open.

| Gate | Result | Independent evidence or missing input |
| --- | --- | --- |
| Canonical runtime and product behavior | Passed within local test scope | PatchBrief, ChangeBucket, ShipCheck and a rejected executable Git filter have retained canonical evidence. A successful scan with a failed product gate is verified. |
| Install, reuse and removal | Passed on macOS x64 inside the verified scope | Clean private state pinned HTTPS setup, warm reuse, corrupt asset rejection, safe CLI config round-trip and workspace rebind. No concurrent multi-harness update trial. |
| Native plugin | Blocked | Signed-in Grok Build Desktop 3.32.24 passed prompt-to-receipt using project MCP registration. Earlier Cursor 3.32.10 runs passed twice on that path. Grok 4.7 invoked PatchBrief and retrieved matching receipts. Terminal export independently verified both digests. The global plugin still reports an unbound workspace in the test setup. Wider native feature verification remains open. |
| Capability parity | Blocked | Inventory tracks 51/51 Hermes Abilities and 31 additional identifiers. Three local bindings and two gateway-equivalent operations are exercised. The remaining 77 have no admitted local execution binding. |
| Effectful approval, Jidoka and governance | Blocked | Local read policy and schema boundaries verified. Human authorization, expiry, replay, effectful execution and governed completion remain unqualified. |
| Ecosystem integration | Partial | 85 agents, 136 skills, 44 registered workflows and five factory setup paths are discoverable. Ten specialist projections are packaged. Live installation/execution across external services and factory teams remains open. |
| Performance | Partial | End-to-end process startup missed the local <100 ms target on the tested machine. Native startup and isolated receipt-generation measurement pending. |
| Compatibility | Partial | macOS x64 CLI and canonical local MCP tests. Models, other architectures, remote and cloud usage and live cross-harness coexistence remain open. |
| Demonstrations | Partial | Credential-free checkout failure and repair, local canonical receipts and real CLI registration. Visual/Lens, software factory, native interaction, and a live portable cross-harness handoff remain open. |
| Release distribution | Held | Package, checksums, provenance and submission draft prepared. Marketplace listing, screenshots, website integration, Kennel enrollment and public release require the unmet gates and authorization. |

## Required external validation

An authorized operator with an interactive Cursor desktop profile must run the native installation, root negotiation, tool permission, slash command, skill, subagent, hook and update/removal matrix. Full model, factory and hosted agent testing needs the corresponding explicitly authorized credentials, model budget and execution environment. The CLI probe alone cannot qualify native execution. Marketplace publication requires permission to change distribution visibility and submit.

[Local acceptance](../demos/local-evidence.json), [real CLI probe](../demos/cursor-cli-evidence.json), [signed-in desktop evidence](../demos/cursor-desktop-signed-in.json), [checkout fixture](../demos/checkout-evidence.json), [benchmark](../benchmarks/macos-x64.json).

[Workspace registration evidence](../demos/cursor-desktop-workspace-registration.json) records the native stop and the verified project registration contract.

[Signed-in end-to-end evidence](../demos/cursor-desktop-e2e.json) records the two successful desktop runs through the project-scoped server.

The machine-readable [release gate manifest](../manifests/release-gates.json) drives `npm run release:check`. A failing result blocks promotion of the candidate. Package building and normal CI remain available for testing.

The [second hardening pass](audits/release-hardening-pass-2.md) records the source-cache integrity, receipt, transport and release-gate regression checks.

The [third hardening pass](audits/release-hardening-pass-3.md) records local update, dispatch revalidation and packaged CI evidence.

The [fourth hardening pass](audits/release-hardening-pass-4.md) records bounded runtime verification, checkout-scoped receipts, MCP stream shutdown and release publication checks.
