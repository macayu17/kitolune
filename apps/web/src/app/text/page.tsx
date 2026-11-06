import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('text');

export default function TextHub() {
  return <CategoryHub category="text" />;
}
