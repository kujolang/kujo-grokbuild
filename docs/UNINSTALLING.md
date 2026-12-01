# Uninstalling

If you enabled fallback registration, run `./bin/kujo-grokbuild unregister-cli` from the same plugin path. Move the local kujo-grokbuild and optional kujo-specialists folders and the optional kujo-observer folder out of the desktop app’s local plugin directory, or uninstall each from Customize. Reload Grok Build Desktop. Disable each workspace binding using `disable-workspace --workspace /absolute/repo`. This preserves the existing receipts and package cache. Other Kujo integrations' config and caches are independent.

If a checkout has moved or been deleted, use its original canonical path printed by Setup. The disable command is safe to repeat and also returns `changed: false` for a path that was never bound.

For a project-scoped registration, run `./bin/kujo-grokbuild unregister-workspace --workspace /absolute/repo` from the same stable installation path and reload Grok Build Desktop. Use `disable-workspace` to revoke the Kujo binding immediately and retain its receipts.
