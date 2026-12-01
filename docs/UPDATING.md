# Updating

From the extracted newer candidate, close Grok Build Desktop and run:

```sh
./bin/kujo-grokbuild update-plugin
```

The command stages the replacement, checks the installed plugin identity, and retains the previous plugin outside the directory Grok Build scans. It reports both paths. Workspace bindings, receipts and the dependency cache remain in their existing locations. Run the setup plan from the newer package, follow its dependency instructions and reopen Grok Build Desktop.

The core plugin update uses two directory renames protected by an installer lock. If the second rename fails, the installer attempts to put the previous plugin back. To recover an interrupted update, close Grok Build Desktop and confirm that an installer is inactive. Inspect the installed path, the backup folders and the lock under `~/.cursor/plugins`. Restore the saved `kujo-grokbuild` folder to `local/kujo-grokbuild` if the installed path is missing. Move any existing candidate folder aside before restoring an earlier backup. Clear the stale lock after recovering the intended layout.

To update the optional specialists or observer, move that overlay aside before rerunning its install command. Keep backups outside the local plugin directory. If Node has moved, run `register-cli` again from the stable plugin folder. Kujo updates its matching entry to the current Node executable and preserves unrelated MCP entries.
