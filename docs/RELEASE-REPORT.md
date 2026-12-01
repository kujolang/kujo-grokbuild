# Kujo for Grok Build 0.1.0 initial candidate

This report records the initial candidate at commit 494bb3a. See the [hardening audit](https://github.com/kujolang/kujo-grokbuild/blob/c5869d96f39844635329630ca389b9e2108444fb/docs/audits/repository-hardening.md) for the follow-up.

The private `kujolang/kujo-grokbuild` repository contains a native plugin candidate, a separately verified CLI MCP registration path, and a working Kujo-powered local review gateway. **Production release is blocked.** See the [release gate](PRODUCTION-READINESS.md) for the evidence and responsibilities behind that decision.

## Implementation and reuse

Only Kujo for Grok Build was modified. The plugin uses five original Kujo modules for catalog search, profiles, operator-bound admission, receipt storage and lifecycle record processing. Canonical Ability supplies the registry, contained product bindings, policy, schema validation and execution receipt. Canonical PatchBrief, ChangeBucket and ShipCheck run from pinned public sources. No shared upstream infrastructure was patched. The project adds a native package, a bounded six-tool stdio bridge, a pinned bootstrap, an optional local session observer, and fixture and official CLI verification drivers.

- **Ability parity** includes 51 Hermes reference IDs and 31 additional IDs. Eight built-in reads executed successfully. Canonical local providers matched 72 other IDs. Two require an isolated Foreman executor. The [verified subset and blocked IDs](../demos/provider-evidence.json) are recorded separately.
- **Native components** include 17 commands, one on-demand workflow skill, one scoped rule, 10 optional canonical specialists and an opt-in observer overlay. The registry indexes 85 agents, 136 skill sources and 44 workflows. All five factory entry points expose canonical setup metadata. Factory installs, live runs and verification remain owner-driven.
- **Security and evidence** include operator-selected workspace and profile, explicit host permissions, model argument isolation, Git conversion rejection, bounded subprocess handling, atomic receipts, and digest validation. The local binding is read-only. Effectful approval, expiration and replay enforcement await a verified authority source. Cancellation stops response delivery and an admitted read-only worker may finish.
- **Verification** passed 22 Node checks including static validation of Kujo source, native manifest checks, safe setup/recovery, canonical executions and receipt integrity. Canonical Spec accepted the release requirements. Canonical Eval passed four release-evidence checks and verified its manifest. Canonical ShipCheck passed the metadata gate with 13 of 16 checks passing and three warnings, with no errors. The checkout regression fixture verified two passes and one failure before the correction and three passes afterward. Test bytes were unchanged.

- **Performance and installation** measured a 10.19 second clean HTTPS setup, about 20.48 MB of verified downloads, 430–451 ms warm setup with zero downloads and a 96–107 ms startup handshake. [Measurements](PERFORMANCE.md).

## Language metrics

Runtime and bootstrap implementation only. Counts are physical source lines. Documentation, generated manifests and agents, tests, demos, fixtures, release tooling and canonical dependencies are excluded.

| Component | Files | Lines | Language |
| --- | ---: | ---: | --- |
| Execution, discovery, profile policy, evidence and lifecycle storage | 5 | 347 | Kujo |
| Persistent transport, host environment, process bridge and observer input | 5 | 420 | JavaScript |
| Pre-runtime setup and opt-in Grok Build CLI configuration | 2 | 284 | JavaScript |
| POSIX host launcher | 1 | 16 | POSIX shell |

Canonical source capsules are pinned independently. Kujo lacks a bounded incremental stdin API for persistent framed transport. The host and first-install layers use platform tools during dependency detection or before Kujo exists. A bounded, cancellable stdio primitive and a reusable verified installer API would reduce those layers. [Language ledger](LANGUAGE-DECISIONS.md).

## Installation and evidence

From an authorized checkout or the extracted package:

```sh
./bin/kujo-grokbuild plan
./bin/kujo-grokbuild install-plugin
./bin/kujo-grokbuild setup --workspace /absolute/path/to/trusted/repo
./bin/kujo-grokbuild demo --workspace /absolute/path/to/trusted/repo
```

See [verification](VERIFICATION.md) for current host evidence.
