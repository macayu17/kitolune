import { parseSiteOrigin } from './site-origin';
export const site = {
  name: 'Kitolune',
  publicOrigin: parseSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL),
  tagline: 'Your private digital toolkit.',
} as const;
