# Devpost submission — ready to paste

Hackathon: **Codegeist 2026: Build with context. Ship with confidence.**
Deadline: **December 22, 2026, 12:00 pm PST**
Category: **Apps for Software Teams** · Bonus: **Best Agents**, **Best app with Atlassian MCP**

Replace the `<...>` values (installation link, repo, video) before submitting.

---

## Project name

**ShipGate**

## Elevator pitch (≤ 200 chars)

Release confidence from context you already have: an explainable 0–100 score built from
Jira blockers, post-freeze scope and changed Confluence decisions — as a Rovo agent, MCP
tools and a Jira panel.

## Category

Apps for Software Teams

## Bonus prizes

- **Best Agents** — `rovo:agent` (Ship Marshal) + `rovo:skill` (release-readiness) + three
  `action` modules that the agent and other agents can invoke.
- **Best app with Atlassian MCP** — `rovo:mcp` exposes two read-only actions as tools for
  Rovo Studio and third-party MCP clients, with an open skill file (`mcp/shipgate.skill.md`).

## Inspiration

“Can we ship?” is decided in a meeting by whoever remembers the most. The facts exist,
but they are scattered: a Highest bug still open, a story added the day after the freeze,
an ADR edited last night, a high-priority issue nobody owns. Dashboards show counts;
none of them answers the question with evidence.

I wanted a release score that a team can *audit* — where every point deducted points at
a specific issue key or page — and that an AI agent can explain without inventing
anything. That constraint shaped the whole design: five factors, fixed weights, pure
functions, and tools that return evidence rather than opinions.

## What it does

ShipGate scores a Jira release (project key + fix version + optional freeze date) from
0 to 100:

| Factor | Max | Signal |
| --- | ---: | --- |
| Open blockers | 60 | open Highest/High/Bug issues, weighted by priority, type and age |
| Scope added after freeze | 27 | issues created after the freeze date |
| Decisions changed after freeze | 24 | Confluence `decision`/`adr` pages edited after the freeze |
| Unowned high-priority work | 16 | open Highest/High issues with no assignee |
| Stale high-priority work | 9 | open Highest/High issues untouched for 14+ days |

The result carries a band (Ship / Ship with guardrails / Hold / No-go), the factor table
with each penalty, the top risks with issue keys and links, and a recommendation derived
from the data.

It is delivered three ways:

1. **Rovo agent — Ship Marshal.** Asks for the three inputs, calls the tools, reports the
   band and evidence, and never estimates. A `rovo:skill` playbook defines the procedure,
   band semantics, honest-interpretation rules and error handling.
2. **MCP tools.** `score-release` and `explain-risk` are exposed through `rovo:mcp` to
   custom agents in Rovo Studio and to third-party MCP clients; only read-only tools are
   exposed, so an external agent cannot write to Jira.
3. **Jira issue panel.** UI Kit 2 panel that reads the issue’s fix version and shows the
   score, recommendation and top three risks.

Recording a decision is a two-step write: `draft-go-no-go` returns “Draft only — nothing
was posted” unless `post=true` and an issue key are supplied, and the agent prompt
requires explicit user confirmation before that call.

## How we built it

* **Forge, Jira and Confluence.** `@forge/api` with `asUser()` for JQL search
  (`/rest/api/3/search/jql`), Confluence CQL search and a Jira comment write. Scopes:
  `read:jira-work`, `write:jira-work`, `read:confluence-content.all`.
* **Pure scoring core.** `src/lib/readiness.js` has no Forge imports: deterministic
  weights, age decay, caps, banding, recommendations. It runs in tests, in the fixture
  demo and in the deployed function unchanged.
* **Injected data layer.** `gather()` takes an API object; tests pass fixtures, production
  passes `createForgeApi()`. Normalization maps Jira/Confluence payloads into one shape.
