import { github } from './github.js';
import { hackernews } from './hackernews.js';
import { stackexchange } from './stackexchange.js';
import { devto } from './devto.js';
import { lobsters } from './lobsters.js';
import { bluesky } from './bluesky.js';
import { reddit } from './reddit.js';
import { youtube } from './youtube.js';

export const SOURCES = [github, hackernews, stackexchange, devto, lobsters, bluesky, reddit, youtube];
export const SOURCE_IDS = SOURCES.map((s) => s.id);

export const configured = (source, env) => source.keys.required.every((k) => Boolean(env[k]));

// Catalog shown in the UI. It never includes key values, only whether each key is set.
export function catalog(env = process.env) {
  return SOURCES.map((s) => ({
    id: s.id,
    label: s.label,
    description: s.description,
    keys: {
      required: s.keys.required,
      optional: s.keys.optional,
      howTo: s.keys.howTo,
      requiredPresent: s.keys.required.map((k) => ({ name: k, set: Boolean(env[k]) })),
    },
    configured: configured(s, env),
    supportsPriorWindow: s.supportsPriorWindow,
    metricNotes: s.metricNotes,
  }));
}
