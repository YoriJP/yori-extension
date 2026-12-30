import { describe, expect, it } from 'bun:test';
import {
  contextWordSchema,
  polishSchema,
  summarySchema,
  wordTranslateSchema,
} from '../lib/ai/schemas';

describe('answer schemas', () => {
  it.each([
    ['left out', {}],
    ['null', { insights: null, examples: null }],
    ['without a phrase', { insights: [{ note: 'A note.' }, { phrase: null, note: 'Another.' }] }],
  ])('keep a translation whose extras are %s', (_, extras) => {
    const answer = { translation: 'casual', pronunciation: 'なにげない', ...extras };
    expect(wordTranslateSchema.safeParse(answer).success).toBe(true);
  });

  it('keep a word lookup whose extras are null', () => {
    const extras = ['pronunciation', 'role', 'idiom', 'otherMeanings', 'examples', 'insights'];
    const answer = { meaning: 'casual', ...Object.fromEntries(extras.map((key) => [key, null])) };
    expect(contextWordSchema.safeParse(answer).success).toBe(true);
  });

  it('keep a summary with no supporting points', () => {
    expect(summarySchema.safeParse({ mainPoint: 'Go early.' }).success).toBe(true);
    expect(summarySchema.safeParse({ mainPoint: 'Go early.', points: null }).success).toBe(true);
  });

  it('reject an answer without its main text', () => {
    expect(polishSchema.safeParse({ insights: [] }).success).toBe(false);
    expect(summarySchema.safeParse({ points: [] }).success).toBe(false);
  });
});
