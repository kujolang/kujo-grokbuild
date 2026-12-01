# Verification

The [local MCP fixture](../demos/local-evidence.json) exercised PatchBrief, ChangeBucket, ShipCheck, the opt-in MCP repository profile and generated-manifest validator, and the canonical read-only policy. The MCP validator handles a passing manifest, a failing product verdict and rejected path traversal and symlink inputs. It retained successful and rejected execution receipts and verified byte digests.

The [canonical-provider probe](../demos/provider-evidence.json) records exact contract matches and the subset that executed with independently exported receipts. Foreman analysis, planning and judgment also executed locally.

The [Grok Build TUI probe](../demos/grok-cli-evidence.json) used an isolated home without credentials or inference. It recorded rejection before host trust, a healthy MCP handshake and six tool names after explicit trust, and removal.

The [Grok Build Desktop recording](../demos/grok-build-host-evidence.json) shows an actual signed-in Grok 4.7 session completing the project-scoped pricing review and matching the resulting receipt against an independent terminal export. That recording predates the final plugin ID. Broader native validation is tracked in [production readiness](PRODUCTION-READINESS.md).
