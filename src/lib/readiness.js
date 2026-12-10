/**
 * ShipGate readiness engine.
 *
 * Pure functions only: no network, no dates from the clock unless injected, so
 * every number the Rovo agent quotes can be reproduced in a test. The score is a
 * weighted sum of *explainable* risk factors; each factor carries the evidence
 * (issue keys, page titles, URLs) that produced it.
 */

export const DEFAULT_CONFIG = {
  blockerWeights: { Highest: 34, High: 20, Medium: 8, Low: 3, Lowest: 1 },
  maxBlockerPenalty: 60,
  scopeCreepPenalty: 9,
  maxScopePenalty: 27,
  decisionDriftPenalty: 12,
  maxDecisionPenalty: 24,
  unassignedPenalty: 8,
  maxUnassignedPenalty: 16,
  staleDays: 14,
  stalePenalty: 3,
  maxStalePenalty: 9,
};

const DAY_MS = 86_400_000;

export const BANDS = [
  { min: 85, id: 'ship', label: 'Ship', tone: 'success' },
  { min: 65, id: 'guardrails', label: 'Ship with guardrails', tone: 'warning' },
  { min: 40, id: 'hold', label: 'Hold', tone: 'removed' },
  { min: 0, id: 'no-go', label: 'No-go', tone: 'danger' },
];

export function bandFor(score) {
  return BANDS.find((band) => score >= band.min) ?? BANDS[BANDS.length - 1];
}

export function daysBetween(earlier, later) {
  const a = toDate(earlier);
  const b = toDate(later);
  if (!a || !b) return 0;
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / DAY_MS));
}

export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function dayString(value) {
  const date = toDate(value);
  if (!date) return '';
  return date.toISOString().slice(0, 10);
}

const clamp = (value, max) => Math.min(value, max);
const round = (value) => Math.round(value * 10) / 10;

function openIssue(issue) {
  const category = (issue.statusCategory || '').toLowerCase();
  return category !== 'done';
}

function createdAt(issue) {
  return toDate(issue.created);
}

function blockerWeight(issue, config) {
  const table = config.blockerWeights;
  const byPriority = table[issue.priority] ?? table.Medium ?? 8;
  const typeBoost = /bug|incident/i.test(issue.type || '') ? 1.25 : 1;
  const age = daysBetween(createdAt(issue), issue.now ?? new Date());
  const ageFactor = 1 + Math.min(age, 21) / 21 * 0.5;
  return byPriority * typeBoost * ageFactor;
}

/**
 * @param {object} input
 * @param {string} input.projectKey
 * @param {string} input.fixVersion
 * @param {string} input.freezeDate  ISO date (YYYY-MM-DD) when scope froze
 * @param {Array}  input.issues      normalized Jira issues in the release
 * @param {Array}  input.pages       normalized Confluence decision pages
 * @param {Date}   [input.now]
 * @param {object} [input.config]
 */
