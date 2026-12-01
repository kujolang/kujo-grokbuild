# Kujo Cursor 0.1.0 initial candidate

This report records the initial candidate at commit 494bb3a. See the [hardening audit](audits/repository-hardening.md) for the follow-up.

The private `kujolang/kujo-grokbuild` repository contains a native plugin candidate, a separately verified CLI MCP registration path, and a working Kujo-powered local review gateway. **Production release is blocked.** See the [release gate](PRODUCTION-READINESS.md) for the evidence and responsibilities behind that decision.

## Implementation and reuse

Only Kujo Cursor was modified. The plugin uses five original Kujo modules for catalog search, profiles, operator-bound admission, receipt storage and lifecycle record processing. Canonical Ability supplies the registry, contained product bindings, policy, schema validation and execution receipt. Canonical PatchBrief, ChangeBucket and ShipCheck run from pinned public sources. No shared upstream infrastructure was patched. The project adds a native package, a bounded six-tool stdio bridge, a pinned bootstrap, an optional local session observer, and fixture and official CLI verification drivers.

- **Ability parity** includes all 51 Hermes reference IDs and 31 additional IDs. Three canonical Ability bindings are supported and verified through the local MCP harness. Two more reference operations have gateway equivalents. The remaining 77 cataloged Ability IDs have no admitted local binding.
- **Native components** include 17 commands, one on-demand workflow skill, one scoped rule, 10 optional canonical specialists and an opt-in observer overlay. The registry indexes 85 agents, 136 skill sources and 44 workflows. All five factory entry points expose canonical setup metadata. Factory installs, live runs and verification remain owner-driven.
- **Security and evidence** include operator-selected workspace and profile, explicit host permissions, model argument isolation, Git conversion rejection, bounded subprocess handling, atomic receipts, and digest validation. The local binding is read-only. Effectful approval, expiration and replay enforcement await a verified authority source. Cancellation stops response delivery and an admitted read-only worker may finish.
- **Verification** passed 22 Node checks including static validation of Kujo source, native manifest checks, safe setup/recovery, canonical executions and receipt integrity. Canonical Spec accepted the release requirements. Canonical Eval passed four release-evidence checks and verified its manifest. Canonical ShipCheck passed the metadata gate with 13 of 16 checks passing and three warnings, with no errors. The checkout regression fixture verified two passes and one failure before the correction and three passes afterward. Test bytes were unchanged.
- **Host results** are scoped to the official Cursor CLI 2026.11.22-e9042b2 on macOS x64. Direct registration showed all six schemas and was reversible. The native plugin was absent from the CLI management list. Native editor chat and model configurations remain unverified.
- **Performance and installation** measured a 10.19 second clean HTTPS setup, about 20.48 MB of verified downloads, 430–451 ms warm setup with zero downloads and a 96–107 ms startup handshake. [Measurements](PERFORMANCE.md).

## Language metrics

Runtime and bootstrap implementation only. Counts are physical source lines. Documentation, generated manifests and agents, tests, demos, fixtures, release tooling and canonical dependencies are excluded.

| Component | Files | Lines | Language |
| --- | ---: | ---: | --- |
| Execution, discovery, profile policy, evidence and lifecycle storage | 5 | 347 | Kujo |
| Persistent transport, host environment, process bridge and observer input | 5 | 420 | JavaScript |
| Pre-runtime setup and opt-in Cursor CLI configuration | 2 | 284 | JavaScript |
| POSIX host launcher | 1 | 16 | POSIX shell |

Canonical source capsules are pinned independently. Kujo lacks a bounded incremental stdin API for persistent framed transport. The host and first-install layers use platform tools during dependency detection or before Kujo exists. A bounded, cancellable stdio primitive and a reusable verified installer API would reduce those layers. [Language ledger](LANGUAGE-DECISIONS.md).

## Installation and evidence

From an authorized checkout or the extracted package:

```sh
./bin/kujo-cursor plan
./bin/kujo-cursor install-plugin
./bin/kujo-cursor setup --workspace /absolute/path/to/trusted/repo
./bin/kujo-cursor demo --workspace /absolute/path/to/trusted/repo
```

The [installation guide](INSTALLATION.md) includes the verified CLI fallback. [Local receipts](../demos/local-evidence.json), [checkout regression](../demos/checkout-evidence.json), and [official CLI transcript](../demos/cursor-cli-evidence.json) retain real invocation, verdict and verification evidence. The [Marketplace brief](MARKETPLACE.md) contains draft release copy. Native desktop access and separate authorization for signed-in models and external factory services are needed to qualify the outstanding host gates.
