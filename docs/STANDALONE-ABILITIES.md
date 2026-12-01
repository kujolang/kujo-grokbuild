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

The current standalone pack admits read operations. Some canonical Abilities still require a local implementation, independently managed approvals, or isolated execution. Those IDs remain discoverable with a blocked status.

The clean-host MCP probe verified 34 of 82 audited Abilities end to end. This includes 26 new standalone invocations and eight previously verified built-in reads. The remaining 48 are outside the executable set. The probe records product verdicts separately from invocation success. [Standalone probe evidence](../demos/standalone-evidence.json)
