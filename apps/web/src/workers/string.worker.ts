import './network-lockdown';
import { parseStringRequest } from '@kitolune/processing-core';
import { asyncStringTools, runAsyncStringTool } from '../lib/crypto-string-tools';
import { runStringTool } from '../lib/string-tools';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(message: unknown): void;
};

scope.onmessage = (event) => {
  void (async () => {
    try {
      const { id, values } = parseStringRequest(event.data);
      const { text = '', extra = '', second = '' } = values;
      const result =
        id === 'hash-generator' || id === 'checksum-calculator'
          ? [
              ...new Uint8Array(
                await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text!)),
              ),
            ]
              .map((byte) => byte.toString(16).padStart(2, '0'))
              .join('')
          : asyncStringTools.has(id)
            ? await runAsyncStringTool(id, text!, values)
            : runStringTool(id, text, extra, second, values);
      if (result.length > 4_194_304)
        throw new Error('The output exceeds the 4 Mi-character limit.');
      scope.postMessage({ result });
    } catch (error) {
      scope.postMessage({
        error:
          error instanceof Error
            ? error.message.slice(0, 500)
            : 'This input could not be processed.',
      });
    }
  })();
};
