# Grok Build compatibility

On November 30, 2026, SpaceXSI announced that Cursor became Grok Build Desktop and introduced a companion `grok` terminal UI. The rewritten Agents Window is rolling out as a beta. [Official announcement](https://grok.com/news/cursor-is-now-grok-build).

## Desktop and editor

The native manifest is still `.cursor-plugin/plugin.json`. Grok Build expands `${CURSOR_PLUGIN_ROOT}` for the stdio launcher and reads local plugins from `~/.cursor/plugins/local` when local imports are permitted. The desktop still reads project settings from `.cursor/mcp.json`. [Plugin reference](https://docs.grok.com/build/agents-window/reference/plugins) · [Local plugin loading](https://docs.grok.com/build/agents-window/plugins#test-plugins-locally) · [MCP configuration](https://docs.grok.com/build/agents-window/mcp).

The package and documentation use **Kujo for Grok Build**. The tested local Customize card displayed **Kujo Cursor** with the existing plugin ID. Existing users can use [the update command](UPDATING.md) with the same `kujo-cursor` install ID and executable. The update preserves local bindings, receipts, and caches. Status retains its legacy `Cursor-managed` provider field for compatibility. If the plugin's global server reports `workspace_unbound`, use [operator-bound project registration](INSTALLATION.md#desktop-workspace-registration). Use one server for any given prompt.

## Terminal and cloud

The legacy `cursor-agent` CLI and the new `grok` terminal UI have separate management commands. Use `cursor-agent` for the [legacy registration probe](INSTALLATION.md#cursor-cli-fallback), even if both executables are available through the `agent` alias on different machines. The `grok` TUI documents opt-out compatibility with `.cursor/mcp.json` and has its own plugin roots. The desktop plugin installer leaves the TUI plugin roots alone. Hosted agents cannot use this machine’s local plugin or workspace binding. [TUI MCP configuration](https://docs.grok.com/build/features/mcp-servers) · [Host configuration scope](https://docs.grok.com/build/agents-window/customize-cursor#what-each-surface-reads-from-your-home-folder).

For a credential-free TUI connectivity check, run these commands from the bound checkout after [project registration](INSTALLATION.md#desktop-workspace-registration):

```sh
grok --trust mcp list-tools kujo-workspace
grok mcp doctor kujo-workspace --json
```

Use `--trust` only after reviewing the local checkout and its MCP configuration. This authorizes project-scoped servers in the checkout. The tested TUI remembered the trust decision in the same profile. The private Kujo workspace binding still applies. In the tested unified TUI, `grok mcp list --json` returned an empty array even after registration. Use the two commands above to check this project-scoped server.

## Distribution

The Grok Build documentation still directs desktop plugin authors to the [Marketplace submission page](https://cursor.com/marketplace/publish). The listing requires a public source repository and host review. Follow the [production gates](PRODUCTION-READINESS.md) before submission.

## Verified scope

On macOS x64, the official download mounted as a notarized `Grok Build.app` version 3.32.24. The bundle's internal product name was still Cursor. It launched on the disposable pricing fixture and selected the built-in Agents Window for the signed-in account. In the signed-in desktop run, Grok 4.7 used the project-scoped server for Status, Discover, Inspect, Execute, and Receipts. The PatchBrief check reported one changed file, and the pricing diff remained byte-identical. The receipt ID and digest from chat matched an independent terminal export. The editor’s local plugin card listed one MCP server, one rule, one skill, and 17 commands. A separate chat verified that the global `kujo` server connects and returns Status, with `root_source: mcp_roots` and `workspace_state: workspace_unbound` in this checkout. Project registration supplied the required workspace binding. [Desktop and TUI evidence](../demos/grok-build-host-evidence.json) · [Earlier Cursor runs](../demos/cursor-desktop-e2e.json).

The checksum-verified unified TUI 2.0.5 refused to start the project server on first access without host trust. With explicit trust, it started the server, negotiated MCP 2025-11-25, exposed six tools, and reported the server missing after removal. The operator CLI independently ran PatchBrief on the same fixture, confirmed one changed file, and verified the exported receipt. This probe made no model calls. [Host evidence](../demos/grok-build-host-evidence.json).
