# Quickstart

Install and bind your workspace using the [installation guide](INSTALLATION.md). The credential-free demo reports the same local Ability receipt format used by the MCP gateway. It uses the operator CLI.

The demo prefers PatchBrief when it is ready in the selected profile. A custom profile can use another ready local Ability. If the profile has no ready Abilities, the demo returns `demo_ability_unavailable`. Use `kujo_status` to review its binding and readiness.

In Grok Build Desktop, try:

- “Review my changes with Kujo.” The native review command inspects PatchBrief and ChangeBucket and runs the ready checks.
- “Show the evidence for that review.” Give the invocation ID to Retrieve.
- “Find Kujo’s deterministic verification tools.” Discovery can find Eval and Fence and explain their canonical setup.
- “Check release readiness with Kujo.” Enable the optional ShipCheck scan and examine its product gate alongside independent tests.
