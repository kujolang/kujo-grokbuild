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

An isolated, signed-out Cursor desktop 3.32.10 session on macOS x64 opened the test workspace with the local plugin present. Its MCP process log showed no Kujo registration. This smoke test does not establish what the signed-in Customize view or native agent session will load. See [verification](VERIFICATION.md) for the tested boundary.
