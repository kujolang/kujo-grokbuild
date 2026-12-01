# Profiles

Essentials is the default. Review and Build select their audited reference entries plus the basic local review pack. Ship adds release-oriented selection. Full selects the entire audited catalog. Custom selects locally admitted IDs from repeatable `--ability` values. The entire catalog remains searchable across these settings. Dependencies and authorization are checked separately.

```sh
./bin/kujo-grokbuild setup --workspace /absolute/repo --profile custom \
  --ability kujo.changebucket.changes.measure
```

Passive has no polling or hooks and runs only on a request. Assisted adds an on-demand suggestion to status. Governed explicitly reports that a completion gate is unavailable for this read-only pack. Grok Build-wide enforcement, automated governed completion and Jidoka continuation are pending.
