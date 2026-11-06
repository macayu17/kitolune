export function parseSiteOrigin(value: string | undefined): string | null {
  if (value === undefined || value === '') return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('NEXT_PUBLIC_SITE_URL must be a complete HTTPS origin.');
  }
  if (
    value !== value.trim() ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    !url.hostname.includes('.') ||
    /^(?:[\d.]+|\[.*\])$/.test(url.hostname) ||
    url.hostname.endsWith('.') ||
    /(^|\.)(example\.(com|org|net)|localhost|local|invalid|test|example|internal|lan)$/.test(
      url.hostname,
    ) ||
    value.includes('?') ||
    value.includes('#')
  )
    throw new Error(
      'NEXT_PUBLIC_SITE_URL must be an approved public HTTPS origin, without a path, port, query or credentials.',
    );
  return url.origin;
}
