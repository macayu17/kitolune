import { CategoryHub, hubMetadata } from '@/components/category-hub';

export const metadata = hubMetadata('files');

export default function FilesHub() {
  return <CategoryHub category="files" />;
}
