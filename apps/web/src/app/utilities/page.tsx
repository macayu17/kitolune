import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('utilities');

export default function UtilitiesHub() {
  return <CategoryHub category="utilities" />;
}
