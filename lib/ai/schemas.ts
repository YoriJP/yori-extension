import { z } from 'zod';

export const wordTranslateSchema = z.object({
  translation: z.string().describe('Natural translation'),
  pronunciation: z.string().describe('Pronunciation of the learning language word'),
  examples: z.array(z.string()).optional().describe('Bilingual example sentences'),
  insights: z.array(z.string()).optional().describe('Learning points in the explanation language'),
});

export const simpleWordTranslateSchema = z.object({
  translation: z.string(),
  pronunciation: z.string(),
});

export const textTranslateSchema = z.object({
  translation: z.string().describe('Natural, idiomatic translation'),
  insights: z.array(z.string()).optional().describe('Learning points in the explanation language'),
});

export const simpleTextTranslateSchema = z.object({
  translation: z.string(),
});

export const polishSchema = z.object({
  polishedText: z.string().describe('The improved text'),
  insights: z
    .array(z.string())
    .optional()
    .describe('Corrections explained in the explanation language'),
});

export const simplePolishSchema = z.object({
  polishedText: z.string(),
});

export const contextWordSchema = z.object({
  meaning: z.string().describe('What the word means in this specific context'),
  pronunciation: z.string().optional().describe('Phonetic pronunciation'),
  role: z.string().optional().describe('Grammatical role (verb, adjective, particle, etc.)'),
  idiom: z
    .object({
      phrase: z.string().describe('The full idiom or set phrase'),
      meaning: z.string().describe('What the idiom means'),
    })
    .optional()
    .describe('If the word is part of an idiom, explain it'),
  otherMeanings: z
    .array(
      z.object({
        meaning: z.string(),
        context: z.string().describe('When this meaning applies'),
      }),
    )
    .optional()
    .describe('Other meanings in different contexts'),
  examples: z
    .array(
      z.object({
        sentence: z.string().describe('Example sentence in the source language'),
        translation: z.string().describe('Translation of the example'),
      }),
    )
    .optional()
    .describe('2-3 bilingual example sentences'),
  insights: z.array(z.string()).optional().describe('Learning points in the explanation language'),
});

export const simpleContextWordSchema = z.object({
  meaning: z.string(),
  pronunciation: z.string().optional(),
});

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

export const summarySchema = z.object({
  content: z
    .string()
    .describe(
      'Markdown-formatted summary. Use bold, bullets, numbered lists as appropriate. No headers.',
    ),
});

export type SummaryResult = z.infer<typeof summarySchema>;
