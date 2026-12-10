---
name: release-readiness
description: Score whether a Jira release is safe to ship by combining open blockers, scope added after the freeze date, Confluence decisions edited after the freeze, unowned and stale high-priority work. Use when someone asks for a go/no-go call, a release risk summary, or why a release score changed.
license: MIT
allowed-tools: score-release explain-risk draft-go-no-go
metadata:
  app: shipgate
  version: "1.0"
---

# Release readiness playbook

Use this skill when the user asks a shipping question about a specific Jira release:
"are we ready to ship", "what is blocking 2026.12", "should we hold", "why is the
score low", "draft the go/no-go note". Do not use it for general backlog grooming.

## Inputs you must have

| Input | Why it is needed | If missing |
| --- | --- | --- |
| Project key | selects the Jira project | ask; never guess from a version name |
| Fix version | selects the release contents | ask; must match Jira exactly |
| Scope freeze date (YYYY-MM-DD) | measures scope and decision drift | ask once, then proceed and state that drift is unmeasured |

Never substitute the current date for the freeze date. A different freeze date changes
two of the five factors, so the score would be fiction.

## Procedure

1. **Collect the three inputs.** If the user names a release like "the December
   release", ask for the exact fix version string; Jira matches it literally.
2. **Call `score-release`** with `projectKey`, `fixVersion`, `freezeDate`.
   The tool returns a markdown brief: score, band, a factor table, and the top risks
   with issue keys.
3. **Report the band and the score first**, then the two or three largest penalties.
   Quote the penalty numbers exactly. Do not re-round or re-rank them.
4. **When asked "why", call `explain-risk`** with the factor id. Do not reconstruct
   evidence from the brief; the brief truncates to five items per factor.
5. **For a decision**, ask for the decision word (ship, ship with guardrails, hold,
   no-go) and a one-line rationale, then call `draft-go-no-go` without `post`.
   Show the draft verbatim and ask for confirmation.
6. **Only after explicit confirmation**, call `draft-go-no-go` again with
   `post=true` and the issue key the user named. Report whether it was posted.

## How to read the result

Score = 100 minus the sum of factor penalties, clamped to 0–100.

| Band | Score | Meaning |
| --- | --- | --- |
| Ship | 85–100 | No material risk in the measured signals |
| Ship with guardrails | 65–84 | Ship behind a flag; mitigate the top risk |
| Hold | 40–64 | Do not ship until the top factor is resolved |
| No-go | 0–39 | Escalate; the release contents need review |

Factors and their maximum penalty:

| id | Max | What it counts |
| --- | ---: | --- |
| `blockers` | 60 | open Highest/High/Bug issues, weighted by priority and age |
| `scope-creep` | 27 | issues created after the freeze date |
| `decision-drift` | 24 | Confluence pages labelled decision/adr edited after the freeze |
| `unassigned` | 16 | open Highest/High issues with no assignee |
| `stale` | 9 | open Highest/High issues untouched for 14+ days |

Two factors are only measured when `freezeDate` is supplied: `scope-creep` and
`decision-drift`. If the user refuses a freeze date, say that the score covers three
of five signals.

## Interpreting honestly

- A clean score is not a guarantee. It means the five measured signals are clean.
- A single 3-day-old blocker can legitimately score 90; age matters, and the brief
  shows the weight in each evidence line.
- If the score is 100 but the user believes a blocker exists, check that the blocker
  is in the fix version and that its status category is not Done. Wrong fix version is
  the most common cause of a surprising result.
- Never state "safe to ship" for a Hold or No-go band.

## Errors and edge cases

- **`projectKey must look like a Jira project key`** — ask for the key, not the
  project name.
- **No issues returned** — the fix version may be empty or named differently. Report
  that the release is empty rather than scoring it 100 as if it were healthy.
- **Permission error** — the app needs `read:jira-work` and
  `read:confluence-content.all`; ask an admin to reinstall the app with those scopes.
- **Posting fails** — the decision note is returned anyway; tell the user it was not
  recorded and give them the draft.

## Examples

User: "Are we ready to ship PAY 2026.12? Freeze was 2026-12-05."
→ `score-release(projectKey=PAY, fixVersion=2026.12, freezeDate=2026-12-05)`
→ "Confidence 72/100 — Ship with guardrails. Open blockers −20 (PAY-431, PAY-455),
scope added after freeze −18 (3 issues), decision drift −12 (ADR-14). Recommendation:
ship behind a flag and close PAY-431 first."

User: "Why is decision drift so high?"
→ `explain-risk(..., factor=decision-drift)` → list each page, its update date and
label.

User: "Record that we're holding until PAY-431 is fixed."
→ draft with `decision=hold`, `rationale=PAY-431 must close first`, no `post`.
→ after confirmation: same call with `post=true`, `issueKey=PAY-142`.
