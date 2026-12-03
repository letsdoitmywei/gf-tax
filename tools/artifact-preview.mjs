// Builds a claude.ai Artifact preview of the page: the same files, with the document wrapper
// and CSP meta stripped because the Artifact host supplies its own.
// Usage: node tools/artifact-preview.mjs <out-dir>
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) throw new Error('Usage: node tools/artifact-preview.mjs <out-dir>');
const root = new URL('..', import.meta.url);
const src = (f) => new URL(f, root);

const html = readFileSync(src('index.html'), 'utf8');
const head = html.match(/<head>([\s\S]*)<\/head>/)[1]
  .replace(/<meta charset[^>]*>\n?/, '')
  .replace(/<meta name="viewport"[^>]*>\n?/, '')
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '');
const body = html.match(/<body>([\s\S]*)<\/body>/)[1];

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), `${head.trim()}\n${body.trim()}\n`);
for (const f of ['app.js', 'tally.js', 'data.json', 'demo.json']) copyFileSync(src(f), join(out, f));
console.log(`preview written to ${out}`);
