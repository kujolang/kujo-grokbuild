# Troubleshooting

| Symptom | Resolution |
| --- | --- |
| Runtime missing | Run plan and setup, then reload Grok Build. Check that Node is visible to the Grok Build process or use the explicit CLI fallback. |
| Host roots unavailable | Use a host client that advertises MCP roots. The operator CLI demo can verify local execution independently. |
| Workspace unbound | Open one trusted local Git checkout, rerun setup for that exact checkout, and recheck Status. |
| Native plugin connected but a bound checkout still reports `workspace_unbound` | Register the project-scoped server and enable `kujo-workspace` in Grok Build. [Desktop workspace registration](INSTALLATION.md#desktop-workspace-registration). |
| Missing ShipCheck | Rerun setup with --ship and the intended profile. |
| Profile disabled | Rerun setup with the desired profile or custom IDs. |
| Dependency checksum mismatch | Verify the local archive against the pinned manifest, recover an interrupted stage and retry. |
| Canonical Git configuration rejected | Review the reported filter/diff configuration. Use an isolated review provider for repositories that require executable conversion. |
| A request was cancelled or disconnected | Use receipts to locate any retained result before retrying. |

After an interrupted fallback config edit, review the .kujo-grokbuild-config-lock directory before removing it. Temporary installer stages have unique names and are ignored by future setups.

If Status reports `workspace_rebind_required`, confirm the checkout you intend to use and rerun setup for that path. This can follow an update from a path-only binding, a new checkout at a reused path, or a replacement Git metadata directory.

If Doctor marks a source bundle `modified`, run the operator setup plan. It names the affected cache directory. Move that private directory aside and rerun setup to fetch the pinned copy. Existing workspace configuration and receipts are stored separately.

If execution returns `workspace_changed` or `runtime_changed`, the local binding or runtime changed while Kujo was checking dependencies. Recheck Status or Doctor before requesting another run. The gateway returns this error before admitting the worker.
