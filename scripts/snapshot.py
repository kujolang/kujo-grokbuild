"""Snapshot committed upstream contracts. Read Git objects, never checkout contents."""
import argparse
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
REPOS = """
kujo-hermes kujo-cmd kujo-command command-code-pr-1053 kujo-opencode kujo-pi paperclip
slack-agent-templates-release kujo ability ability-gateway mcp kujolang-mcp kennel
kennel-registry kujo-skills kujo-agents agents.kujolang.ai agents-sdk ai-sdk kujo-workflows
scout scent patchbrief changebucket fence spec eval shipcheck runledger watchdog workcell
dispatch muzzle casefile concord redact versionseal packwrite tribunal dossier howl lens
rag leash agent-black-box software-factory webops-factory videoops-factory
publishing-house-factory product-launch-factory hardening kujo-foreman relay site-kit
""".split()

FACTORIES = [
    "software-factory", "webops-factory", "videoops-factory",
    "publishing-house-factory", "product-launch-factory",
]

LOCAL_PACK = {
    "kujo.patchbrief.changes.summarize": "patchbrief",
    "kujo.changebucket.changes.measure": "changebucket",
    "kujo.shipcheck.repository.scan": "shipcheck",
}

MCP_CORE = {"kujo.mcp.manifest.validate", "kujo.mcp.repository.profile"}
FOREMAN_READ = {"kujo.foreman.change.analyze", "kujo.foreman.release.judge", "kujo.foreman.verification.plan"}

CURATED_AGENTS = {
    "context-packager": ("Prepare scoped repository context and source references.", True),
    "systems-architect": ("Plan requirements, boundaries, and acceptance criteria.", True),
    "core-developer": ("Implement scoped changes within the user-granted write boundary.", False),
    "code-reviewer": ("Review changes independently and report actionable findings.", True),
    "qa-lead": ("Evaluate acceptance evidence and regression coverage.", True),
    "visual-qa-agent": ("Inspect the rendered interface and report screenshot-backed findings.", True),
    "integration-engineer": ("Plan and coordinate scoped canonical workflow integrations.", True),
    "triage-agent": ("Investigate failures and preserve the evidence needed to reproduce them.", True),
    "release-verifier": ("Review release gates and evidence for the user's release decision.", True),
    "general-commander": ("Coordinate authorized specialists and surface approval decisions.", True),
}

MODES = ["essentials", "review", "build", "ship", "full", "custom"]


def git(repo, *args):
    return subprocess.check_output(["git", "-C", str(repo), *args], stderr=subprocess.PIPE)


def data(repo, pin, path):
    return json.loads(git(repo, "show", f"{pin}:{path}"))


def write(path, value):
    (HERE / path).write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def file_index(repo, pin):
    return git(repo, "ls-tree", "-r", "--name-only", "-z", pin).decode().rstrip("\0").split("\0")


def refs(repo, path, pin):
    return {"repository": repo, "commit": pin, "path": path}


def discover_definitions(obj):
    if isinstance(obj, dict):
        if obj.get("schema") == "kujo.ability/v1" and isinstance(obj.get("id"), str) and "input_schema" in obj:
            yield obj
        else:
            for value in obj.values():
                yield from discover_definitions(value)
    elif isinstance(obj, list):
        for value in obj:
            yield from discover_definitions(value)


