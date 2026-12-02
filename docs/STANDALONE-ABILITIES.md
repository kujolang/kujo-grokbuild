# Standalone Abilities

Kujo for Grok Build loads its own Kujo workers and executes canonical Kujo runtime commands and product modules. The plugin installs pinned product packages into its private cache. Existing Grok Build configuration remains independent of other integrations.

```sh
./bin/kujo-grokbuild plan --profile full
./bin/kujo-grokbuild install-plugin
./bin/kujo-grokbuild setup --workspace /absolute/path/to/repo --profile full
```

Full provisions all standalone packs shipped in this build. Use `--tools` with another profile for the standalone runtime and product catalog. The profile determines which installed Abilities may run. Setup verifies archive and extracted-tree digests. A desktop session can use `kujo_discover`, `kujo_inspect`, and `kujo_execute` through the same six-tool connection. The packaged catalog includes historical Ability names to preserve their published contracts.

Use `kujo_status` for installation readiness and the [parity manifest](../manifests/parity.json) for execution evidence. Each standalone execution preserves a canonical receipt. Small product results appear inline. Export the complete receipt from the operator terminal.

```sh
./bin/kujo-grokbuild receipt --workspace /absolute/path/to/repo --invocation-id ID
```

Effectful routes return an approval request. Review it in the local terminal using the command in [Approvals](APPROVALS.md). Local source execution for the preview/execute contract admits the bounded run mode. Managed knowledge uses the canonical offline RAG engine. Starter generation uses pinned canonical components or the Kujo generator.

The Full profile installs 80 standalone routes from 82 audited IDs, including all 51 Hermes reference IDs. Two external Ability-gateway contracts remain catalog-only because they address a separately managed service.

Local receipt evidence covers 79 of the 80 standalone routes, including all 51 baseline IDs. The remaining supported route is Foreman verification through Workcell. The [parity manifest](../manifests/parity.json) distinguishes receipt-backed execution, dependency readiness and inventory-only coverage. The [production route probe](../demos/standalone-production-routes-evidence.json) verified a live Workcell container via Colima, PackWrite with a local fixture model endpoint, and passing and failing Loop Engineering gates. Docker Desktop lacked the AppArmor protection canonical Workcell requires. The [qualification probe](../demos/standalone-qualification-evidence.json) covers Dispatch, RunLedger, live local Watchdog, and a scoped Scout scan. Scout still fails on the larger mixed-file fixture. Tests used a fixture operator for approvals. Native Desktop qualification remains open.

### Lens, Leash and Foreman verification

Lens takes local screenshots using the pinned Kujo Lens bridge and Playwright Core. Install Chromium into an operator-owned cache outside the checkout using the pinned Playwright Core package's `node cli.js install chromium --only-shell` command. Then bind the cache:

```sh
./bin/kujo-grokbuild setup --workspace /absolute/path/to/repo --profile full \
  --lens-browsers /absolute/path/to/playwright-cache
```

Start the app on loopback and invoke `kujo.lens.page.check` with `{"url":"http://127.0.0.1:3000/","output_dir":"lens-proof","quick":true}`. Use a new output directory and approve the request at the terminal. The returned product verdict and the report describe the checks. Lens uses its canonical browser networking policy for page resources.

Leash delivery uses an optional local Kujo Leash daemon and a registered device token. Set `KUJO_GROKBUILD_LEASH_ORIGIN` to its literal IPv4 loopback origin and `KUJO_GROKBUILD_LEASH_TOKEN_FILE` to the real absolute path of the operator-owned token file (mode 0600, outside the checkout) in the MCP launch environment. Call `kujo.opencode.leash.deliver` with that origin and a canonical Leash intervention event. Approval authorizes delivery. A receipt with `awaiting_decision` confirms acceptance by Leash.

