# Devpost submission — ready to paste

Hackathon: **Codegeist 2026: Build with context. Ship with confidence.**
Deadline: **December 22, 2026, 12:00 pm PST**
Category: **Apps for Software Teams** · Bonus: **Best Agents**, **Best app with Atlassian MCP**

Replace the `<...>` values (installation link, repo, video) before submitting.

---

## Project name

**ShipGate** — *Turning Scattered Jira & Confluence Signals into an Auditable Release Gate*

> 국문 제목안: **Jira와 Confluence의 릴리스 조건을 실제 승인 게이트로 연결하는 ShipGate**

## One-paragraph pitch (project description opener)

ShipGate turns scattered Jira issues and Confluence decision pages (`decision`/`adr`)
into an auditable **0–100 release confidence score** and an explicit go/no-go gate.
Instead of showing raw issue counts, it evaluates five deterministic risk factors — open
blockers, post-freeze scope creep, changed Confluence decisions, unowned high-priority
work, and stale work — and attaches exact issue keys and page links to every deducted
point. Delivered as a Rovo agent (*Ship Marshal*), read-only MCP tools (`score-release`,
`explain-risk`), and a Jira issue panel, ShipGate keeps write actions (`draft-go-no-go`)
strictly behind explicit user confirmation before posting a decision comment to Jira.

> 국문 첫 문단: “이번 버전 배포해도 되나요?”라는 질문에 회의실의 기억력 대신 Jira 이슈와
> Confluence 의사결정 문서(`decision`/`adr`)의 실제 데이터로 답하는 Atlassian Forge 앱입니다.
> ShipGate는 미해결 블로커·프리즈 이후 추가된 스코프·변경된 의사결정·담당자 없는 고우선순위
> 작업·14일 이상 방치된 작업 5가지 신호를 순수 함수(`scoreRelease`)로 계산해 0~100점 신뢰도와
> 4단계 판정(Ship / Ship with guardrails / Hold / No-go), 그리고 감점된 모든 점수의 이슈 키·페이지
> 링크 근거를 함께 제시합니다. Rovo 에이전트(*Ship Marshal*), 읽기 전용 MCP 도구 2종
> (`score-release`, `explain-risk`), Jira 이슈 패널로 제공되며, 최종 Go/No-Go 기록
> (`draft-go-no-go`)은 반드시 사용자 확인(`post=true` + 이슈 키 지정)을 거친 뒤 Jira 코멘트로 남깁니다.

## Elevator pitch (≤ 200 chars)

ShipGate turns scattered Jira & Confluence signals into an auditable release gate: a
deterministic 0-100 score with the issue key behind every deducted point — Rovo agent, MCP
tools, Jira panel.  *(194 chars — this is what Devpost now shows)*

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

## Why this is a gate, not another dashboard — the release in five steps

| Step | What the team does | What ShipGate actually runs | How it differs from a dashboard or a simple automation |
| --- | --- | --- | --- |
| 1. Read the release | enters `projectKey`, `fixVersion`, `freezeDate` | `score-release` collects Jira (JQL) and Confluence (CQL over `decision`/`adr`) in one pass | decisions changed in Confluence are folded into the same score as the issues, not a separate page nobody opens |
| 2. Score the risk | nothing — it is computed | pure `scoreRelease()` sums the five weighted factors into 0–100 and a band | same inputs always give the same number (36 `node:test` cases): no estimate, no hallucinated score |
| 3. See the blockers | asks “why?” | `explain-risk` lists the issue keys and page links behind each deducted point (e.g. `PAY-431` −35.4, ADR change −12) | not “3 blockers” but “these issues cost these points” |
| 4. Fix and re-measure | resolves blockers, assigns owners, re-runs | the score is recomputed and the band moves to `Ship` / `Ship with guardrails` | external MCP clients can only reach the two read-only tools, so the numbers cannot be edited from outside |
| 5. Record the decision | confirms ship or hold | `draft-go-no-go` shows the draft; the Jira comment is written only with `post=true` and a named issue key | the agent never writes to Jira on its own: two explicit steps, then the rationale is recorded permanently |

## Does it install and run? (verified 2026-12-13)

| Check | State | Evidence |
| --- | --- | --- |
| Forge share-install link | issued | `https://jackhyunwoo.github.io/shipgate/` redirects to the Atlassian install URL (`Distribution: Sharing with anyone`) |
| Installed on a real site | done — Jira + Confluence | `https://shipgate2026.atlassian.net`, project `SCRUM`, app version `2.5.0` in `production` |
| The issue panel, live | done | `SCRUM-1` (fix version `2026.12`) renders **Hold · 58/100** with Open blockers −34 (`SCRUM-5`), unowned work −8 and the recommendation |
| Least privilege | matches the code | `read:jira-work`, `write:jira-work`, `read:confluence-content.all`, `search:confluence` — nothing else (`manifest.yml`) |
| Data isolation over MCP | matches the code | `rovo:mcp` exposes only `score-release` and `explain-risk`; `draft-go-no-go` is not exposed |
| Trial and cost during judging | no charge | Jira/Confluence Premium trial runs to 2027-01-10, no payment method attached |
| Demo video | public | `https://youtu.be/LmvdV2AvXHI` |
| Offline review, no account | ready | `node scripts/demo.mjs` reproduces `44/100 — Hold` from fixtures; `python3 tools/preflight.py`; `node --test tests/*.test.js` (36 tests) |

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
  the handlers, skill directory, `rovo` metadata and resource paths — the failures Forge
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
* **Preview features.** `rovo:skill` and `rovo:mcp` are Preview features whose APIs can
  change. The app keeps its own manifest contract minimal: the current manifest schema
  rejects an `app.rovo` block, so the Rovo surfaces are declared only through the
  `rovo:agent`, `rovo:skill` and `rovo:mcp` modules.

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

* Installation link: https://jackhyunwoo.github.io/shipgate/ (redirects to the Atlassian share link)
* Code repository: <https://github.com/jackhyunwoo/shipgate>
* Demo video: https://youtu.be/LmvdV2AvXHI
* Local demo, no login: `node scripts/demo.mjs`

## Submission checklist

- [ ] Devpost “Join Hackathon”, category **Apps for Software Teams**, bonus prizes ticked.
- [ ] App deployed and installed into **both** Jira and Confluence on the demo site.
- [ ] Installation link (Share app) generated and pasted above.
- [ ] Video under 5 minutes on public YouTube, showing the agent, the MCP tool call and the panel.
- [ ] Repository public with `LICENSE` at the root and install instructions in `README.md`.
- [ ] `npm test` and `python3 tools/preflight.py` green in a fresh clone.
