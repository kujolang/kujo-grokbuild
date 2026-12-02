# Compatibility

| Target | Evidence |
| --- | --- |
| macOS Intel | Pinned HTTPS clean install, warm reuse, local MCP execution, package and test suite. |
| Grok Build TUI 1.0.98 on macOS Intel | Trusted registration, six tools and removal verified with the official x64 binary and a credential-free profile. [TUI evidence](../demos/grok-cli-evidence.json) |
| macOS ARM64 and Linux ARM64/x64 | Runtime hashes pinned. CI covers selected macOS and Linux runners. Claims require recorded runs on the relevant target. |
| Native Windows, hosted Cloud Agents, remote workspaces, multi-root and linked worktrees | Unsupported or unqualified for local execution. |
| Grok Build Desktop 3.32.24 on macOS Intel | The recorded project-scoped review used Grok 4.7 and returned a verifiable receipt. |

The installer uses separate state and creates no configuration for CMD, Hermes, Pi or OpenCode. In a disposable macOS checkout, CMD and OpenCode were installed first. A Grok Build install, local review, unregister and disable left their four tracked configuration digests unchanged. Both other hosts then ran PatchBrief and produced canonical receipts. Pi, Hermes, cross-harness updates and a portable handoff remain unqualified. [Coexistence evidence](../demos/cross-harness-coexistence-evidence.json)
