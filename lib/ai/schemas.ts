import { z } from 'zod';

const examplesSchema = z.array(
  z.object({
    sentence: z.string().describe('Example sentence using the word'),
    translation: z.string().describe('Translation of the example'),
  }),
);

// Some models write null for a field they leave out.
const insightSchema = z.object({
  phrase: z.string().nullish().describe('The exact words the note is about, copied from the text'),
  note: z.string().describe('The explanation, without repeating the phrase'),
});

export type Insight = z.infer<typeof insightSchema>;

export const wordTranslateSchema = z.object({
  translation: z.string().describe('Natural translation'),
  pronunciation: z.string().describe('Pronunciation of the learning language word'),
  examples: examplesSchema.nullish().describe('1-2 bilingual example sentences'),
  insights: z
    .array(insightSchema)
    .nullish()
    .describe('Learning points in the explanation language'),
});

export const simpleWordTranslateSchema = z.object({
  translation: z.string(),
  pronunciation: z.string(),
});

export const textTranslateSchema = z.object({
  translation: z.string().describe('Natural, idiomatic translation'),
  insights: z
    .array(insightSchema)
    .nullish()
    .describe('Learning points in the explanation language'),
});

export const simpleTextTranslateSchema = z.object({
  translation: z.string(),
});

export const polishSchema = z.object({
  polishedText: z.string().describe('The improved text'),
  insights: z
    .array(insightSchema)
    .nullish()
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
  examples: examplesSchema.nullish().describe('2-3 bilingual example sentences'),
  insights: z
    .array(insightSchema)
    .nullish()
    .describe('Learning points in the explanation language'),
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
  mainPoint: z.string().describe('The one thing to know, in one or two plain sentences'),
  points: z
    .array(
      z.object({
        title: z.string().describe('A few words naming the point'),
        text: z.string().describe('The point itself, without repeating the title'),
      }),
    )
    .nullish()
    .describe('Supporting points in reading order, without repeating the main point'),
});

export type SummaryResult = z.infer<typeof summarySchema>;
