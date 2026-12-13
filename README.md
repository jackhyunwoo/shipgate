# ShipGate

**ShipGate: Turning Scattered Jira & Confluence Signals into an Auditable Release Gate**

ShipGate turns scattered Jira issues and Confluence decision pages (`decision`/`adr`)
into an auditable **0–100 release confidence score** and an explicit go/no-go gate.
Instead of showing raw issue counts, it evaluates five deterministic risk factors — open
blockers, post-freeze scope creep, changed Confluence decisions, unowned high-priority
work, and stale work — and attaches exact issue keys and page links to every deducted
point. Delivered as a Rovo agent (*Ship Marshal*), read-only MCP tools (`score-release`,
`explain-risk`), and a Jira issue panel, ShipGate keeps write actions (`draft-go-no-go`)
strictly behind explicit user confirmation before posting a decision comment to Jira.

**Release confidence from context you already have.** A Forge app for Jira and
Confluence that turns open blockers, post-freeze scope, changed decisions and unowned
work into one explainable 0–100 score — as a Rovo agent, as MCP tools for any AI
client, and as a panel on the Jira issue.

> Codegeist 2026 · Build with context. Ship with confidence.
> Category: **Apps for Software Teams** · Bonus: **Best Agents**, **Best app with Atlassian MCP**

```
Jira issues ─┐
             ├─► normalize ─► 5 weighted factors ─► score 0–100 ─► band + evidence
Confluence ──┘                                        │
                                                      ├─► Rovo agent (Ship Marshal)
                                                      ├─► MCP tools (any AI client)
                                                      └─► Jira issue panel
```

## The problem

“Can we ship?” is answered in a meeting by whoever remembers the most. The facts are
scattered: a Highest bug still open in Jira, a story added the day after the freeze, an
ADR edited last night, a high-priority issue nobody owns. Every one of those is a real
signal, and none of them is on one screen.

ShipGate reads exactly those signals, scores them with a formula the team can audit,
and reports the evidence — issue keys and page links — next to every point it deducts.
It never guesses: the score is 100 minus the weighted factors, and each factor lists
what it counted.

## What makes this different from a Jira dashboard

A dashboard shows counts. A release gate has to answer *“may we ship, and why not?”* —
with evidence someone can check. The whole loop is five steps, and every step runs on
data the team already has:

| Step | What the team does | What ShipGate actually runs | How it differs from a dashboard or a simple automation |
| --- | --- | --- | --- |
| 1. Read the release | enters `projectKey`, `fixVersion`, `freezeDate` | `score-release` collects Jira (JQL) and Confluence (CQL over `decision`/`adr`) in one pass | decisions changed in Confluence are folded into the same score as the issues, not a separate page nobody opens |
| 2. Score the risk | nothing — it is computed | pure `scoreRelease()` sums the five weighted factors into 0–100 and a band | same inputs always give the same number (36 `node:test` cases), so no estimate and no hallucinated score |
| 3. See the blockers | asks “why?” | `explain-risk` lists the issue keys and page links behind each deducted point (e.g. `PAY-431` −35.4, ADR change −12) | not “3 blockers” but “these issues cost these points” |
| 4. Fix and re-measure | resolves blockers, assigns owners, re-runs | the score is recomputed and the band moves to `Ship` / `Ship with guardrails` | external MCP clients can only reach the two read-only tools, so the numbers cannot be edited from outside |
| 5. Record the decision | confirms ship or hold | `draft-go-no-go` shows the draft; the Jira comment is written only with `post=true` and a named issue key | the agent never writes to Jira on its own — two explicit steps, then the rationale is recorded permanently |

## The score

| Factor | Max | What it counts |
| --- | ---: | --- |
| Open blockers | 60 | open Highest/High/Bug issues, weighted by priority, type and age (a blocker that has sat for three weeks costs more than one opened yesterday) |
| Scope added after freeze | 27 | issues created after the freeze date |
| Decisions changed after freeze | 24 | Confluence pages labelled `decision`/`adr` edited after the freeze |
| Unowned high-priority work | 16 | open Highest/High issues with no assignee |
| Stale high-priority work | 9 | open Highest/High issues untouched for 14+ days |

