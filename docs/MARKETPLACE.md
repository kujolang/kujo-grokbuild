# Marketplace

**Kujo for Grok Build** · Developer tools / review and verification.

Discover Kujo’s repository tools and inspect evidence from local change-review runs. Start with PatchBrief and ChangeBucket, then opt into a ShipCheck metadata scan when it fits your release workflow.

- Keywords: Kujo, review, verification, MCP, receipts.
- Assets: [Kujo mark](../assets/kujo.svg). Native screenshots require real host validation.
- Source: [Kujolang repository](https://github.com/kujolang/kujo-grokbuild).
- Support: use the repository issue tracker for general support and the contact in SECURITY for sensitive reports.
- Privacy: canonical outputs stay in the operator’s local receipt store. Compact summaries are returned to Grok Build and subject to its configured model and settings. No Kujo provider credentials or telemetry endpoint are configured.
- Compatibility: macOS/Linux, Node.js 22+, Kujo 1.10.0 pinned runtime, OS Git, curl and tar. See the host matrix and exact tested version.

### Release announcement draft

Kujo for Grok Build brings repository review and inspectable Kujo receipts to the editor. Review changes with PatchBrief and ChangeBucket, then look up the evidence behind each result. Grok Build continues to manage the model you already use.

### Editorial release explainer draft

A code review can tell you what changed, where to look and which evidence exists. Kujo for Grok Build puts those pieces into the same workspace. The six-tool gateway keeps the catalog out of the model’s startup context and loads a capability’s contract when you inspect it. When PatchBrief, ChangeBucket or ShipCheck runs, the receipt records the exact Ability and pinned dependency revisions used. A completed release scan can still contain failing checks. The product gate and the successful invocation are presented as separate results.
