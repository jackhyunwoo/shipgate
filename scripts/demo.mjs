#!/usr/bin/env node
/**
 * Run ShipGate's scoring engine against fixture data — no Forge, no login.
 *
 *   node scripts/demo.mjs
 *
 * Prints the brief the Rovo agent would return for a release with real risk, then
 * the same release with the risk removed, so the difference is visible.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { formatBrief } from '../src/lib/brief.js';
import { scoreRelease } from '../src/lib/readiness.js';

const here = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(readFileSync(join(here, '..', 'fixtures', 'demo-context.json'), 'utf8'));

const NOW = new Date('2026-12-09T12:00:00Z');

const risky = scoreRelease({
  projectKey: fixture.projectKey,
  fixVersion: fixture.fixVersion,
  freezeDate: fixture.freezeDate,
  issues: fixture.issues,
  pages: fixture.pages,
  now: NOW,
});

console.log(formatBrief(risky));
console.log('\n' + '─'.repeat(72) + '\n');

const cleaned = scoreRelease({
  projectKey: fixture.projectKey,
  fixVersion: fixture.fixVersion,
  freezeDate: fixture.freezeDate,
  issues: fixture.issues
    .filter((issue) => issue.key !== 'PAY-431' && issue.key !== 'PAY-455')
    .map((issue) => ({ ...issue, priority: 'Low' })),
  pages: [],
  now: NOW,
});

console.log(formatBrief(cleaned));
