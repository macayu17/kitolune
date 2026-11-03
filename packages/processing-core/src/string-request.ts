export interface StringRequest {
  id: string;
  values: Record<string, string>;
}

export function parseStringRequest(input: unknown): StringRequest {
  const request = input as { id?: unknown; values?: unknown } | null;
  if (
    !request ||
    typeof request.id !== 'string' ||
    !/^[a-z0-9-]{1,80}$/.test(request.id) ||
    !request.values ||
    typeof request.values !== 'object' ||
    Array.isArray(request.values)
  )
    throw new Error('Invalid tool request.');
  const entries = Object.entries(request.values);
  if (
    entries.length > 16 ||
    entries.some(
      ([key, value]) =>
        !/^[a-z][a-z0-9-]{0,31}$/i.test(key) ||
        ['constructor', 'prototype'].includes(key.toLowerCase()) ||
        typeof value !== 'string',
    )
  )
    throw new Error('Invalid tool fields.');
  if (entries.reduce((size, [, value]) => size + value.length, 0) > 1_048_576)
    throw new Error('Input exceeds the 1,048,576-character limit.');
  return { id: request.id, values: Object.fromEntries(entries) };
}
