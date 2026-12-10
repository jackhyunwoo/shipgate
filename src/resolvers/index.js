import Resolver from '@forge/resolver';

import { createForgeApi } from '../api.js';
import { readinessFor } from '../lib/collect.js';

const resolver = new Resolver();
const api = createForgeApi();

resolver.define('getReadiness', async (request) => {
  const issueKey = request?.context?.extension?.issue?.key;
  if (!issueKey) {
    return { state: 'no-issue' };
  }
  try {
    await api.ensureSiteUrl();
    const issue = await api.getIssue(issueKey);
    const fix = issue?.fields?.fixVersions?.[0];
    if (!fix) {
      return { state: 'no-fix-version', issueKey };
    }
    const projectKey = String(issueKey).split('-')[0];
    const result = await readinessFor(api, { projectKey, fixVersion: fix.name }, {});
    return { state: 'ok', issueKey, fixVersion: fix.name, result };
  } catch (error) {
    console.error('[shipgate] panel failed', error);
    return { state: 'error', message: error?.message || 'unknown error' };
  }
});

export const resolve = resolver.getDefinitions();
