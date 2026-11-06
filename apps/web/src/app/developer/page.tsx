import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('developer');

export default function DeveloperHub() {
  return <CategoryHub category="developer" />;
}
