export function externalizeScripts(html: string, emit: (url: string, body: string) => void): string;
export function isExecutableScript(attributes: string): boolean;
