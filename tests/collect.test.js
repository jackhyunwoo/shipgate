import test from 'node:test';
import assert from 'node:assert/strict';

import { gather, normalizeIssue, normalizePage, readinessFor } from '../src/lib/collect.js';

const SITE = 'https://acme.atlassian.net';

function fakeApi({ issues = [], pages = [] } = {}) {
  const calls = { jql: [], cql: [] };
  return {
    siteUrl: SITE,
    calls,
    async searchIssues(jql) {
      calls.jql.push(jql);
      return issues;
    },
    async searchPages(cql) {
      calls.cql.push(cql);
      return pages;
    },
  };
}

const RAW_ISSUE = {
  key: 'PAY-431',
  fields: {
    summary: 'Retry loop drops idempotency key',
    status: { name: 'In Progress', statusCategory: { key: 'indeterminate' } },
    priority: { name: 'Highest' },
    issuetype: { name: 'Bug' },
    created: '2026-12-01T09:00:00.000+0000',
    updated: '2026-12-08T09:00:00.000+0000',
    assignee: { displayName: 'Alice Kim' },
    labels: ['payments'],
  },
};

test('normalizeIssue maps Jira fields and builds a browse URL', () => {
  const issue = normalizeIssue(RAW_ISSUE, SITE);
  assert.equal(issue.key, 'PAY-431');
  assert.equal(issue.statusCategory, 'indeterminate');
  assert.equal(issue.priority, 'Highest');
  assert.equal(issue.assignee, 'Alice Kim');
  assert.equal(issue.url, `${SITE}/browse/PAY-431`);
});

test('normalizeIssue copes with missing fields', () => {
  const issue = normalizeIssue({ key: 'PAY-1' }, '');
  assert.equal(issue.priority, 'Medium');
  assert.equal(issue.statusCategory, '');
  assert.equal(issue.assignee, null);
});

test('normalizePage reads version date, labels and webui link', () => {
  const page = normalizePage(
    {
      id: '777',
      title: 'ADR-14',
      version: { when: '2026-12-07T10:00:00.000Z' },
      metadata: { labels: { results: [{ name: 'adr' }, { name: 'payments' }] } },
      _links: { webui: '/spaces/PAY/pages/777/ADR-14' },
    },
    SITE
  );
  assert.equal(page.updated, '2026-12-07T10:00:00.000Z');
  assert.deepEqual(page.labels, ['adr', 'payments']);
  assert.equal(page.url, `${SITE}/wiki/spaces/PAY/pages/777/ADR-14`);
});

test('gather builds the JQL and queries Confluence when a freeze date exists', async () => {
  const api = fakeApi({ issues: [RAW_ISSUE], pages: [] });
  const context = await gather(api, {
    projectKey: 'PAY',
    fixVersion: '2026.12',
    freezeDate: '2026-12-05',
  });
  assert.match(context.jql, /project = "PAY"/);
  assert.match(context.jql, /fixVersion = "2026.12"/);
  assert.match(context.jql, /statusCategory != Done/);
  assert.match(context.cql, /lastModified > "2026-12-05"/);
  assert.equal(context.issues.length, 1);
});

test('gather skips Confluence when no freeze date is supplied', async () => {
  const api = fakeApi({ issues: [] });
  const context = await gather(api, { projectKey: 'PAY', fixVersion: '2026.12' });
  assert.equal(api.calls.cql.length, 0);
  assert.equal(context.cql, null);
});

test('gather rejects an invalid project key with a readable message', async () => {
  const api = fakeApi();
  await assert.rejects(
    () => gather(api, { projectKey: 'pay', fixVersion: '2026.12' }),
    /projectKey must look like a Jira project key/
  );
});

test('gather rejects a malformed freeze date', async () => {
  const api = fakeApi();
  await assert.rejects(
    () => gather(api, { projectKey: 'PAY', fixVersion: '2026.12', freezeDate: '05/12/2026' }),
    /freezeDate must be an ISO date/
  );
});

test('readinessFor scores normalized context end to end', async () => {
  const api = fakeApi({ issues: [RAW_ISSUE] });
  const result = await readinessFor(
    api,
    { projectKey: 'PAY', fixVersion: '2026.12', freezeDate: '2026-12-05' },
    { now: new Date('2026-12-09T12:00:00Z') }
  );
  assert.equal(result.counts.issues, 1);
  assert.equal(result.counts.blockers, 1);
  assert.ok(result.score < 100);
  assert.equal(result.topRisks[0].evidence[0].key, 'PAY-431');
});
