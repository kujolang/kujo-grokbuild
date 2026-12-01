# Grok Build host capabilities

| Feature | Official contract | Kujo for Grok Build treatment |
| --- | --- | --- |
| Native plugin | Plugin manifest with native rules, agents, skills, commands, MCP and hooks | Packaged components, with host results tracked separately. |
| Marketplace | User/project installation, team-specific policies and public review | Local folder deployment and a native package. Marketplace approval is pending. |
| MCP | stdio, HTTP, roots, approval, elicitation, apps | Six local stdio tools. An execution root must match an operator-created binding. |
| Workspace trust | Configurable host trust and run modes | The operator binding supplies separate Kujo workspace consent. |
| Hooks | Supported pre-action events can return a denial. Post-action events observe completed activity. Admin policy and cloud timing can affect coverage. | No passive hooks. The optional [observer](LIFECYCLE.md) is observational. Gateway policy affects gateway calls. |
| Native UI | Customize, MCP Apps, extension API | Native commands and tool results. |
| Remote, multi-root, hosted and background agents | Host support varies by locality, configuration and task type | One local Git checkout per execution. Remote, multi-root and linked worktrees are unqualified. |
| OS and CLI | Desktop and CLI platform-specific support | macOS/Linux bootstrap. Native Windows is unsupported. |

[Plugins reference](https://docs.grok.com/build/agents-window/reference/plugins) · [MCP](https://docs.grok.com/build/agents-window/mcp) · [TUI MCP](https://docs.grok.com/build/features/mcp-servers).

When an MCP client reports a roots change, new calls request fresh roots. Calls awaiting dispatch return `workspace_roots_changed` so the operator can confirm the checkout before retrying. Already dispatched work can finish and retain evidence. A stdio regression test verifies this gateway behavior. [MCP roots](https://modelcontextprotocol.io/specification/2025-11-25/client/roots).

See [Grok Build compatibility](GROK-BUILD.md) for exact versions and proof.
