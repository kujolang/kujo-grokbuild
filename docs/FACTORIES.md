# Factories

Use `kujo_discover({ "kind": "factory" })` and Inspect on one of the five IDs below. The metadata includes the package version, package manifest revision and canonical setup script.

| ID | Canonical setup and execution owner |
| --- | --- |
| software-factory | [Software Factory](https://github.com/kujolang/software-factory) |
| webops-factory | [WebOps Factory](https://github.com/kujolang/webops-factory) |
| videoops-factory | [VideoOps Factory](https://github.com/kujolang/videoops-factory) |
| publishing-house-factory | [Publishing House Factory](https://github.com/kujolang/publishing-house-factory) |
| product-launch-factory | [Product Launch Factory](https://github.com/kujolang/product-launch-factory) |

Use the owning project's pinned checkout and review its requirements. Each factory manages its own dependency setup, workflow invocation, credentials, provider charges and evidence. Some factories need runtime infrastructure such as Chromium or FFmpeg. Kujo for Grok Build does not install factory dependencies or exercise factory execution, approval, cancellation, or resume automatically.

## Independent service connection

Where an operator already runs an authenticated canonical Ability gateway, the [Kujo Ability connector](https://github.com/kujolang/mcp/tree/main/integrations/kujo-ability) can coexist with Kujo for Grok Build. Follow the connector’s own host setup instructions. Its authorization and receipts remain separate.

The catalog pins Software Factory 0.2.1 and the other four factories at 0.1.1. Discovery verifies metadata only. Live setup and execution require separate host acceptance.
