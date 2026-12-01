# Lifecycle observations

Passive installation includes no hooks. To opt into native Grok Build session notifications:

```sh
./bin/kujo-grokbuild install-observer
./bin/kujo-grokbuild setup --workspace /absolute/repo --mode assisted --observe
```

Reload Grok Build where local hooks are allowed. Setup with `--ship` as well when you use the optional release scan. Kujo Observer can receive sessionStart and sessionEnd. It requires one operator-bound workspace and records only event kind, the one-way session identifier digest, timestamp, bounded duration, and allowlisted end reason in the workspace's local state.

Hooks are observational and fail open. There is no remote telemetry. Background-agent events, prompt and tool contents, paths from transcripts, credential fields and unrecognized reasons are omitted. Records are deduplicated by session and event. Concurrent hooks serialize counting and publication in the workspace so the observation directory stays within 10,000 entries. Hooks skip recording at capacity or when the lock is unavailable within 250 ms. Remove the Kujo Observer overlay or rerun setup without `--observe` to stop recording.

The hook protocol fixture verifies metadata filtering and passive silence. Native host invocation is pending. [Grok Build hook reference](https://docs.grok.com/build/agents-window/hooks).
