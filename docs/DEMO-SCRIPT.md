# 5-minute demo script — ShipGate

Codegeist allows up to five minutes. Aim for **4:20** so there is room to breathe.
1920×1080, no music, no third-party trademarks in frame.

---

### 0:00–0:25 — The question

**Screen:** a Jira board with a release, then cut to the ShipGate panel showing **44 /
100 — Hold**.

**Voice-over:**
> “Every release has this meeting: can we ship? The answer is spread across a Highest
> bug still open, a story added the day after the freeze, an architecture decision
> edited last night, and a high-priority issue nobody owns. ShipGate reads those four
> places and answers with one number — and the evidence behind it.”

---

### 0:25–0:50 — What it reads

**Screen:** `README.md` factor table, then the Confluence ADR page.

**Voice-over:**
> “Five signals, each with a maximum cost: open blockers weighted by priority, type and
> age; scope created after the freeze; decision pages edited after the freeze; unowned
> high-priority work; work that has gone stale. The score is 100 minus those penalties —
> no model, no guess, fully auditable.”

---

### 0:50–1:40 — The Rovo agent

**Screen:** Rovo chat with **Ship Marshal**.

> “Are we ready to ship PAY 2026.12? Scope froze on 2026-12-05.”

Show the answer: band, score, factor table, three risks with keys.

> “What is behind the blocker penalty?”

Show `explain-risk` output with PAY-431 and its weight.

**Voice-over:**
> “The agent asks for the three inputs it needs, calls two read-only tools, and quotes
> the numbers exactly as returned. When I ask why, it fetches the evidence instead of
> reasoning from memory — issue keys, titles, and how much each one costs.”

---

### 1:40–2:20 — The MCP path

**Screen:** terminal of an MCP client (or Rovo Studio tools list) showing the two tools.

**Voice-over:**
> “The same two tools are exposed through the Atlassian MCP server, so a team that
> lives in Claude or Cursor can ask the same question there. Read-only tools only —
> the write path stays behind an explicit confirmation.”

**Screen:** `mcp/shipgate.skill.md`, then the tool call returning the brief.

---

### 2:20–3:00 — The panel

**Screen:** Jira issue with the ShipGate panel.

**Voice-over:**
> “On the issue itself, the panel reads the fix version and shows the same score, the
> recommendation, and the top risks. Refresh after closing a blocker and the number
> moves — that is the whole loop.”

---

### 3:00–3:40 — The decision, safely

**Screen:** ask the agent to draft a hold note; show the draft and “Draft only —
nothing was posted.” Then confirm, and show the comment on PAY-142.

**Voice-over:**
> “Recording a decision is a write, so it is two steps: the agent drafts, I confirm,
> and only then does it post the comment. The tool refuses to post without an issue key
> and an explicit flag.”

---

### 3:40–4:20 — Under the hood

**Screen:** `src/lib/readiness.js` factor table, then terminal:

```sh
npm test
python3 tools/preflight.py
node scripts/demo.mjs
```

**Voice-over:**
> “The scoring engine is pure JavaScript with 36 tests: caps, age weighting, band
> boundaries, determinism. The manifest preflight catches the Forge errors you would
> otherwise see after upload. And `node scripts/demo.mjs` runs the whole engine against
> fixtures — no Atlassian account needed. ShipGate: build with context, ship with
> confidence.”

**End card:** installation link · repo URL · MIT

---

## Recording checklist

- [ ] `npm install && npm test` green before recording.
- [ ] Use a demo site with a release that scores 40–70 (a Hold is more convincing than 100).
- [ ] Close personal notifications; no email or token on screen.
- [ ] Agent answers must come from a real tool call — do not hand-type the brief.
- [ ] Upload as **Public** on YouTube, under 5 minutes, link in the Devpost form.
- [ ] Add the installation link from Developer Console → Distribution → Share app.
