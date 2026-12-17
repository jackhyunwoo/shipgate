# Install ShipGate in 5 minutes

One page, exact commands, no prior Forge experience needed.

## 0. What you need

| | |
| --- | --- |
| Node.js | 20 or newer (`node --version`) |
| Forge CLI | `npm install -g @forge/cli` |
| Account | a free Atlassian Cloud site where you are an admin — <https://developer.atlassian.com/platform/forge/getting-started/> |
| Python | 3.9+ (only for the optional manifest preflight) |

## 1. Sign in

```sh
forge login
```

A browser opens; approve the CLI. Confirm with `forge whoami`.

## 2. Install dependencies and check the manifest

```sh
cd shipgate    # the cloned repository root
npm install
python3 tools/preflight.py
```

`Manifest OK` means the actions, functions, skill directory and `app.rovo` metadata all
agree. The repository ships with the app id registered for this project; to deploy it
under your own account, delete the `id:` line as noted in step 3.

## 3. Register the app

```sh
forge register
```

This creates the app in your developer account and writes a real `app.id` into
`manifest.yml`. Accept the default name (`shipgate`) or pick your own.

> If the CLI refuses because `app.id` already exists, delete the `id:` line under
> `app:` in `manifest.yml` and run `forge register` again.

## 4. Deploy and install

```sh
forge deploy
forge install
```

`forge install` asks two things:

1. **Environment** — choose `development`.
2. **Product** — choose **Jira**. When it finishes, run `forge install` again and
   choose **Confluence** so the app can read decision pages (this is the
   “app compatibility” step; both products must have the app installed for one agent
   to see both contexts).

Pick the site when prompted. The first install asks you to approve the scopes:
`read:jira-work`, `write:jira-work`, `read:confluence-content.all`.

## 5. See it work

**Jira panel.** Open any issue that has a fix version. The right panel shows
*ShipGate readiness* with a score, a band and the top risks.

**Rovo agent.** In Jira, open Rovo → agent picker → **Ship Marshal** (the app's agent
appears under “From apps”). Ask:

> Are we ready to ship PAY 2026.12? Scope froze on 2026-12-05.

Replace the key and version with a real project of yours. If the release has no
issues, the agent reports that instead of inventing a score.

**MCP tools.** In Rovo Studio, create a custom agent and add tools from **ShipGate
Tools** (`score-release`, `explain-risk`). For an external client, a site admin must
enable it first:

1. Atlassian Administration → **Apps** → **Sites** → your site → **Connected apps**.
2. Select **ShipGate**, open its details, enable the tools.
3. Connect your client to `https://mcp.atlassian.com/forge/<appId UUID>` — the UUID is
   the part of `app.id` after `ari:cloud:ecosystem::app/`.

## 6. Share it with judges or teammates

```sh
forge install --upgrade
```

Then in the Developer Console open your app → **Distribution** → **Share app** and copy
the installation link. Anyone with the link can install it into their site without
being added to your developer team. That link is what belongs in the Devpost
“installation link” field.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Manifest validation failed: app.id` | placeholder or wrong ARI | `forge register`, or delete the `id:` line and register again |
| `Not authorized to install` | you are not a site admin | ask an admin, or create a free developer site |
| Panel says “No fix version on this issue” | the issue has no fix version | add one in Jira, or ask the agent directly |
| Agent answers “could not score … 403” | scopes were not approved | `forge uninstall` then `forge install` and approve all scopes |
| MCP client cannot connect | external exposure is off | enable the app in Connected apps (step 5) |
| `forge deploy` fails after editing the manifest | handler or skill mismatch | `python3 tools/preflight.py` and fix what it prints |

## Uninstall

```sh
forge uninstall --product Jira
forge uninstall --product Confluence
```