| Score | Band | Meaning |
| --- | --- | --- |
| 85–100 | Ship | the five measured signals are clean |
| 65–84 | Ship with guardrails | ship behind a flag, mitigate the top risk |
| 40–64 | Hold | do not ship until the top factor is resolved |
| 0–39 | No-go | escalate; the release contents need review |

The weights live in `src/lib/readiness.js` (`DEFAULT_CONFIG`) and every one is
covered by a test. `scoreRelease()` is pure: same input, same number, no clock except
the `now` you pass in.

Try it with no Atlassian account:

```sh
node scripts/demo.mjs
```

```
## ShipGate — PAY 2026.12

**Confidence: 44/100 — Hold**  ████░░░░░░

| Risk | Cost | What it is |
| Open blockers | −35.4 | 2 open high-priority or bug issue(s) |
| Scope added after freeze | −9 | 1 issue(s) created after 2026-12-05 |
| Decisions changed after freeze | −12 | 1 decision page(s) edited after the freeze |

**Top risks with evidence**
- **Open blockers** (−35.4)
  - [PAY-431](…) — Retry loop drops the idempotency key (High Bug in "In Progress" · +29.8 risk)
...
**Recommendation:** Hold the release until "Open blockers" is resolved; it contributes 35.4 of the risk.
```

## What is in the app

| Module | Key | What it does |
| --- | --- | --- |
| `rovo:agent` | `ship-marshal` | an assignable Rovo agent that asks for project/version/freeze, calls the tools, and reports score + evidence |
| `rovo:skill` | `release-readiness` | a task-specific playbook (Preview) with band semantics, honest-interpretation rules and error handling |
| `rovo:action` | `score-release` | read-only scoring (GET), also exposed as an MCP tool |
| `rovo:action` | `explain-risk` | evidence for one factor (GET), also exposed as an MCP tool |
| `rovo:action` | `draft-go-no-go` | formats a decision note; posts only with `post=true` and an issue key |
| `rovo:mcp` | `shipgate-mcp` | exposes the two read-only actions to Rovo Studio and third-party MCP clients |
| `jira:issuePanel` | `shipgate-panel` | UI Kit 2 panel showing the score of the issue's fix version |

Read-only tools are the ones exposed over MCP on purpose: a third-party agent can
read a release's risk, but the write path stays behind an explicit confirmation step
in the Rovo conversation.

## Install (5 minutes)

