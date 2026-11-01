export const JOB_ERROR_CODES = [
  'invalid-input',
  'unsupported',
  'encrypted',
  'out-of-memory',
  'cancelled',
  'pack-missing',
  'quota',
  'engine-error',
] as const;

export type JobErrorCode = (typeof JOB_ERROR_CODES)[number];

export class JobError extends Error {
  readonly code: JobErrorCode;
  readonly safeMessage: string;

  constructor(code: JobErrorCode, safeMessage: string) {
    super(safeMessage);
    this.name = 'JobError';
    this.code = code;
    this.safeMessage = safeMessage;
  }
}

export function isJobError(error: unknown): error is JobError {
  return error instanceof JobError;
}
