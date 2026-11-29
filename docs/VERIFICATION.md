# Verification

[Local evidence](../demos/local-evidence.json) records successful PatchBrief, ChangeBucket and ShipCheck invocation evidence and the canonical failure from an executable Git filter. The test suite checks unsuccessful product gates independently of Ability execution status and checks a damaged receipt is rejected.

[Cursor CLI evidence](../demos/cursor-cli-evidence.json) records the installed native-plugin probe, positive direct registration and tools listing, and fallback removal on an official Cursor build. Native chat commands and approvals require interactive host verification. No model inference or account credential was used.

A credential-free desktop smoke used the signed official Cursor 3.32.10 macOS x64 build and a disposable app profile, home directory, and Git workspace. The workbench opened, but MCP registration and extension-host activation were not observed in the unsigned-in session. The native editor gate remains blocked. [Desktop smoke evidence](../demos/cursor-desktop-smoke.json).

The desktop local installation used the same signed app in its normal user profile and opened a disposable Git checkout. Cursor discovered the native plugin server, then reported two MCP client-creation IPC timeouts. A separate stdio probe used the exact installed launcher, found six tools, and ran and retrieved canonical receipts for all three local Abilities. The connection failure is inside the observed desktop flow and its cause remains open. [Installation probe](../demos/cursor-desktop-local-install.json).
