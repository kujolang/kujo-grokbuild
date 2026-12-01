# Grok Build compatibility

## Desktop and editor

Install the `kujo-grokbuild` plugin and set up one local Git checkout. The native host contract uses `.cursor-plugin/plugin.json`, `${CURSOR_PLUGIN_ROOT}`, and `~/.cursor/plugins/local`. Grok Build reads project MCP settings from `.cursor/mcp.json`. [Plugin reference](https://docs.grok.com/build/agents-window/reference/plugins) · [MCP configuration](https://docs.grok.com/build/agents-window/mcp).

If the global MCP server reports `workspace_unbound`, use [operator-bound project registration](INSTALLATION.md#desktop-workspace-registration). Use one server for each prompt.

## Terminal and cloud

The `grok` TUI reads project MCP configuration and has its own plugin roots. Hosted agents cannot use this machine’s local workspace binding. [TUI MCP configuration](https://docs.grok.com/build/features/mcp-servers).

From the bound checkout, after [project registration](INSTALLATION.md#desktop-workspace-registration):

```sh
grok --trust mcp list-tools kujo-workspace
grok mcp doctor kujo-workspace --json
```

Review the checkout and its MCP configuration before granting trust. In the tested TUI, the trust decision persisted in the same profile. The separate Kujo workspace binding still applies.

## Verified scope

The [Grok Build Desktop 3.32.24 recording](../demos/grok-build-host-evidence.json) shows Grok 4.7 running PatchBrief through the project-scoped server and retrieving its receipt. A terminal export verified the digest. The recording predates the final plugin ID. The separately verified [Grok Build TUI probe](../demos/grok-cli-evidence.json) covers trust, connection, tool discovery, and removal.
