# Language decisions

| Component | Language | Kujo evaluation and canonical reuse |
| --- | --- | --- |
| Discovery, profiles, inspection, local policy, execution and receipts | Kujo | Runtime offers bounded JSON, confined writes and argv execution. Reuses Ability registry, services and product bindings. |
| Persistent MCP framing | JavaScript | Kujo read_stdin finishes on EOF. input has no caller-specified byte bound. A bounded incremental stdio API with cancellation would make transport migration practical. |
| Bootstrap | POSIX shell and JavaScript | Must run before Kujo exists. Resolves Node for transport and installs pinned official Kujo assets. OS filesystem and process primitives stay in the bootstrap. |
| Native package | JSON and Markdown | Grok Build defines the manifests, components and frontmatter. Agent content uses canonical sources. |
| Local provider transport and operator binding | JavaScript | Reuses the existing stdio host layer and canonical tool endpoints. Profile admission and receipt persistence run in Kujo. |
| Optional Hermes provider | Python | Hermes publicly exposes its command planner, schema checks, execution service, and receipt store as Python modules. This optional adapter preserves those contracts. |
| Snapshot and protocol test drivers | Python and JavaScript | Development-only tools drive Git object reads and an independent subprocess client. Python is required only for the optional Hermes provider and development tooling. |
