# Installation

## Local installation

Requirements are macOS or Linux, Node.js 22 or newer, OS Git, curl, and tar. Use a private operator-owned account and a local Git checkout with a regular .git directory. Source archives are obtained from pinned public URLs. Setup verifies their SHA-256 hashes before extraction and reuses a byte-identical Kujo runtime when found.

From a verified copy of this repository or an extracted release artifact:

```sh
./bin/kujo-cursor plan
./bin/kujo-cursor install-plugin
./bin/kujo-cursor setup --workspace /absolute/path/to/repo
./bin/kujo-cursor demo --workspace /absolute/path/to/repo
```

The plan is read-only. Setup requires Git to resolve the selected directory as the checkout root. Run setup yourself after reviewing the downloads. Then reload Grok Build Desktop, open the bound workspace, and approve the Kujo MCP connection in Customize. In a successful host session, /kujo-status should show the operator-bound workspace. Use /kujo-review for a local review.

Opt into ShipCheck with `./bin/kujo-cursor setup --workspace /absolute/path/to/repo --ship --profile ship`. Supply already downloaded, exact bytes via the caller-controlled KUJO_CURSOR_OFFLINE_ARTIFACTS directory for a disconnected machine. plan lists the required filenames and hashes.


### Desktop workspace registration

If the native plugin connects but Status reports `workspace_unbound` for a checkout you already bound, register a project-scoped server. Run this command from the installed Kujo plugin directory or another stable installation path.

```sh
./bin/kujo-cursor register-workspace --workspace /absolute/path/to/repo
```

The command adds `kujo-workspace` to the project's `.cursor/mcp.json` and retains unrelated entries. Keep this machine-local entry out of shared Git history. In Grok Build Desktop, open **Customize → MCPs**. If `kujo-workspace` is under **Disabled**, open **Configure kujo-workspace** and turn on the workspace source. Confirm it reports **Connected** and lists six tools, then ask the Agent to use `kujo-workspace`. Status should report `root_source: "project_registration"` and `workspace_state: "operator_bound"`. The project's local registration pins execution to that checkout and still requires its private Kujo binding. [Grok Build MCP configuration](https://docs.grok.com/build/agents-window/mcp).

### Cursor CLI fallback

The tested legacy Cursor CLI management commands did not enumerate the local native plugin. For CLI use, run `./bin/kujo-cursor register-cli` from a stable install path only if the native server is absent. Then run `cursor-agent mcp list-tools kujo-local`. The `agent` alias can also point to the Grok Build TUI. The fallback merges a single owned key into legacy-compatible user MCP settings. It refuses symlinks, unsafe file modes, invalid JSON and conflicting entries. Where both servers appear, disable or unregister one.

### Grok Build Terminal UI

For the unified `grok` terminal, use the [project registration and trust check](GROK-BUILD.md#terminal-and-cloud).

### Existing Kujo installation

Shared runtimes in known official install locations are reused by exact binary fingerprint. Source artifacts use a Cursor-owned content-addressed cache, with the dependencies shared between plugin workspaces. The installer does not alter Kennel, other host configuration, or shell startup files. Existing source checkouts and cross-harness artifact cache reuse are outside this release.
