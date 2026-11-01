// Processing workers handle private bytes and never need the network.
const blocked = () => {
  throw new Error('Network access is disabled in this worker.');
};

for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts']) {
  Object.defineProperty(globalThis, name, { value: blocked, configurable: false, writable: false });
}

export {};
