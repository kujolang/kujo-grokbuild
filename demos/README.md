# Demonstrations and evidence

Run the credential-free regression fixture with the committed revisions in the neighboring Kujo repositories:

```sh
node demos/checkout.mjs .. "$(command -v kujo)" /tmp/checkout-evidence.json
node tests/cursor-host.mjs /absolute/path/to/agent /tmp/cursor-cli-evidence.json
```

The checkout fixture reuses Hermes's original app and tests. Canonical Scout and Spec run directly. Canonical Eval verifies the unchanged test suite before and after a deterministic one-line correction. PatchBrief and ShipCheck execute through the local MCP gateway and produce retained receipt references. This driver does not invoke a model or use a Cursor agent session. The install probe uses an actual Cursor CLI build with a fresh user profile.

[Checkout results](checkout-evidence.json), [local MCP test evidence](local-evidence.json), [Cursor CLI test evidence](cursor-cli-evidence.json).

The [desktop smoke-test replay](desktop-replay/README.md) preserves the earlier native stop and independent project registration check. The later [signed-in desktop evidence](cursor-desktop-e2e.json) records two successful Cursor prompts and their verified receipts.

The narrated Cursor walkthrough shows project setup, a read-only pricing review, and the matching receipt using those desktop captures. The [spoken transcript](CURSOR-WALKTHROUGH-TRANSCRIPT.md) and [production provenance](cursor-desktop-walkthrough.json) identify the delivered media.
