import { describe, expect, it } from 'bun:test';

import { type MarkdownList, type MarkdownListItem, parseMarkdown } from '../lib/markdown';

function item(content: string, children: MarkdownList[] = []): MarkdownListItem {
  return { content, children };
}

function list(items: MarkdownListItem[], ordered = false, start = 1): MarkdownList {
  return { type: 'list', ordered, start, items };
}

describe('parseMarkdown lists', () => {
  it('nests bullets by indentation', () => {
    const text = [
      'Intro paragraph.',
      '',
      '- **Setup**:',
      '  - Go app',
      '  - Postgres',
      '    - 16 vCPU',
      '- **Results**:',
      '  - 60,000 users',
    ].join('\n');

    expect(parseMarkdown(text)).toEqual([
      { type: 'paragraph', content: 'Intro paragraph.' },
      list([
        item('**Setup**:', [list([item('Go app'), item('Postgres', [list([item('16 vCPU')])])])]),
        item('**Results**:', [list([item('60,000 users')])]),
      ]),
    ]);
  });

  it('nests bullets under numbered items and keeps the start number', () => {
    const text = ['3. Third', '   - detail', '4. Fourth', '\t- tab detail'].join('\n');

    expect(parseMarkdown(text)).toEqual([
      list(
        [item('Third', [list([item('detail')])]), item('Fourth', [list([item('tab detail')])])],
        true,
        3,
      ),
    ]);
  });

  it('keeps a loose list together across blank lines', () => {
    expect(parseMarkdown('- a\n\n  - b\n\n- c')).toEqual([
      list([item('a', [list([item('b')])]), item('c')]),
    ]);
  });

  it('appends a wrapped line to the item above it', () => {
    expect(parseMarkdown('- first line\n  continues here\n- next')).toEqual([
      list([item('first line continues here'), item('next')]),
    ]);
  });

  it('starts a new list when the type changes at the same level', () => {
    expect(parseMarkdown('- a\n  1. x\n  - y\n1. b')).toEqual([
      list([item('a', [list([item('x')], true), list([item('y')])])]),
      list([item('b')], true),
    ]);
  });

  it('keeps items with a stray leading space at the same level', () => {
    expect(parseMarkdown('- one\n - two\n- three\n  - child\n   - sibling of child')).toEqual([
      list([
        item('one'),
        item('two'),
        item('three', [list([item('child'), item('sibling of child')])]),
      ]),
    ]);
  });

  it('returns to the level an outdented item fits under', () => {
    expect(parseMarkdown('- a\n    - deep\n   - still under a\n- b')).toEqual([
      list([item('a', [list([item('deep'), item('still under a')])]), item('b')]),
    ]);
  });

  it('nests under an outdented sibling relative to its own marker', () => {
    expect(parseMarkdown('- a\n    - b\n  - c\n    - d\n  1. e\n    - f')).toEqual([
      list([
        item('a', [
          list([item('b'), item('c', [list([item('d')])])]),
          list([item('e', [list([item('f')])])], true),
        ]),
      ]),
    ]);
  });

  it('ends the list at a paragraph after a blank line', () => {
    expect(parseMarkdown('- a\n\nAfter.\n- b')).toEqual([
      list([item('a')]),
      { type: 'paragraph', content: 'After.' },
      list([item('b')]),
    ]);
  });
});
