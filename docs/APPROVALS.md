# Approvals

Workspace setup binds the selected Git checkout to the current operator. Grok Build manages its MCP connection and tool permissions. Kujo evaluates the canonical Ability definition and enforces a separate local approval for admitted effects beyond reads.

1. Call `kujo_inspect` and review the Ability's declared effects.
2. Call `kujo_execute`. If approval is required, keep the returned request ID.
3. Run the following command from your own terminal. Review the input, effects and execution plan, then type `APPROVE` to authorize this invocation.

```sh
./bin/kujo-grokbuild approve --workspace /absolute/path/to/repo --invocation-id REQUEST_ID
```

Approvals expire after five minutes. The request binds the checkout identity, principal, canonical Ability and definition digest, exact input and effects, pinned dependencies and prepared plan. File inputs covered by the plan are fingerprinted. Kujo consumes the approval atomically and retains execution and failure evidence. Check receipts before retrying an uncertain outcome. The MCP call cannot supply or mint an operator approval. The approval command rejects non-interactive input.

A local fixture exercised the canonical approval path, expiry, replay rejection and rejection of changed source input. Interactive approval in Grok Build Desktop and positive governed workflow qualification remain release gates. The approval boundary applies to Kujo's execution path and conveys no authority over ordinary Grok Build terminal or tool actions.
