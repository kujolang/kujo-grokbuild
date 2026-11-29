# Existing integration comparison

| Host | Examined surface | Reuse |
| --- | --- | --- |
| Hermes | service.py, approval.py, commands.py, catalog, lifecycle and approval tests | Six-tool topology and baseline definitions. Hermes grants are scoped to its session, task, workspace, digest, input and argv. |
| CMD | lib/app.mjs, stdio MCP, generated build manifest | The historical generic LocalAbilityRuntime lives in MCP's pinned JavaScript revision. CMD binds project state and handlers separately. Native local execution here uses the host-neutral Kujo Ability pack. |
| OpenCode | lib/gateway.mjs, seven catalogs, generated gateway contracts | Definition variants and independently configured canonical gateway path. |
| Pi | src/capabilities.mjs, signed integration registry, extensions/kujo.ts | Account for aliases and effect differences. Pi-specific provider and event scope stays with Pi. |
| Paperclip | Component registry, bundled Workcell/MCP, production install verification | Preserve routing, state and deployment ownership. |
| Slack | Agent host, OAuth and event connectors | Slack identity and authorization are platform-specific. |
| Existing Cursor | MCP connector host-configs/cursor.json | Independent canonical connector for service-backed Abilities. |
