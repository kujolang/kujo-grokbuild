# Releasing

Once `npm run release:check` reports readiness and the [production evidence](PRODUCTION-READINESS.md) has been reviewed, run the package tests, `node scripts/package.mjs`, and verify dist/SHA256SUMS. Compare the archive SHA across two builds from the same commit. The committed manifest can be tested through Cursor's local plugin import. Keep direct MCP test evidence separate from native feature validation.

Distribution materials are prepared under the marketplace brief. A public Git repository and Cursor approval are required for a Marketplace listing. GitHub releases, Kennel enrollment, website publication and Marketplace submission require specific authorization. CI builds artifacts and does not publish them. [Cursor plugin submission reference](https://cursor.com/docs/reference/plugins).

The release check requires each mandatory gate even when a manifest is incomplete. It checks the recorded status and evidence files. An operator still reviews the evidence before recording a gate as passed.

The packager writes a complete release set to a private staging directory and publishes the checksum file last. Verify that checksum file before using the other artifacts. A concurrent packager stops at `dist/.package-lock`. If a build was interrupted, confirm that no packager is running before clearing the stale lock and rebuilding. The output directory must be a real directory in the repository.
