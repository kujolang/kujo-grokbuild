"""Record extracted-tree digests from the checksum-pinned release archives."""
import hashlib
import json
from pathlib import Path, PurePosixPath
import sys
import tarfile

manifest = Path(__file__).resolve().parents[1] / "manifests" / "dependencies.json"
pins = json.loads(manifest.read_text())
archives = Path(sys.argv[1])

def checked_archive(pin):
    path = archives / pin["asset"]
    if path.stat().st_size != pin["bytes"] or hashlib.sha256(path.read_bytes()).hexdigest() != pin["sha256"]:
        raise SystemExit(f"Checksum mismatch for {path.name}")
    return path


for pin in pins["runtimes"].values():
    path = checked_archive(pin)
    with tarfile.open(path) as archive:
        member = archive.getmember("kujo")
        if not member.isfile():
            raise SystemExit(f"Runtime member is invalid in {path.name}")
        with archive.extractfile(member) as binary:
            if hashlib.sha256(binary.read()).hexdigest() != pin["binary_sha256"]:
                raise SystemExit(f"Binary checksum mismatch for {path.name}")
        pin["binary_bytes"] = member.size

for pin in pins["sources"].values():
    path = checked_archive(pin)
    records = {}
    total = 0
    with tarfile.open(path) as archive:
        for member in archive:
            parts = PurePosixPath(member.name).parts
            if not parts or parts[0] in ("/", "..") or ".." in parts:
                raise SystemExit(f"Invalid path in {path.name}")
            if member.isdir():
                continue
            name = "/".join(parts[1:]).encode()
            if not member.isfile() or not name or name in records:
                raise SystemExit(f"Invalid file entry in {path.name}")
            with archive.extractfile(member) as source:
                records[name] = hashlib.sha256(source.read()).hexdigest().encode()
            total += member.size
    tree = hashlib.sha256()
    for name in sorted(records):
        tree.update(name + b"\0" + records[name] + b"\n")
    pin.update(tree_sha256=tree.hexdigest(), tree_files=len(records), tree_bytes=total)

manifest.write_text(json.dumps(pins, indent=2) + "\n")
