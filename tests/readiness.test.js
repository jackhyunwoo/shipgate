import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_CONFIG,
  bandFor,
  daysBetween,
  explainFactor,
  scoreRelease,
} from '../src/lib/readiness.js';

const NOW = new Date('2026-12-09T12:00:00Z');
const FREEZE = '2026-12-05';

function issue(overrides = {}) {
  return {
    key: 'PAY-1',
    summary: 'Example',
    status: 'In Progress',
    statusCategory: 'indeterminate',
    priority: 'Medium',
    type: 'Task',
    created: '2026-11-01T09:00:00Z',
    updated: '2026-12-08T09:00:00Z',
    assignee: 'Alice',
    labels: [],
    url: 'https://acme.atlassian.net/browse/PAY-1',
    ...overrides,
  };
}

function score(input = {}) {
  return scoreRelease({
    projectKey: 'PAY',
    fixVersion: '2026.12',
    freezeDate: FREEZE,
    issues: [],
    pages: [],
    now: NOW,
    ...input,
  });
}

test('an empty release scores 100 and recommends shipping', () => {
  const result = score();
  assert.equal(result.score, 100);
  assert.equal(result.band.id, 'ship');
  assert.equal(result.factors.length, 5);
  assert.match(result.recommendation, /Ship it/);
});

test('a clean release with healthy issues still scores 100', () => {
  const result = score({
    issues: [
      issue({ key: 'PAY-2', priority: 'Low', created: '2026-11-20T00:00:00Z' }),
      issue({ key: 'PAY-3', priority: 'Medium', type: 'Story', created: '2026-11-20T00:00:00Z' }),
    ],
  });
  assert.equal(result.score, 100);
  assert.equal(result.topRisks.length, 0);
});

test('an open Highest bug costs points and appears in top risks', () => {
  const result = score({
    issues: [issue({ key: 'PAY-9', priority: 'Highest', type: 'Bug', created: '2026-12-01T00:00:00Z' })],
  });
  assert.ok(result.score < 100);
  assert.equal(result.counts.blockers, 1);
  assert.equal(result.topRisks[0].id, 'blockers');
  assert.equal(result.topRisks[0].evidence[0].key, 'PAY-9');
});

test('older blockers weigh more than new ones', () => {
  const oldIssue = score({
    issues: [issue({ key: 'PAY-10', priority: 'High', type: 'Bug', created: '2026-10-01T00:00:00Z' })],
  });
  const newIssue = score({
    issues: [issue({ key: 'PAY-11', priority: 'High', type: 'Bug', created: '2026-12-08T00:00:00Z' })],
  });
  const oldPenalty = oldIssue.factors.find((f) => f.id === 'blockers').penalty;
  const newPenalty = newIssue.factors.find((f) => f.id === 'blockers').penalty;
  assert.ok(oldPenalty > newPenalty);
});

test('blocker penalty is capped', () => {
  const issues = Array.from({ length: 20 }, (_, index) =>
    issue({ key: `PAY-${100 + index}`, priority: 'Highest', type: 'Bug' })
  );
  const result = score({ issues });
  const blockers = result.factors.find((f) => f.id === 'blockers');
  assert.equal(blockers.penalty, DEFAULT_CONFIG.maxBlockerPenalty);
  assert.equal(result.score, 40);
  assert.equal(result.band.id, 'hold');
});

test('scope creep only counts issues created after the freeze', () => {
  const within = issue({ key: 'PAY-20', created: '2026-12-04T00:00:00Z', priority: 'Low' });
  const after = issue({ key: 'PAY-21', created: '2026-12-06T00:00:00Z', priority: 'Low' });
  const result = score({ issues: [within, after] });
  const creep = result.factors.find((f) => f.id === 'scope-creep');
  assert.equal(creep.penalty, DEFAULT_CONFIG.scopeCreepPenalty);
  assert.equal(creep.evidence.length, 1);
  assert.equal(creep.evidence[0].key, 'PAY-21');
});

test('scope creep is unmeasured without a freeze date', () => {
  const result = score({
    freezeDate: undefined,
    issues: [issue({ key: 'PAY-22', created: '2026-12-08T00:00:00Z', priority: 'Low' })],
  });
  const creep = result.factors.find((f) => f.id === 'scope-creep');
  assert.equal(creep.penalty, 0);
  assert.match(creep.detail, /No freeze date/);
  assert.equal(result.freezeDate, null);
});

