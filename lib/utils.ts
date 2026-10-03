import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Copy rich text (HTML + plain text) to clipboard
 * When pasted into rich text editors (Notion, Google Docs, Slack), formatting is preserved
 * When pasted into plain text editors, plain text is used
 */
export async function copyRichText(html: string, plainText: string): Promise<boolean> {
  try {
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plainText], { type: 'text/plain' }),
      }),
    ]);
    return true;
  } catch {
    // Fallback to plain text if rich text copy fails
    return copyText(plainText);
  }
}

/** Returns false where the Clipboard API is unavailable, such as on insecure (http://) pages. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