* **Rovo modules.** `rovo:agent`, `rovo:skill` (with `SKILL.md` frontmatter and tool
  dependencies), three actions, and a single `rovo:mcp` module with the read-only tools.
* **UI Kit 2 panel.** `jira:issuePanel` with `render: native`, resolver `getReadiness`,
  and `@forge/bridge` `invoke` on the client.
* **Preflight instead of guesswork.** `tools/preflight.py` validates the manifest against
  the handlers, skill directory, `app.rovo` limits and resource paths — the failures Forge
  only reports after upload.
* **36 tests** with `node:test`: caps, age weighting, band boundaries, determinism, JQL/CQL
  escaping (including quote injection), normalization and brief formatting.

## Challenges

* **Teaching an agent not to guess.** The hardest part was not the prompt but the output
  shape: every factor returns evidence with keys and URLs, and `explain-risk` exists so
  the model has somewhere to go instead of improvising. The skill file forbids
  substituting today’s date for the freeze date, because it silently changes two factors.
* **Two products, one context.** An app installed only in Jira cannot read Confluence. The
  install guide makes installing into both products an explicit step, and the code degrades
  honestly: without a freeze date, two of five signals are reported as unmeasured.
* **Keeping writes safe.** Agents are eager. The write action is separate, refuses without
  an issue key, and returns a draft by default; the prompt requires confirmation.
* **Preview features.** `rovo:skill` and `rovo:mcp` are Preview, and `app.rovo` metadata
  became mandatory for MCP apps from January 5, 2027 — so it is declared now.

## Accomplishments

* A release score that is auditable line by line, with 36 tests pinning the math.
* Three surfaces (agent, MCP, panel) over one pure engine — no duplicated logic.
* A write path that cannot fire by accident.
* A local demo (`node scripts/demo.mjs`) and a manifest preflight that make the project
  reviewable without an Atlassian login.

## What we learned

* Context apps win when they *choose* signals and refuse to blend everything into one
  opaque “AI score”. The evidence list is the product.
* Agent quality depends more on tool output shape than on prompt length.
* Forge’s manifest is a contract; a 200-line preflight saves a dozen upload cycles.

## What’s next

* Pagination and incremental refresh for 500+ issue releases.
* Bitbucket pull-request review debt as a sixth factor.
* Teamwork Graph: use ownership and team boundaries to weight `unowned` work.
* Slack notification when a release crosses from Ship to Hold.
* Marketplace listing with a configurable weight profile per team.

## Built with

`Atlassian Forge` · `Jira` · `Confluence` · `Rovo` · `Rovo MCP` · `UI Kit 2` · `Node.js` ·
`JavaScript` · `@forge/api` · `@forge/react` · `MIT License`

## How it meets the technology requirement

| Requirement | Where |
| --- | --- |
| Built on Forge | `manifest.yml`, `@forge/api`, `@forge/resolver` |
| Integrates Jira | JQL search, issue read, comment write (`src/api.js`) |
| Integrates Confluence | CQL search over decision pages (`src/api.js`) |
| At least one Forge module | 7 modules: agent, skill, 3 actions, MCP, issue panel |
| Installable by judges | Developer Console → Distribution → Share app link |

## Try it out

* Installation link: `<SHARE APP LINK>`
* Code repository: <https://github.com/jackhyunwoo/shipgate>
* Demo video: `<YOUTUBE URL>`
* Local demo, no login: `node scripts/demo.mjs`

## Submission checklist

- [ ] Devpost “Join Hackathon”, category **Apps for Software Teams**, bonus prizes ticked.
- [ ] App deployed and installed into **both** Jira and Confluence on the demo site.
- [ ] Installation link (Share app) generated and pasted above.
- [ ] Video under 5 minutes on public YouTube, showing the agent, the MCP tool call and the panel.
- [ ] Repository public with `LICENSE` at the root and install instructions in `README.md`.
- [ ] `npm test` and `python3 tools/preflight.py` green in a fresh clone.
