# Standalone Abilities

Kujo for Grok Build loads its own Kujo workers and executes canonical Kujo runtime commands and product modules. The plugin installs pinned product packages into its private cache. Existing Grok Build configuration remains independent of other integrations.

```sh
./bin/kujo-grokbuild plan --profile full
./bin/kujo-grokbuild install-plugin
./bin/kujo-grokbuild setup --workspace /absolute/path/to/repo --profile full
```

Full provisions all standalone packs shipped in this build. Use `--tools` with another profile for the standalone runtime and product catalog. The profile determines which installed Abilities may run. Setup verifies archive and extracted-tree digests. A desktop session can use `kujo_discover`, `kujo_inspect`, and `kujo_execute` through the same six-tool connection. The packaged catalog includes historical Ability names to preserve their published contracts.

Use `kujo_status` for installation readiness and the [parity manifest](../manifests/parity.json) for execution evidence. Each standalone execution preserves a canonical receipt. Small product results appear inline. Export the complete receipt from the operator terminal.

```sh
./bin/kujo-grokbuild receipt --workspace /absolute/path/to/repo --invocation-id ID
```

Effectful routes return an approval request. Review it in the local terminal using the command in [Approvals](APPROVALS.md). Local source execution for the preview/execute contract admits the bounded run mode. Managed knowledge uses the canonical offline RAG engine. Starter generation uses pinned canonical components or the Kujo generator.

The Full profile resolves 79 standalone routes from 82 audited IDs, including 50 of the 51 Hermes reference IDs. Two external Ability-gateway contracts remain catalog-only because they address a separately managed service. The Loop Engineering run contract remains catalog-only pending a qualified isolated executor for its shell commands.

Local receipt evidence covers 53 of the 82 audited IDs, including 32 of the 51 baseline IDs. The [parity manifest](../manifests/parity.json) distinguishes receipt-backed execution, dependency readiness and inventory-only coverage. The [baseline probe](../demos/standalone-evidence.json) and [effect probe](../demos/standalone-effect-evidence.json) recorded local MCP traffic with no other harness installed or called. The effect probe used a fixture operator. Its results do not establish interactive Desktop approval, a live Leash or Watchdog service, or a passing Workcell run. Scout failed to load on the pinned runtime. RunLedger start requires a shell capability that this plugin leaves disabled.

Reproduce the effect probe in a disposable checkout with the pinned Kujo runtime and product packages.

```sh
node scripts/probe-standalone-effects.mjs /absolute/path/to/new-proof.json
```
