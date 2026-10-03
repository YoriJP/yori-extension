import type { AiKeepAlive, AiRequest, AiResponse } from './protocol';
import { AI_PORT_NAME } from './protocol';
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

    try {
      const value = await runRequest(message, controller.signal, (partial) =>
        post({ type: 'partial', value: partial }),
      );
      post({ type: 'result', value });
    } catch (err) {
      post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  });
}
