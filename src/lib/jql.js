/** JQL/CQL construction with explicit escaping — never concatenate raw user text. */

export function escapeQuoted(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim();
}

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function validateParams({ projectKey, fixVersion, freezeDate } = {}) {
  const errors = [];
  if (!projectKey) {
    errors.push('projectKey is required (for example PAY).');
  } else if (!PROJECT_KEY.test(projectKey)) {
    errors.push('projectKey must look like a Jira project key (A-Z, digits, underscore; 2-10 chars).');
  }
  if (!fixVersion) {
    errors.push('fixVersion is required (for example 2026.12).');
  } else if (String(fixVersion).length > 100) {
    errors.push('fixVersion is too long.');
  }
  if (freezeDate && !ISO_DATE.test(freezeDate)) {
    errors.push('freezeDate must be an ISO date (YYYY-MM-DD) because scope drift is measured against it.');
  }
  return errors;
}

export function releaseJql(projectKey, fixVersion) {
  return [
    `project = "${escapeQuoted(projectKey)}"`,
    `fixVersion = "${escapeQuoted(fixVersion)}"`,
    'statusCategory != Done',
    'ORDER BY priority DESC, created ASC',
  ].join(' AND ').replace(' AND ORDER BY', ' ORDER BY');
}

export function decisionCql(freezeDate, labels = ['decision', 'adr']) {
  const list = labels.map((label) => `"${escapeQuoted(label)}"`).join(', ');
  const clauses = ['type = page', `label in (${list})`];
  if (freezeDate) {
    clauses.push(`lastModified > "${escapeQuoted(freezeDate)}"`);
  }
  return `${clauses.join(' AND ')} ORDER BY lastModified DESC`;
}

export function issueBrowseUrl(siteUrl, key) {
  return `${String(siteUrl || '').replace(/\/$/, '')}/browse/${encodeURIComponent(key)}`;
}

export function pageUrl(siteUrl, webui) {
  if (!webui) return String(siteUrl || '');
  return `${String(siteUrl || '').replace(/\/$/, '')}/wiki${webui}`;
}
