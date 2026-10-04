import { describeAiError } from './errors';
import type { AiKeepAlive, AiRequest, AiResponse } from './protocol';
import { AI_PORT_NAME } from './protocol';
import { checkConnection } from './stream';
import { summarizeContent, summarizeText } from './summarize';
import { translate } from './translate';

type Port = Parameters<Parameters<typeof browser.runtime.onConnect.addListener>[0]>[0];

function runRequest(
  request: AiRequest,
  signal: AbortSignal,
  onPartialResult: (partial: unknown) => void,
): Promise<unknown> {
  switch (request.type) {
    case 'translate':
      return translate({ ...request.options, signal, onPartialResult });
    case 'summarize-content':
      return summarizeContent({ ...request.options, signal, onPartialResult });
    case 'summarize-text':
      return summarizeText({ ...request.options, signal, onPartialResult });
    case 'check-connection':
      return checkConnection({ ...request.options, signal });
  }
}

export function handleAiPort(port: Port): void {
  if (port.name !== AI_PORT_NAME) return;

  const controller = new AbortController();
  port.onDisconnect.addListener(() => controller.abort());

  const post = (message: AiResponse) => {
    if (!controller.signal.aborted) port.postMessage(message);
  };

  port.onMessage.addListener(async (message: AiRequest | AiKeepAlive) => {
    if (message.type === 'keepalive') return;
    // Checks take a caller-supplied key and endpoint, so only Yori's own pages may run them.
    if (message.type === 'check-connection' && !isFromExtensionPage(port)) {
      post({ type: 'error', message: 'Not allowed' });
      return;
    }

    try {
      const value = await runRequest(message, controller.signal, (partial) =>
        post({ type: 'partial', value: partial }),
      );
      post({ type: 'result', value });
    } catch (err) {
      post({ type: 'error', message: describeAiError(err) });
    }
  });
}

function isFromExtensionPage(port: Port): boolean {
  return !!port.sender?.url?.startsWith(browser.runtime.getURL('/'));
}
