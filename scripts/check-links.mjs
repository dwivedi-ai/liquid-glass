/**
 * Check that every relative link and image in the repository's Markdown files
 * points at a file that exists. External URLs and in-page anchors are skipped.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const SKIP = ['node_modules', 'dist', 'test-results', '.git'];
const files = readdirSync('.', { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
  .map(entry => path.join(entry.parentPath, entry.name))
  .filter(file => !SKIP.some(dir => file === dir || file.startsWith(dir + path.sep)));

const broken = [];
let checked = 0;
for (const file of files) {
  // Fenced code is illustrative, not navigation.
  const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
  for (const match of text.matchAll(/!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    const target = match[1];
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(target)) continue;
    const resolved = path.resolve(path.dirname(file), decodeURIComponent(target.split('#')[0].split('?')[0]));
    checked++;
    if (!existsSync(resolved)) broken.push(`${file}: ${target}`);
  }
}
if (broken.length) {
  console.error(`Broken relative links (${broken.length}):\n${broken.map(line => `  ${line}`).join('\n')}`);
  process.exit(1);
}
console.log(`Links OK: ${checked} relative links in ${files.length} Markdown files`);
