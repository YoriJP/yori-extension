import { forwardRef, useCallback, useMemo, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { isExtensionContext } from '@/lib/content';

interface MarkdownProps {
  children: string;
  className?: string;
  /** Enable clickable timestamps for YouTube videos */
  enableTimestampLinks?: boolean;
}

/**
 * Parse timestamp string (MM:SS or H:MM:SS) to seconds
 */
function parseTimestamp(timestamp: string): number {
  const parts = timestamp.split(':').map(Number);
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return 0;
}

/**
 * Seek YouTube video to specified time
 * Handles both content script context (direct DOM) and popup context (via messaging)
 */
function seekYouTube(seconds: number): void {
  if (isExtensionContext()) {
    // In popup context, send message to content script
    browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
      if (tab?.id) {
        browser.tabs.sendMessage(tab.id, { type: 'seek-youtube', seconds });
      }
    });
  } else {
    // In content script context, directly manipulate the video element
    const video = document.querySelector('#movie_player video') as HTMLVideoElement | null;
    if (video) {
      video.currentTime = seconds;
      if (video.paused) {
        video.play().catch(() => {});
      }
    }
  }
}

/**
 * Process inline formatting: bold, italic, code, timestamps
 */
function processInline(text: string, onTimestampClick?: (seconds: number) => void): ReactNode[] {
  const result: ReactNode[] = [];

  // Combined regex for all inline elements
  // Order matters: bold before italic (** vs *)
  const inlineRegex = /(\*\*(.+?)\*\*)|(\*(.+?)\*)|(`([^`]+)`)|(\b(\d{1,2}:\d{2}(?::\d{2})?)\b)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIndex = 0;

  while ((match = inlineRegex.exec(text)) !== null) {
    // Add text before match
    if (match.index > lastIndex) {
      result.push(text.slice(lastIndex, match.index));
    }

    if (match[1]) {
      // Bold: **text**
      result.push(
        <strong key={keyIndex++} className="font-semibold text-foreground">
          {match[2]}
        </strong>,
      );
    } else if (match[3]) {
      // Italic: *text*
      result.push(
        <em key={keyIndex++} className="italic">
          {match[4]}
        </em>,
      );
    } else if (match[5]) {
      // Inline code: `code`
      result.push(
        <code key={keyIndex++} className="bg-muted px-1 py-0.5 rounded text-[0.9em] font-mono">
          {match[6]}
        </code>,
      );
    } else if (match[7] && onTimestampClick) {
      // Timestamp: 0:00, 1:23, 12:34, 1:23:45
      const timestamp = match[8];
      const seconds = parseTimestamp(timestamp);
      result.push(
        <button
          key={keyIndex++}
          type="button"
          onClick={() => onTimestampClick(seconds)}
          className="text-accent hover:text-accent/80 hover:underline cursor-pointer font-mono text-[0.9em] transition-colors"
          title={`Jump to ${timestamp}`}
        >
          {timestamp}
        </button>,
      );
    } else if (match[7]) {
      // Timestamp without click handler - just render as text
      result.push(match[7]);
    }

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < text.length) {
    result.push(text.slice(lastIndex));
  }

  return result.length > 0 ? result : [text];
}

interface ParsedBlock {
  type: 'paragraph' | 'heading' | 'list-item' | 'ordered-list-item' | 'blockquote';
  content: string;
  level?: number; // For headings (1-3) or list nesting
  index?: number; // For ordered lists
}

/**
 * Parse markdown text into blocks
 */
function parseBlocks(text: string): ParsedBlock[] {
  const lines = text.split('\n');
  const blocks: ParsedBlock[] = [];
  let currentParagraph: string[] = [];

  const flushParagraph = () => {
    if (currentParagraph.length > 0) {
      blocks.push({ type: 'paragraph', content: currentParagraph.join(' ') });
      currentParagraph = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    // Empty line - flush paragraph
    if (!trimmed) {
      flushParagraph();
      continue;
    }

    // Heading: # ## ###
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        content: headingMatch[2],
      });
      continue;
    }

    // Unordered list: - item or * item
    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      blocks.push({ type: 'list-item', content: ulMatch[1] });
      continue;
    }

    // Ordered list: 1. item
    const olMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      blocks.push({
        type: 'ordered-list-item',
        index: parseInt(olMatch[1], 10),
        content: olMatch[2],
      });
      continue;
    }

    // Blockquote: > text
    const bqMatch = trimmed.match(/^>\s*(.*)$/);
    if (bqMatch) {
      flushParagraph();
      blocks.push({ type: 'blockquote', content: bqMatch[1] });
      continue;
    }

    // Regular text - add to paragraph
    currentParagraph.push(trimmed);
  }

  flushParagraph();
  return blocks;
}

/**
 * Render parsed blocks to React elements
 */
function renderBlocks(
  blocks: ParsedBlock[],
  onTimestampClick?: (seconds: number) => void,
): ReactNode[] {
  const result: ReactNode[] = [];
  let listItems: ReactNode[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushList = () => {
    if (listItems.length > 0) {
      if (listType === 'ul') {
        result.push(
          <ul
            key={result.length}
            className="list-disc list-inside space-y-1.5 my-2 text-sm text-foreground/90"
          >
            {listItems}
          </ul>,
        );
      } else {
        result.push(
          <ol
            key={result.length}
            className="list-decimal list-inside space-y-1.5 my-2 text-sm text-foreground/90"
          >
            {listItems}
          </ol>,
        );
      }
      listItems = [];
      listType = null;
    }
  };

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    if (block.type === 'list-item') {
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      listItems.push(
        <li key={listItems.length}>{processInline(block.content, onTimestampClick)}</li>,
      );
      continue;
    }

    if (block.type === 'ordered-list-item') {
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      listItems.push(
        <li key={listItems.length}>{processInline(block.content, onTimestampClick)}</li>,
      );
      continue;
    }

    // Not a list item - flush any pending list
    flushList();

    if (block.type === 'heading') {
      const HeadingTag = `h${block.level}` as 'h1' | 'h2' | 'h3';
      const headingClasses = {
        h1: 'text-lg font-semibold text-foreground mt-4 mb-2 first:mt-0',
        h2: 'text-base font-semibold text-foreground mt-3 mb-1.5 first:mt-0',
        h3: 'text-sm font-semibold text-foreground mt-2 mb-1 first:mt-0',
      };
      result.push(
        <HeadingTag key={i} className={headingClasses[HeadingTag]}>
          {processInline(block.content, onTimestampClick)}
        </HeadingTag>,
      );
      continue;
    }

    if (block.type === 'blockquote') {
      result.push(
        <blockquote
          key={i}
          className="border-l-2 border-accent/50 pl-3 my-2 text-muted-foreground italic"
        >
          {processInline(block.content, onTimestampClick)}
        </blockquote>,
      );
      continue;
    }

    // Paragraph
    result.push(
      <p key={i} className="text-sm text-foreground/90 leading-relaxed mb-2 last:mb-0">
        {processInline(block.content, onTimestampClick)}
      </p>,
    );
  }

  flushList();
  return result;
}

/**
 * Lightweight markdown renderer component
 * Supports: headings, bold, italic, lists, blockquotes, inline code, timestamps
 */
export const Markdown = forwardRef<HTMLDivElement, MarkdownProps>(function Markdown(
  { children, className, enableTimestampLinks = false },
  ref,
) {
  const handleTimestampClick = useCallback((seconds: number) => {
    seekYouTube(seconds);
  }, []);

  const rendered = useMemo(() => {
    const blocks = parseBlocks(children);
    return renderBlocks(blocks, enableTimestampLinks ? handleTimestampClick : undefined);
  }, [children, enableTimestampLinks, handleTimestampClick]);

  return (
    <div ref={ref} className={cn('markdown-content', className)}>
      {rendered}
    </div>
  );
});
