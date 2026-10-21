import { isExtensionContext, seekYouTubeVideo } from '@/lib/content';
import {
  type MarkdownBlock,
  type MarkdownList,
  type MarkdownListItem,
  parseMarkdown,
} from '@/lib/markdown';
import { cn } from '@/lib/utils';
import { type ReactNode, forwardRef, useCallback, useMemo } from 'react';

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
    seekYouTubeVideo(seconds);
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
  let keyIndex = 0;

  for (const match of text.matchAll(inlineRegex)) {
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

const BULLET_STYLES = ['list-disc', 'list-[circle]', 'list-[square]'];

function renderList(
  list: MarkdownList,
  key: number,
  depth: number,
  onTimestampClick?: (seconds: number) => void,
): ReactNode {
  const ListTag = list.ordered ? 'ol' : 'ul';
  const markerClass = list.ordered
    ? 'list-decimal'
    : BULLET_STYLES[Math.min(depth, BULLET_STYLES.length - 1)];

  return (
    <ListTag
      key={key}
      start={list.ordered && list.start !== 1 ? list.start : undefined}
      className={cn(
        'list-outside pl-5 space-y-1.5 text-sm text-foreground/90 marker:text-muted-foreground',
        markerClass,
        depth === 0 ? 'my-2' : 'mt-1.5',
      )}
    >
      {list.items.map((item, i) => renderListItem(item, i, depth, onTimestampClick))}
    </ListTag>
  );
}

function renderListItem(
  item: MarkdownListItem,
  key: number,
  depth: number,
  onTimestampClick?: (seconds: number) => void,
): ReactNode {
  return (
    <li key={key} className="pl-0.5">
      {processInline(item.content, onTimestampClick)}
      {item.children.map((child, i) => renderList(child, i, depth + 1, onTimestampClick))}
    </li>
  );
}

const HEADING_CLASSES = {
  h1: 'text-lg font-semibold text-foreground mt-4 mb-2 first:mt-0',
  h2: 'text-base font-semibold text-foreground mt-3 mb-1.5 first:mt-0',
  h3: 'text-sm font-semibold text-foreground mt-2 mb-1 first:mt-0',
};

function renderBlock(
  block: MarkdownBlock,
  key: number,
  onTimestampClick?: (seconds: number) => void,
): ReactNode {
  switch (block.type) {
    case 'list':
      return renderList(block, key, 0, onTimestampClick);
    case 'heading': {
      const HeadingTag = `h${block.level}` as const;
      return (
        <HeadingTag key={key} className={HEADING_CLASSES[HeadingTag]}>
          {processInline(block.content, onTimestampClick)}
        </HeadingTag>
      );
    }
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="border-l-2 border-accent/50 pl-3 my-2 text-muted-foreground italic"
        >
          {processInline(block.content, onTimestampClick)}
        </blockquote>
      );
    case 'paragraph':
      return (
        <p key={key} className="text-sm text-foreground/90 leading-relaxed mb-2 last:mb-0">
          {processInline(block.content, onTimestampClick)}
        </p>
      );
  }
}

/**
 * Lightweight markdown renderer component
 * Supports: headings, bold, italic, nested lists, blockquotes, inline code, timestamps
 */
export const Markdown = forwardRef<HTMLDivElement, MarkdownProps>(function Markdown(
  { children, className, enableTimestampLinks = false },
  ref,
) {
  const handleTimestampClick = useCallback((seconds: number) => {
    seekYouTube(seconds);
  }, []);

  const rendered = useMemo(() => {
    const onTimestampClick = enableTimestampLinks ? handleTimestampClick : undefined;
    return parseMarkdown(children).map((block, i) => renderBlock(block, i, onTimestampClick));
  }, [children, enableTimestampLinks, handleTimestampClick]);

  return (
    <div ref={ref} className={cn('markdown-content', className)}>
      {rendered}
    </div>
  );
});
