import type { AiErrorMessage } from './errors';
import type { CheckConnectionOptions } from './stream';
import type { SummarizeContentOptions, SummarizeTextOptions } from './summarize';
import type { TranslateOptions } from './translate';

/**
 * AI requests run in the background service worker so API keys and the AI SDK never
 * reach page contexts. Each request uses its own port; disconnecting the port aborts it.
 */
export const AI_PORT_NAME = 'yori-ai';

type RequestOptions<T> = Omit<T, 'onPartialResult' | 'signal'>;

export type AiRequest =
  | { type: 'translate'; options: RequestOptions<TranslateOptions> }
  | { type: 'summarize-content'; options: RequestOptions<SummarizeContentOptions> }
  | { type: 'summarize-text'; options: RequestOptions<SummarizeTextOptions> }
  | { type: 'check-connection'; options: CheckConnectionOptions };

/** Sent by the client while waiting, so a slow model doesn't let the service worker idle out. */
export interface AiKeepAlive {
  type: 'keepalive';
}

export type AiResponse =
  | { type: 'partial'; value: unknown }
  | { type: 'result'; value: unknown }
  | ({ type: 'error' } & AiErrorMessage);
