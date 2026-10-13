import { LocalizedError, isMessageKey } from '../i18n';
import type { AiRequest, AiResponse } from './protocol';
import { AI_PORT_NAME } from './protocol';
import type { SummaryResult } from './schemas';
import type { CheckConnectionOptions } from './stream';
import type { SummarizeContentOptions, SummarizeTextOptions } from './summarize';
import type { TranslateOptions, TranslateOutput } from './translate';

const KEEPALIVE_INTERVAL_MS = 20_000;

function abortError(): Error {
  return new DOMException('Aborted', 'AbortError');
}

function runInBackground<TResult, TPartial>(
  request: AiRequest,
  onPartialResult?: (partial: TPartial) => void,
  signal?: AbortSignal,
): Promise<TResult> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }

    let port: ReturnType<typeof browser.runtime.connect>;
    try {
      port = browser.runtime.connect({ name: AI_PORT_NAME });
    } catch {
      reject(new LocalizedError('error.extensionUpdated'));
      return;
    }

    let settled = false;
    const keepAlive = setInterval(() => {
      port.postMessage({ type: 'keepalive' });
    }, KEEPALIVE_INTERVAL_MS);

    const settle = (complete: () => void) => {
      if (settled) return;
      settled = true;
      clearInterval(keepAlive);
      signal?.removeEventListener('abort', onAbort);
      complete();
    };

    const onAbort = () =>
      settle(() => {
        port.disconnect();
        reject(abortError());
      });
    signal?.addEventListener('abort', onAbort, { once: true });

    port.onMessage.addListener((message: AiResponse) => {
      if (message.type === 'partial') {
        if (!settled) onPartialResult?.(message.value as TPartial);
        return;
      }
      settle(() => {
        port.disconnect();
        if (message.type === 'result') {
          resolve(message.value as TResult);
        } else {
          reject(
            isMessageKey(message.messageKey)
              ? new LocalizedError(message.messageKey)
              : new Error(message.message),
          );
        }
      });
    });

    port.onDisconnect.addListener(() =>
      settle(() => reject(new LocalizedError('error.connectionLost'))),
    );

    port.postMessage(request);
  });
}

export function translate(options: TranslateOptions): Promise<TranslateOutput> {
  const { onPartialResult, signal, ...requestOptions } = options;
  return runInBackground({ type: 'translate', options: requestOptions }, onPartialResult, signal);
}

export function summarizeContent(options: SummarizeContentOptions): Promise<SummaryResult> {
  const { onPartialResult, signal, ...requestOptions } = options;
  return runInBackground(
    { type: 'summarize-content', options: requestOptions },
    onPartialResult,
    signal,
  );
}

export function summarizeText(options: SummarizeTextOptions): Promise<SummaryResult> {
  const { onPartialResult, signal, ...requestOptions } = options;
  return runInBackground(
    { type: 'summarize-text', options: requestOptions },
    onPartialResult,
    signal,
  );
}

export function checkConnection(options: CheckConnectionOptions): Promise<void> {
  return runInBackground({ type: 'check-connection', options });
}
