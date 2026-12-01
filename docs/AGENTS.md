# Agents

The optional Kujo Specialists plugin projects ten pinned Chain of Command agents. Running the installer without agent filters installs the ten bundled agents. The main plugin installs none.

```sh
./bin/kujo-grokbuild install-specialists --agent code-reviewer --agent release-verifier
```

The projections are Context Packager, Systems Architect, Core Developer, Code Reviewer, QA Lead, Visual QA Agent, Integration Engineer, Triage Agent, Release Verifier, and General Commander. Each names its canonical source commit and inherits the host model. The nine non-build projections use Grok Build's readonly field. Grok Build tool permissions and the Kujo gate still apply. Projects and other registered groups remain accessible from [Agent Registry](https://agents.kujolang.ai/). Native Dispatch-to-Grok Build subagent delegation remains unverified.