**Judges and reviewers — no build needed.** Open
[**jackhyunwoo.github.io/shipgate**](https://jackhyunwoo.github.io/shipgate/), pick a Jira Cloud
site where you are an admin, keep **Jira and Confluence** ticked, and press **Install**. Then
open any issue that has a fix version and choose **Apps → ShipGate readiness**.

To build and deploy it yourself, continue below.

Prerequisites: Node.js 20+, the Forge CLI, a free Atlassian Cloud developer site.

```sh
npm install -g @forge/cli
forge login

# from the repository root
npm install
python3 tools/preflight.py        # checks manifest ↔ handlers before upload
forge deploy                      # the manifest already carries the app id
forge install                     # choose Jira, then Confluence
```

The app is registered as `ari:cloud:ecosystem::app/807bf30d-1493-4afb-9b6f-500ad96fa04f`,
so `forge register` is no longer needed.

### Automatic deploy

`.github/workflows/forge-deploy.yml` deploys to production on every push to `main`
that touches the manifest, `src/`, `resources/`, `skills/` or `scripts/`, and can be
started by hand from the Actions tab. It needs two repository secrets:

| Secret | Value |
| --- | --- |
| `FORGE_EMAIL` | the Atlassian account that owns the app |
| `FORGE_API_TOKEN` | an Atlassian API token created with the **Forge** app and its recommended scopes |

Full walkthrough with the exact prompts: [`docs/INSTALL-5MIN.md`](docs/INSTALL-5MIN.md).

### Proof it installs and runs (verified 2026-12-13)

| Check | State | Evidence |
| --- | --- | --- |
| Forge share-install link | issued | `https://jackhyunwoo.github.io/shipgate/` redirects to the Atlassian install URL (`Distribution: Sharing with anyone`) |
| Installed on a real site | done — Jira + Confluence | `https://shipgate2026.atlassian.net`, project `SCRUM`, app version `2.5.0` in `production` |
| The issue panel, live | done | `SCRUM-1` (fix version `2026.12`) renders **Hold · 58/100** with Open blockers −34 (`SCRUM-5`), unowned work −8 and the recommendation — screenshot in `work/shipgate-install/evidence/` |
| Least privilege | matches the code | `read:jira-work`, `write:jira-work`, `read:confluence-content.all`, `search:confluence` — nothing else (`manifest.yml`) |
| Data isolation over MCP | matches the code | `rovo:mcp` exposes only `score-release` and `explain-risk`; `draft-go-no-go` is not exposed |
| Trial and cost during judging | no charge | Jira/Confluence Premium trial runs to 2027-01-10, no payment method attached |
| Demo video | public | `https://youtu.be/LmvdV2AvXHI` |
| Offline review, no account | ready | `node scripts/demo.mjs` reproduces `44/100 — Hold` from fixtures; `python3 tools/preflight.py` (1 warning); `node --test tests/*.test.js` (36 tests) |

The app needs these scopes (declared in `manifest.yml`):

| Scope | Why |
| --- | --- |
| `read:jira-work` | search issues, read the issue behind the panel |
| `write:jira-work` | post the go/no-go comment, only when asked |
| `read:confluence-content.all` | read decision pages and their labels |
| `search:confluence` | the CQL search call that lists decision pages |

## Use it

**Rovo agent.** Open Rovo in Jira, pick *Ship Marshal*, and ask:

> Are we ready to ship PAY 2026.12? Scope froze on 2026-12-05.

The agent calls `score-release` and answers with the band, the score and the top
risks. “Why is decision drift so high?” triggers `explain-risk`.

**MCP.** Custom agents in Rovo Studio can add the two tools directly. For a
third-party MCP client, a site admin enables the app under
*Apps → Sites → Connected apps*, then the client connects to:

```
https://mcp.atlassian.com/forge/<appId UUID>
```

`mcp/shipgate.skill.md` is a ready-made skill file for Claude/Cursor-style agents.

**Jira panel.** Open any issue that has a fix version; the panel shows the release
score, the recommendation and the top three risks for that version.

## Tests and checks

```sh
npm test                          # 36 tests, node:test, no network
python3 tools/preflight.py        # manifest, handlers, skills, rovo metadata
node --check src/index.js src/api.js src/resolvers/index.js
```

`npm test` covers the scoring model (caps, age weighting, band boundaries, determinism),
normalization of Jira and Confluence payloads, JQL/CQL escaping, and the brief format.
`preflight.py` catches the failures Forge reports after upload: an action pointing at a
missing function, a skill whose directory name does not match its frontmatter, an MCP
tool that is not an action, `rovo` metadata limits, missing resource paths.

## Design notes

* **Pure core, thin edges.** `src/lib/*` has no Forge imports, so it runs in tests,
  in the demo script and in the function handlers unchanged.
* **Injected API.** `gather()` takes an API object; tests pass fixtures, production
  passes `createForgeApi()`.
* **Text for agents.** Handlers return markdown or a clear error sentence, not a
  thrown exception — a model can recover from “fixVersion is required”.
* **Writes are gated.** `draft-go-no-go` returns “Draft only — nothing was posted”
  unless `post=true` and an issue key are supplied, and the agent prompt requires
  confirmation before that call.
* **Escaping.** JQL and CQL values are escaped, never concatenated; tests include a
  quote-injection case.

## Limits

* Jira search returns the first 100 issues of the release; larger releases need
  pagination (tracked in the roadmap).
* The panel needs the issue to carry a fix version; otherwise it explains how to add one.
* `rovo:skill` and `rovo:mcp` are Preview features; APIs may change.
* The score measures five signals, not code quality. It is a conversation starter with
  evidence, not a guarantee.

## Roadmap

* Pagination and incremental refresh for 500+ issue releases.
* Bitbucket PR review debt as a sixth factor.
* Teamwork Graph: read ownership and team boundaries to weight the `unassigned` factor.
* Slack notifications when a release crosses from Ship to Hold.

## License

MIT — see [LICENSE](LICENSE).
