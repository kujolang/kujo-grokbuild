# Approvals

The ready local bindings have canonical read effects. The operator setup authorizes discovery of the chosen workspace and use of the installed read-only bindings. Grok Build separately controls the MCP connection and tool invocation permissions. The gateway supplies its own principal and invocation, plus an empty canonical approval object. Inputs that try to submit a path, effects or an approval flag are rejected by the host schema or the canonical pack schema.

The expanded standalone pack uses the same read-only policy. See [Standalone Abilities](STANDALONE-ABILITIES.md).

The release gates for effectful execution include a real human approval source, binding to principal/workspace/Ability/digest/exact input/effects/expiry, atomic one-use consumption, replay and expiration tests, and native host qualification. The separate canonical gateway connector uses its own service policy and approval system.
