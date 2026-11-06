import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('design');

export default function DesignHub() {
  return <CategoryHub category="design" />;
}
