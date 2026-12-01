# User guide

The local gateway advertises six schemas through MCP `tools/list`. Use `kujo_discover({ "kind": "ability", "query": "patchbrief" })` to search, `kujo_inspect({ "id": "kujo.patchbrief.changes.summarize" })` to verify availability and inspect the active contract, and `kujo_execute({ "id": "kujo.patchbrief.changes.summarize", "input": {} })` to run the ready canonical binding. Setup and Grok Build tool permissions apply.

| Native command | Purpose |
| --- | --- |
| /kujo, /kujo-help | Route a natural-language task or get a quick overview |
| /kujo-status, /kujo-doctor | Show runtime, dependency, workspace and profile status |
| /kujo-understand, /kujo-context | Discover Scout, Scent and repository context capabilities |
| /kujo-plan, /kujo-review | Find Spec or run ready change-review bindings |
| /kujo-verify, /kujo-browser | Navigate to deterministic verification or Lens |
| /kujo-ship, /kujo-evidence | Run the optional metadata scan or retrieve local evidence |
| /kujo-agents, /kujo-workflows, /kujo-factory | Search canonical specialists, workflows and factories |
| /kujo-profiles, /kujo-settings | View selection and get operator setup commands |

Visibility is catalog metadata. The active profile, operator workspace binding, dependency readiness and local policy together determine whether a binding is ready. Successful execution and successful verification are separate outcomes.

Discovery reports `readiness_check: "entry_presence"`. Status, Doctor, and local Ability inspection and execution verify installed sources against their pins. Check `availability.ready` on the inspected local Ability before calling Execute. If a cache changes between inspection and execution, the gateway reports an integrity error before dispatch.

## Profile a repository or check an MCP manifest

Enable the optional MCP core pack in the bound repository with `./bin/kujo-grokbuild setup --workspace /absolute/path/to/repo --mcp-core --profile build`. Use `kujo_inspect` for the exact contract, then ask Grok Build to profile the workspace with `kujo.mcp.repository.profile` or validate a generated manifest with `kujo.mcp.manifest.validate`. For validation, supply a checkout-relative path such as `.mcp/mcp.manifest.json`. Check `product_summary.passed` for the verdict and look up the returned invocation ID with `kujo_receipts`.
