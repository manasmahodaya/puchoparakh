# Trend desk: research dashboard for a niche

Enter a niche, keyword or topic, choose a 7, 14 or 30 day period, and the dashboard collects public posts from
the selected platforms, ranks recurring topics with a transparent score, compares the period with the one before
(where the platform allows), and saves the report with every source link and date.

No npm install is needed. It uses only Node 22 built-ins.

```bash
cd trend-research
npm start          # dashboard on http://localhost:4180 (PORT and HOST override)
npm test           # unit tests (scoring, parsers, pipeline, API, MCP)
npm run e2e        # browser test with the pre-installed Playwright (needs the server code only)
npm run mcp        # MCP server over stdio for agent clients
```

## Platforms and what they need

| Platform | Access | Key | Metrics returned | Prior-period baseline |
| --- | --- | --- | --- | --- |
| GitHub | Official REST Search API | None (optional `GITHUB_TOKEN`) | Likes = stars or reactions, comments (issues), shares = forks | Yes |
| Hacker News | Algolia HN search | None | Likes = points, comments | Yes |
| Stack Overflow | Stack Exchange API 2.3 | None (optional `STACKEXCHANGE_KEY`) | Views, likes = score, comments = answers | Yes (sample) |
| dev.to | Public API, tag browsing | None | Likes = positive reactions, comments | No (tag only) |
| Lobsters | Public JSON search | None | Likes = score, comments | No (newest only) |
| Bluesky | Public post search (`searchPosts`) | Not verified; may need an account | Likes, comments = replies, shares = reposts | Yes (sample) |
| Reddit | OAuth app, app-only token | `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` (free app at reddit.com/prefs/apps) | Likes = score, comments | No (week or month only) |
| YouTube | Data API v3 | `YOUTUBE_API_KEY` (quota 10,000 units/day; a run uses about 200) | Views, likes, comments | Yes |

Not included: X/Twitter, TikTok, Instagram and LinkedIn have no free public search API for this use, and scraping
them would break their terms. GitHub Trending (github.com/trending) has no official API, so GitHub is approximated
by repositories created in the window ranked by stars. Metrics a platform does not expose are shown as "—" and are
never estimated or set to zero.

## Scoring (0 to 100)

| Component | Weight | Definition |
| --- | --- | --- |
| Volume | 25% | log(1 + recent mentions) relative to the most mentioned topic |
| Growth | 25% | ratio = (recent + 1) / (prior + 1) on platforms with a baseline; score = clamp(50 + 25·log2(ratio), 0, 100) |
| Engagement | 25% | average engagement index of matching items (per-platform log scale, 0 to 1) |
| Breadth | 15% | platforms where the topic appears ÷ platforms searched successfully |
| Momentum | 10% | share of mentions in the later half of the window |

Missing components are removed and the rest rescaled; "coverage" shows how much of the score rests on data.
Confidence is "higher" only with at least 5 mentions, 80% coverage and two platforms.

## Optional AI

AI hooks are off by default. Tick "AI-written hooks" and set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`,
default `claude-haiku-5-5`) to get one request per report. Template ideas are always produced without AI and fill
every number and source from the collected data.

## Library and export

Each run is saved to `data/reports/<id>.json`. Reports export as JSON, CSV (one row per item, empty cells for
unavailable metrics) and Markdown.

## MCP

`node mcp/server.js` exposes `trend_research_run`, `trend_research_list`, `trend_research_get` and
`trend_research_sources` over stdio. It uses the same engine and library as the web app.

## Limits

- The engine reads at most 50 items per platform per window. Counts above that are marked as samples.
- Scores describe what appeared in public posts. They do not predict performance.
- Unauthenticated GitHub search allows about 10 requests a minute; repeated runs may be rate-limited and are reported as such.
