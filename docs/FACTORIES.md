# Factories

Use `kujo_discover({ "kind": "factory" })` and Inspect on one of the five IDs below. The metadata includes the package version, package manifest revision and canonical setup script.

| ID | Canonical setup and execution owner |
| --- | --- |
| software-factory | [Software Factory](https://github.com/kujolang/software-factory) |
| webops-factory | [WebOps Factory](https://github.com/kujolang/webops-factory) |
| videoops-factory | [VideoOps Factory](https://github.com/kujolang/videoops-factory) |
| publishing-house-factory | [Publishing House Factory](https://github.com/kujolang/publishing-house-factory) |
| product-launch-factory | [Product Launch Factory](https://github.com/kujolang/product-launch-factory) |

Use the owning project's pinned checkout and review its requirements. Each factory manages its own dependency setup, workflow invocation, credentials, provider charges and evidence. Some factories need runtime infrastructure such as Chromium or FFmpeg. Kujo Cursor does not install factory dependencies or exercise factory execution, approval, cancellation, or resume automatically.

## Independent service connection

Where an operator already runs an authenticated canonical Ability gateway, the maintained [Kujo Ability connector](https://github.com/kujolang/mcp/tree/main/integrations/kujo-ability) can coexist with Kujo Cursor. Set approved gateway variables in the invoking environment, then run `node bin/kujo-ability.mjs connect --host cursor --scope project` from the connector, with its documented project scope. Gateway-owned receipts and its principal-specific authorization stay independent of the local plugin.
