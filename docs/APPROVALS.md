# Approvals

Workspace setup binds the selected Git checkout to the current operator. Grok Build manages its MCP connection and tool permissions. Kujo evaluates the canonical Ability definition and enforces a separate local approval for admitted effects beyond reads.

1. Call `kujo_inspect` and review the Ability's declared effects.
2. Call `kujo_execute`. If approval is required, keep the returned request ID.
3. Run the following command from your own terminal. Review the input, effects and execution plan, then type `APPROVE` to authorize this invocation.

```sh
./bin/kujo-grokbuild approve --workspace /absolute/path/to/repo --invocation-id REQUEST_ID
```

Approvals expire after five minutes. The request binds the checkout identity, principal, canonical Ability and definition digest, exact input and effects, pinned dependencies and prepared plan. File inputs covered by the plan are fingerprinted. Kujo consumes the approval atomically and retains execution and failure evidence. Check receipts before retrying an uncertain outcome. The MCP call cannot supply or mint an operator approval. The approval command rejects non-interactive input.

The local fixture covers expiry, replay and changed-source rejection. A separate PTY probe exercised the public `approve` command through decline, explicit confirmation, single-use rejection, and a digest-verified receipt. Pending requests created before the permission fix may have a broader file mode. Request a new approval through MCP before running the command again. Interactive host approval and the governed Desktop workflow remain unqualified. The approval boundary covers Kujo gateway calls. [Terminal approval evidence](../demos/terminal-approval-evidence.json)
