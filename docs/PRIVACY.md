# ShipGate Privacy Policy

_Last updated: 2026-12-10_

ShipGate is a Forge app for Atlassian Jira and Confluence. It runs entirely inside
Atlassian's Forge platform, on Atlassian-hosted infrastructure.

## What ShipGate reads

To score release readiness, ShipGate reads the Jira issues and Confluence pages that the
person using it can already see, through the Forge APIs of the site it is installed on:

- Jira issue fields: key, summary, issue type, status, priority, assignee, created and
  updated timestamps, fix version, labels and links.
- Confluence page metadata: page id, title, space, labels and last-modified timestamp.

ShipGate reads only after a person with access to that content asks for a score, an
explanation, or a decision note.

## What ShipGate stores

Nothing outside Atlassian. ShipGate has no external database, no analytics service and no
third-party processors, and it does not copy Jira or Confluence content to any system
outside the Atlassian site it runs on. Scores and explanations are computed on request and
returned to the caller; they are not persisted by the app. A decision note is posted to a
Jira issue only when a person explicitly confirms it.

ShipGate does not collect names, email addresses, or any other personal data, and it does
not cache data for longer than the life of the request.

## App logs

Atlassian Forge keeps technical execution logs for the app under Atlassian's own data
policies. ShipGate does not send that log data anywhere else.

## Your choices

The app can be uninstalled from a site at any time by a site administrator, which removes
its access to that site's data.

## Contact

Questions about this policy: https://github.com/jackhyunwoo/shipgate/issues
