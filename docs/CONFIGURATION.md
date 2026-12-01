# Configuration

Configuration is a mode-0600 workspace file under `~/.local/share/kujo-grokbuild/workspaces/<canonical-path-sha256>/`. Use `setup --workspace` to make changes. Re-running setup with a different profile sets the desired configuration. Omit `--ship` to disable the optional binding for that workspace while retaining downloaded assets.

Host registration is stored in the plugin. The CLI fallback and project registration edit MCP JSON only when invoked. They require owner-controlled UTF-8 JSON. If a merge approaches the 1 MiB read limit, the registration command may use compact JSON. It leaves the original file intact if the result still exceeds the limit. Environment overrides `KUJO_GROKBUILD_STATE` and `KUJO_GROKBUILD_OFFLINE_ARTIFACTS` are operator settings for isolated runs and local archives. There is no model provider setting in this plugin.

Workspace bindings created by the current installer record device and inode identity for the checkout and its .git directory. An earlier path-only binding or a replacement checkout at the same path requires rerunning setup. Existing receipts remain accessible through the local export command.
