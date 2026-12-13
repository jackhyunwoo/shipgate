import * as ResolverPackage from '@forge/resolver';

import { createForgeApi } from '../api.js';
import { readinessFor } from '../lib/collect.js';

const api = createForgeApi();

async function getReadiness(request) {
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
}

/* @forge/resolver is CommonJS and exports the class as `default`; depending on
 * how the function bundle treats that module, a default import can arrive as
 * the namespace object instead of the class ("... is not a constructor").
 * Prefer the named `makeResolver` factory and fall back to the constructor. */
function buildDefinitions() {
  const { makeResolver } = ResolverPackage;
  if (typeof makeResolver === 'function') {
    return makeResolver({ getReadiness });
  }

  const ResolverClass = [
    ResolverPackage.default?.default,
    ResolverPackage.default,
    ResolverPackage,
  ].find((candidate) => typeof candidate === 'function');

  if (!ResolverClass) {
    throw new Error('@forge/resolver did not provide a resolver constructor');
  }

  return new ResolverClass().define('getReadiness', getReadiness).getDefinitions();
}

export const resolve = buildDefinitions();
