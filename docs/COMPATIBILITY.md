# Compatibility

| Target | Evidence |
| --- | --- |
| macOS Intel | Pinned HTTPS clean install, warm reuse, local MCP execution, package and test suite. |
| Grok Build TUI on macOS Intel | Trusted registration, six tools and removal verified. |
| macOS ARM64 and Linux ARM64/x64 | Runtime hashes pinned. CI covers selected macOS and Linux runners. Claims require recorded runs on the relevant target. |
| Native Windows, hosted Cloud Agents, remote workspaces, multi-root and linked worktrees | Unsupported or unqualified for local execution. |
| Grok Build Desktop 3.32.24 on macOS Intel | The recorded project-scoped review used Grok 4.7 and returned a verifiable receipt. |

The installer uses separate state and creates no configuration for CMD, Hermes, Pi or OpenCode. A live cross-harness install/update/removal and receipt handoff were outside the verified scope.
