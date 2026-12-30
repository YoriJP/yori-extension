/** Puts `text` where the user selected it. False when it can't go there whole. */
export type ReplaceSelection = (text: string) => boolean;

/** Remembers what's selected in an editable field, or returns undefined when nothing can be replaced. */
export function captureSelection(focused: Element | null): ReplaceSelection | undefined {
  if (!focused) return undefined;
  if (focused.localName === 'input' || focused.localName === 'textarea') {
    return captureField(focused as HTMLInputElement | HTMLTextAreaElement);
  }

  const root = focused.getRootNode() as Node & { getSelection?: () => Selection | null };
  const selection = root.getSelection ? root.getSelection() : focused.ownerDocument.getSelection();
  if (!selection?.rangeCount) return undefined;
  return captureEditor(selection.getRangeAt(0).cloneRange());
}

function captureField(field: HTMLInputElement | HTMLTextAreaElement): ReplaceSelection | undefined {
  const { selectionStart: start, selectionEnd: end, readOnly, disabled } = field;
  if (start === null || end === null || start === end || readOnly || disabled) return undefined;

  const original = field.value.slice(start, end);
  return (text) => {
    if (!field.isConnected || field.value.slice(start, end) !== original) return false;
    const replacement = keepSpacing(original, text);
    const length = field.value.length - original.length + replacement.length;
    // Browsers cut typed text off at the limit without saying so.
    if (field.maxLength >= 0 && length > field.maxLength) return false;
    field.focus();
    field.setSelectionRange(start, end);
    return insert(field.ownerDocument, replacement);
  };
}

function captureEditor(range: Range): ReplaceSelection | undefined {
  const container = range.commonAncestorContainer;
  let editor = (container.nodeType === 1 ? container : container.parentElement) as HTMLElement;
  if (range.collapsed || !editor?.isContentEditable) return undefined;
  while (editor.parentElement?.isContentEditable) editor = editor.parentElement;

  const original = range.toString();
  return (text) => {
    // The range follows the page's edits, so its text differs if the selected part was touched.
    if (!editor.isConnected || range.toString() !== original) return false;
    editor.focus();
    const selection = editor.ownerDocument.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return insert(editor.ownerDocument, keepSpacing(original, text));
  };
}

/** The card trims what was selected, so put the spacing around it back. */
function keepSpacing(original: string, text: string): string {
  const [before = ''] = original.match(/^\s+/) ?? [];
  const [after = ''] = original.match(/\s+$/) ?? [];
  return before + text + after;
}

/** Types the text, so the page notices the change and undo brings the original back. */
function insert(document: Document, text: string): boolean {
  return document.execCommand('insertText', false, text);
}
