// Stands in for Node's `crypto` in browser bundles. Libraries only reach for it when Web Crypto is
// missing, which this site never supports, and the real shim adds about 140 KB to PDF pages.
export {};