export function scoreRelease({
  projectKey,
  fixVersion,
  freezeDate,
  issues = [],
  pages = [],
  now = new Date(),
  config = DEFAULT_CONFIG,
}) {
  const freeze = toDate(freezeDate);
  const scored = issues.map((issue) => ({ ...issue, now }));

  const open = scored.filter(openIssue);

  // 1. Open blockers: priority wins, Bugs weigh more, age makes it worse.
  const blockers = [];
  for (const issue of open) {
    const weight = blockerWeight(issue, config);
    if (issue.priority === 'Highest' || issue.priority === 'High' || /bug/i.test(issue.type || '')) {
      blockers.push({ issue, weight });
    }
  }
  blockers.sort((a, b) => b.weight - a.weight);
  const blockerPenalty = clamp(
    blockers.reduce((sum, item) => sum + item.weight, 0),
    config.maxBlockerPenalty
  );

  // 2. Scope creep: work created after the freeze date.
  const creep = freeze
    ? open.filter((issue) => {
        const created = createdAt(issue);
        return created && created.getTime() > freeze.getTime();
      })
    : [];
  const scopePenalty = clamp(creep.length * config.scopeCreepPenalty, config.maxScopePenalty);

  // 3. Decision drift: decision pages edited after the freeze.
  const drift = freeze
    ? pages.filter((page) => {
        const updated = toDate(page.updated);
        const labelled = (page.labels || []).some((label) =>
          /^(decision|adr|architecture)$/i.test(label)
        );
        return updated && updated.getTime() > freeze.getTime() && labelled;
      })
    : [];
  const decisionPenalty = clamp(
    drift.length * config.decisionDriftPenalty,
    config.maxDecisionPenalty
  );

  // 4. Unowned high-priority work.
  const unassigned = open.filter(
    (issue) =>
      !issue.assignee && (issue.priority === 'Highest' || issue.priority === 'High')
  );
  const unassignedPenalty = clamp(
    unassigned.length * config.unassignedPenalty,
    config.maxUnassignedPenalty
  );

  // 5. Stale high-priority work (no update for N days).
  const stale = open.filter((issue) => {
    if (issue.priority !== 'Highest' && issue.priority !== 'High') return false;
    const updated = toDate(issue.updated);
    return updated ? daysBetween(updated, now) >= config.staleDays : false;
  });
  const stalePenalty = clamp(stale.length * config.stalePenalty, config.maxStalePenalty);

  const factors = [
    {
      id: 'blockers',
      label: 'Open blockers',
      penalty: round(blockerPenalty),
      weight: config.maxBlockerPenalty,
      detail: `${blockers.length} open high-priority or bug issue(s)`,
      evidence: blockers.slice(0, 5).map(({ issue, weight }) => ({
        key: issue.key,
        title: issue.summary,
        url: issue.url,
        why: `${issue.priority} ${issue.type} in "${issue.status}" · +${round(weight)} risk`,
      })),
    },
    {
      id: 'scope-creep',
      label: 'Scope added after freeze',
      penalty: round(scopePenalty),
      weight: config.maxScopePenalty,
      detail: freeze
        ? `${creep.length} issue(s) created after ${dayString(freeze)}`
        : 'No freeze date supplied',
      evidence: creep.slice(0, 5).map((issue) => ({
        key: issue.key,
        title: issue.summary,
        url: issue.url,
        why: `created ${dayString(issue.created)} · ${issue.priority}`,
      })),
    },
    {
      id: 'decision-drift',
      label: 'Decisions changed after freeze',
      penalty: round(decisionPenalty),
      weight: config.maxDecisionPenalty,
      detail: `${drift.length} decision page(s) edited after the freeze`,
      evidence: drift.slice(0, 5).map((page) => ({
        key: page.id,
        title: page.title,
        url: page.url,
        why: `updated ${dayString(page.updated)} · ${(page.labels || []).join(', ')}`,
      })),
    },
    {
      id: 'unassigned',
      label: 'Unowned high-priority work',
      penalty: round(unassignedPenalty),
      weight: config.maxUnassignedPenalty,
      detail: `${unassigned.length} open high-priority issue(s) without an assignee`,
      evidence: unassigned.slice(0, 5).map((issue) => ({
        key: issue.key,
        title: issue.summary,
        url: issue.url,
        why: `${issue.priority}, no assignee`,
      })),
    },
    {
      id: 'stale',
      label: 'Stale high-priority work',
      penalty: round(stalePenalty),
      weight: config.maxStalePenalty,
      detail: `${stale.length} issue(s) untouched for ${config.staleDays}+ days`,
      evidence: stale.slice(0, 5).map((issue) => ({
        key: issue.key,
        title: issue.summary,
        url: issue.url,
        why: `last update ${dayString(issue.updated)}`,
      })),
    },
  ];

  const totalPenalty = factors.reduce((sum, factor) => sum + factor.penalty, 0);
  const score = Math.max(0, Math.min(100, Math.round(100 - totalPenalty)));
  const band = bandFor(score);
  const active = factors
    .filter((factor) => factor.penalty > 0)
    .sort((a, b) => b.penalty - a.penalty || a.id.localeCompare(b.id));

  return {
    projectKey,
    fixVersion,
    freezeDate: freeze ? dayString(freeze) : null,
    score,
    band,
    penalty: round(totalPenalty),
    factors,
    topRisks: active.slice(0, 3),
    counts: {
      issues: issues.length,
      open: open.length,
      blockers: blockers.length,
      scopeCreep: creep.length,
      decisionDrift: drift.length,
      unassigned: unassigned.length,
      stale: stale.length,
    },
    recommendation: recommend(band, active),
    generatedAt: now.toISOString(),
  };
}

function recommend(band, active) {
  const first = active[0];
  switch (band.id) {
    case 'ship':
      return 'Ship it. Keep the release checklist as-is and watch the top risk during rollout.';
    case 'guardrails':
      return first
        ? `Ship behind a flag and mitigate "${first.label}" first (${first.evidence.length} item(s)).`
        : 'Ship behind a flag and keep a rollback ready.';
    case 'hold':
      return first
        ? `Hold the release until "${first.label}" is resolved; it contributes ${first.penalty} of the risk.`
        : 'Hold the release and re-check the scope with the team.';
    default:
      return first
        ? `Do not ship. "${first.label}" alone removes ${first.penalty} points; escalate to the release owner.`
        : 'Do not ship until the release contents are reviewed.';
  }
}

export function explainFactor(result, factorId) {
  const factor = result.factors.find((item) => item.id === factorId);
  if (!factor) {
    return {
      found: false,
      message: `Unknown factor "${factorId}". Valid factors: ${result.factors
        .map((item) => item.id)
        .join(', ')}.`,
    };
  }
  return { found: true, factor };
}
