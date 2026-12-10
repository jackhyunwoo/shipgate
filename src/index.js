/** Rovo actions and MCP tools.
 *
 * Every handler returns a string: agent and MCP responses are text, and a clear
 * error sentence is better for a model than a stack trace.
 */

import { createForgeApi } from './api.js';
import { readinessFor } from './lib/collect.js';
import { formatBrief, formatExplain } from './lib/brief.js';
import { validateParams } from './lib/jql.js';

const api = createForgeApi();

function errorText(error, action) {
  console.error(`[shipgate] ${action} failed`, error);
  const validation = error?.validation?.join(' ');
  return `ShipGate could not ${action}: ${validation || error?.message || 'unknown error'}.`;
}

function requireParams(payload) {
  const params = {
    projectKey: (payload?.projectKey || '').trim().toUpperCase(),
    fixVersion: (payload?.fixVersion || '').trim(),
    freezeDate: (payload?.freezeDate || '').trim() || undefined,
  };
  const errors = validateParams(params);
  if (errors.length) {
    const error = new Error(errors.join(' '));
    error.validation = errors;
    throw error;
  }
  return params;
}

/** rovo action: score a release and return a go/no-go brief. */
export async function scoreReleaseAction(payload) {
  try {
    const params = requireParams(payload);
    await api.ensureSiteUrl();
    const result = await readinessFor(api, params, {});
    return formatBrief(result);
  } catch (error) {
    return errorText(error, 'score this release');
  }
}

/** rovo action: show the evidence behind one risk factor. */
export async function explainRiskAction(payload) {
  try {
    const params = requireParams(payload);
    await api.ensureSiteUrl();
    const result = await readinessFor(api, params, {});
    return formatExplain(result, (payload?.factor || '').trim());
  } catch (error) {
    return errorText(error, 'explain that risk');
  }
}

/** rovo action: draft a go/no-go note, optionally posting it to a Jira issue.
 *  Posting requires post === true AND an issueKey; the agent prompt tells the
 *  model to show the draft and ask the user first. */
export async function draftGoNoGoAction(payload) {
  try {
    const params = requireParams(payload);
    await api.ensureSiteUrl();
    const result = await readinessFor(api, params, {});
    const decision = (payload?.decision || '').trim();
    if (!decision) {
      return (
        formatBrief(result) +
        '\n\nTell me the decision (ship / ship with guardrails / hold / no-go) and a one-line rationale, and I will draft the note.'
      );
    }
    const brief = formatBrief(result, { decision, rationale: (payload?.rationale || '').trim() });
    const issueKey = (payload?.issueKey || '').trim();
    if (payload?.post === true) {
      if (!issueKey) {
        return `${brief}\n\nNothing was posted: pass the Jira issue key where the decision should be recorded.`;
      }
      await api.addComment(issueKey, brief.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
      return `${brief}\n\nPosted to ${issueKey}.`;
    }
    return `${brief}\n\nDraft only — nothing was posted.` + (issueKey ? ` Pass post=true to record it on ${issueKey}.` : '');
  } catch (error) {
    return errorText(error, 'draft the decision note');
  }
}

/** Resolver backing the Jira issue panel. */
export async function readForPanel(params) {
  await api.ensureSiteUrl();
  return readinessFor(api, params, {});
}
