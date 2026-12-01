# Releasing

Once `npm run release:check` reports readiness and the [production evidence](PRODUCTION-READINESS.md) has been reviewed, run the package tests, `node scripts/package.mjs`, and verify dist/SHA256SUMS. Compare the archive SHA across two builds from the same commit. The committed manifest can be tested through Grok Build’s local plugin import. Keep direct MCP test evidence separate from native feature validation.

Distribution materials are prepared under the marketplace brief. A public Git repository and Grok Build Marketplace approval are required for a Marketplace listing. GitHub releases, Kennel enrollment, website publication and Marketplace submission require specific authorization. CI builds artifacts and does not publish them. [Grok Build plugin submission reference](https://docs.grok.com/build/agents-window/reference/plugins#submitting-a-plugin).

The release check requires each mandatory gate and checks each recorded status and evidence file. The local execution gate requires successful receipt summaries for all three local Abilities at the pinned revisions, including the recorded ShipCheck verdict. The Grok Build CLI gate requires a versioned probe with a ready registration, the six expected tools and evidence of removal. An operator reviews evidence provenance and any remaining gate before marking it passed.

The packager writes a complete release set to a private staging directory and publishes the checksum file last. Verify that checksum file before using the other artifacts. A concurrent packager stops at `dist/.package-lock`. If a build was interrupted, confirm that no packager is running before clearing the stale lock and rebuilding. The output directory must be a real directory in the repository.

The packager builds `kujo-grokbuild-<version>.tar.gz` from the committed files at `HEAD`. The extracted folder is `kujo-grokbuild/`. Check the archive listing before tagging. Keep rendered video and editable media projects outside the plugin repository. The demo directory retains the current walkthrough transcript and provenance, along with the verification evidence cited by the release gates.
