import type { LocalSession } from '@kitolune/local-storage';
import { INTAKE_LIMIT, validateIntake } from './file-discovery';

let recent: LocalSession[] = [];
let staged: { route: string; files: File[] } | null = null;
const listeners = new Set<() => void>();
const empty: LocalSession[] = [];
export const recentSnapshot = () => recent;
export const serverRecentSnapshot = () => empty;
export function subscribeRecent(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function rememberFiles(files: File[], route: string): LocalSession {
  validateIntake(files);
  const session = { id: crypto.randomUUID(), createdAt: Date.now(), route, files };
  recent = [session, ...recent].slice(0, 5);
  while (
    recent.reduce(
      (total, entry) => total + entry.files.reduce((size, file) => size + file.size, 0),
      0,
    ) > INTAKE_LIMIT
  )
    recent.pop();
  listeners.forEach((listener) => listener());
  return session;
}
export function forgetRecent(id: string) {
  recent = recent.filter((entry) => entry.id !== id);
  listeners.forEach((listener) => listener());
}
export function stageWorkspaceFiles(files: File[], route: string) {
  validateIntake(files);
  staged = { files, route };
}
export function takeWorkspaceFiles(route: string): File[] {
  if (!staged || staged.route.replace(/\/$/, '') !== route.replace(/\/$/, '')) return [];
  const files = staged.files;
  staged = null;
  return files;
}
