// Optional AI step. Runs only when the user ticks "AI hooks" AND ANTHROPIC_API_KEY is set.
// It makes one request per report, and the prompt contains only the computed figures and titles.
export async function refineIdeas({ niche, days, topics, titles }, { apiKey, model, fetchImpl = fetch }) {
  const prompt = [
    `You help a content creator in the niche "${niche}". The research covered the last ${days} days.`,
    'Here are the recurring topics with their scores and mention counts (use only these numbers):',
    JSON.stringify(topics),
    'Sample item titles from the research:',
    titles.map((t) => `- ${t}`).join('\n'),
    'Return only JSON with this shape: {"hooks": [5 short hook lines], "carousel": [6 slide headlines], "video": [{"seconds": "0 to 3", "beat": "..."}, ...4 items]}.',
    'Do not invent statistics, quotes, or sources. Refer to topics by name.',
  ].join('\n');

  const res = await fetchImpl('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 900, messages: [{ role: 'user', content: prompt }] }),
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw new Error(`Anthropic API returned HTTP ${res.status}.`);
  const json = await res.json();
  const text = (json.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('The AI response did not contain JSON.');
  const parsed = JSON.parse(match[0]);
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    model,
    hooks: arr(parsed.hooks).map(String).slice(0, 8),
    carousel: arr(parsed.carousel).map(String).slice(0, 8),
    video: arr(parsed.video).filter((v) => v && v.beat).slice(0, 6),
  };
}
