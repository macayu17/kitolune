# Implementation Interfaces and Data Contracts

Examples are **normative shapes**, not tested package-specific implementation code. Codex should adapt exact TS to chosen libraries, generate Zod validators and test serialized data.

## Tool metadata
```ts
export type ToolStatus = 'planned'|'spike'|'implemented'|'verified'|'released'|'blocked';
export type Fidelity = 'structure-preserving'|'visually-faithful'|'best-effort'|'experimental'|'not-applicable';
export interface ToolDefinition {
  id: string; route: `/${string}/`; category: string; title: string;
  priority: 'P0'|'P1'|'P2'|'P3'; status: ToolStatus;
  inputMime: string[]; outputMime: string[]; engineId: string;
  requiredPack?: string; requiresNetwork: boolean; offlineAfterInstall: boolean;
  fidelity: Fidelity; indexable: boolean;
  safetyNotes: string[]; limitations: string[];
  seo: { title: string; description: string; canonicalPath: string };
}
```
Invariant: `indexable` requires `status === 'released'`, a real route, useful original HTML, tested capability and unique editorial metadata. Catalog CSV statuses are all initially `planned`, so generator must not prerender all backlog routes.

## Processing interface
```ts
export type JobPhase = 'queued'|'loading-engine'|'validating'|'processing'|'writing'|'done'|'cancelled'|'failed';
export interface JobRequest<T=unknown> {
  jobId: string; toolId: string; inputs: Array<{name:string; size:number; mime:string; token:string}>;
  options: T; engineVersion?: string;
}
export type JobMessage =
  | { kind:'progress'; jobId:string; phase:JobPhase; completed?:number; total?:number; message?:string }
  | { kind:'result'; jobId:string; outputToken:string; mime:string; byteLength:number; suggestedName:string }
  | { kind:'error'; jobId:string; code:'invalid-input'|'unsupported'|'encrypted'|'out-of-memory'|'cancelled'|'pack-missing'|'quota'|'engine-error'; safeMessage:string };
export interface ProcessingAdapter<T=unknown> {
  validate(input:File[], options:T):Promise<void>;
  estimate(input:File[], options:T):Promise<{memoryMB:number; warning?:string}>;
  execute(request:JobRequest<T>, context:{signal:AbortSignal; report:(m:JobMessage)=>void}):Promise<Blob>;
  dispose():Promise<void>;
}
```
Input names can be shown locally but never sent in analytics. Real worker execution should use transferable buffers/OPFS references; contract uses tokens rather than serializing File repeatedly. Errors never expose document contents.

## PWA pack manifest
```ts
type OfflinePack = {
  id:string; version:string; assets:Array<{url:string; bytes:number; sha256:string; mime:string}>;
  expectedBytes:number; capabilities:string[]; compatibleAppVersions:string[];
};
```
Versioned immutable pack URLs and SHA-256 verification. Nontrivial cryptographic integrity only if hash manifest has trusted origin; no third-party runtime CDN dependencies.

## Telemetry schema
Optional *aggregated public web vitals only*: page route, coarse performance metric, browser family, app version, sanitized error class. Never user filenames, paths, contents, plaintext passwords, query parameters or model prompts. Default disabled pending privacy signoff.

## Feature data migrations
Every local saved workflow and project has version, checksum and schema. Invalid/imported data fails closed with human-readable error. Store only opt-in artifacts, with a remove-all control.

## Registration example
`merge-pdf` maps to `pdf-lib` worker action; worker loading lazy, exported HTML route independent of engine; File API in client only. Tests check direct route, local processing, correct output and offline operation. `encrypt-pdf` stays `blocked` until qpdf proof even if an attractive page is coded.