def profiles_for(catalog):
    by_id = {entry["id"].split(".")[-1]: entry for entry in catalog}
    result = {}

    def collect(pid):
        entry = by_id[pid]
        return set(entry.get("ability_ids", [])) | set().union(
            *(collect(parent.split(".")[-1]) for parent in entry.get("extends", []))
        )

    for pid in by_id:
        result[pid] = collect(pid)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ecosystem", type=Path)
    parser.add_argument("--refresh", action="store_true", help="Adopt current committed source revisions")
    args = parser.parse_args()
    previous = {} if args.refresh else {r["repository"]: r for r in json.loads((HERE / "manifests/ecosystem.json").read_text())}
    snapshots, inventories = {}, {}
    for name in REPOS:
        repo = args.ecosystem / name
        try:
            top = Path(git(repo, "rev-parse", "--show-toplevel").decode().strip())
            if top.resolve() != repo.resolve():
                raise ValueError("Inherited repository")
            locked = previous.get(name)
            pin = git(repo, "rev-parse", "HEAD").decode().strip() if args.refresh else locked["commit"]
            if not pin:
                snapshots[name] = locked
                continue
            paths = file_index(repo, pin)
            inventories[name] = paths
            status = git(repo, "status", "--porcelain=v1", "--untracked-files=normal").decode().splitlines()
            snapshots[name] = locked or {
                "repository": name, "commit": pin,
                "branch": git(repo, "rev-parse", "--abbrev-ref", "HEAD").decode().strip(),
                "nearest_tag": git(repo, "describe", "--tags", "--always", pin).decode().strip(),
                "dirty_entries": len(status),
                "tracked_paths": len(paths),
                "source_paths": sum(p.endswith((".kujo", ".mjs", ".ts", ".py", ".rs")) for p in paths),
                "test_paths": sum(p.startswith(("tests/", "test/")) for p in paths),
                "contract_paths": sum(bool(re.search(r"manifest|schema|ability|kennel|install|registry|SECURITY", p, re.I)) for p in paths),
            }
        except (subprocess.CalledProcessError, ValueError):
            if not args.refresh and previous[name]["commit"]:
                raise
            snapshots[name] = {"repository": name, "commit": None}

    def read(repo, path):
        return data(args.ecosystem / repo, snapshots[repo]["commit"], path)

    abilities, variants, profile_sets = {}, {}, {}
    for catalog in ("kujo-hermes", "kujo-cmd", "kujo-opencode"):
        profile_sets[catalog] = profiles_for(read(catalog, "catalog/profiles.json"))
        for path in inventories[catalog]:
            if not re.fullmatch(r"catalog/(?:[a-z]+-)?abilities\.json", path):
                continue
            for row in read(catalog, path):
                definition = row["definition"]
                ability = definition["id"]
                if ability not in abilities:
                    abilities[ability] = (definition, row.get("source"), catalog)
                variants.setdefault(ability, []).append({
                    **refs(catalog, path, snapshots[catalog]["commit"]),
                    "definition": definition,
                    "binding": row.get("operation", row.get("adapter")),
                    "dependency": row.get("source"),
                })

    for repo, files in inventories.items():
        if repo in profile_sets:
            continue
        for path in files:
            if not path.endswith(".json") or not path.startswith(("packs/", "catalog/", "abilities/")):
                continue
            if re.search(r"/(tests?|fixtures?|examples?)/", path):
                continue
            try:
                definitions = list(discover_definitions(read(repo, path)))
            except (UnicodeError, ValueError):
                continue
            for definition in definitions:
                ability = definition["id"]
                abilities.setdefault(ability, (definition, repo, repo))
                variants.setdefault(ability, []).append({
                    **refs(repo, path, snapshots[repo]["commit"]), "definition": definition,
                })

    pi_source = git(args.ecosystem / "kujo-pi", "show", f'{snapshots["kujo-pi"]["commit"]}:src/capabilities.mjs').decode()
    pi = re.findall(r'tool: "(kujo_[a-z_]+)", label: "([^"]+)", pack: "([^"]+)", defaultActive: (?:true|false), approval: (true|false), sideEffect: "([^"]+)"', pi_source)
    special = {"kujo_ability_list": "kujo.ability.catalog.list", "kujo_ability_call": None,
               "kujo_status": "kujo.runtime.version.inspect", "kujo_check": "kujo.runtime.source.check",
               "kujo_doctor": None, "kujo_scout": "kujo.scout.repository.inspect",
               "kujo_scent": "kujo.scent.context.pack", "kujo_review_changes": "kujo.patchbrief.changes.summarize",
               "kujo_changebucket": "kujo.changebucket.changes.measure", "kujo_shipcheck": "kujo.shipcheck.repository.scan",
               "kujo_runledger": "kujo.runledger.runs.start", "kujo_dispatch_run": "kujo.dispatch.workflow.run",
               "kujo_mcp_make": "kujo.hermes.mcp.make.execute", "kujo_rag_query": "kujo.rag.knowledge.query",
               "kujo_watchdog": "kujo.watchdog.service.health"}
    recorded = []
    evidence_platforms = {"darwin": "macOS x64", "darwin x64": "macOS x64", "linux x64": "Linux x64"}
    for evidence_path in ("demos/local-evidence.json", "demos/standalone-evidence.json",
                          "demos/standalone-effect-evidence.json", "demos/standalone-qualification-evidence.json",
                          "demos/standalone-production-routes-evidence.json", "demos/standalone-parity-evidence.json",
                          "demos/foreman-workcell-evidence.json"):
        location = HERE / evidence_path
        if location.exists():
            report = json.loads(location.read_text())
            platform = report.get("platform", "macOS x64")
            recorded.extend({**row, "artifact": evidence_path, "platform": evidence_platforms.get(platform, platform)}
                            for row in report["evidence"])
    standalone = json.loads((HERE / "manifests/local-tools.json").read_text())
    entries, index = [], []
    for identifier, (definition, dependency, source) in sorted(abilities.items()):
        catalog_surface = identifier in {"kujo.ability.catalog.list", "kujo.ability.receipts.list"}
        surface = "standalone" if identifier in standalone else "gateway" if catalog_surface else "repository_review" if identifier in LOCAL_PACK else "mcp_core" if identifier in MCP_CORE else "foreman" if identifier in FOREMAN_READ else "inventory"
        profiles = set()
        for catalog, selections in profile_sets.items():
            if any(v["repository"] == catalog for v in variants[identifier]):
                profiles.update(pid for pid, ids in selections.items() if identifier in ids)
        profiles.update(["full", "custom"])
        if surface == "gateway" or identifier in LOCAL_PACK and definition["id"] != "kujo.shipcheck.repository.scan":
            profiles.update(["essentials", "review", "build", "ship"])
        if surface in {"mcp_core", "foreman", "standalone"}:
            profiles.update(["review", "build", "ship"])
        if identifier == "kujo.shipcheck.repository.scan":
            profiles.update(["ship"])
        if "review" in profiles:
            profiles.add("build")
        receipts = [receipt for receipt in recorded if receipt["ability_id"] == identifier]
        verified = surface in {"repository_review", "mcp_core", "foreman", "standalone"} and any(r["status"] == "succeeded" for r in receipts)
        status = "Supported and verified" if verified else "Supported but not yet verified"
        if surface == "inventory":
            status = "Blocked by a canonical dependency"
        if surface == "standalone":
            dependency = standalone[identifier]["product"] or None
        missing = "Standalone implementation unavailable."
        if identifier in {"kujo.opencode.gateway.call", "kujo.opencode.gateway.list"}:
            status = "Unsupported by the host"
            missing = "This contract requires a separately operated authenticated Ability gateway with its own tenant and approval authority. The standalone plugin does not implement that service."
        limitations = {
            "kujo.lens.page.check": "Uses the pinned bridge and Playwright package with an operator-owned Chromium cache. Only literal IPv4 loopback targets are admitted.",
            "kujo.packwrite.pack.init": "Requires an operator-selected loopback chat-completions endpoint and model. The MCP probe used an offline fixture provider.",
            "kujo.opencode.leash.deliver": "Requires an operator-configured loopback Leash instance and device credential.",
            "kujo.workcell.definition.run": "Requires a canonical policy-compliant local Docker engine and a digest-pinned local image.",
            "kujo.workflows.loop.run": "Supports bounded file and directory existence checks through the pinned runner. Arbitrary shell gates, commits and hooks are outside this standalone scope.",
            "kujo.foreman.verification.execute": "Requires a working isolated Workcell container runtime and a verified local image.",
            "kujo.scout.repository.inspect": "The scoped source fixture passed. The larger mixed-file fixture still fails in the pinned Scout runtime.",
            "kujo.watchdog.service.health": "Requires the local Watchdog service on IPv4 loopback port 7700.",
            "kujo.opencode.watchdog.read": "Requires the local Watchdog service on IPv4 loopback port 7700.",
            "kujo.watchdog.telemetry.record": "Requires the local Watchdog service on IPv4 loopback port 7700.",
        }
        row = {
            "id": identifier, "kind": "ability", "title": definition.get("title", identifier),
            "category": identifier.split(".")[1], "owner": dependency or (source if not catalog_surface else "ability"),
            "profiles": [mode for mode in MODES if mode in profiles],
            "execution": surface,
            "status": status,
            "dependency": dependency, "hermes_baseline": any(v["repository"] == "kujo-hermes" for v in variants[identifier]),
        }
        binding_definition = definition
        if identifier == "kujo.opencode.mcp.preview":
            # The upstream two-segment resource fails the current Ability validator.
            binding_definition = {**definition, "effects": [{"kind": "read", "resource": "kujo.repository.metadata"}]}
        index.append(row)
        entries.append({
            **({"binding_definition": binding_definition} if binding_definition != definition else {}),
            **row, "version": definition["version"],
            "input_schema": definition["input_schema"], "output_schema": definition["output_schema"],
            "effects": definition["effects"],
            "permissions": ["operator-selected local repository", "Grok Build MCP approval"] if surface in {"repository_review", "mcp_core", "foreman", "standalone"} else [],
            "approval": (
                "Grok Build host permission plus independent local terminal approval"
                if standalone.get(identifier, {}).get("approval")
                else "Standalone execution unavailable" if surface == "inventory"
                else "Grok Build host permission and local policy apply to executable calls"
            ),
            "platforms": ["macOS", "Linux"] if surface != "inventory" else [],
            "grok_build_mechanism": "gateway alias" if surface == "gateway" else "operator-bound Ability pack" if surface in {"repository_review", "mcp_core", "foreman", "standalone"} else "catalog",
            "limitations": limitations.get(identifier, "Installed wrapper uses canonical pack schemas, returned by Inspect"
                if surface in {"repository_review", "mcp_core", "foreman", "standalone"} else
                missing if surface == "inventory" else
                "Gateway operation, standalone canonical Ability invocation unavailable."),
            "dependencies": [dependency] if dependency else [],
            "verification_scope": (
                "Local MCP contract client on " + ", ".join(sorted({
                    r.get("platform") or "macOS x64" for r in receipts if r["status"] == "succeeded"
                })) if verified else
                "No canonical execution evidence"
            ),
            "test_evidence": sorted({r["artifact"] for r in receipts}) if verified else [],
            "receipt_references": [
                {"receipt_id": r["receipt_id"], "invocation_id": r["invocation_id"], "status": r["status"],
                 "sha256": r["sha256"], "artifact": r["artifact"]} for r in receipts
            ],
            "source_variants": variants[identifier],
        })

    for tool, title, pack, approval, effect in pi:
        index.append({"id": "pi:" + tool, "title": title, "kind": "host-capability", "category": pack,
                      "owner": "kujo-pi", "profiles": ["full", "custom"], "execution": "inventory",
                      "status": "Unsupported by the host", "canonical_equivalent": special.get(tool),
                      "approval": approval == "true", "declared_effect": effect,
                      "source": refs("kujo-pi", "src/capabilities.mjs", snapshots["kujo-pi"]["commit"])})

    for factory in FACTORIES:
        source = read(factory, "package.json")
        index.append({
            "id": factory, "kind": "factory", "title": factory.replace("-", " ").title(), "category": "factory",
            "owner": factory, "profiles": ["full", "custom"], "execution": "canonical-setup",
            "status": "Supported with external configuration", "dependency": source["name"],
            "package_version": source["version"], "bin": source.get("bin"), "engines": source.get("engines"),
            "setup": source.get("scripts", {}).get("setup"),
            "source": refs(factory, "package.json", snapshots[factory]["commit"]),
            "manual_url": "https://github.com/kujolang/" + factory,
        })

    projected = HERE / "specialists" / "agents"
    projected.mkdir(parents=True, exist_ok=True)
    for agent in read("kujo-agents", "agent-registry.json")["agents"]:
        slug = agent["id"].removeprefix("chain.")
        native = agent["id"].startswith("chain.") and slug in CURATED_AGENTS
        if native:
            description, readonly = CURATED_AGENTS[slug]
            source = agent["path"] + "/AGENT.md"
            pin = snapshots["kujo-agents"]["commit"]
            body = git(args.ecosystem / "kujo-agents", "show", f"{pin}:{source}").decode()
            (projected / (slug + ".md")).write_text(
                f"---\nname: {slug}\ndescription: {description}\nmodel: inherit\n"
                f"readonly: {str(readonly).lower()}\n---\n\n"
                f"Canonical source [{agent['id']}](https://github.com/kujolang/kujo-agents/blob/{pin}/{source}).\n\n"
                "Use only tools and effects authorized by the user and by Grok Build. Preserve canonical receipt IDs and report unavailable bindings.\n\n"
                + body
            )
        index.append({"id": agent["id"], "title": agent["name"], "kind": "agent", "category": agent["package"],
                      "owner": "kujo-agents", "profiles": ["full", "custom"],
                      "execution": "grok-build-specialist" if native else "canonical-agent-registry",
                      "status": "Supported but not yet verified" if native else "Supported with external configuration",
                      "source": refs("kujo-agents", agent["path"] + "/AGENT.md", snapshots["kujo-agents"]["commit"])})

    for path in inventories["kujo-skills"]:
        if re.fullmatch(r"skills/[^/]+/SKILL.md", path):
            skill = path.split("/")[1]
            index.append({"id": skill, "title": skill, "kind": "skill", "category": "skill", "owner": "kujo-skills",
                          "profiles": ["full", "custom"], "execution": "canonical-skill-source",
                          "status": "Supported with external configuration",
                          "source": refs("kujo-skills", path, snapshots["kujo-skills"]["commit"])})

    workflow_catalog = "docs/audit/workflow-catalog.json"
    for workflow in read("kujo-workflows", workflow_catalog)["active_workflows"]:
        index.append({"id": workflow["id"], "title": workflow["id"], "kind": "workflow", "category": "workflow",
                      "owner": "kujo-workflows", "profiles": ["full", "custom"], "execution": "canonical-workflow",
                      "status": "Supported with external configuration", "details": workflow,
                      "source": refs("kujo-workflows", workflow_catalog, snapshots["kujo-workflows"]["commit"])})

    counts = Counter(entry["kind"] for entry in index)
    write("manifests/ecosystem.json", list(snapshots.values()))
    write("manifests/catalog.json", index)
    fields = ("id", "title", "kind", "category", "owner", "execution", "status", "profiles")
    write("manifests/discovery.json", [{key: row[key] for key in fields} for row in index])
    write("manifests/parity.json", {"schema": "kujo.grokbuild.parity/v1", "counts": dict(counts),
                                  "hermes_reference": sum(r["hermes_baseline"] for r in entries), "abilities": entries})
    print(dict(counts))


if __name__ == "__main__":
    main()
