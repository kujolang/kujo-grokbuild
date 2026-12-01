# Verification

The [local MCP fixture](../demos/local-evidence.json) exercised PatchBrief, ChangeBucket, ShipCheck and the canonical read-only policy. It retained successful and rejected execution receipts and verified byte digests.

The [Grok Build TUI probe](../demos/grok-cli-evidence.json) used an isolated home without credentials or inference. It recorded rejection before host trust, a healthy MCP handshake and six tool names after explicit trust, and removal.

The [Grok Build Desktop recording](../demos/grok-build-host-evidence.json) shows an actual signed-in Grok 4.7 session completing the project-scoped pricing review and matching the resulting receipt against an independent terminal export. That recording predates the final plugin ID. Broader native validation is tracked in [production readiness](PRODUCTION-READINESS.md).
