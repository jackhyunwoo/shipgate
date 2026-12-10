---
name: shipgate-mcp
description: Score whether a Jira release is safe to ship using ShipGate's read-only MCP tools. Use when asked for a go/no-go call, release risk, or the evidence behind a blocker, scope or decision-drift signal.
license: MIT
allowed-tools: score-release explain-risk
metadata:
  provider: shipgate
  transport: Atlassian MCP
---

# ShipGate for third-party AI agents

This skill file is for agents that connect to Atlassian's MCP server and want to use
ShipGate's tools. It is not required for Atlassian's own Rovo agent, which loads the
packaged `release-readiness` skill instead.

## Connection

Your MCP client connects to:

```
https://mcp.atlassian.com/forge/<appId UUID>
```

A site administrator must enable ShipGate under *Apps → Sites → Connected apps* first.
The tools respect the invoking user's permissions; the app cannot read anything the
user cannot.

## Tools

### `score-release`

Inputs:

| Name | Required | Example | Notes |
| --- | --- | --- | --- |
| `projectKey` | yes | `PAY` | Jira project key, uppercase |
| `fixVersion` | yes | `2026.12` | exact version name |
| `freezeDate` | no | `2026-12-05` | without it, scope and decision drift are unmeasured |

Returns markdown: score 0–100, band (Ship / Ship with guardrails / Hold / No-go), a
factor table with penalties, and the top risks with issue keys and links.

### `explain-risk`

Inputs: the same three, plus `factor` — one of `blockers`, `scope-creep`,
`decision-drift`, `unassigned`, `stale`.

Returns the evidence list for that factor: issue keys, titles, URLs and why each one
contributes risk.

## Procedure

1. Ask for `projectKey` and `fixVersion` if the user has not given them; ask once for
   the freeze date and proceed without it if refused, saying which signals are missing.
2. Call `score-release`.
3. Quote the score, band and the two largest penalties exactly.
4. Call `explain-risk` before answering any “why” question.
5. Never state that a release is safe when the band is Hold or No-go.

## Rules

- Do not invent issue keys, page titles or penalty values.
- Do not compute your own score from the factor table; the returned score already
  includes caps and age weighting.
- These tools are read-only. If the user wants a decision recorded, direct them to the
  Ship Marshal agent in Jira, which can draft and post a comment after confirmation.
