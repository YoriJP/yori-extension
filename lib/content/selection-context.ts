import type { SelectionContext } from '../types';

const SURROUNDING_CHARS = 300;
const MAX_SENTENCE_CHARS = 300;
/** Bounds the walk on pages made of thousands of tiny elements. */
const MAX_NODES = 200;

/** Returns only the sentence holding `text.slice(start, end)`, or '' when it adds nothing to that. */
export function getSentenceAround(text: string, start: number, end: number): string {
  // A lone line break in HTML source is just a space, but the segmenter would end the sentence there.
  const flat = text.replace(/\r/g, ' ').replace(/(?<!\n)\n(?!\n)/g, ' ');
  // A space before the selection belongs to the sentence before it.
  const selected = flat.slice(start, end);
  const first = start + selected.length - selected.trimStart().length;
  const last = first + selected.trim().length;
  if (first === last) return '';

  let from = first;
  let to = last;
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
  for (const { segment, index } of segmenter.segment(flat)) {
    const segmentEnd = index + segment.length;
    if (index <= first && first < segmentEnd) from = index;
    if (index < last && last <= segmentEnd) to = segmentEnd;
  }

  const spare = Math.max(0, Math.floor((MAX_SENTENCE_CHARS - (last - first)) / 2));
  const sentence = flat
    .slice(Math.max(from, first - spare), Math.min(to, last + spare))
    // The cap can cut an emoji or rare character in half.
    .replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/g, '')
    .trim();
  return sentence === selected.trim() ? '' : sentence;
}

function getBlock(node: Node): Element | null {
  let element = node instanceof Element ? node : node.parentElement;
  while (
    element?.parentElement &&
    /^(inline|contents|ruby|ruby-base)$/.test(getComputedStyle(element).display)
  ) {
    element = element.parentElement;
  }
  return element;
}

const isEditable = (node: Node) => !!node.parentElement?.isContentEditable;

/** Collects the text next to `node` in its block, stopping at anything that isn't plain running text. */
function readAlong(node: Text, block: Element, direction: 'previousNode' | 'nextNode'): string {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  walker.currentNode = node;
  let text = '';
  for (let i = 0; i < MAX_NODES && text.length < SURROUNDING_CHARS; i++) {
    const next = walker[direction]();
    if (!next || next.nodeName === 'BR') break;
    if (!(next instanceof Text) || next.parentElement?.closest('rt, rp')) continue;
    // Hidden elements, scripts, and nested blocks each count as their own block.
    if (getBlock(next) !== block || isEditable(next)) {
      if (next.data.trim()) break;
      continue;
    }
    text = direction === 'nextNode' ? text + next.data : next.data + text;
  }
  return text;
}

/** Reads what the page says around `range`. Text being written, unlike page text, is left alone. */
export function getSelectionContext(range: Range | null | undefined): SelectionContext | undefined {
  if (!range || range.collapsed) return undefined;
  const { startContainer, endContainer, startOffset, endOffset } = range;
  if (document.activeElement?.matches('input, textarea')) return undefined;

  const block = getBlock(startContainer);
  const pageLang =
    block?.closest('[lang]')?.getAttribute('lang') || document.documentElement.lang || undefined;
  if (
    !block ||
    !(startContainer instanceof Text && endContainer instanceof Text) ||
    isEditable(startContainer) ||
    isEditable(endContainer) ||
    getBlock(endContainer) !== block
  ) {
    return { pageLang };
  }

  const before = (
    readAlong(startContainer, block, 'previousNode') + startContainer.data.slice(0, startOffset)
  ).slice(-SURROUNDING_CHARS);
  const after = (
    endContainer.data.slice(endOffset) + readAlong(endContainer, block, 'nextNode')
  ).slice(0, SURROUNDING_CHARS);
  const selected = range.toString();
  const text = before + selected + after;

  return {
    pageLang,
    surroundingText: text,
    sentence: getSentenceAround(text, before.length, before.length + selected.length),
  };
}
