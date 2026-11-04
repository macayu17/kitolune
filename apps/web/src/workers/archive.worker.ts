import './network-lockdown';
import { processArchive } from '../lib/archive-process';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = (event) => {
  void processArchive(event.data).then(
    (result) =>
      scope.postMessage(
        result,
        result.files.map((file) => file.buffer),
      ),
    (error: unknown) =>
      scope.postMessage({
        error:
          error instanceof Error
            ? error.message.slice(0, 500)
            : 'The archive could not be processed.',
      }),
  );
};
