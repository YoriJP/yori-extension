import { z } from 'zod';

/**
 * Word Translation Schema
 * For single words or short phrases - dictionary-style lookup
 */
export const wordTranslateSchema = z.object({
  translation: z.string().describe('Natural translation'),
  pronunciation: z.string().describe('Pronunciation guide (IPA or romanization)'),
  examples: z.array(z.string()).optional().describe('Example sentences showing usage'),
  insights: z.array(z.string()).optional().describe('2-5 concise learning points'),
});

export const simpleWordTranslateSchema = z.object({
  translation: z.string(),
  pronunciation: z.string(),
});

/**
 * Text Translation Schema
 * For sentences and paragraphs
 */
export const textTranslateSchema = z.object({
  translation: z.string().describe('Natural, idiomatic translation'),
  insights: z.array(z.string()).optional().describe('2-5 concise learning points'),
});

export const simpleTextTranslateSchema = z.object({
  translation: z.string(),
});

/**
 * Polish Schema
 * For writing improvement with educational explanations
 */
export const polishSchema = z.object({
  polishedText: z.string().describe('The improved text'),
  insights: z.array(z.string()).optional().describe('2-5 concise learning points about corrections made'),
});

export const simplePolishSchema = z.object({
  polishedText: z.string(),
});

/**
 * Context Word Schema
 * For words selected from a sentence - context-aware lookup
 */
export const contextWordSchema = z.object({
  meaning: z.string().describe('What the word means in this specific context'),
  pronunciation: z.string().optional().describe('Phonetic pronunciation'),
  role: z.string().optional().describe('Grammatical role (verb, adjective, particle, etc.)'),
  idiom: z.object({
    phrase: z.string().describe('The full idiom or set phrase'),
    meaning: z.string().describe('What the idiom means'),
  }).optional().describe('If the word is part of an idiom, explain it'),
  otherMeanings: z.array(z.object({
    meaning: z.string(),
    context: z.string().describe('When this meaning applies'),
  })).optional().describe('Other meanings in different contexts'),
  examples: z.array(z.object({
    sentence: z.string().describe('Example sentence in the source language'),
    translation: z.string().describe('Translation of the example'),
  })).optional().describe('2-3 bilingual example sentences'),
  insights: z.array(z.string()).optional().describe('1-3 concise learning points'),
});

export const simpleContextWordSchema = z.object({
  meaning: z.string(),
  pronunciation: z.string().optional(),
});

/**
 * Type exports inferred from schemas
 */
export type WordTranslateResult = z.infer<typeof wordTranslateSchema>;
export type SimpleWordTranslateResult = z.infer<typeof simpleWordTranslateSchema>;
export type TextTranslateResult = z.infer<typeof textTranslateSchema>;
export type SimpleTextTranslateResult = z.infer<typeof simpleTextTranslateSchema>;
export type PolishResult = z.infer<typeof polishSchema>;
export type SimplePolishResult = z.infer<typeof simplePolishSchema>;
export type ContextWordResult = z.infer<typeof contextWordSchema>;
export type SimpleContextWordResult = z.infer<typeof simpleContextWordSchema>;

export type TranslateResult = 
  | WordTranslateResult 
  | SimpleWordTranslateResult 
  | TextTranslateResult 
  | SimpleTextTranslateResult 
  | PolishResult 
  | SimplePolishResult
  | ContextWordResult
  | SimpleContextWordResult;

/**
 * Summary Schema
 * For page/video summarization - concise and focused
 */
export const summarySchema = z.object({
  summary: z.string().describe('Concise summary in 2-3 short paragraphs. Get to the point immediately.'),
  keyPoints: z.array(z.string()).optional().describe('3-5 key takeaways, one sentence each. Only include if there are clear distinct points.'),
});

export type SummaryResult = z.infer<typeof summarySchema>;
