# Demonstrations and evidence

Run the credential-free fixture with the committed revisions in the neighboring Kujo repositories:

```sh
node demos/checkout.mjs .. "$(command -v kujo)" /tmp/checkout-evidence.json
node tests/grok-host.mjs /absolute/path/to/grok /tmp/grok-cli-evidence.json
```

The checkout fixture reuses Hermes's original app and tests. Canonical Scout and Spec run directly. Canonical Eval verifies the unchanged suite before and after a one-line correction. PatchBrief and ShipCheck execute through the local MCP gateway and retain receipt references. [Checkout results](checkout-evidence.json) · [Local MCP test evidence](local-evidence.json) · [Grok Build TUI evidence](grok-cli-evidence.json).

The optional MCP core pack also has independently exported receipts for [repository profiling](receipts/receipt-b7dd1cb8168e8ee739d256ff.json) and [manifest validation](receipts/receipt-cf295089a25ab6b82abd0f9d.json).

The Grok Build walkthrough shows the signed-in Desktop 3.32.24 review, from MCP connection to an unchanged pricing diff and a matching receipt. It pairs the official Grok Build mark with the Kujo K and closes with a plugin install call to action. [Transcript](GROK-BUILD-WALKTHROUGH-TRANSCRIPT.md) · [Video provenance](grok-build-walkthrough.json) · [Desktop evidence](grok-build-host-evidence.json).
