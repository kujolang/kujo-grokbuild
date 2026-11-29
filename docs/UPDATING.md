# Updating

Review the new commit and pinned dependencies. For a local install, move the existing plugin directory aside, install the new package from a stable path, run plan and setup, and reload Cursor. Keep the prior plugin folder outside Cursor's local plugin directory for rollback. Use unregister-cli before moving an explicitly registered plugin. Dependency pins are content-addressed and older immutable artifacts remain available; cleanup is deliberate and operator-owned.
