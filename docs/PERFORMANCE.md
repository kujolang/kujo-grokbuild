# Performance

[Raw measurements](../benchmarks/macos-x64.json) were collected on an Intel Core i7 macOS x64 development machine running Node 26.12.1 and pinned Kujo 1.10.0. The benchmark launches the actual stdio process, uses a small tracked-change fixture, and exercises pin verification and the operating-system filesystem. Run it with `node benchmarks/run.mjs`.

| Metric | Recorded observations |
| --- | --- |
| Local startup handshake | 96–107 ms over eight new Node processes. The median is about 102 ms. This includes process startup and misses the <100 ms target. Grok Build's own initialization was outside the measurement. |
| Idle | 40.3 MiB RSS, no increase in measured CPU time over three seconds. |
| MCP tool listing | 2,340 bytes of JSON before MCP frame overhead. Six schemas. |
| Discovery | 193 ms on the first request with runtime hashing, then 40–45 ms across seven warm calls. |
| PatchBrief invocation | 588–649 ms wall time over eight calls. Canonical receipt durations 462–504 ms. These measurements include process and audit work. |
| Exact receipt lookup | 32–36 ms over eight calls. |
| Clean HTTPS setup | 10.19 seconds, 20,479,878 pinned artifact bytes, roughly 44.9 MiB allocated after the full trial. |
| Warm setup | 430–451 ms, zero additional downloads across five repeats. |
| Concurrency | Three simultaneous local review operations completed in 678 ms. |
| Cancellation boundary | A ping completed in 0.34 ms after cancellation. This measures transport responsiveness, not termination of admitted subprocesses. |

The sample does not isolate receipt generation time, Grok Build host overhead or optional browser/factory components. Installation timing is machine and network dependent. Recovery evidence comes from the integration suite's invalid frame, corrupt archive, tamper, and registration removal cases.

The follow-up audit measured a 44.91 ms warm discovery median and a 129.13 ms startup median on this workstation using preloaded archives. See the matched [hardening benchmark](https://github.com/kujolang/kujo-grokbuild/blob/c5869d96f39844635329630ca389b9e2108444fb/docs/audits/repository-hardening.md#performance) for the baseline and sample ranges.

For a benchmark that reuses an existing runtime, set `KUJO_GROKBUILD_BENCH_RUNTIME` to its absolute path. The benchmark confirms the binary matches the release pin. See the [third hardening pass samples](https://github.com/kujolang/kujo-grokbuild/blob/c5869d96f39844635329630ca389b9e2108444fb/docs/audits/release-hardening-pass-3.md#performance) for the matched comparison.

A further [eight-launch sample](../benchmarks/local-startup-followup-macos-x64.json) recorded 68.13–108.69 ms, with an 83.81 ms median. Three launches exceeded 100 ms. This is protocol process startup with a reused pinned runtime and excludes Grok Build Desktop startup.

The [paired launcher benchmark](../benchmarks/grokbuild-startup-overhead-macos-x64.json) measured the integration's added warm startup overhead over a minimal Node stdio initialize response. On Intel macOS with Node 22.23.4, across 24 interleaved pairs the median added time was 57.85 ms. 23 of 24 pairs stayed below the 100 ms target, meeting the 95% requirement. The maximum added time was 112.97 ms. The actual launcher median was 229.46 ms including Node process startup. Grok Build's UI initialization is measured separately from this budget. Run `node benchmarks/startup.mjs` to repeat the protocol benchmark.

The MCP response budget uses the existing encoded byte length to accept small results or reject oversized ones before checking the exact nested encoding near the limit. The 49,152-byte cutoff and error response stay the same. In ten alternating samples on Intel macOS with Node 22.23.5, the result step for 1,000 synthetic 11.9 KB tool results took a median of 85.76 ms before and 39.02 ms after. All 117 ASCII, Unicode, escaped-character and size-boundary cases produced identical responses.
