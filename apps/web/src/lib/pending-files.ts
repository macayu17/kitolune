let staged: File[] = [];

export function stagePdfFiles(files: readonly File[]): void {
  staged = [...files];
}

export function takePdfFiles(): File[] {
  const files = staged;
  staged = [];
  return files;
}
