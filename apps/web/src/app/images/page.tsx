import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('images');

export default function ImagesHub() {
  return <CategoryHub category="images" />;
}
