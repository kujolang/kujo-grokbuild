# Testing

Run `node --test tests/package.test.mjs tests/integration.test.mjs` with Kujo on PATH. Integration tests use a disposable fixture, pinned dependencies and a real stdio server. Set KUJO_CURSOR_OFFLINE_ARTIFACTS to preloaded archives to run disconnected. Tests exercise bounded discovery, all three canonical implementations, inputs, policy, negative receipts, integrity, cancellation response handling, concurrency, preflight, profiles, symlink rejection, and install/remove behavior.

Run `node tests/cursor-host.mjs /absolute/path/to/agent` for an isolated official CLI probe. Real desktop, signed-in model and cloud tests require separate authorization. The default CI does not run inference.
