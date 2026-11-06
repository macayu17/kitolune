import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('pdf');

export default function PdfHub() {
  return <CategoryHub category="pdf" />;
}
