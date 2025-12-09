import Defuddle from 'defuddle';
import type { ExtractedContent } from './types';
import { ContentExtractionError } from './types';

/**
 * Extract readable content from the current page using Defuddle
 */
export function extractFromDocument(doc: Document): ExtractedContent {
  const defuddle = new Defuddle(doc);
  const result = defuddle.parse();

  // Get text content, stripping HTML
  const textContent = result.content
    ? stripHtml(result.content)
    : '';

  if (!textContent || textContent.trim().length < 50) {
    throw new ContentExtractionError(
      'Could not extract readable content from this page. The page may require login or have no article content.',
      'NO_CONTENT'
    );
  }

  const wordCount = countWords(textContent);

  return {
    type: 'page',
    title: result.title || doc.title || 'Untitled Page',
    content: textContent,
    url: doc.location.href,
    siteName: result.site || undefined,
    author: result.author || undefined,
    wordCount,
  };
}

/**
 * Strip HTML tags and decode entities
 */
function stripHtml(html: string): string {
  // Create a temporary element to parse HTML
  const temp = document.createElement('div');
  temp.innerHTML = html;
  
  // Get text content
  const text = temp.textContent || temp.innerText || '';
  
  // Clean up whitespace
  return text
    .replace(/\s+/g, ' ')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();
}

/**
 * Count words in text
 */
function countWords(text: string): number {
  return text.split(/\s+/).filter(word => word.length > 0).length;
}
