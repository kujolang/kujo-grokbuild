# Kujo for Grok Build

[![Version](https://img.shields.io/badge/version-0.1.0-black)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-lightgrey)](LICENSE)
[![built with Kujo](https://img.shields.io/badge/built%20with-Kujo-white.svg)](https://github.com/kujolang/kujo)
[![Status](https://img.shields.io/badge/status-release%20candidate-black)](docs/PRODUCTION-READINESS.md)

Review local Git changes with PatchBrief and ChangeBucket, run an optional ShipCheck metadata scan, and inspect the evidence each tool produced. Kujo runs the checks locally using pinned canonical tools. Grok Build continues to manage your model.

**Release status.** The local gateway executes three canonical Abilities and retains their receipts. The legacy Cursor CLI loaded all six tool schemas through explicit MCP registration, and signed-in Cursor Desktop ran two project-scoped reviews. See [Grok Build compatibility](docs/GROK-BUILD.md) for the rebrand, host-specific setup, and verification scope. Global plugin execution, effectful approvals, and full execution parity remain release gates. The 82 cataloged Ability IDs include all 51 Hermes reference IDs. [Verification](docs/VERIFICATION.md) · [Capability parity](docs/CAPABILITY-PARITY.md) · [Production gates](docs/PRODUCTION-READINESS.md)

## Install and verify locally

You need macOS or Linux, Node.js 22+, Git, curl, tar, and a local Git checkout you trust. From this repository or the unpacked release candidate:

```sh
./bin/kujo-cursor plan
./bin/kujo-cursor install-plugin
./bin/kujo-cursor setup --workspace /absolute/path/to/your/repo
./bin/kujo-cursor demo --workspace /absolute/path/to/your/repo
```

The plan lists the downloads and hashes. Setup checks the pinned dependencies and binds the selected checkout. The demo runs PatchBrief against that checkout and prints an invocation ID. It needs no Grok Build account or model call. If you already configured an earlier candidate, rerun setup to bind the new checkout identity while preserving existing receipts.

Reload Grok Build Desktop and enable the server in **Customize** if it appears. If Status can’t bind the checkout, use [project registration](docs/INSTALLATION.md#desktop-workspace-registration). The host must supply one local MCP root matching the checkout you bound.

## Review a change

- Use **/kujo-status** to check the workspace, profile, and ready Abilities.
- Ask “Review my changes with Kujo” or run **/kujo-review** to inspect the change summary and footprint.
- Use **/kujo-evidence** with an invocation ID to look up its policy outcome, product result, and receipt digest.
- Use **/kujo-ship** after enabling ShipCheck with `setup --ship --profile ship`. A completed scan can report a failing gate. The scan checks repository release metadata.

To save the verified canonical receipt for an invocation, run:

```sh
./bin/kujo-cursor receipt --workspace /absolute/path/to/your/repo \
  --invocation-id INVOCATION_ID > receipt.json
```

The terminal export checks the receipt and envelope digests before writing the original receipt bytes. Treat the full output as local evidence. [Evidence guide](docs/EVIDENCE.md)

## Discover more

| Area | Current support |
| --- | --- |
| Gateway | `kujo_discover`, `kujo_inspect`, `kujo_execute`, `kujo_status`, `kujo_receipts`, and `kujo_doctor`. |
| Profiles | Essentials by default. Review, Build, Ship, Full, and Custom are selectable. Profile selection and execution authority are separate. |
| Native guidance | 17 command definitions, one workflow skill, and 10 optional canonical specialists. |
| Workflows and factories | Search 44 workflow contracts and the five factory setup paths. Canonical owners handle factory installation and execution. |
| Observability | Passive mode by default. The optional observer records local session metadata when explicitly enabled. |

[Commands and examples](docs/USER-GUIDE.md) · [Profiles](docs/PROFILES.md) · [Specialists](docs/AGENTS.md) · [Factories](docs/FACTORIES.md) · [Lifecycle](docs/LIFECYCLE.md)

## Reproduce the evidence

The checkout fixture uses the same test suite before and after a pricing correction. The failing run reported two passes and one failure. The corrected run passed all three. PatchBrief and ShipCheck produced separate receipts through the local gateway. [Demo](demos/README.md)

Run `npm test` with Kujo on PATH, `npm run format:check` to verify Kujo source formatting, and `npm run release:check` to inspect the production gate. [Contributor guide](CONTRIBUTING.md) · [Threat model](docs/THREAT-MODEL.md) · [Security contact](SECURITY.md)
