// GitHub: official REST Search API (no key needed; GITHUB_TOKEN raises rate limits).
// GitHub Trending (github.com/trending) has no official API, so this adapter approximates
// "trending" as: repositories created in the window ranked by stars, plus issues ranked by comments.
import { getJson } from '../http.js';
import { isoDay } from '../util.js';

const API = 'https://api.github.com';

export function parseRepos(json) {
  return (json.items || []).map((r) => ({
    platform: 'github',
    kind: 'repository',
    id: `repo-${r.id}`,
    title: r.full_name,
    text: r.description || '',
    url: r.html_url,
    sourceUrl: r.html_url,
    author: r.owner?.login || '',
    publishedAt: Date.parse(r.created_at),
    metrics: { views: null, likes: r.stargazers_count ?? null, comments: null, shares: r.forks_count ?? null },
  }));
}

export function parseIssues(json) {
  return (json.items || []).map((i) => ({
    platform: 'github',
    kind: 'issue',
    id: `issue-${i.id}`,
    title: i.title,
    text: (i.body || '').slice(0, 400),
    url: i.html_url,
    sourceUrl: i.html_url,
    author: i.user?.login || '',
    publishedAt: Date.parse(i.created_at),
    metrics: { views: null, likes: i.reactions?.total_count ?? null, comments: i.comments ?? null, shares: null },
  }));
}

export const github = {
  id: 'github',
  label: 'GitHub',
  description: 'Repositories created in the window, ranked by stars (trending proxy), plus issues ranked by comments.',
  keys: {
    required: [],
    optional: ['GITHUB_TOKEN'],
    howTo: 'No key needed. Optional GITHUB_TOKEN (a token with public read access) raises rate limits from 10 to 30 searches per minute. A rejected token falls back to anonymous search.',
  },
  supportsPriorWindow: true,
  metricNotes: { views: 'Not exposed', likes: 'Stars (repos) or reactions (issues)', comments: 'Comments on issues', shares: 'Forks (repos)' },
  async fetchWindow({ query, from, to, limit, env }) {
    const range = `${isoDay(from)}..${isoDay(to)}`;
    const phrase = `"${query.replace(/"/g, '')}"`;
    const repoQs = new URLSearchParams({
      q: `${phrase} in:name,description,topics created:${range}`,
      sort: 'stars',
      order: 'desc',
      per_page: String(limit),
    });
    const issueQs = new URLSearchParams({
      q: `${phrase} in:title,body is:issue created:${range}`,
      sort: 'comments',
      order: 'desc',
      per_page: String(limit),
    });
    const run = (headers) => Promise.all([
      getJson(`${API}/search/repositories?${repoQs}`, { headers, authHint: 'GitHub refused the token.' }),
      getJson(`${API}/search/issues?${issueQs}`, { headers, authHint: 'GitHub refused the token.' }),
    ]);

    let note = null;
    let results;
    if (env.GITHUB_TOKEN) {
      try {
        results = await run({ authorization: `Bearer ${env.GITHUB_TOKEN}` });
      } catch (err) {
        // A rejected token should not block public search. Retry anonymously and say so.
        if (err.status !== 'needs_auth') throw err;
        note = 'GITHUB_TOKEN was rejected, so this search ran without authentication (lower rate limit).';
        results = await run({});
      }
    } else {
      results = await run({});
    }
    const [repos, issues] = results;
    return {
      items: [...parseRepos(repos), ...parseIssues(issues)],
      total: (repos.total_count ?? 0) + (issues.total_count ?? 0),
      note,
    };
  },
};
