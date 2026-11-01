export const MERGE_LIMITS = {
  maxFiles: 20,
  maxFileBytes: 32 * 1024 * 1024,
  maxTotalBytes: 64 * 1024 * 1024,
  maxPages: 1000,
} as const;
