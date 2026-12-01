"""Stdio transport and terminal confirmation for the canonical Hermes service."""
import argparse
import json
import os
from pathlib import Path
import re
import sys
import time
import uuid

from kujo_hermes.commands import plan
from kujo_hermes.config import Config
from kujo_hermes.files import open_regular
from kujo_hermes.service import Service, execution_digest

LIMIT = 65536


def encode(value):
    return json.dumps(value, ensure_ascii=True, allow_nan=False, separators=(",", ":"))


def describe(item):
    d = item["definition"]
    return {"name": d["id"], "inputSchema": d["input_schema"], "outputSchema": d["output_schema"],
            "_meta": {"kujo/abilityId": d["id"], "kujo/abilityVersion": d["version"],
                      "kujo/abilityDigest": item["digest"], "kujo/effects": d["effects"]}}


def binding(service, ability, submitted, workspace):
    item = service.catalog.get(ability)
    data = service.normalize_input(item, submitted)
    argv, cwd, env = plan(item, data, workspace, service.config)
    stats = [entry.lstat() for entry in (workspace, workspace / ".git")]
    if not (workspace / ".git").is_dir() or (workspace / ".git").is_symlink():
        raise PermissionError("Expected a standalone Git checkout")
    identity = [[stat.st_dev, stat.st_ino] for stat in stats]
    return item, execution_digest(item, data, workspace, argv, cwd, env), identity


def invoke(service, workspace, ability, submitted):
    outcome = service.execute(ability, submitted, str(workspace))
    key = outcome.get("receipt_id")
    if key:
        view = service.receipts(receipt_id=key, limit=524288)
        if view["next_offset"] is not None:
            return {"ok": False, "code": "hermes_receipt_limit", "receipt_id": key}
        return {"ok": outcome["ok"], "receipt": json.loads(view["text"])}
    return {"ok": False, "code": "hermes_invocation_unconfirmed"}


def prepare(service, workspace, pending, ability, submitted):
    if not isinstance(submitted, dict) or {"approval", "_kujo"} & submitted.keys():
        raise PermissionError("Approval controls are private")
    item, digest, identity = binding(service, ability, submitted, workspace)
    if not service.privileged(item):
        return invoke(service, workspace, ability, submitted)
    now = time.time()
    entries = list(pending.glob("*.json"))
    for old in entries:
        try:
            if old.lstat().st_mtime + 300 < now:
                old.unlink(missing_ok=True)
        except FileNotFoundError:
            pass
    if len(entries) >= 100:
        return {"ok": False, "code": "hermes_approval_queue_full"}
    key = str(uuid.uuid4())
    packet = {"ability": ability, "input": submitted, "digest": digest, "identity": identity,
              "workspace": str(workspace), "expires": now + 300}
    with os.fdopen(os.open(pending / (key + ".json"), os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as file:
        file.write(encode(packet))
    return {"ok": False, "code": "ability_approval_required", "approval_request": {
        "id": key, "message": "Run the registered Hermes launcher with --approve ID in a terminal."}}


def approve(service, workspace, pending, key):
    if not sys.stdin.isatty() or not sys.stdout.isatty() or not re.fullmatch(r"[0-9a-f-]{36}", key):
        raise PermissionError("Approval needs a terminal and a provider-issued ID")
    path = pending / (key + ".json")
    with open_regular(path) as (source, meta):
        if meta.st_size > LIMIT or meta.st_mode & 0o077 or meta.st_uid != os.getuid():
            raise PermissionError("Invalid approval packet")
        packet = json.load(source)
    ability, submitted = packet["ability"], packet["input"]
    item, digest, identity = binding(service, ability, submitted, workspace)
    if identity != packet["identity"] or digest != packet["digest"] or packet["workspace"] != str(workspace):
        raise PermissionError("The execution binding changed")
    if time.time() > packet["expires"]:
        raise PermissionError("The approval expired")
    print(encode({"workspace": str(workspace), "definition": item["definition"], "input": submitted, "request_digest": digest}))
    if input("Type APPROVE to run this once: ") != "APPROVE":
        return {"ok": False, "code": "approval_declined"}
    path.unlink()
    service.approve = lambda _operation, reason, **_unused: {"approved":
        time.time() <= packet["expires"] and binding(service, ability, submitted, workspace)[2] == identity
        and json.loads(reason)["request_digest"] == digest}
    return invoke(service, workspace, ability, submitted)


def serve(service, workspace, pending):
    initialized = False
    for line in iter(lambda: sys.stdin.buffer.readline(LIMIT + 1), b""):
        if len(line) > LIMIT:
            return
        request = {}
        try:
            request = json.loads(line)
            method, params = request["method"], request.get("params", {})
            if "id" not in request:
                continue
            if method == "initialize" and not initialized and params["protocolVersion"] == "2025-11-25":
                initialized = True
                result = {"protocolVersion": "2025-11-25", "capabilities": {"tools": {}},
                          "serverInfo": {"name": "kujo-hermes-provider", "version": "0.1.0"}}
            elif initialized and method == "tools/list":
                result = {"tools": [describe(item) for item in service.catalog.exposed().values()]}
            elif initialized and method == "tools/call":
                try:
                    outcome = prepare(service, workspace, pending, params["name"], params["arguments"])
                except (ValueError, PermissionError, OSError):
                    outcome = {"ok": False, "code": "hermes_preflight_failed"}
                result = {"content": [], "structuredContent": outcome}
            else:
                raise ValueError("Invalid method")
            response = {"result": result}
        except (ValueError, KeyError, TypeError, AttributeError):
            response = {"error": {"code": -32602, "message": "Invalid provider request"}}
        response.update(jsonrpc="2.0", id=request.get("id") if isinstance(request, dict) else None)
        print(encode(response), flush=True)


def main():
    parser = argparse.ArgumentParser()
    for option in ("workspace", "data", "ecosystem", "kujo"):
        parser.add_argument("--" + option, type=Path, required=True)
    parser.add_argument("--approve")
    args = parser.parse_args()
    workspace, data = args.workspace.resolve(strict=True), args.data.resolve(strict=True)
    if data.is_relative_to(workspace) or data != args.data or data.stat().st_uid != os.getuid() or data.stat().st_mode & 0o077:
        raise PermissionError("Use a private data directory outside the checkout")
    if args.approve is None and Path.cwd().resolve() != workspace:
        raise PermissionError("Provider workspace differs from the operator configuration")
    pending = data / "pending"
    pending.mkdir(mode=0o700, exist_ok=True)
    if pending.is_symlink() or pending.stat().st_uid != os.getuid() or pending.stat().st_mode & 0o077:
        raise PermissionError("Unsafe approval storage")
    config = Config.parse({"ecosystem_root": str(args.ecosystem.resolve(strict=True)),
                           "kujo_bin": str(args.kujo.resolve(strict=True)),
                           "trusted_workspaces": [str(workspace)], "profile": "full", "timeout_seconds": 25})
    service = Service(config, data)
    try:
        if args.approve:
            print(encode(approve(service, workspace, pending, args.approve)))
        else:
            serve(service, workspace, pending)
    finally:
        service.close()


if __name__ == "__main__":
    main()
