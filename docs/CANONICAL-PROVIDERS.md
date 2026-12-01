# Canonical Ability providers

The built-in packs cover eight local read Abilities when all optional packs are enabled. For the rest of the catalog, the six-tool gateway can delegate to operator-configured Kujo execution providers over local MCP stdio. In the parity audit, the OpenCode provider matched 59 exact contracts and the Hermes provider matched 13 additional contracts. The [verification record](../demos/provider-evidence.json) lists the observed definitions and the subset exercised end to end.

## Connect a provider

Set up a trusted canonical provider for the same checkout. Keep the executable launcher and provider data outside that checkout. The launcher may reference an operator-installed provider by its absolute path. Run it with the expected project and provider environment, and print only MCP on stdout.

```sh
./bin/kujo-grokbuild setup --workspace /absolute/path/to/repo --profile full --ship --mcp-core --foreman
./bin/kujo-grokbuild configure-provider \
  --workspace /absolute/path/to/repo \
  --provider-name opencode \
  --provider-executable /absolute/resolved/path/to/kujo-opencode-launcher
```

A private configuration binds the named executable and its SHA-256 to the checkout identity. Register up to four providers. The gateway tries them in name order. It advances only when a provider responds with a complete inventory that lacks the requested exact contract. It will return an unconfirmed result on transport or execution failure. Check the receipt before initiating another invocation.

Use `kujo_inspect` to see if an ID matches a live provider. Select the Ability through the active profile or an explicit custom profile. The catalog can list a capability before a dependency is installed. A successful contract match does not establish a successful execution.

## OpenCode provider

Use the pinned OpenCode repository revision referenced by the Ability's `source_variants`, with a complete canonical installation for that checkout. Published OpenCode versions may expose a smaller catalog. Use its own setup and approval commands. A launcher can use the following form with operator-owned absolute paths.

```sh
#!/bin/sh
export KUJO_OPENCODE_HOME=/absolute/path/to/operator/opencode-data
exec /absolute/path/to/node /absolute/path/to/kujo-opencode/bin/kujo-opencode-mcp.mjs
```

## Hermes provider

Install the official Kujo Hermes Python package and its dependencies in an operator-owned virtual environment. Set up the source checkout root using pinned canonical dependencies. Create a mode-0700 state directory outside the repository. Use the following launcher with real absolute paths. Register it with a name that sorts after OpenCode if you want OpenCode first.

```sh
#!/bin/sh
exec /absolute/path/to/venv/bin/python /absolute/path/to/kujo-grokbuild/src/host/hermes_provider.py \
  --workspace /absolute/path/to/repo --data /absolute/path/to/hermes-data \
  --ecosystem /absolute/path/to/canonical-sources --kujo /absolute/path/to/kujo "$@"
```

The Hermes launcher's terminal approval requires an unexpired ID, a matching checkout identity and canonical execution digest, and exact typed confirmation. The launcher's terminal path consumes the packet once. An approved request runs through the canonical Hermes service.

## Approval and evidence

Add `--provider-approvals` to the registration only after verifying that the provider independently requests operator approval for effectful operations. This flag permits presenting requests to that approval flow. The gateway rejects model-provided approval controls and preserves the provider's decision. Use the provider's specified operator command to review and approve. Scope and effects remain the provider's responsibility.

The gateway retains bounded provider receipts, with both the original provider invocation ID and a separate `gateway_invocation_id`. Use the gateway ID for `kujo_receipts` or the local CLI export. Oversized receipts and terminal-approved completions remain inspectable through the originating provider.

Remove a registration with `./bin/kujo-grokbuild disable-provider --workspace /absolute/path/to/repo --provider-name NAME`. This preserves the source provider, its state and retained receipts.

## Current Foreman boundaries

`--foreman` enables change analysis, verification planning, and release judgment. Change analysis requires exact commit hashes from the operator-bound checkout. The judge evaluates the evidence handed to it and can return a blocked verdict after a successful invocation. The Foreman verification runner and bounded repair still require a canonical Workcell or isolated-worktree execution provider. This package keeps those two IDs blocked.
