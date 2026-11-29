# Uninstalling

If you enabled fallback registration, run `./bin/kujo-cursor unregister-cli` from the same plugin and Node paths. Move the local kujo-cursor and optional kujo-specialists folders and the optional kujo-observer folder out of Cursor's local plugin directory, or uninstall each from Customize. Reload Cursor. Disable each workspace binding using `disable-workspace --workspace /absolute/repo`. This preserves the existing receipts and package cache. Other Kujo integrations' config and caches are independent.
