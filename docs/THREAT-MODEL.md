# Threat model

Untrusted inputs include model arguments, protocol messages, workspace files, Git configuration and canonical product output. The user account, Grok Build process, pinned package and operator-installed dependencies are trusted. A repository owner can act with the privileges of their local user. This is a trusted-workspace integration with defense in depth.

- MCP bounds frames, concurrent calls and results. It accepts only six typed argument envelopes. Execution identity, workspace and handler paths come from the host and operator.
- One local file root must resolve to the configured Git checkout. Workspace metadata and state are checked for ownership and write permissions. Linked worktrees and state-directory symlinks are rejected. Setup and execution confirm that Git resolves the selected directory as the checkout root. Kujo confined file APIs protect receipt paths. MCP can show receipts only when the envelope records the current checkout identity. The operator can still export older path-only receipts locally.
- The opt-in project MCP registration pins one checkout through the server's startup arguments. The launcher checks the same private operator binding as a server using MCP roots. Tool input cannot change the configured directory. Grok Build still controls whether a project's MCP configuration can start local processes.
- The canonical pack invokes trusted product entry points with an argv array and a restricted environment. It disables ambient Git configs and hooks and rejects executable filters and diff converters. The worker has no configured provider credential or network permission. The optional MCP core worker also receives no process or environment-read capability. Its canonical manifest validator rejects static symlinks and bounds document size. A concurrent path mutation remains subject to the trusted-checkout boundary.
- Checksums pin bootstrap bytes. A private cache protects installed assets from other users. An attacker with control of the same account could replace source or rewrite local evidence and its hashes. There is no sandbox or trust claim for a hostile local operator or racing repository swap.
- A cancellation suppresses the MCP reply. A previously admitted read-only worker can finish, retain evidence or time out. Check receipts before repeating the call. No exactly-once or process-tree cancellation guarantee is implied.

The binding records the device and inode of the checkout and Git directory. This detects a directory replaced between calls. There is still a race between the last host filesystem check and a product process opening a path. The integration continues to require a trusted local operator and checkout.


## Standalone effectful routes

The local operator reviews the declared canonical effects and prepared plan. The terminal handshake is outside the MCP interface. Checkout and dependency identities, approved file digests and time limits are rechecked on admission. The approval file is single-use and the original audit and receipt survive rejected retries.

Product workers receive only the capability flags needed by their pinned entry points. Those flags are runtime permissions. The positive Workcell isolation gate requires a separately verified container execution. The worker model does not protect against another process already running as the local account or every possible concurrent filesystem change. Use disposable or controlled checkouts for qualification of new effectful routes.
