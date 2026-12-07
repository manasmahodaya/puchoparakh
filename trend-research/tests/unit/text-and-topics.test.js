import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, termsFor, nicheWordsOf } from '../../src/analysis/text.js';
import { extractTopics } from '../../src/analysis/topics.js';

test('tokenize drops URLs, punctuation-only tokens and pure numbers', () => {
  const t = tokenize('Check https://example.com/x now: ## 2026 vector-db!');
  assert.ok(t.includes('vector-db'));
  assert.ok(!t.some((x) => x.includes('http')));
  assert.ok(!t.includes('##'));
  assert.ok(!t.includes('2026'));
});

test('termsFor builds unigrams and bigrams but never bridges a stopword or a niche word', () => {
  const niche = nicheWordsOf('vector database');
  const terms = termsFor('Fast vector search with embeddings in a database', niche);
  assert.ok(terms.has('search'));
  assert.ok(terms.has('embeddings'));
  assert.ok(!terms.has('vector'), 'niche word excluded');
  assert.ok(!terms.has('database'), 'niche word excluded');
  assert.ok(!terms.has('with embeddings'), 'stopword is not a bigram part');
});

test('extractTopics keeps terms in at least minDf items and removes words already inside a chosen phrase', () => {
  const niche = nicheWordsOf('rag');
  const items = [
    { id: 'a', title: 'reranking models improve retrieval', text: '' },
    { id: 'b', title: 'reranking models are slow', text: '' },
    { id: 'c', title: 'one off thing', text: '' },
  ];
  const { topics } = extractTopics(items, niche, { minDf: 2 });
  assert.ok(topics.includes('reranking models'));
  assert.ok(!topics.includes('reranking'), 'unigram covered by chosen bigram');
  assert.ok(!topics.includes('one'), 'single-item term excluded');
});
