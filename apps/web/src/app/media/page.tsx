import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('media');

export default function MediaHub() {
  return <CategoryHub category="media" />;
}
