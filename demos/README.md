# Demonstrations and evidence

Run the credential-free regression fixture with the committed revisions in the neighboring Kujo repositories:

```sh
node demos/checkout.mjs .. "$(command -v kujo)" /tmp/checkout-evidence.json
node tests/cursor-host.mjs /absolute/path/to/agent /tmp/cursor-cli-evidence.json
```

The checkout fixture reuses Hermes's original app and tests. Canonical Scout and Spec run directly. Canonical Eval verifies the unchanged test suite before and after a deterministic one-line correction. PatchBrief and ShipCheck execute through the local MCP gateway and produce retained receipt references. This driver does not invoke a model or use a Cursor agent session. The install probe uses an actual Cursor CLI build with a fresh user profile.

[Checkout results](checkout-evidence.json), [local MCP test evidence](local-evidence.json), [Cursor CLI test evidence](cursor-cli-evidence.json).

The original narrated Cursor walkthrough shows project setup, a read-only pricing review, and the matching receipt. The [signed-in desktop evidence](cursor-desktop-e2e.json) records two successful Cursor prompts and their verified receipts. See the [spoken transcript](CURSOR-WALKTHROUGH-TRANSCRIPT.md) and [production provenance](cursor-desktop-walkthrough.json) for the walkthrough.

The [workspace registration evidence](cursor-desktop-workspace-registration.json) records the earlier global plugin stop and the project registration check.

The Grok Build walkthrough shows the signed-in Desktop 3.32.24 run from MCP connection through an unchanged pricing diff and matching receipt. It pairs the official Grok Build mark with the Kujo K, with ElevenLabs narration and a plugin install CTA. See the [updated transcript](GROK-BUILD-WALKTHROUGH-TRANSCRIPT.md), [media provenance](grok-build-walkthrough.json), and [Grok Build host evidence](grok-build-host-evidence.json).
