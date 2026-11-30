# Verification

[Local evidence](../demos/local-evidence.json) records successful PatchBrief, ChangeBucket and ShipCheck invocation evidence and the canonical failure from an executable Git filter. The test suite checks unsuccessful product gates independently of Ability execution status and checks a damaged receipt is rejected.

[Cursor CLI evidence](../demos/cursor-cli-evidence.json) records the installed native-plugin probe, positive direct registration and tools listing, and fallback removal on an official Cursor build. Native chat commands and approvals require interactive host verification. No model inference or account credential was used.

A credential-free desktop smoke used the signed official Cursor 3.32.10 macOS x64 build and a disposable app profile, home directory, and Git workspace. The workbench opened, but MCP registration and extension-host activation were not observed in the unsigned-in session. The native editor gate remains blocked. [Desktop smoke evidence](../demos/cursor-desktop-smoke.json).

The November 29 desktop local installation used the same signed app in its normal user profile and opened a disposable Git checkout. Cursor discovered the native plugin server, then reported two MCP client-creation IPC timeouts. A separate stdio probe used the exact installed launcher, found six tools, and ran and retrieved canonical receipts for all three local Abilities. [Installation probe](../demos/cursor-desktop-local-install.json).

The November 30 signed-in session connected to the native plugin server and recorded six tools in the disposable workspace. Those observations establish workbench connectivity. They leave real roots, model-driven invocation and receipt retrieval open. The workbench reused the stdio process already running before the package update. [Signed-in desktop evidence](../demos/cursor-desktop-signed-in.json).

The signed-in Agent subsequently called the global native server's `kujo_status`. The status reported `workspace_unbound`, so the prompt stopped before invoking an Ability. The project registration pins the setup-approved checkout and passed Status, PatchBrief, receipt lookup and terminal digest verification through an independent stdio client. The official Cursor CLI listed its six tools after enabling it in an isolated profile. [Earlier run evidence](../demos/cursor-desktop-workspace-registration.json).

After enabling the project server in Customize, two signed-in Cursor Desktop 3.32.10 prompts completed with Grok 4.7 using the project namespace. Both reached Status, PatchBrief and receipt lookup. Each reported one changed file. The fixture's existing diff was preserved, and terminal export matched each digest. The screen demo uses actual Cursor window captures from the first successful run. [Signed-in end-to-end evidence](../demos/cursor-desktop-e2e.json).
