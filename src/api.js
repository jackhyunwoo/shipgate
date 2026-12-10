/** Thin adapter over the Forge API. Kept separate so lib/ stays testable. */

import { asUser as forgeAsUser, route } from '@forge/api';

async function body(response, what) {
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${what} failed with ${response.status}: ${text.slice(0, 300)}`);
  }
  return response.json();
}

let cachedSite = null;

export function createForgeApi(client = { asUser: () => forgeAsUser() }) {
  const asUser = client.asUser();

  async function siteUrl() {
    if (cachedSite !== null) return cachedSite;
    try {
      const info = await body(await asUser.requestJira(route`/rest/api/3/serverInfo`), 'serverInfo');
      cachedSite = info.baseUrl || '';
    } catch {
      cachedSite = '';
    }
    return cachedSite;
  }

  return {
    get siteUrl() {
      return cachedSite || '';
    },
    async searchIssues(jql, fields) {
      const response = await asUser.requestJira(route`/rest/api/3/search/jql`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ jql, fields, maxResults: 100 }),
      });
      const data = await body(response, 'Jira search');
      return data.issues || [];
    },
    async getIssue(key) {
      const response = await asUser.requestJira(
        route`/rest/api/3/issue/${key}?fields=summary,status,priority,issuetype,fixVersions,assignee`
      );
      return body(response, `Jira issue ${key}`);
    },
    async searchPages(cql) {
      const response = await asUser.requestConfluence(
        route`/wiki/rest/api/content/search?cql=${cql}&limit=25&expand=version,metadata.labels`
      );
      const data = await body(response, 'Confluence search');
      return data.results || [];
    },
    async addComment(issueKey, text) {
      const response = await asUser.requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: {
            type: 'doc',
            version: 1,
            content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
          },
        }),
      });
      return body(response, `Jira comment on ${issueKey}`);
    },
    async ensureSiteUrl() {
      return siteUrl();
    },
  };
}
