import test from 'node:test';
import assert from 'node:assert/strict';

import { formatBrief, formatExplain } from '../src/lib/brief.js';
import { scoreRelease } from '../src/lib/readiness.js';

const NOW = new Date('2026-12-09T12:00:00Z');

function result() {
  return scoreRelease({
    projectKey: 'PAY',
    fixVersion: '2026.12',
    freezeDate: '2026-12-05',
    now: NOW,
    issues: [
      {
        key: 'PAY-431',
        summary: 'Retry loop drops idempotency key',
        status: 'In Progress',
        statusCategory: 'indeterminate',
        priority: 'Highest',
        type: 'Bug',
        created: '2026-12-01T00:00:00Z',
        updated: '2026-12-08T00:00:00Z',
        assignee: 'Alice',
        url: 'https://acme.atlassian.net/browse/PAY-431',
        labels: [],
      },
    ],
    pages: [],
  });
}

test('the brief leads with score and band', () => {
  const text = formatBrief(result());
  assert.match(text, /Confidence: \d+\/100 — Hold/);
  assert.match(text, /PAY 2026\.12/);
  assert.match(text, /Recommendation:/);
});

test('the brief includes factor costs and evidence links', () => {
  const text = formatBrief(result());
  assert.match(text, /\| Open blockers \| −\d+/);
  assert.match(text, /\[PAY-431\]\(https:\/\/acme\.atlassian\.net\/browse\/PAY-431\)/);
  assert.match(text, /Deterministic score/);
});

test('a decision and rationale are appended when supplied', () => {
  const text = formatBrief(result(), { decision: 'hold', rationale: 'PAY-431 first' });
  assert.match(text, /\*\*Decision:\*\* hold — PAY-431 first/);
});

test('a clean release says no factor is contributing', () => {
  const clean = scoreRelease({
    projectKey: 'PAY',
    fixVersion: '2026.12',
    freezeDate: '2026-12-05',
    now: NOW,
    issues: [],
    pages: [],
  });
  assert.match(formatBrief(clean), /No risk factor contributing|No risk factor is contributing/);
});

test('explain renders evidence and the recoverable points', () => {
  const text = formatExplain(result(), 'blockers');
  assert.match(text, /### Open blockers/);
  assert.match(text, /PAY-431/);
  assert.match(text, /raise the score by at most/);
});

test('explain lists valid factors for an unknown id', () => {
  const text = formatExplain(result(), 'nope');
  assert.match(text, /Unknown factor "nope"/);
  assert.match(text, /blockers, scope-creep/);
});
