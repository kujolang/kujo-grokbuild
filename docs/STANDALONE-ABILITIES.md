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

Local receipt evidence covers 74 of the 82 audited IDs, including 47 of the 51 baseline IDs. The [parity manifest](../manifests/parity.json) distinguishes receipt-backed execution, dependency readiness and inventory-only coverage. The [qualification probe](../demos/standalone-qualification-evidence.json) covers the Dispatch checkpoint lifecycle, RunLedger start/correlation/finish, metadata accepted by a live local Watchdog, and a scoped Scout scan. Scout still fails on the larger mixed-file fixture. Tests used a fixture operator for approvals. Native Desktop qualification remains open.

Eight contracts still need execution evidence. Workcell and Foreman need a working isolated runtime and a verified local image. Lens requires a verified bridge outside the checkout. PackWrite needs an admitted model-provider configuration. Leash needs an operator-configured service and device token. The application-gateway call and list contracts require the separate service they describe. Loop Engineering needs an isolated shell executor.

Reproduce the effect probe in a disposable checkout with the pinned Kujo runtime and product packages.

```sh
node scripts/probe-standalone-effects.mjs /absolute/path/to/new-proof.json
node scripts/probe-standalone-effects.mjs /absolute/path/to/qualification.json --remaining
```

For the three live Watchdog operations, run a disposable canonical Watchdog instance on IPv4 loopback port 7700 before the qualification probe. The checked-in evidence records the server revision and accepted telemetry count.
