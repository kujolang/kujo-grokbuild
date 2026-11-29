# Provenance

[The ecosystem census](../manifests/ecosystem.json) records source revisions. [Dependency pins](../manifests/dependencies.json) include the official Kujo archive SHA-256 and extracted binary fingerprint on four targets, plus commit-specific source archives. The packaging script emits deterministic archives per commit and a checksum-verified dependency inventory. Agent projections include upstream Git links.

The logo is the Kujolang favicon retrieved from the official website. [Brand source](https://kujolang.ai/favicon.svg).

The dependency manifest pins both the public source archive checksum and its extracted regular-file tree digest. Setup verifies the archive before extraction, then checks the file count, byte count and path/content digest. Status, Doctor and local execution recheck the applicable cached sources. The tree pins can be regenerated with `python3 scripts/pin-source-trees.py /path/to/pinned/archives`. The generator verifies each archive against the existing pin before reading it.

Runtime pins also include the verified executable byte length. Kujo checks the opened regular file's exact size before hashing, limits hashing to that size, and rechecks file identity before trusting the result. The pin generator checks the runtime executable digest inside each already pinned release archive.
