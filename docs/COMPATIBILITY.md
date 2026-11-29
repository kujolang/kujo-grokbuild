# Compatibility

| Target | Evidence |
| --- | --- |
| macOS Intel | Pinned HTTPS clean install, warm reuse, local MCP execution, package and test suite. |
| Cursor CLI 2026.11.22-e9042b2 on macOS Intel | Direct MCP registration and all six tool schemas verified. Local native plugin did not appear in the CLI management listing. |
| macOS ARM64 and Linux ARM64/x64 | Runtime hashes pinned. CI covers selected macOS and Linux runners. Claims require recorded runs on the relevant target. |
| Native Windows, hosted Cloud Agents, remote workspaces, multi-root and linked worktrees | Unsupported or unqualified for local execution. |
| Cursor models | Provider independent integration design. No model configuration was exercised. |

The installer uses separate state and creates no configuration for CMD, Hermes, Pi or OpenCode. A live cross-harness install/update/removal and receipt handoff were outside the verified scope.
