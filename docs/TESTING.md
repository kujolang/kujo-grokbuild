# Testing

Run `node --test tests/package.test.mjs tests/integration.test.mjs` with Kujo on PATH. Integration tests use a disposable fixture, pinned dependencies and a real stdio server. Set KUJO_GROKBUILD_OFFLINE_ARTIFACTS to preloaded archives including every optional archive listed by the Full installation plan to run disconnected. Tests exercise bounded discovery, the existing canonical packs and standalone binding admission, inputs, policy, negative receipts, integrity, cancellation response handling, concurrency, preflight, profiles, symlink rejection, Git checkout-root admission, malformed MCP roots responses and worker results, and bounded install and registration behavior.

Run `node tests/grok-host.mjs /absolute/path/to/grok` for an isolated official CLI probe. Real desktop, signed-in model and cloud tests require separate authorization. The default CI does not run inference.

## Signed-in desktop smoke test

1. Verify the package checksums. Install or update the native plugin and reload Grok Build so it starts a fresh Kujo process.
2. Bind a disposable Git checkout with a known unstaged change. Run `bin/kujo-grokbuild setup --workspace /absolute/fixture --ship --profile ship` from the verified package.
3. Open the fixture as a single-folder workspace. Confirm that Customize shows the native Kujo MCP server and six tools. Keep any CLI fallback disabled for this run.
4. In a local Agent chat, use the prompt below. Confirm the model can use this fixture and approve the MCP call if Grok Build asks.
5. Check that the native tool output reports `workspace_state: "operator_bound"`, a succeeded Ability and a matching receipt. Compare the invocation ID and digest with terminal export. Keep package provenance and sanitized results, including denied or failed calls if observed.

```text
Use only the native Kujo MCP tools in this disposable checkout. Call
kujo_status, then kujo_execute with id kujo.patchbrief.changes.summarize
and input {}, then kujo_receipts with the returned invocation_id.
Stop if the workspace is unbound or a tool is unavailable. Report the
workspace state, execution status, invocation ID, receipt ID and
whether receipt lookup matched. Leave files untouched and skip the terminal.
```

Record commands, skills, specialists, optional hooks, permission decisions and native removal separately from this single-Ability smoke test.

If a bound checkout comes back as `workspace_unbound`, use [desktop workspace registration](INSTALLATION.md#desktop-workspace-registration). Repeat the prompt with `kujo-workspace` as the only server and require `root_source: "project_registration"`. Record whether each invocation used the global plugin or the project server.
