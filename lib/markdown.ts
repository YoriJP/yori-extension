export interface MarkdownListItem {
  content: string;
  children: MarkdownList[];
}

export interface MarkdownList {
  type: 'list';
  ordered: boolean;
  start: number;
  items: MarkdownListItem[];
}

export type MarkdownBlock =
  | { type: 'paragraph'; content: string }
  | { type: 'heading'; level: 1 | 2 | 3; content: string }
  | { type: 'blockquote'; content: string }
  | MarkdownList;

interface OpenList {
  list: MarkdownList;
  /** Marker indent of the latest item at this level, which children nest relative to */
  indent: number;
  /** Where a sibling list of a different type at this level belongs */
  siblings: MarkdownList[] | null;
}

/**
 * Columns past the parent's marker an item needs to nest. Smaller offsets are the optional
 * leading spaces Markdown allows before a marker, so they stay at the parent's level.
 */
const NEST_INDENT = 2;

function indentWidth(line: string): number {
  let width = 0;
  for (const char of line) {
    if (char === ' ') width += 1;
    else if (char === '\t') width += 4;
    else break;
  }
  return width;
}

/**
 * Parse the markdown subset the AI produces into blocks.
 * Supports headings, paragraphs, blockquotes, and nested ordered/unordered lists.
 */
export function parseMarkdown(text: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraph: string[] = [];
  let openLists: OpenList[] = [];
  let lastItem = null as MarkdownListItem | null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', content: paragraph.join(' ') });
      paragraph = [];
    }
  };

  const closeLists = () => {
    openLists = [];
    lastItem = null;
  };

  const addListItem = (indent: number, ordered: boolean, start: number, content: string) => {
    while (openLists.length > 1 && indent < openLists[openLists.length - 2].indent + NEST_INDENT) {
      openLists.pop();
    }

    const item: MarkdownListItem = { content, children: [] };
    const top = openLists.at(-1);

    if (top && indent >= top.indent + NEST_INDENT) {
      const list: MarkdownList = { type: 'list', ordered, start, items: [item] };
      const parent = top.list.items[top.list.items.length - 1];
      parent.children.push(list);
      openLists.push({ list, indent, siblings: parent.children });
    } else if (top && top.list.ordered === ordered) {
      top.list.items.push(item);
      top.indent = indent;
    } else {
      const list: MarkdownList = { type: 'list', ordered, start, items: [item] };
      if (top) openLists.pop();
      if (top?.siblings) top.siblings.push(list);
      else blocks.push(list);
      openLists.push({ list, indent, siblings: top?.siblings ?? null });
    }

    lastItem = item;
  };

  for (const line of text.split('\n')) {
    const trimmed = line.trim();

    if (!trimmed) {
      flushParagraph();
      // Keep lists open across blank lines so loose lists stay one list
      lastItem = null;
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      closeLists();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3,
        content: headingMatch[2],
      });
      continue;
    }

    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (ulMatch) {
      flushParagraph();
      addListItem(indentWidth(line), false, 1, ulMatch[1]);
      continue;
    }

    const olMatch = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
    if (olMatch) {
      flushParagraph();
      addListItem(indentWidth(line), true, Number.parseInt(olMatch[1], 10), olMatch[2]);
      continue;
    }

    const bqMatch = trimmed.match(/^>\s*(.*)$/);
    if (bqMatch) {
      flushParagraph();
      closeLists();
      blocks.push({ type: 'blockquote', content: bqMatch[1] });
      continue;
    }

    // A line directly under a list item continues that item
    if (lastItem) {
      lastItem.content += ` ${trimmed}`;
      continue;
    }

    closeLists();
    paragraph.push(trimmed);
  }

  flushParagraph();
  return blocks;
}
