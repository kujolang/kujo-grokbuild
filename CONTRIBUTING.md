# Contributing

Use the pinned runtime and make isolated fixture changes. Run the package and integration checks described in [testing](docs/TESTING.md). Refresh the audited canonical catalog deliberately with `python3 scripts/snapshot.py /path/to/kujo-repos --refresh`, then review source variants and counts. Keep release artifacts tied to source commits and separate native-host evidence from test client evidence.
