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

The plan is read-only. Run setup yourself after reviewing the downloads. Then reload Cursor, open the bound workspace, and approve the Kujo MCP connection in Customize. In a successful host session, /kujo-status should show the operator-bound workspace. Use /kujo-review for a local review.

Opt into ShipCheck with `./bin/kujo-cursor setup --workspace /absolute/path/to/repo --ship --profile ship`. Supply already downloaded, exact bytes via the caller-controlled KUJO_CURSOR_OFFLINE_ARTIFACTS directory for a disconnected machine. plan lists the required filenames and hashes.

### Cursor CLI fallback

The tested Cursor CLI management commands did not enumerate the local native plugin. For CLI use, run `./bin/kujo-cursor register-cli` from a stable install path only if the native server is absent. Then run `agent mcp list-tools kujo-local`. The fallback merges a single owned key into Cursor user MCP settings. It refuses symlinks, unsafe file modes, invalid JSON and conflicting entries. Where both servers appear, disable or unregister one.

### Existing Kujo installation

Shared runtimes in known official install locations are reused by exact binary fingerprint. Source artifacts use a Cursor-owned content-addressed cache, with the dependencies shared between Cursor workspaces. The installer does not alter Kennel, other host configuration, or shell startup files. Existing source checkouts and cross-harness artifact cache reuse are outside this release.
