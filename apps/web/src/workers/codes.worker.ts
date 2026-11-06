import './network-lockdown';
import { parseStringRequest } from '@kitolune/processing-core';
import { renderBusinessCode } from '../lib/business-codes';

self.onmessage = (event: MessageEvent<unknown>) => {
  try {
    const { id, values } = parseStringRequest(event.data);
    self.postMessage({ result: JSON.stringify(renderBusinessCode(id, values)) });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error
          ? error.message.replace(/^bwipp\.[^:]+:\s*/, '').slice(0, 500)
          : 'This code could not be generated.',
    });
  }
};
