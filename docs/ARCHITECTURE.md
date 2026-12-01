# Architecture

Grok Build native components invoke a small persistent stdio process. For tool calls it asks the MCP client for roots, bounds requests and responses, establishes a server-owned invocation ID, and passes bounded EOF-framed JSON to Kujo. Metadata calls run without loading the canonical execution pack. The execution worker imports the pinned canonical Ability registry and invokes the product through its JSON process binding.

Setup owns OS-specific dependency staging, checksums and workspace binding. The Kujo application owns search, profile selection, admission to the local read-only pack, and atomic audit and evidence output. Canonical Ability owns schema checks, the policy evaluation, handler binding and receipt construction. Product-specific heuristics and checks stay in canonical CLIs or Kujo Ability packs. The optional MCP core worker imports the canonical pack and uses the same receipt adapter without process, environment-read or network capabilities.

The host policy and the operator binding are independent. Host roots identify a candidate workspace. The model cannot submit a workspace or authority field as an execution argument.
