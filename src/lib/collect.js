/** Gather + normalize release context from Jira and Confluence.
 *
 * The `api` argument is injected so the whole data path can be tested with
 * fixtures and so the same code serves the Rovo agent, the MCP tools and the
 * Jira issue panel.
 */

import { scoreRelease } from './readiness.js';
import { decisionCql, issueBrowseUrl, pageUrl, releaseJql, validateParams } from './jql.js';

export const JIRA_FIELDS = [
  'summary',
  'status',
  'priority',
  'issuetype',
  'created',
  'updated',
  'assignee',
  'labels',
  'fixVersions',
];

export function normalizeIssue(raw, siteUrl) {
  const fields = raw.fields || {};
  return {
    key: raw.key,
    summary: fields.summary || '(no summary)',
    status: fields.status?.name || 'Unknown',
    statusCategory: fields.status?.statusCategory?.key || '',
    priority: fields.priority?.name || 'Medium',
    type: fields.issuetype?.name || 'Task',
    created: fields.created || null,
    updated: fields.updated || null,
    assignee: fields.assignee?.displayName || null,
    labels: fields.labels || [],
    url: issueBrowseUrl(siteUrl, raw.key),
  };
}

export function normalizePage(raw, siteUrl) {
  return {
    id: raw.id,
    title: raw.title || '(untitled)',
    updated: raw.version?.when || raw.history?.lastUpdated?.when || null,
    labels: (raw.metadata?.labels?.results || []).map((label) => label.name),
    url: pageUrl(siteUrl, raw._links?.webui),
  };
}

export async function gather(api, params) {
  const errors = validateParams(params);
  if (errors.length) {
    const error = new Error(errors.join(' '));
    error.validation = errors;
    throw error;
  }
  const jql = releaseJql(params.projectKey, params.fixVersion);
  const cql = decisionCql(params.freezeDate);
  const [issuesRaw, pagesRaw] = await Promise.all([
    api.searchIssues(jql, JIRA_FIELDS),
    params.freezeDate ? api.searchPages(cql) : Promise.resolve([]),
  ]);
  return {
    jql,
    cql: params.freezeDate ? cql : null,
    issues: issuesRaw.map((raw) => normalizeIssue(raw, api.siteUrl)),
    pages: pagesRaw.map((raw) => normalizePage(raw, api.siteUrl)),
  };
}

export async function readinessFor(api, params, options = {}) {
  const context = await gather(api, params);
  return scoreRelease({
    projectKey: params.projectKey,
    fixVersion: params.fixVersion,
    freezeDate: params.freezeDate,
    issues: context.issues,
    pages: context.pages,
    now: options.now || new Date(),
    config: options.config,
  });
}
