import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decisionCql,
  escapeQuoted,
  issueBrowseUrl,
  pageUrl,
  releaseJql,
  validateParams,
} from '../src/lib/jql.js';

test('releaseJql builds a valid JQL string', () => {
  assert.equal(
    releaseJql('PAY', '2026.12'),
    'project = "PAY" AND fixVersion = "2026.12" AND statusCategory != Done ORDER BY priority DESC, created ASC'
  );
});

test('quotes and backslashes are escaped, not concatenated', () => {
  assert.equal(escapeQuoted('a"b\\c'), 'a\\"b\\\\c');
  const jql = releaseJql('PAY', 'v" or project = SECRET');
  assert.ok(jql.includes('fixVersion = "v\\" or project = SECRET"'));
});

test('control characters are stripped from query values', () => {
  assert.equal(escapeQuoted('a\u000b b'), 'a  b');
});

test('decisionCql includes the freeze date and label list', () => {
  const cql = decisionCql('2026-12-05');
  assert.match(cql, /type = page/);
  assert.match(cql, /label in \("decision", "adr"\)/);
  assert.match(cql, /lastModified > "2026-12-05"/);
});

test('decisionCql without a date still filters by label', () => {
  const cql = decisionCql(undefined);
  assert.ok(!cql.includes('lastModified >'));
});

test('validateParams reports each problem', () => {
  assert.deepEqual(validateParams({ projectKey: 'PAY', fixVersion: '2026.12' }), []);
  const errors = validateParams({ projectKey: 'pay', fixVersion: '', freezeDate: '12/05/2026' });
  assert.equal(errors.length, 3);
  assert.ok(errors.some((e) => e.includes('projectKey')));
  assert.ok(errors.some((e) => e.includes('fixVersion')));
  assert.ok(errors.some((e) => e.includes('freezeDate')));
});

test('URL helpers join without double slashes', () => {
  assert.equal(issueBrowseUrl('https://x.atlassian.net/', 'PAY-1'), 'https://x.atlassian.net/browse/PAY-1');
  assert.equal(pageUrl('https://x.atlassian.net', '/spaces/PAY'), 'https://x.atlassian.net/wiki/spaces/PAY');
});
