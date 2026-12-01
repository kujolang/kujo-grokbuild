# Evidence

An execution response includes the canonical receipt ID, invocation ID, selected definition digest, execution state, policy outcome, duration, dependency revisions, input digest, output digest and compact numeric product counters. The full canonical receipt bytes are retained in an envelope on the local machine. File names and full canonical output stay in that local evidence.

```text
kujo_receipts({ "invocation_id": "<actual invocation ID>" })
kujo_receipts({ "ability": "kujo.patchbrief.changes.summarize", "limit": 10 })
```

Follow `next_after` to continue a listing. Filters apply within the scanned page, which may be empty. Exact lookup checks the receipt and envelope digests, invocation ID and workspace fingerprint. SHA-256 detects corruption in operator-controlled local storage. It is unsigned.

For a successful ShipCheck execution, inspect the independent `scan_gate` value. Its scope is the metadata scan. After cancellations or a dropped reply, inspect retained evidence before deciding whether to retry.

## Export the verified canonical receipt

Use the terminal command to inspect or retain the original canonical receipt:

```sh
./bin/kujo-grokbuild receipt --workspace /absolute/repo --invocation-id INVOCATION_ID >receipt.json
```

Successful export emits the original JSON bytes without adding a newline. The command checks the digest and invocation/workspace identity before emitting evidence. The local operator can retrieve valid historical receipts after a workspace rebind, disable, move, or deletion by supplying the original canonical path printed by Setup.

New receipts record the bound checkout identity digest alongside the workspace path digest. Receipts retained under the current package schema keep their original envelope and remain readable. A malformed receipt produces a per-item diagnostic in listings. The page cursor advances even when an entry cannot be decoded. An execution whose receipt exceeds the retained-file limit reports `receipt_size_limit` and retains its invocation ID for audit lookup.

When the canonical runtime returns a failure without a receipt, Kujo reports the failure code and invocation ID for audit lookup.

MCP receipt lookup and listing are scoped to the currently bound checkout when an envelope carries a checkout identity digest. An explicit lookup without a matching checkout identity returns `receipt_checkout_mismatch`. The operator can still use the terminal receipt export for that invocation. Older envelopes with only a workspace path digest are excluded from MCP listings and lookup. They remain available through verified terminal export.