Foreman verification needs a Workcell-compliant Docker engine and a locally present immutable image that supplies Kujo. Pass `--foreman-image sha256:IMAGE_ID` alongside `--docker-binary` and `--docker-socket`. Use the canonical `verify-kujo-check` or `verify-kujo-tests` check ID in a committed checkout. A successful end-to-end execution is still pending. The local Colima container store reported an I/O error while preparing the proof image.

[Local Lens and Leash evidence](../demos/standalone-parity-evidence.json) includes the screenshot digest, Leash event result and independent receipt export digests. To reproduce, supply the browser cache as `KUJO_PROBE_LENS_BROWSERS` or provide an isolated Leash fixture as `KUJO_PROBE_LEASH_EVENT` with the two Leash environment variables above, then run `node scripts/probe-standalone-effects.mjs /absolute/path/to/parity-proof.json --parity`.

### Workcell, PackWrite and Loop Engineering

Provision the optional PackWrite endpoint and Workcell engine in the private workspace configuration. Pass either pair independently if you only need one.

```sh
./bin/kujo-grokbuild setup --workspace /absolute/path/to/repo --profile full \
  --packwrite-endpoint http://127.0.0.1:11434/v1/chat/completions \
  --packwrite-model YOUR_LOCAL_MODEL \
  --docker-binary /absolute/path/to/docker \
  --docker-socket /absolute/path/to/docker.sock
```

- Invoke `kujo.packwrite.pack.init` with `{"prompt_file":"MEGA_PROMPT.md","provider":"local","model":"YOUR_LOCAL_MODEL"}`. The local endpoint receives the prompt and PackWrite's repository context summary after terminal approval. The tool uses the chosen endpoint and model instead of inheriting host credentials. Keep the model loaded locally. Rerun setup with the optional settings you want to keep.
- Invoke `kujo.workcell.definition.run` with `{"file":"workcell.json"}`. Use a clean committed checkout, a local Docker engine that satisfies Workcell security policy, and a digest-pinned image already present in that engine. The admitted v1 JSON definition uses a Git worktree, no network or host secrets, a read-only container root and a workload timeout of at most 15 seconds. The engine must be able to mount the checkout and private temporary paths.
- Invoke `kujo.workflows.loop.run` with `{"config":"loop.yml"}`. The bounded profile accepts required file and directory existence gates. It runs the canonical runner over the approved snapshot and retains its summary and ledger. Arbitrary commands, commits, and memory hooks are outside this profile.

```yaml
objective: Verify release inputs
max_iterations: 1
eval_gates:
  - id: changelog
    command: test -f CHANGELOG.md
  - id: docs
    command: test -d docs
```

Reproduce the effect probe in a disposable checkout with the pinned Kujo runtime and product packages.

```sh
node scripts/probe-standalone-effects.mjs /absolute/path/to/new-proof.json
node scripts/probe-standalone-effects.mjs /absolute/path/to/qualification.json --remaining
node scripts/probe-standalone-effects.mjs /absolute/path/to/production-routes.json --production-routes
```

For the three live Watchdog operations, run a disposable canonical Watchdog instance on IPv4 loopback port 7700 before the qualification probe. The checked-in evidence records the server revision and accepted telemetry count.

To require a passing container run in the production route probe, preload a digest-pinned image into a policy-compliant local Docker daemon. Run this command from a host location the daemon can mount.

```sh
TMPDIR=/absolute/path/to/daemon-shared-temp \
KUJO_GROKBUILD_DOCKER_BINARY=/absolute/path/to/docker \
KUJO_GROKBUILD_DOCKER_SOCKET=/absolute/path/to/docker.sock \
KUJO_GROKBUILD_PROBE_WORKCELL_IMAGE='repository/image@sha256:YOUR_IMAGE_DIGEST' \
KUJO_GROKBUILD_PROBE_REQUIRE_WORKCELL=1 \
node scripts/probe-standalone-effects.mjs /absolute/path/to/production-routes.json --production-routes
```
