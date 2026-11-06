import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('data');

export default function DataHub() {
  return <CategoryHub category="data" />;
}
