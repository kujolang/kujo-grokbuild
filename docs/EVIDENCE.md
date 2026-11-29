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
./bin/kujo-cursor receipt --workspace /absolute/repo --invocation-id INVOCATION_ID >receipt.json
```

Successful export emits the original JSON bytes without adding a newline. The command checks the digest and invocation/workspace identity before emitting evidence. It can retrieve valid historical receipts after a workspace rebind or disable. It runs as a local operator command.