test('decision drift counts only decision-labelled pages updated after the freeze', () => {
  const pages = [
    {
      id: '777',
      title: 'ADR-14: payment retries',
      updated: '2026-12-07T10:00:00Z',
      labels: ['adr'],
      url: 'https://acme.atlassian.net/wiki/pages/viewpage.action?pageId=777',
    },
    {
      id: '778',
      title: 'Team offsite',
      updated: '2026-12-07T10:00:00Z',
      labels: ['social'],
      url: '',
    },
    {
      id: '779',
      title: 'Old decision',
      updated: '2026-11-01T10:00:00Z',
      labels: ['decision'],
      url: '',
    },
  ];
  const result = score({ pages });
  const drift = result.factors.find((f) => f.id === 'decision-drift');
  assert.equal(drift.penalty, DEFAULT_CONFIG.decisionDriftPenalty);
  assert.equal(drift.evidence.length, 1);
  assert.equal(drift.evidence[0].key, '777');
});

test('unassigned and stale high-priority work are separate factors', () => {
  const result = score({
    issues: [
      issue({
        key: 'PAY-30',
        priority: 'High',
        assignee: null,
        updated: '2026-11-01T00:00:00Z',
      }),
    ],
  });
  const unassigned = result.factors.find((f) => f.id === 'unassigned');
  const stale = result.factors.find((f) => f.id === 'stale');
  assert.equal(unassigned.penalty, DEFAULT_CONFIG.unassignedPenalty);
  assert.equal(stale.penalty, DEFAULT_CONFIG.stalePenalty);
});

test('top risks are sorted by penalty and limited to three', () => {
  const result = score({
    issues: [
      issue({ key: 'PAY-40', priority: 'Highest', type: 'Bug' }),
      issue({ key: 'PAY-41', priority: 'High', assignee: null, created: '2026-12-08T00:00:00Z' }),
      issue({ key: 'PAY-42', priority: 'Low', created: '2026-12-08T00:00:00Z' }),
    ],
    pages: [
      { id: '1', title: 'ADR-9', updated: '2026-12-08T00:00:00Z', labels: ['adr'], url: '' },
    ],
  });
  assert.equal(result.topRisks.length, 3);
  const penalties = result.topRisks.map((f) => f.penalty);
  assert.deepEqual(penalties, [...penalties].sort((a, b) => b - a));
});

test('the score is clamped at zero and never negative', () => {
  const issues = Array.from({ length: 50 }, (_, index) =>
    issue({
      key: `PAY-${500 + index}`,
      priority: 'Highest',
      type: 'Bug',
      assignee: null,
    })
  );
  const pages = Array.from({ length: 10 }, (_, index) => ({
    id: String(index),
    title: `ADR-${index}`,
    updated: '2026-12-08T00:00:00Z',
    labels: ['adr'],
    url: '',
  }));
  const result = score({ issues, pages });
  assert.equal(result.score, 0);
  assert.equal(result.band.id, 'no-go');
});

test('bands map at the documented boundaries', () => {
  assert.equal(bandFor(100).id, 'ship');
  assert.equal(bandFor(85).id, 'ship');
  assert.equal(bandFor(84).id, 'guardrails');
  assert.equal(bandFor(65).id, 'guardrails');
  assert.equal(bandFor(64).id, 'hold');
  assert.equal(bandFor(40).id, 'hold');
  assert.equal(bandFor(39).id, 'no-go');
  assert.equal(bandFor(0).id, 'no-go');
});

test('the same input always produces the same score', () => {
  const input = {
    issues: [issue({ key: 'PAY-60', priority: 'High', type: 'Bug' })],
    pages: [],
  };
  const first = score(input);
  const second = score(input);
  assert.equal(first.score, second.score);
  assert.deepEqual(first.factors, second.factors);
});

test('daysBetween tolerates missing and invalid dates', () => {
  assert.equal(daysBetween(null, NOW), 0);
  assert.equal(daysBetween('not-a-date', NOW), 0);
  assert.equal(daysBetween('2026-12-01T00:00:00Z', NOW), 8);
});

test('explainFactor returns the factor or a helpful message', () => {
  const result = score({ issues: [issue({ priority: 'Highest', type: 'Bug' })] });
  assert.equal(explainFactor(result, 'blockers').factor.id, 'blockers');
  const missing = explainFactor(result, 'nope');
  assert.equal(missing.found, false);
  assert.match(missing.message, /blockers, scope-creep/);
});
