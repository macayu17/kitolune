export interface ObjectUrlApi {
  createObjectURL: (blob: Blob) => string;
  revokeObjectURL: (url: string) => void;
}

export interface OutputHandle {
  url: string;
  revoke: () => void;
}

export function createOutputUrl(blob: Blob, api: ObjectUrlApi = URL): OutputHandle {
  const url = api.createObjectURL(blob);
  let revoked = false;
  return {
    url,
    revoke() {
      if (revoked) return;
      revoked = true;
      api.revokeObjectURL(url);
    },
  };
}
