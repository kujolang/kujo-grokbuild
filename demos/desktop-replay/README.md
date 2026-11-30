# Kujo Cursor smoke-test replay

The first scene reflects the actual signed-in Cursor transcript. The final scene uses the independent stdio invocation from the generated project registration. It is a transcript replay with locally produced evidence.

The receipt and environment are recorded in [workspace registration evidence](../cursor-desktop-workspace-registration.json). The desktop retry requires its own evidence before advancing the release gate.

Run these commands from this directory with Node.js, Chrome and FFmpeg available.

```sh
npx hyperframes@0.10.2 preview --background
npx hyperframes@0.10.2 check --json
npx hyperframes@0.10.2 render --quality delivery --output kujo-cursor-smoke-test.mp4
```
