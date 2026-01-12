import Defuddle from 'defuddle';
import type { ExtractedContent } from './types';
import { ContentExtractionError } from './types';

/**
 * Extract readable content from the current page using Defuddle
 * Returns content in Markdown format for better LLM comprehension
 */
export function extractFromDocument(doc: Document): ExtractedContent {
  const defuddle = new Defuddle(doc, { markdown: true });
  const result = defuddle.parse();

  const content = result.content || '';

  if (!content || content.trim().length < 50) {
    throw new ContentExtractionError(
      'Could not extract readable content from this page. The page may require login or have no article content.',
      'NO_CONTENT',
    );
  }

  const wordCount = countWords(content);

  return {
    type: 'page',
    title: result.title || doc.title || 'Untitled Page',
    content,
    url: doc.location.href,
    siteName: result.site || undefined,
    author: result.author || undefined,
    wordCount,
  };
}

/**
 * Count words in text
 */
function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word.length > 0).length;
}
