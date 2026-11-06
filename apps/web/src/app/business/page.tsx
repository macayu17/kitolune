import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('business');

export default function BusinessHub() {
  return <CategoryHub category="business" />;
}
