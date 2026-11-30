# Cursor host capabilities

| Feature | Official contract | Kujo Cursor treatment |
| --- | --- | --- |
| Native plugin | Plugin manifest with native rules, agents, skills, commands, MCP and hooks | Packaged components, with host results tracked separately. |
| Marketplace | User/project installation, team-specific policies and public review | Local folder deployment and a native package. Marketplace approval is pending. |
| MCP | stdio, HTTP, roots, approval, elicitation, apps | Six local stdio tools. An execution root must match an operator-created binding. |
| Workspace trust | Configurable host trust and run modes | The operator binding supplies separate Kujo workspace consent. |
| Hooks | Supported pre-action events can return a denial. Post-action events observe completed activity. Admin policy and cloud timing can affect coverage. | No passive hooks. The optional [observer](LIFECYCLE.md) is observational. Gateway policy affects gateway calls. |
| Native UI | Customize, MCP Apps, extension API | Native commands and tool results. |
| Remote, multi-root, hosted and background agents | Host support varies by locality, configuration and task type | One local Git checkout per execution. Remote, multi-root and linked worktrees are unqualified. |
| OS and CLI | Desktop and CLI platform-specific support | macOS/Linux bootstrap. Native Windows is unsupported. |

[Plugins reference](https://cursor.com/docs/reference/plugins), [installation](https://cursor.com/docs/plugins), [MCP](https://cursor.com/docs/mcp), [hooks](https://cursor.com/docs/hooks), [security](https://cursor.com/docs/agent/security), [CLI MCP](https://cursor.com/docs/cli/mcp), [extension API](https://cursor.com/docs/extension-api), [host customization](https://cursor.com/docs/customize-cursor).

When an MCP client reports a roots change, new calls request fresh roots. Calls awaiting dispatch return `workspace_roots_changed` so the operator can confirm the checkout before retrying. Already dispatched work can finish and retain evidence. A stdio regression test verifies this gateway behavior. [MCP roots](https://modelcontextprotocol.io/specification/2025-11-25/client/roots).

An earlier isolated, signed-out Cursor desktop 3.32.10 session on macOS x64 opened the test workspace with the local plugin present. Its MCP process log showed no Kujo registration. This smoke test does not establish what the signed-in Customize view or native agent session will load. See [verification](VERIFICATION.md) for the tested boundary.

A desktop installation in the macOS user profile found the plugin and registered `plugin-kujo-cursor-kujo`. Cursor's MCP client creation timed out twice at its 10-second IPC deadline. An independent client connected through the installed plugin launcher and called all three local Abilities. That run left native desktop connection and in-agent execution open. [Local installation evidence](../demos/cursor-desktop-local-install.json).

The November 30 signed-in desktop session opened a disposable Git workspace, reported the global native plugin server connected, and wrote a six-tool inventory. The versioned package update succeeded on disk and retained the prior install. Cursor reused a stdio process that predated the update. This session established workbench connectivity for the global plugin. [Signed-in desktop evidence](../demos/cursor-desktop-signed-in.json).

Cursor later invoked Status through the global plugin from that workspace. It reported an unbound checkout despite operator setup. Use the optional project MCP registration for this case. Its local launch supplies the exact workspace to the gateway, and the private Kujo binding still controls access. The official CLI verified registration and tool discovery. After project enablement in Customize, two Desktop Agent prompts completed with canonical receipts. [Workspace registration evidence](../demos/cursor-desktop-workspace-registration.json) · [Successful desktop prompts](../demos/cursor-desktop-e2e.json).

The rebranded Grok Build Desktop 3.32.24 loaded the native plugin. Its global server returned `workspace_unbound` through MCP roots. Its project-scoped server completed a fresh Grok 4.7 pricing review with an independently verified receipt. The beta Agents Window and wider host matrix remain open. [Grok Build host evidence](../demos/grok-build-host-evidence.json).
