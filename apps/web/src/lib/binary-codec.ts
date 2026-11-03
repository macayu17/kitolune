export function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

export function decodeBase64(value: string): Uint8Array {
  const clean = value
    .trim()
    .replace(/^data:[^,]*,/, '')
    .replace(/\s/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  if (!clean) throw new Error('Paste Base64 text.');
  const padded = clean.length % 4 === 0 ? clean : `${clean}${'='.repeat(4 - (clean.length % 4))}`;
  let binary: string;
  try {
    binary = atob(padded);
  } catch (error) {
    throw new Error('This Base64 text could not be decoded.', { cause: error });
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
